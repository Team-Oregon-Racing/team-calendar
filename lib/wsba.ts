import { io } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isAdmin } from "@/lib/admin-events";
import { dayKey, startOfDay } from "@/lib/format";
import { recurringRaces, type ObraEvent, type Repeating, type SyncResult, type SyncRun } from "@/lib/obra";
import { clearlySame, sameDays, similar } from "@/lib/same-race";
import { createClient } from "@/lib/supabase/server";
import { readCalendar } from "@/lib/wsba-schedule";

/** WSBA's public Google calendars, and what OBRA calls each discipline. */
const CALENDARS = [
  { discipline: "Cyclocross", id: "g7cfpme5n3h77psrsk4vqtbj4k" },
  { discipline: "Road", id: "sio3juast9s4segv90hnf5om6g" },
  { discipline: "XC", id: "naf2khsbbn3artfoekqldbtfpg" },
  { discipline: "Gravel", id: "e87ca671e5717dc38cea13b3a7cf8f806f5f08bc8deda4b143a2ccc4e0ff20ba" },
];

/**
 * Reads WSBA's calendars and updates ours, once a day and from "Sync now". If
 * anything looks wrong it changes nothing and records why. Races that are
 * clearly here already, from OBRA or entered by hand, are left out.
 */
export async function runWsbaSync(supabase: SupabaseClient, trigger: "daily" | "admin"): Promise<SyncResult> {
  let message: string;
  try {
    const today = dayKey(new Date());
    const items = (await Promise.all(CALENDARS.map(async (c) => readCalendar(await read(c.id), c.discipline, today)))).flat();
    const { data, error } = await supabase.rpc("wsba_sync", { p_items: items, p_trigger: trigger });
    if (!error) {
      const result = data as { added: number; updated: number; flagged: number };
      const removed = await removeCopies(supabase);
      return { ok: true, ...result, added: Math.max(0, result.added - removed) };
    }
    console.error("WSBA sync refused", error.code, error.message);
    // P0001 messages are written for people; others are database errors.
    message = error.code === "P0001" ? error.message : "Saving the races didn't work. Nothing was changed.";
  } catch (e) {
    console.error("WSBA sync failed", e);
    message = e instanceof Error ? e.message : "Something went wrong.";
  }
  const { error } = await supabase.rpc("wsba_log_failure", { p_trigger: trigger, p_error: message });
  if (error) console.error("Could not record the failed sync", error.code, error.message);
  return { ok: false, error: message };
}

async function read(id: string) {
  let response: Response;
  try {
    response = await fetch(`https://calendar.google.com/calendar/ical/${id}%40group.calendar.google.com/public/basic.ics`, {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new Error("WSBA's calendars didn't answer. Try again later.");
  }
  if (!response.ok) throw new Error(`One of WSBA's calendars answered with an error (${response.status}).`);
  return response.text();
}

type Row = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  location_name: string | null;
  source: "manual" | "obra" | "wsba";
  sync_flag: string | null;
  wsba_key: string | null;
  not_duplicate_of: string[];
  not_a_series: boolean;
  series_id: string | null;
  series: { rrule: string | null } | null;
};

/** Upcoming WSBA races, each with the other events that may be the same race. */
async function loadPairs(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("events")
    .select("id, title, starts_at, ends_at, location_name, source, sync_flag, wsba_key, not_duplicate_of, not_a_series, series_id, series:event_series (rrule)")
    .gte("starts_at", startOfDay(dayKey(new Date())).toISOString())
    .is("canceled_at", null)
    .in("type", ["race", "community", "camp"])
    .order("starts_at")
    .returns<Row[]>();
  if (error) throw new Error(`Could not load the WSBA races: ${error.message}`);
  const others = data.filter((e) => e.source !== "wsba");
  return data
    .filter((e) => e.source === "wsba")
    .map((race) => ({
      race,
      matches: others.filter((o) => !race.not_duplicate_of.includes(o.id) && sameDays(race, o) && similar(race.title, o.title)),
    }));
}

/** Removes races that are clearly here already, unless an admin brought them back. Says how many. */
async function removeCopies(supabase: SupabaseClient) {
  const [pairs, back] = await Promise.all([
    loadPairs(supabase),
    supabase.from("wsba_skipped").select("wsba_key").eq("brought_back", true).returns<{ wsba_key: string }[]>(),
  ]);
  const broughtBack = new Set((back.data ?? []).map((s) => s.wsba_key));
  let removed = 0;
  for (const { race, matches } of pairs) {
    const same = matches.find((o) => clearlySame(race.title, o.title));
    if (!same || back.error || broughtBack.has(race.wsba_key!)) continue;
    const { error } = await supabase.rpc("admin_drop_wsba_copy", { p_wsba: race.id, p_other: same.id });
    // It stays on the admin page for someone to look at.
    if (error) console.error("Could not remove a WSBA copy", error.code, error.message);
    else removed++;
  }
  return removed;
}

// ---------------------------------------------------------------------------
// The admin page
// ---------------------------------------------------------------------------

export type WsbaOverview = Repeating & {
  /** Series that WSBA lists as weekly itself. The sync links those, so there is nothing to undo. */
  linkedByWsba: string[];
  runs: SyncRun[];
  upcoming: number;
  /** No longer on WSBA's calendars. */
  dropped: ObraEvent[];
  /** Races that may be the same as one from OBRA or entered by hand. */
  unsure: { race: ObraEvent; other: ObraEvent & { fromObra: boolean } }[];
  /** Deleted by an admin, or already here. */
  leftOut: { wsba_key: string; title: string; start_date: string }[];
};

/** How many WSBA races need a decision. */
export const wsbaToReview = ({ dropped, unsure, recurring }: WsbaOverview) => dropped.length + unsure.length + recurring.length;

/** Null when the visitor isn't an admin. */
export async function getWsbaOverview(): Promise<WsbaOverview | null> {
  await io();
  if (!(await isAdmin())) return null;
  const supabase = await createClient();
  const [pairs, runs, skipped] = await Promise.all([
    loadPairs(supabase),
    supabase.from("obra_sync_runs").select("*").eq("source", "wsba").order("id", { ascending: false }).limit(1).returns<SyncRun[]>(),
    supabase
      .from("wsba_skipped")
      .select("wsba_key, title, start_date")
      .eq("brought_back", false)
      .gte("start_date", dayKey(new Date()))
      .order("start_date"),
  ]);
  for (const r of [runs, skipped]) if (r.error) throw new Error(`Could not load the WSBA races: ${r.error.message}`);
  const brief = (e: Row): ObraEvent => ({ id: e.id, title: e.title, startsAt: new Date(e.starts_at), locationName: e.location_name });
  const races = pairs.map((p) => p.race);
  return {
    ...recurringRaces(races, true),
    // The sync's keys for a weekly race end in "/" and the date.
    linkedByWsba: races.flatMap((r) => (r.series_id && r.wsba_key?.includes("/") ? [r.series_id] : [])),
    runs: runs.data ?? [],
    upcoming: pairs.length,
    dropped: pairs.filter((p) => p.race.sync_flag === "dropped").map((p) => brief(p.race)),
    unsure: pairs.flatMap(({ race, matches }) =>
      matches.map((o) => ({ race: brief(race), other: { ...brief(o), fromObra: o.source === "obra" } })),
    ),
    leftOut: skipped.data ?? [],
  };
}
