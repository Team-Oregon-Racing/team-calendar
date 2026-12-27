import { io } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isAdmin } from "@/lib/admin-events";
import { dayKey, formatShortDate, formatTimeRange, startOfDay } from "@/lib/format";
import { eventTypeLabels, type EventType } from "@/lib/event-types";
import { findSeries } from "@/lib/obra-series";
import { describeRule } from "@/lib/recurrence";
import { buildSchedule, type ObraItem } from "@/lib/obra-schedule";
import { createClient } from "@/lib/supabase/server";

export type SyncResult =
  | { ok: true; added: number; updated: number; flagged: number }
  | { ok: false; error: string };

/**
 * Reads OBRA's schedule for this year and next, and updates our calendar.
 * Runs once a day (app/api/cron/daily) and from "Sync now". If anything looks
 * wrong it changes nothing and records why; the OBRA page shows it.
 */
export async function runObraSync(supabase: SupabaseClient, trigger: "daily" | "admin"): Promise<SyncResult> {
  let message: string;
  try {
    const year = Number(dayKey(new Date()).slice(0, 4));
    const years = [year, year + 1];
    const items = (await Promise.all(years.map(readYear))).flat();
    // Next year's list starts empty, but this year's never is.
    if (!items.some((i) => i.start_date.startsWith(String(year)))) {
      throw new Error(`OBRA's schedule for ${year} is empty.`);
    }

    const { data, error } = await supabase.rpc("obra_sync", { p_items: items, p_years: years, p_trigger: trigger });
    if (!error) return { ok: true, ...(data as { added: number; updated: number; flagged: number }) };
    console.error("OBRA sync refused", error.code, error.message);
    // P0001 messages are written for people; others are database errors.
    message = error.code === "P0001" ? error.message : "Saving the races didn't work. Nothing was changed.";
  } catch (e) {
    console.error("OBRA sync failed", e);
    message = e instanceof Error ? e.message : "Something went wrong.";
  }
  const { error } = await supabase.rpc("obra_log_failure", { p_trigger: trigger, p_error: message });
  if (error) console.error("Could not record the failed sync", error.code, error.message);
  return { ok: false, error: message };
}

async function readYear(year: number): Promise<ObraItem[]> {
  const [json, ics] = await Promise.all([read(`${year}.json`), read(`${year}.ics`)]);
  return buildSchedule(json, ics);
}

