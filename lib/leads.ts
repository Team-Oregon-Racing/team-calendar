import { io } from "next/cache";
import { getMyBasics } from "@/lib/admin-events";
import { isLoneGroup, wholeName } from "@/lib/event-form";
import { isRideOrRun, type Audience, type EventType, type Response } from "@/lib/event-types";
import { distanceName } from "@/lib/format";
import type { Volunteer } from "@/lib/lead-needs";
import { getWtfnbIds } from "@/lib/members";
import { staffOf, type Staff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

/** Someone who could lead or sweep an event, with their reply to it. */
export type LeadPerson = { id: string; name: string; staff: Staff | null; reply: Response | null };

/** Who could lead or sweep each of these events, by event id. Names are in alphabetical order. */
export async function getLeadPeople(eventIds: string[]): Promise<Record<string, LeadPerson[]>> {
  if (eventIds.length === 0) return {};
  await io();
  const supabase = await createClient();
  const [events, members, rsvps, wtfnb] = await Promise.all([
    supabase
      .from("events")
      .select("id, wtfnb_only, audience")
      .in("id", eventIds)
      .returns<{ id: string; wtfnb_only: boolean; audience: Audience | null }[]>(),
    supabase.from("members").select("id, full_name, role").is("removed_at", null).order("full_name"),
    supabase
      .from("rsvps")
      .select("event_id, member_id, response")
      .in("event_id", eventIds)
      .returns<{ event_id: string; member_id: string; response: Response }[]>(),
    getWtfnbIds(supabase),
  ]);
  for (const r of [events, members, rsvps]) {
    if (r.error) throw new Error(`Could not load who can lead or sweep: ${r.error.message}`);
  }
  const replies = new Map((rsvps.data ?? []).map((r) => [`${r.event_id} ${r.member_id}`, r.response]));
  return Object.fromEntries(
    (events.data ?? []).map((e) => [
      e.id,
      (members.data ?? [])
        // The database has the same rules (see check_lead_sweep_wtfnb).
        .filter((m) => (!e.wtfnb_only || wtfnb.has(m.id)) && (e.audience !== "admins" || m.role === "admin"))
        .map((m) => ({ id: m.id, name: m.full_name || "Unnamed member", staff: staffOf(m.role), reply: replies.get(`${e.id} ${m.id}`) ?? null })),
    ]),
  );
}

/** One lead or sweep to choose, with who has it now ("" for no one). */
export type LeadSpot = {
  groupId: string;
  group: string;
  role: "lead" | "sweep";
  current: string;
  /** Who volunteered and is waiting for an answer. */
  volunteers?: Volunteer[];
};

/** A date of a recurring event, with its lead and sweep spots. */
export type LeadDate = { id: string; startsAt: Date; spots: LeadSpot[] };

/**
 * The coming dates of the recurring event this one belongs to (or just this
 * one). Null when it doesn't exist or isn't one of Team Oregon's rides or runs.
 */
export async function getLeadDates(id: string): Promise<{ title: string; dates: LeadDate[] } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  await io();
  const supabase = await createClient();
  const { data: event } = await supabase
    .from("events")
    .select("title, type, series_id, organizer:organizers (is_team)")
    .eq("id", id)
    .maybeSingle<{ title: string; type: EventType; series_id: string | null; organizer: { is_team: boolean } | null }>();
  if (!event || !isRideOrRun(event.type) || !event.organizer?.is_team) return null;

  const query = supabase
    .from("events")
    .select("id, starts_at, event_options (id, name, distance_km, sort), pace_groups (id, option_id, name, lead_id, sweep_id, sort)")
    .is("canceled_at", null)
    .eq("no_leads", false)
    .gte("starts_at", new Date().toISOString())
    .order("starts_at");
  const { data, error } = await (event.series_id ? query.eq("series_id", event.series_id) : query.eq("id", id)).returns<
    {
      id: string;
      starts_at: string;
      event_options: { id: string; name: string; distance_km: number | null; sort: number }[];
      pace_groups: { id: string; option_id: string | null; name: string; lead_id: string | null; sweep_id: string | null; sort: number }[];
    }[]
  >();
  if (error) throw new Error(`Could not load the dates: ${error.message}`);
  const units = (await getMyBasics())?.units ?? "mph";
  return {
    title: event.title,
    dates: (data ?? []).map((d) => ({
      id: d.id,
      startsAt: new Date(d.starts_at),
      spots: [...d.pace_groups]
        .sort((a, b) => a.sort - b.sort)
        .flatMap((g) => {
          const option = d.event_options.length > 1 && d.event_options.find((o) => o.id === g.option_id);
          const distance = option && distanceName(option.name, option.distance_km, units);
          const lone = isLoneGroup(g.option_id, d.pace_groups.map((x) => x.option_id), d.event_options.length);
          const group = lone ? distance || wholeName(event.type) : distance ? `${distance} · ${g.name}` : g.name;
          return [
            { groupId: g.id, group, role: "lead" as const, current: g.lead_id ?? "" },
            { groupId: g.id, group, role: "sweep" as const, current: g.sweep_id ?? "" },
          ];
        }),
    })),
  };
}
