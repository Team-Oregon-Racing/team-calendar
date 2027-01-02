import { io } from "next/cache";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NO_SUBTYPE, isWholeName, type EventForm, type FormChoices, type LinkKind, type SeriesInfo } from "@/lib/event-form";
import { isRideOrRun, type Audience, type EventType, type GroupVibe, type RunType, type Vibe } from "@/lib/event-types";
import { importedFrom, type ImportSource } from "@/lib/event-types";
import { clockTime, dayKey, eventLocked, fromKm, isDistanceName, paceFromKph, type Units } from "@/lib/format";
import { describeRule } from "@/lib/recurrence";
import { getWtfnbIds } from "@/lib/members";
import { staffOf, type Staff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

/**
 * The three roles. Event managers add and look after Team Oregon's own events
 * (not admins only ones); admins can do everything.
 */
export type Role = "admin" | "event_manager" | "member";

/** The signed-in member's role, or null when signed out. Asked once per page load. */
export async function getMyRole(): Promise<Role | null> {
  return (await getMyBasics())?.role ?? null;
}

/** What nearly every page needs to know about the signed-in member, looked up once per visit. */
export const getMyBasics = cache(async (): Promise<{ role: Role; units: Units } | null> => {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return null;
  const { data } = await supabase.from("members").select("role, units").eq("id", me).single<{ role: Role; units: Units }>();
  return data;
});

/** Whether the signed-in member is an admin. */
export async function isAdmin() {
  return (await getMyRole()) === "admin";
}

/** Whether these form choices let them change this event: the same rule as `canManage`, for the form pages. */
export function formAllowed(choices: FormChoices, event: { form: Pick<EventForm, "organizerId" | "audience">; addedByMe: boolean }) {
  const ledByTeam = choices.organizers.some((o) => o.isTeam && o.id === event.form.organizerId);
  return choices.admin || ((ledByTeam || event.addedByMe) && event.form.audience !== "admins");
}

/** Whether they can add events: admins and event managers. */
export async function canAddEvents() {
  const role = await getMyRole();
  return role === "admin" || role === "event_manager";
}

/**
 * Whether they can change this event: admins any, event managers Team Oregon's
 * own and any other they added, unless it's admins only. The database checks the same.
 */
export function canManage(role: Role | null, event: { ledByTeam: boolean; addedByMe: boolean; audience: Audience | null }) {
  return role === "admin" || (role === "event_manager" && (event.ledByTeam || event.addedByMe) && event.audience !== "admins");
}

/** A lead or sweep spot that needs someone, on an event that's still to come. */
export type OpenSpot = {
  key: string;
  role: "lead" | "sweep";
  groupId: string;
  /** The pace group's name, or null for the entire ride. */
  group: string | null;
  /** Who had it and stepped down, or null when no one has had it yet. */
  was: { name: string; staff: Staff | null } | null;
  eventId: string;
  title: string;
  startsAt: Date;
  audience: Audience | null;
  wtfnbOnly: boolean;
};

/** How soon a ride or run without a lead needs one, in days. */
const NEEDS_LEAD_DAYS = 14;

/**
 * For the Admin page, soonest first: spots someone stepped down from, and
 * Team Oregon's rides and runs coming up soon that have no lead. Not every ride
 * needs a sweep, so one that never had one isn't listed, and some need neither. The daily job, which
 * has nobody signed in, passes its own `client`.
 */
export async function getOpenSpots(client?: SupabaseClient): Promise<OpenSpot[]> {
  await io();
  const supabase = client ?? (await createClient());
  const { data, error } = await supabase
    .from("pace_groups")
    .select(
      `id, name, whole_ride, event:events!inner (id, title, type, starts_at, audience, wtfnb_only, organizer:organizers (is_team)),
       lead_id,
       lead_out:members!pace_groups_lead_out_id_fkey (full_name, role), sweep_out:members!pace_groups_sweep_out_id_fkey (full_name, role)`,
    )
    .or("lead_id.is.null,lead_out_id.not.is.null,sweep_out_id.not.is.null")
    .gte("event.starts_at", new Date().toISOString())
    .is("event.canceled_at", null)
    .eq("event.no_leads", false)
    .returns<
      {
        id: string;
        name: string;
        whole_ride: boolean;
        lead_id: string | null;
        event: { id: string; title: string; type: EventType; starts_at: string; audience: Audience | null; wtfnb_only: boolean; organizer: { is_team: boolean } | null };
        lead_out: { full_name: string; role: string } | null;
        sweep_out: { full_name: string; role: string } | null;
      }[]
    >();
  if (error) throw new Error(`Could not load open lead and sweep spots: ${error.message}`);
  const soon = Date.now() + NEEDS_LEAD_DAYS * 24 * 3600_000;
  return (data ?? [])
    .flatMap((g) =>
      (["lead", "sweep"] as const).flatMap((role) => {
        const out = role === "lead" ? g.lead_out : g.sweep_out;
        const noLead =
          role === "lead" &&
          g.lead_id === null &&
          isRideOrRun(g.event.type) &&
          Boolean(g.event.organizer?.is_team) &&
          new Date(g.event.starts_at).getTime() < soon;
        if (!out && !noLead) return [];
        return {
          key: `${g.id}-${role}`,
          role,
          groupId: g.id,
          group: isWholeName(g.name) ? null : g.name,
          was: out && { name: out.full_name || "A member", staff: staffOf(out.role) },
          eventId: g.event.id,
          title: g.event.title,
          startsAt: new Date(g.event.starts_at),
          audience: g.event.audience,
          wtfnbOnly: g.event.wtfnb_only,
        };
      }),
    )
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/** The event form's menus, or null for anyone not allowed: non-admins, unless `forSuggesting`. */
export async function getFormChoices(forSuggesting = false): Promise<FormChoices | null> {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return null;

  const [member, organizers, disciplines, members, camps, wtfnb] = await Promise.all([
    supabase.from("members").select("role, units").eq("id", me).single<{ role: string; units: Units }>(),
    supabase.from("organizers").select("id, name, is_team").order("name"),
    supabase
      .from("disciplines")
      .select("id, name, parent_id, for_rides, for_races, for_community")
      .order("sort")
      .order("name"),
    supabase.from("members").select("id, full_name, role").is("removed_at", null).order("full_name"),
    supabase.from("events").select("id, title, starts_at").eq("type", "camp").order("starts_at", { ascending: false }).limit(20),
    getWtfnbIds(supabase),
  ]);
  const admin = member.data?.role === "admin";
  if (!member.data || (!admin && member.data.role !== "event_manager" && !forSuggesting)) return null;
  for (const r of [organizers, disciplines, members, camps]) {
    if (r.error) throw new Error(`Could not load the form: ${r.error.message}`);
  }

  return {
    units: member.data.units,
    admin,
    organizers: (organizers.data ?? []).map((o) => ({ id: o.id, name: o.name, isTeam: o.is_team })),
    disciplines: (disciplines.data ?? []).map((d) => ({
      id: d.id,
      name: d.name,
      parentId: d.parent_id,
      forRides: d.for_rides,
      forRaces: d.for_races,
      forCommunity: d.for_community,
    })),
    members: (members.data ?? []).map((m) => ({ id: m.id, name: m.full_name, wtfnb: wtfnb.has(m.id), admin: m.role === "admin" })),
    camps: (camps.data ?? []).map((c) => ({ id: c.id, title: c.title, startDate: dayKey(new Date(c.starts_at)) })),
  };
}

/** Extra details on the edit page of a race imported from OBRA. */
export type ObraInfo = {
  from: ImportSource;
  /** Fields an admin changed, which the sync leaves alone. */
  pinned: string[];
  /** What OBRA says now. */
  values: {
    title: string;
    start_date: string;
    end_date: string;
    location: string | null;
    discipline: string | null;
    website: string | null;
  };
  dropped: boolean;
  lastSync: Date | null;
};

type EventRow = {
  id: string;
  type: EventType;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  created_at: string;
  location_type: "in_person" | "virtual";
  location_name: string | null;
  address: string | null;
  map_url: string | null;
  virtual_platform: string | null;
  join_url: string | null;
  organizer_id: string | null;
  discipline_id: string | null;
  subdiscipline_id: string | null;
  run_type: RunType | null;
  run_workout: boolean;
  vibe: Vibe | null;
  no_drop: boolean;
  no_leads: boolean;
  cafe_stop: boolean;
  cafe_name: string | null;
  cafe_address: string | null;
  audience: Audience | null;
  ride_area: string | null;
  rollout_time: string | null;
  times_tbd: boolean;
  end_name: string | null;
  end_address: string | null;
  series_id: string | null;
  series: { rrule: string | null } | null;
  registration_url: string | null;
  website_url: string | null;
  wtfnb_only: boolean;
  camp_id: string | null;
  canceled_at: string | null;
  updated_at: string;
  source: "manual" | "obra" | "wsba";
  created_by: string | null;
  pinned_fields: string[];
  sync_flag: string | null;
  obra_values: ObraInfo["values"] | null;
  options: { id: string; name: string; distance_km: number | null; womens_specific: boolean; event_day: string | null; sort: number }[];
  pace_groups: {
    id: string;
    option_id: string | null;
    name: string;
    speed_min_kph: number | null;
    speed_max_kph: number | null;
    description: string;
    lead_id: string | null;
    sweep_id: string | null;
    whole_ride: boolean;
    vibe: GroupVibe | null;
    sort: number;
  }[];
  links: { id: string; option_id: string | null; kind: LinkKind; label: string; url: string; sort: number }[];
};

const EVENT_COLUMNS = `id, type, title, description, starts_at, ends_at, location_type, location_name, address, map_url,
  virtual_platform, join_url, organizer_id, discipline_id, subdiscipline_id, run_type, run_workout, vibe, no_drop, no_leads, cafe_stop, cafe_name, cafe_address,
  audience, ride_area, rollout_time, times_tbd, end_name, end_address, series_id, series:event_series (rrule),
  registration_url, website_url, wtfnb_only, camp_id, canceled_at, created_at, updated_at,
  source, pinned_fields, sync_flag, obra_values, created_by,
  options:event_options (id, name, distance_km, womens_specific, event_day, sort),
  pace_groups (id, option_id, name, speed_min_kph, speed_max_kph, description, lead_id, sweep_id, whole_ride, vibe, sort),
  links:event_links (id, option_id, kind, label, url, sort)`;

/** An existing event as the form shows it, in the admin's units. Null if it doesn't exist. */
export async function getEventForm(
  id: string,
  units: Units,
): Promise<{ form: EventForm; canceled: boolean; locked: boolean; title: string; version: string; updatedAt: string; obra: ObraInfo | null; series: SeriesInfo | null; /** The signed-in member put it on the calendar. */ addedByMe: boolean } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  await io();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .eq("id", id)
    .maybeSingle<EventRow>();
  if (error) throw new Error(`Could not load the event: ${error.message}`);
  if (!data) return null;
  const { data: auth } = await supabase.auth.getClaims();

  let obra: ObraInfo | null = null;
  if (data.source !== "manual" && data.obra_values) {
    const { data: run } = await supabase
      .from("obra_sync_runs")
      .select("ran_at")
      .eq("source", data.source)
      .eq("ok", true)
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle<{ ran_at: string }>();
    obra = {
      from: importedFrom(data.source)!,
      pinned: data.pinned_fields,
      values: data.obra_values,
      dropped: data.sync_flag === "dropped",
      lastSync: run ? new Date(run.ran_at) : null,
    };
  }

  let series: SeriesInfo | null = null;
  if (data.series_id) {
    series = {
      summary: describeRule(data.series?.rrule ?? null),
      laterDates: await countLaterDates(data.series_id, new Date(data.starts_at)),
    };
  }

  return {
    title: data.title,
    addedByMe: data.created_by !== null && data.created_by === auth?.claims?.sub,
    canceled: data.canceled_at !== null,
    locked: eventLocked(new Date(data.starts_at), data.ends_at ? new Date(data.ends_at) : null, new Date(data.created_at)),
    // Leads can change without the event form (on the Admin page, or by stepping
    // down), and a form left open must not put the old ones back.
    version: [data.updated_at, ...data.pace_groups.map((g) => `${g.id}:${g.lead_id}:${g.sweep_id}`).sort()].join(" "),
    updatedAt: data.updated_at,
    obra,
    series,
    form: toForm(data, units),
  };
}

/** The dates of the same recurring event after this one, as forms. */
export async function getLaterForms(id: string, units: Units): Promise<EventForm[]> {
  const supabase = await createClient();
  const { data: event } = await supabase
    .from("events")
    .select("series_id, starts_at")
    .eq("id", id)
    .maybeSingle<{ series_id: string | null; starts_at: string }>();
  if (!event?.series_id) return [];
  const { data, error } = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .eq("series_id", event.series_id)
    .gt("starts_at", event.starts_at)
    .order("starts_at")
    .returns<EventRow[]>();
  if (error) throw new Error(`Could not load the later dates: ${error.message}`);
  return (data ?? []).map((row) => toForm(row, units));
}

function toForm(data: EventRow, units: Units): EventForm {
  const bySort = <T extends { sort: number }>(rows: T[]) => [...rows].sort((a, b) => a.sort - b.sort);
  const num = (v: number | null) => (v == null ? "" : String(Math.round(fromKm(Number(v), units) * 10) / 10));
  const speed = (v: number | null) => (data.type === "run" && v != null ? paceFromKph(Number(v), units) : num(v));
  const start = new Date(data.starts_at);
  const end = data.ends_at ? new Date(data.ends_at) : null;
  const endDay = end ? dayKey(end) : "";
  const startClock = clockTime(start) === "00:00" ? "" : clockTime(start);
  // 23:59 is how a multi-day event with no end time is stored.
  const endTime = end && clockTime(end) !== "23:59" ? clockTime(end) : "";
  const rolloutTime = data.rollout_time?.slice(0, 5) ?? "";

  return {
    id: data.id,
    type: data.type,
    title: data.title,
    description: data.description,
    startDate: dayKey(start),
    timing: data.times_tbd ? "tbd" : startClock || endTime ? "set" : "all_day",
    // A ride with only a roll-out time is stored as starting then.
    startTime: startClock === rolloutTime ? "" : startClock,
    endDate: endDay && endDay !== dayKey(start) ? endDay : "",
    endTime,
    rolloutTime,
    locationType: data.location_type,
    rideArea: data.ride_area ?? "",
    locationName: data.location_name ?? "",
    address: data.address ?? "",
    mapUrl: data.map_url ?? "",
    cafeStop: data.cafe_stop,
    cafeTbd: data.cafe_stop && !data.cafe_name,
    cafeName: data.cafe_name ?? "",
    cafeAddress: data.cafe_address ?? "",
    endName: data.end_name ?? "",
    endAddress: data.end_address ?? "",
    virtualPlatform: data.virtual_platform ?? "",
    joinUrl: data.join_url ?? "",
    organizerId: data.organizer_id ?? "",
    newOrganizer: "",
    fromObra: data.source !== "manual",
    disciplineId: data.discipline_id ?? "",
    subdisciplineId: data.subdiscipline_id ?? (data.discipline_id ? NO_SUBTYPE : ""),
    runType: data.run_type ?? "",
    runWorkout: data.run_workout,
    vibe: data.vibe ?? "",
    noDrop: data.no_drop,
    noLeads: data.no_leads,
    audience: data.audience ?? "",
    registrationUrl: data.registration_url ?? "",
    websiteUrl: data.website_url ?? "",
    wtfnbOnly: data.wtfnb_only,
    campId: data.camp_id ?? "",
    options: bySort(data.options).map((o) => ({
      key: o.id,
      id: o.id,
      // A name that's just the distance ("40 mi") was filled in on save;
      // leave it empty so it follows the distance if that changes.
      name: isDistanceName(o.name, o.distance_km) ? "" : o.name,
      distance: num(o.distance_km),
      womensSpecific: o.womens_specific,
      eventDay: o.event_day ?? "",
    })),
    paceGroups: bySort(data.pace_groups).map((g) => ({
      key: g.id,
      id: g.id,
      optionKey: g.option_id ?? "",
      // A lone pace group without a name was filled in on save, too.
      name: !g.whole_ride && (isWholeName(g.name) || data.options.some((o) => o.id === g.option_id && o.name === g.name)) ? "" : g.name,
      speedMin: speed(g.speed_min_kph),
      speedMax: speed(g.speed_max_kph),
      description: g.description,
      leadId: g.lead_id ?? "",
      sweepId: g.sweep_id ?? "",
      wholeRide: g.whole_ride,
      vibe: g.vibe ?? "",
    })),
    links: bySort(data.links).map((l) => ({
      key: l.id,
      id: l.id,
      optionKey: l.option_id ?? "",
      kind: l.kind,
      label: l.label,
      url: l.url,
    })),
  };
}

/** How many dates a series has after this one, which canceling "this and later" also covers. */
export async function countLaterDates(seriesId: string, startsAt: Date): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("events")
    .select("id", { count: "exact", head: true })
    .eq("series_id", seriesId)
    .gt("starts_at", startsAt.toISOString());
  return count ?? 0;
}
