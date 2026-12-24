import { io } from "next/cache";
import { isAdmin } from "@/lib/admin-events";
import { addDays, dayKey, startOfDay } from "@/lib/format";
import { dateChangedLately, type Audience, type Camp, type EventSummary, type EventType, type Response, type RideType } from "@/lib/event-types";
import { repeatsText } from "@/lib/recurrence";
import { createClient } from "@/lib/supabase/server";

export * from "@/lib/event-types";

type Row = {
  id: string;
  type: EventType;
  title: string;
  starts_at: string;
  ends_at: string | null;
  location_type: "in_person" | "virtual";
  location_name: string | null;
  virtual_platform: string | null;
  ride_type: RideType | null;
  social: boolean;
  cafe_stop: boolean;
  audience: Audience | null;
  ride_area: string | null;
  times_tbd: boolean;
  wtfnb_only: boolean;
  canceled_at: string | null;
  date_changed_at: string | null;
  moved_from: string | null;
  series_id: string | null;
  series: { rrule: string | null } | null;
  source: "manual" | "obra";
  discipline: { id: string; name: string } | null;
  subdiscipline: { name: string } | null;
  camp: Camp | null;
  rsvps: { member_id: string; response: Response; racing: boolean; volunteering: boolean; spectating: boolean }[];
  pace_groups: { lead_id: string | null; sweep_id: string | null }[];
};

/** How far ahead the home page looks at first. "Show more" adds as much again, up to a year. */
export const UPCOMING_DAYS = 60;
const UPCOMING_STEPS = 6;

/** Where the home page's list ends, after `steps` lots of 60 days. */
export function upcomingUntil(steps = 1) {
  return startOfDay(addDays(dayKey(new Date()), UPCOMING_DAYS * steps + 1));
}

export type Upcoming = {
  events: EventSummary[];
  todayKey: string;
  /** The last day the list covers. */
  lastDay: string;
  /** What to ask for to see further ahead, or null when the list can't go on. */
  more: number | null;
  /** Whether anything comes after the list ends. */
  later: boolean;
};

/**
 * Events from today through the next 60 days, or more when `asked` (the
 * address's ?show=2) says so, for the home page, with RSVP
 * counts and the signed-in member's own status. Row-level security means
 * this only returns anything for a signed-in member.
 */
export async function getUpcomingEvents(asked?: unknown): Promise<Upcoming> {
  // Wait for a real visit: this reads the clock and the member's data, so
  // it must never be baked into a page built ahead of time.
  await io();
  const todayKey = dayKey(new Date());
  const steps = Math.min(UPCOMING_STEPS, Math.max(1, Math.trunc(Number(asked)) || 1));
  const until = upcomingUntil(steps);
  const supabase = await createClient();
  const [events, later] = await Promise.all([
    // Started earlier and still going (multi-day) counts as upcoming.
    loadEvents(startOfDay(todayKey), until, new Date(), todayKey),
    supabase.from("events").select("id").gte("starts_at", until.toISOString()).limit(1),
  ]);
  if (later.error) throw new Error(`Could not look for later events: ${later.error.message}`);
  const hasLater = later.data.length > 0;
  return {
    events,
    todayKey,
    lastDay: addDays(todayKey, UPCOMING_DAYS * steps),
    more: hasLater && steps < UPCOMING_STEPS ? steps + 1 : null,
    later: hasLater,
  };
}

/**
 * Every event on any day of a month, including multi-day events that start
 * in the month before, for the month calendar. `asked` is the address's
 * ?month=2027-01; anything else means this month.
 */
export async function getMonthEvents(
  asked: unknown,
): Promise<{ month: string; events: EventSummary[]; todayKey: string }> {
  await io();
  const todayKey = dayKey(new Date());
  const month =
    typeof asked === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : todayKey.slice(0, 7);
  const first = `${month}-01`;
  const monthStart = startOfDay(first);
  const events = await loadEvents(monthStart, startOfDay(`${addMonths(month, 1)}-01`), monthStart, first);
  return { month, events, todayKey };
}

/** How far ahead "My events" looks: far enough for next season's races. */
const MY_EVENTS_DAYS = 400;

/**
 * Upcoming events the signed-in member is part of: replied going, maybe,
 * registered, considering, racing, volunteering or spectating, or leading
 * or sweeping a pace group. "Not going" replies are left out.
 */
export async function getMyEvents(): Promise<{ events: EventSummary[]; todayKey: string }> {
  await io();
  const todayKey = dayKey(new Date());
  const all = await loadEvents(
    startOfDay(todayKey),
    startOfDay(addDays(todayKey, MY_EVENTS_DAYS + 1)),
    new Date(),
    todayKey,
  );
  const events = all.filter((e) => e.my && !(e.my.kind === "rsvp" && e.my.response === "not_going"));
  return { events, todayKey };
}

/** "2027-01" plus or minus whole months. */
export function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