async function read(file: string) {
  let response: Response;
  try {
    response = await fetch(`https://obra.org/schedule/${file}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new Error("OBRA's website didn't answer. Try again later.");
  }
  if (!response.ok) throw new Error(`OBRA's website answered with an error (${response.status} for ${file}).`);
  return response.text();
}

// ---------------------------------------------------------------------------
// The admin OBRA page
// ---------------------------------------------------------------------------

export type SyncRun = {
  id: number;
  ran_at: string;
  triggered_by: "daily" | "admin";
  ok: boolean;
  listed: number;
  added: number;
  updated: number;
  flagged: number;
  error: string | null;
};
export type ObraEvent = { id: string; title: string; startsAt: Date; locationName: string | null };

/** One side of a possible duplicate. Both sides list the same facts in the same order. */
export type ComparedEvent = { id: string; title: string; facts: { name: string; value: string }[] };
export type DuplicatePair = { obra: ComparedEvent; manual: ComparedEvent };

export type ObraOverview = {
  runs: SyncRun[];
  upcoming: number;
  /** No longer on OBRA's schedule. */
  dropped: ObraEvent[];
  /** OBRA gave no discipline, or one that isn't on our list. */
  noDiscipline: (ObraEvent & { obraDiscipline: string | null })[];
  duplicates: DuplicatePair[];
  /** Pairs an admin decided are different events. */
  keptBoth: DuplicatePair[];
  /** Races that seem to repeat, for an admin to group. */
  recurring: RecurringRaces[];
  /** Races an admin grouped. */
  grouped: (RecurringRaces & { seriesId: string })[];
  /** Races an admin said don't belong together, by name. */
  notGrouped: RecurringRaces[];
  skipped: { obra_id: number; title: string; start_date: string }[];
};

export type RecurringRaces = {
  title: string;
  /** "Every Monday", or "" when it was turned down. */
  repeats: string;
  /** The standard calendar rule behind it. */
  rule: string;
  /** Set when these are new dates for races already grouped. */
  seriesId: string | null;
  races: { id: string; startsAt: Date; locationName: string | null }[];
};

type Row = {
  series_id: string | null;
  series: { rrule: string | null } | null;
  not_a_series: boolean;
  id: string;
  type: EventType;
  title: string;
  starts_at: string;
  times_tbd: boolean;
  ends_at: string | null;
  location_name: string | null;
  source: "manual" | "obra";
  sync_flag: string | null;
  discipline_id: string | null;
  pinned_fields: string[];
  obra_values: { discipline: string | null } | null;
  not_duplicate_of: string[];
  description: string;
  website_url: string | null;
  organizer: { name: string } | null;
  discipline: { name: string } | null;
  subdiscipline: { name: string } | null;
  event_options: { count: number }[];
  pace_groups: { count: number }[];
  rsvps: { count: number }[];
};

/** How many things on the OBRA page need a decision. */
export function obraToReview({ duplicates, dropped, noDiscipline, recurring }: ObraOverview) {
  return duplicates.length + dropped.length + noDiscipline.length + recurring.length;
}

/** Everything on the admin OBRA page, or null when the visitor isn't an admin. */
export async function getObraOverview(): Promise<ObraOverview | null> {
  await io();
  if (!(await isAdmin())) return null;
  const supabase = await createClient();
  const today = startOfDay(dayKey(new Date()));

  const [runs, events, skipped] = await Promise.all([
    supabase.from("obra_sync_runs").select("*").order("id", { ascending: false }).limit(7).returns<SyncRun[]>(),
    supabase
      .from("events")
      .select(
        `id, type, title, starts_at, ends_at, times_tbd, location_name, source, sync_flag, discipline_id, pinned_fields,
         obra_values, not_duplicate_of, description, website_url, not_a_series,
         series_id, series:event_series (rrule),
         organizer:organizers (name),
         discipline:disciplines!events_discipline_id_fkey (name),
         subdiscipline:disciplines!events_subdiscipline_id_fkey (name),
         event_options (count), pace_groups (count), rsvps (count)`,
      )
      .gte("starts_at", today.toISOString())
      .is("canceled_at", null)
      .order("starts_at")
      .returns<Row[]>(),
    supabase.from("obra_skipped").select("obra_id, title, start_date").order("start_date"),
  ]);
  for (const r of [runs, events, skipped]) {
    if (r.error) throw new Error(`Could not load the OBRA page: ${r.error.message}`);
  }

  const rows = events.data ?? [];
  const obra = rows.filter((e) => e.source === "obra");
  const manual = rows.filter((e) => e.source === "manual");
  const brief = (e: Row): ObraEvent => ({
    id: e.id,
    title: e.title,
    startsAt: new Date(e.starts_at),
    locationName: e.location_name,
  });

  const pairs = obra.flatMap((o) =>
    manual
      .filter((m) => sameDays(o, m) && similar(o.title, m.title))
      .map((m) => ({ pair: { obra: compared(o), manual: compared(m) }, kept: o.not_duplicate_of.includes(m.id) })),
  );

  return {
    runs: runs.data ?? [],
    upcoming: obra.length,
    dropped: obra.filter((e) => e.sync_flag === "dropped").map(brief),
    noDiscipline: obra
      .filter((e) => e.type === "race" && !e.discipline_id && !e.pinned_fields.includes("discipline"))
      .map((e) => ({ ...brief(e), obraDiscipline: e.obra_values?.discipline ?? null })),
    duplicates: pairs.filter((p) => !p.kept).map((p) => p.pair),
    keptBoth: pairs.filter((p) => p.kept).map((p) => p.pair),
    ...recurringRaces(obra),
    skipped: skipped.data ?? [],
  };
}

/** The OBRA races that repeat: suggested, grouped, and turned down. */
function recurringRaces(obra: Row[]): Pick<ObraOverview, "recurring" | "grouped" | "notGrouped"> {
  const byId = new Map(obra.map((e) => [e.id, e]));
  const ruleOf = (seriesId: string) => obra.find((e) => e.series_id === seriesId)?.series?.rrule ?? "";
  const describe = (rows: Row[], seriesId: string | null, rule: string): RecurringRaces => ({
    title: rows[0].title,
    repeats: rule ? describeRule(rule) : "",
    rule,
    seriesId,
    races: rows.map((e) => ({ id: e.id, startsAt: new Date(e.starts_at), locationName: e.location_name })),
  });
  const groupBy = (rows: Row[], key: (e: Row) => string) => {
    const groups = new Map<string, Row[]>();
    for (const e of rows) groups.set(key(e), [...(groups.get(key(e)) ?? []), e]);
    return [...groups];
  };

  return {
    recurring: findSeries(
      obra.map((e) => ({
        id: e.id,
        title: e.title,
        day: dayKey(new Date(e.starts_at)),
        seriesId: e.series_id,
        notASeries: e.not_a_series,
      })),
    ).map((s) => describe(s.races.map((r) => byId.get(r.id)!), s.seriesId, s.seriesId ? ruleOf(s.seriesId) : s.rule)),
    grouped: groupBy(obra.filter((e) => e.series_id), (e) => e.series_id!).map(([id, rows]) => ({
      ...describe(rows, id, ruleOf(id)),
      seriesId: id,
    })),
    notGrouped: groupBy(obra.filter((e) => e.not_a_series && !e.series_id), (e) => e.title).map(([, rows]) => describe(rows, null, "")),
  };
}

function compared(e: Row): ComparedEvent {
  const start = new Date(e.starts_at);
  const end = e.ends_at ? new Date(e.ends_at) : null;
  const days = [start, ...(end && dayKey(end) !== dayKey(start) ? [end] : [])].map(formatShortDate).join(" – ");
  const count = (rows: { count: number }[]) => (rows[0]?.count ? String(rows[0].count) : "");
  return {
    id: e.id,
    title: e.title,
    facts: [
      { name: "Kind", value: eventTypeLabels[e.type] },
      { name: "Date", value: days },
      { name: "Time", value: formatTimeRange(start, end, e.times_tbd) },
      { name: "Place", value: e.location_name ?? "" },
      { name: "Discipline", value: [e.discipline?.name, e.subdiscipline?.name].filter(Boolean).join(" · ") },
      { name: "Organizer", value: e.organizer?.name ?? "" },
      { name: "Website", value: e.website_url?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") ?? "" },
      { name: "Notes", value: e.description.length > 140 ? `${e.description.slice(0, 140)}…` : e.description },
      { name: e.type === "race" ? "Categories" : "Distances", value: count(e.event_options) },
      { name: "Groups", value: count(e.pace_groups) },
      { name: "Replies", value: count(e.rsvps) },
    ],
  };
}

/** Whether two events share at least one day. */
function sameDays(a: Row, b: Row) {
  const first = (e: Row) => dayKey(new Date(e.starts_at));
  const last = (e: Row) => dayKey(new Date(e.ends_at ?? e.starts_at));
  return first(a) <= last(b) && first(b) <= last(a);
}

// Too common to mean two events are the same: "Tuesday Night PIR" isn't "Tuesday Night Worlds".
const FILLER = new Set(
  `the a of at and race races series event obra annual night
   monday tuesday wednesday thursday friday saturday sunday`.split(/\s+/),
);

/** Whether two names share most of their words ("Echo Red to Red XC" and "Echo Red 2 Red"). */
function similar(a: string, b: string) {
  const words = (s: string) => new Set((s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !FILLER.has(w)));
  const [x, y] = [words(a), words(b)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared > 0 && shared / Math.min(x.size, y.size) >= 0.6;
}