const COLUMNS = `id, type, title, starts_at, ends_at, location_type, location_name, virtual_platform,
  ride_type, social, cafe_stop, audience, ride_area, times_tbd, wtfnb_only, canceled_at, date_changed_at, moved_from, source,
  series_id, series:event_series (rrule),
  discipline:disciplines!events_discipline_id_fkey (id, name),
  subdiscipline:disciplines!events_subdiscipline_id_fkey (name),
  camp:camp_id (id, title),
  rsvps (member_id, response, racing, volunteering, spectating),
  pace_groups (lead_id, sweep_id)`;

/** Everything on a team camp's schedule, in order. */
export async function getCampSchedule(campId: string): Promise<{ events: EventSummary[]; todayKey: string }> {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const [{ data, error }, fresh] = await Promise.all([
    supabase.from("events").select(COLUMNS).eq("camp_id", campId).order("starts_at").returns<Row[]>(),
    getNewEventIds(supabase),
  ]);
  if (error) throw new Error(`Could not load the camp's schedule: ${error.message}`);
  return { events: (data ?? []).map((row) => toSummary(row, auth?.claims?.sub, fresh)), todayKey: dayKey(new Date()) };
}

/**
 * Events starting in [from, until), plus earlier ones still going at
 * `ongoingAt`. An earlier one is listed under `earliestDay`.
 */
async function loadEvents(from: Date, until: Date, ongoingAt: Date, earliestDay: string): Promise<EventSummary[]> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;

  const [{ data, error }, fresh] = await Promise.all([
    supabase
    .from("events")
    .select(COLUMNS)
    .or(`starts_at.gte."${from.toISOString()}",ends_at.gte."${ongoingAt.toISOString()}"`)
    .lt("starts_at", until.toISOString())
    .order("starts_at")
    .returns<Row[]>(),
    getNewEventIds(supabase),
  ]);

  if (error) throw new Error(`Could not load events: ${error.message}`);

  return (data ?? []).map((row) => toSummary(row, me, fresh, earliestDay));
}

/** Events added lately that the member hasn't opened. If it can't tell, nothing is marked. */
export async function getNewEventIds(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Set<string>> {
  const { data, error } = await supabase.rpc("new_events").returns<string[]>();
  if (error) console.error("Could not look for new events", error.code, error.message);
  return new Set((data as string[] | null) ?? []);
}

/** One event as lists show it, for the signed-in member. */
function toSummary(row: Row, me: string | undefined, fresh: Set<string>, earliestDay = ""): EventSummary {
  const startsAt = new Date(row.starts_at);
  const startKey = dayKey(startsAt);
  const mine = row.rsvps.find((r) => r.member_id === me);
  const leads = row.pace_groups.some((g) => g.lead_id === me);
  const sweeps = row.pace_groups.some((g) => g.sweep_id === me);
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    startsAt,
    endsAt: row.ends_at ? new Date(row.ends_at) : null,
    listDay: startKey < earliestDay ? earliestDay : startKey,
    locationType: row.location_type,
    locationName: row.location_name,
    virtualPlatform: row.virtual_platform,
    rideType: row.ride_type,
    social: row.social,
    cafeStop: row.cafe_stop,
    audience: row.audience,
    rideArea: row.ride_area,
    timesTbd: row.times_tbd,
    discipline: row.discipline,
    subdiscipline: row.subdiscipline?.name ?? null,
    wtfnbOnly: row.wtfnb_only,
    canceled: row.canceled_at !== null,
    fromObra: row.source === "obra",
    dateChanged: dateChangedLately(row.date_changed_at),
    movedFrom: row.moved_from ? new Date(row.moved_from) : null,
    repeats: row.series_id ? repeatsText(row.series?.rrule ?? null) : null,
    // Nobody needs pointing to an event that's over.
    isNew: fresh.has(row.id) && new Date(row.ends_at ?? row.starts_at).getTime() > Date.now(),
    camp: row.camp,
    counts: {
      going: row.rsvps.filter((r) => r.response === "going" || r.response === "registered").length,
      maybe: row.rsvps.filter((r) => r.response === "maybe" || r.response === "considering").length,
    },
    my: leads
      ? { kind: "lead" }
      : sweeps
        ? { kind: "sweep" }
        : mine
          ? { kind: "rsvp", ...mine }
          : null,
  };
}

/** What the filters offer: the main disciplines, in order, and "Admins only" for admins. */
export async function getFilterChoices(): Promise<{ disciplines: string[]; admin: boolean }> {
  await io();
  const supabase = await createClient();
  const [{ data, error }, admin] = await Promise.all([
    supabase.from("disciplines").select("name").is("parent_id", null).order("sort").order("name"),
    isAdmin(),
  ]);
  if (error) throw new Error(`Could not load disciplines: ${error.message}`);
  return { disciplines: (data ?? []).map((d) => d.name as string), admin };
}
