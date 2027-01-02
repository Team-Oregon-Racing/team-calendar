import { io } from "next/cache";
import { cache } from "react";
import { getMyBasics, getMyRole } from "@/lib/admin-events";
import { addDays, addMonths, dayKey, eventEnd, formatDistance, formatResult, isDistanceName, startOfDay, type Units } from "@/lib/format";
import { CAFE_STOP, NO_DROP, TRACK_WORKOUT, dateChangedLately, newPlaceOf, eventTypeLabels, importedFrom, runTypeLabels, type RunType, vibeLabels, type Audience, type Camp, isRideOrRun, type EventSummary, type EventType, type Hidden, type Highlight, type Response, type Vibe } from "@/lib/event-types";
import { getCancellations, type Cancellation } from "@/lib/cancellations";
import { getWtfnbIds } from "@/lib/members";
import { RATING_DAYS } from "@/lib/ratings";
import { matchesSearch } from "@/lib/search";
import { endWorthSaying, repeatsText, withEnd } from "@/lib/recurrence";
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
  run_type: RunType | null;
  run_workout: boolean;
  vibe: Vibe | null;
  no_drop: boolean;
  no_leads: boolean;
  cafe_stop: boolean;
  audience: Audience | null;
  ride_area: string | null;
  times_tbd: boolean;
  wtfnb_only: boolean;
  canceled_at: string | null;
  date_changed_at: string | null;
  moved_from: string | null;
  was_tbd: boolean;
  place_changed_at: string | null;
  old_place: string | null;
  old_address: string | null;
  route_changed_at: string | null;
  series_id: string | null;
  series: { rrule: string | null } | null;
  source: "manual" | "obra" | "wsba";
  featured: boolean;
  organizer: { is_team: boolean; name: string } | null;
  discipline: { id: string; name: string } | null;
  subdiscipline: { name: string } | null;
  camp: Camp | null;
  rsvps: { member_id: string; response: Response; racing: boolean; volunteering: boolean; spectating: boolean }[];
  pace_groups: {
    name: string;
    sort: number;
    lead_id: string | null;
    sweep_id: string | null;
    option: { id: string; name: string; distance_km: number | null; sort: number } | null;
  }[];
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

/** The month asked for in the address, such as "2027-01", or this month. */
export function pickMonth(asked: unknown, todayKey: string) {
  return typeof asked === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : todayKey.slice(0, 7);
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
  const month = pickMonth(asked, todayKey);
  const first = `${month}-01`;
  const monthStart = startOfDay(first);
  const events = await loadEvents(monthStart, startOfDay(`${addMonths(month, 1)}-01`), monthStart, first);
  return { month, events, todayKey };
}

/** The months with events marked "New", soonest first, so the calendar can point to them. */
export async function getNewMonths(): Promise<string[]> {
  await io();
  const supabase = await createClient();
  const [fresh, hidden, { data, error }] = await Promise.all([
    getNewEventIds(),
    getHiddenIds(),
    supabase.from("events").select("id, starts_at").gte("starts_at", new Date().toISOString())
      // A little over the 14 days new events are looked for.
      .gte("created_at", new Date(Date.now() - 15 * 86_400_000).toISOString())
      .order("starts_at")
      .returns<{ id: string; starts_at: string }[]>(),
  ]);
  if (error) console.error("Could not look for months with new events", error.code, error.message);
  const months = (data ?? []).filter((e) => fresh.has(e.id) && !hidden.has(e.id)).map((e) => dayKey(new Date(e.starts_at)).slice(0, 7));
  return [...new Set(months)];
}

/** How far a search looks: ahead, past next season's races, and back on the calendar. */
const SEARCH_AHEAD_DAYS = 400;
const SEARCH_BACK_DAYS = 365;

/** What a search found: what's coming up, soonest first, and what's over, latest first. */
export type SearchResults = { coming: EventSummary[]; past: EventSummary[]; todayKey: string };

/** Events matching a search, however far ahead they are. The calendar's looks back too. */
export async function searchEvents(q: string, lookBack: boolean): Promise<SearchResults> {
  await io();
  const todayKey = dayKey(new Date());
  const today = startOfDay(todayKey);
  const found = (row: Row) => matchesSearch(q, searchText(row));
  const [coming, before] = await Promise.all([
    loadEvents(today, startOfDay(addDays(todayKey, SEARCH_AHEAD_DAYS + 1)), new Date(), todayKey, found),
    lookBack ? loadEvents(startOfDay(addDays(todayKey, -SEARCH_BACK_DAYS)), today, today, "", found) : [],
  ]);
  // One still going is already in the first list.
  const listed = new Set(coming.map((e) => e.id));
  return { coming, past: before.filter((e) => !listed.has(e.id)).reverse(), todayKey };
}

const dayWordsFormat = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", weekday: "long", month: "long", day: "numeric" });

/** What a search looks in: what an event's card says, who organizes it, and its day. */
function searchText(row: Row) {
  return [
    row.title,
    row.location_name,
    row.ride_area,
    row.virtual_platform,
    row.organizer?.name,
    row.discipline?.name,
    row.subdiscipline?.name,
    row.camp?.title,
    eventTypeLabels[row.type],
    // So "trail run" finds it.
    row.run_type && `${runTypeLabels[row.run_type]} run`,
    row.run_workout && TRACK_WORKOUT,
    row.vibe && vibeLabels[row.vibe],
    row.no_drop && NO_DROP,
    // People look for "coffee" as much as "café".
    row.cafe_stop && `${CAFE_STOP} coffee`,
    row.wtfnb_only && "WTFNB+",
    row.location_type === "virtual" && "Virtual",
    importedFrom(row.source),
    dayWordsFormat.format(new Date(row.starts_at)),
  ]
    .filter(Boolean)
    .join(" ");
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
  const events = all.filter((e) => isMine(e) && !e.ended);
  return { events, todayKey };
}

const isMine = (e: EventSummary) => e.my !== null && !(e.my.kind === "rsvp" && e.my.response === "not_going");

/** How far back "Past" goes. */
const PAST_DAYS = 730;

/**
 * Past events the signed-in member said they'd go to, led, rated or wrote a
 * note about, latest first.
 */
export async function getMyPastEvents(): Promise<{ events: EventSummary[]; todayKey: string }> {
  await io();
  const now = new Date();
  const todayKey = dayKey(now);
  const all = await loadEvents(startOfDay(addDays(todayKey, -PAST_DAYS)), now, now, "");
  return { events: all.filter((e) => e.past !== null).reverse(), todayKey };
}

/**
 * Adds what the member said about the events that are over, so every list says
 * the same about them: whether they were there, their result and their rating.
 */
async function withPast(supabase: Awaited<ReturnType<typeof createClient>>, me: string, events: EventSummary[]): Promise<EventSummary[]> {
  const over = (e: EventSummary) => e.ended && !e.canceled;
  if (!events.some(over)) return events;
  const [attendance, ratings, notes, results, wtfnb] = await Promise.all([
    // Admins can read everyone's attendance, and everyone can read results, so ask for the member's own.
    supabase.from("attendance").select("event_id, attended, added_by").eq("member_id", me).returns<{ event_id: string; attended: boolean; added_by: string | null }[]>(),
    supabase.from("event_ratings").select("event_id, stars").returns<{ event_id: string; stars: number | null }[]>(),
    supabase.from("event_notes").select("event_id").returns<{ event_id: string }[]>(),
    supabase
      .from("race_results")
      .select("event_id, finished, place, seconds")
      .eq("member_id", me)
      .order("place")
      .returns<{ event_id: string; finished: boolean; place: number | null; seconds: number | null }[]>(),
    getWtfnbIds(supabase),
  ]);
  for (const r of [attendance, ratings, notes, results]) {
    if (r.error) throw new Error(`Could not load your past events: ${r.error.message}`);
  }
  const attended = new Map((attendance.data ?? []).map((a) => [a.event_id, a.attended]));
  const confirmed = new Set((attendance.data ?? []).filter((a) => a.added_by === null).map((a) => a.event_id));
  const stars = new Map((ratings.data ?? []).map((r) => [r.event_id, r.stars]));
  const noted = new Set((notes.data ?? []).map((n) => n.event_id));
  return events.map((e) => {
    if (!over(e) || !(isMine(e) || attended.get(e.id) || noted.has(e.id))) return e;
    const closesAt = new Date(eventEnd(e.startsAt, e.endsAt).getTime() + RATING_DAYS * 86_400_000);
    return {
      ...e,
      past: {
        attended: attended.get(e.id) ?? null,
        confirmed: confirmed.has(e.id),
        result: (results.data ?? []).filter((r) => r.event_id === e.id).map(formatResult).join(", ") || null,
        stars: stars.get(e.id) ?? null,
        hasNote: noted.has(e.id),
        canRate: Date.now() < closesAt.getTime() && (!e.wtfnbOnly || wtfnb.has(me)),
        closesAt,
      },
    };
  });
}

const COLUMNS = `id, type, title, starts_at, ends_at, location_type, location_name, virtual_platform,
  run_type, run_workout, vibe, no_drop, no_leads, cafe_stop, audience, ride_area, times_tbd, wtfnb_only, canceled_at, date_changed_at, moved_from, was_tbd, place_changed_at, old_place, old_address, route_changed_at, source, featured,
  organizer:organizers (is_team, name),
  series_id, series:event_series (rrule),
  discipline:disciplines!events_discipline_id_fkey (id, name),
  subdiscipline:disciplines!events_subdiscipline_id_fkey (name),
  camp:camp_id (id, title),
  rsvps (member_id, response, racing, volunteering, spectating),
  pace_groups (name, sort, lead_id, sweep_id, option:event_options (id, name, distance_km, sort))`;

/** An event's name, or null when it's gone. */
export async function getEventTitle(id: string): Promise<string | null> {
  await io();
  const supabase = await createClient();
  const { data } = await supabase.from("events").select("title").eq("id", id).maybeSingle<{ title: string }>();
  return data?.title ?? null;
}

/** Everything on a team camp's schedule, in order. */
export async function getCampSchedule(campId: string): Promise<{ events: EventSummary[]; todayKey: string }> {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const [{ data, error }, marks] = await Promise.all([
    supabase.from("events").select(COLUMNS).eq("camp_id", campId).order("starts_at").returns<Row[]>(),
    getMarks(supabase),
  ]);
  if (error) throw new Error(`Could not load the camp's schedule: ${error.message}`);
  const cancellations = await getCancellations(supabase, data ?? []);
  const me = auth?.claims?.sub;
  const events = (data ?? []).map((row) => toSummary(row, me, marks, cancellations));
  return { events: await withPast(supabase, me ?? "", events), todayKey: dayKey(new Date()) };
}

/**
 * Events starting in [from, until), plus earlier ones still going at
 * `ongoingAt`. An earlier one is listed under `earliestDay`. `only` picks some of them.
 */
async function loadEvents(from: Date, until: Date, ongoingAt: Date, earliestDay: string, only: (row: Row) => boolean = () => true): Promise<EventSummary[]> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;

  const [{ data, error }, marks] = await Promise.all([
    supabase
    .from("events")
    .select(COLUMNS)
    .or(`starts_at.gte."${from.toISOString()}",ends_at.gte."${ongoingAt.toISOString()}"`)
    .lt("starts_at", until.toISOString())
    .order("starts_at")
    .returns<Row[]>(),
    getMarks(supabase),
  ]);

  if (error) throw new Error(`Could not load events: ${error.message}`);

  const rows = (data ?? []).filter(only);
  const cancellations = await getCancellations(supabase, rows);
  return withPast(supabase, me ?? "", rows.map((row) => toSummary(row, me, marks, cancellations, earliestDay)));
}

/** Events added since the member's last session that they haven't opened. If it can't tell, nothing is marked. */
export const getNewEventIds = cache(async (): Promise<Set<string>> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("new_events").returns<string[]>();
  if (error) console.error("Could not look for new events", error.code, error.message);
  return new Set((data as string[] | null) ?? []);
});

/** Events the member chose to hide. If it can't tell, everything shows. */
const getHiddenIds = cache(async (): Promise<Map<string, Hidden>> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_hidden_events").returns<{ event_id: string; how: Hidden }[]>();
  if (error) console.error("Could not look for hidden events", error.code, error.message);
  return new Map(((data as { event_id: string; how: Hidden }[] | null) ?? []).map((h) => [h.event_id, h.how]));
});

/** The events most people are going to. If it can't tell, nothing is marked. */
async function getPopularIds(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Set<string>> {
  const { data, error } = await supabase.rpc("popular_events").returns<string[]>();
  if (error) console.error("Could not look for popular events", error.code, error.message);
  return new Set((data as string[] | null) ?? []);
}

/** The member's own units, for distances in lists. */
async function getUnits(): Promise<Units> {
  return (await getMyBasics())?.units ?? "mph";
}

/**
 * Which pace groups need a lead, when others have one: someone who leads one
 * group would otherwise read "Needs a lead" as a mistake. Says the distance
 * too when there are several.
 */
function leadlessGroups(row: Row, units: Units): string[] {
  if (!row.pace_groups.some((g) => g.lead_id !== null)) return [];
  const many = new Set(row.pace_groups.map((g) => g.option?.id)).size > 1;
  return row.pace_groups
    .filter((g) => g.lead_id === null)
    .sort((a, b) => (a.option?.sort ?? 0) - (b.option?.sort ?? 0) || a.sort - b.sort)
    .map(({ name, option }) => {
      if (!many || !option) return name;
      const distance = isDistanceName(option.name, option.distance_km) ? formatDistance(option.distance_km!, units) : option.name;
      const lone = row.pace_groups.filter((g) => g.option?.id === option.id).length === 1;
      return lone ? distance : `${name} (${distance})`;
    });
}

/**
 * The last date of each recurring event that has a clear end, by series. It's
 * the last one still on, since dates may have been canceled or deleted after it was set up.
 */
export async function getSeriesEnds(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Map<string, string>> {
  const { data, error } = await supabase
    .from("event_series")
    .select("id, start_date, dates:events!events_series_id_fkey (starts_at)")
    .is("dates.canceled_at", null)
    .order("starts_at", { referencedTable: "dates", ascending: false })
    .limit(1, { referencedTable: "dates" })
    // Newest first, so older seasons are what's left out if there are ever very many.
    .order("start_date", { ascending: false })
    .returns<{ id: string; start_date: string; dates: { starts_at: string }[] }[]>();
  if (error) console.error("Could not look up when recurring events end", error.code, error.message);
  const ends = new Map<string, string>();
  for (const { id, start_date, dates } of data ?? []) {
    const end = endWorthSaying(start_date, dates[0] && dayKey(new Date(dates[0].starts_at)));
    if (end) ends.set(id, end);
  }
  return ends;
}

type Marks = {
  fresh: Set<string>;
  hidden: Map<string, Hidden>;
  popular: Set<string>;
  units: Units;
  seriesEnds: Map<string, string>;
};

/** What lists mark on events, looked up once for all of them. */
async function getMarks(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Marks> {
  const [fresh, hidden, popular, units, seriesEnds] = await Promise.all([
    getNewEventIds(),
    getHiddenIds(),
    getPopularIds(supabase),
    getUnits(),
    getSeriesEnds(supabase),
  ]);
  return { fresh, hidden, popular, units, seriesEnds };
}

/** How soon a Team Oregon ride or run without a lead says so to everyone. */
const NEEDS_LEAD_SOON = 7 * 86_400_000;

/** Why it's worth noticing, most important first. */
function highlightsOf(row: Row, popular: Set<string>): Highlight[] {
  const until = new Date(row.starts_at).getTime() - Date.now();
  if (row.canceled_at || until < 0) return [];
  const needsLead =
    isRideOrRun(row.type) && Boolean(row.organizer?.is_team) && until < NEEDS_LEAD_SOON && !row.no_leads && row.pace_groups.some((g) => g.lead_id === null);
  return [row.featured && "featured", needsLead && "needs_lead", popular.has(row.id) && "popular"].filter((h) => h !== false) as Highlight[];
}

/** One event as lists show it, for the signed-in member. */
function toSummary(row: Row, me: string | undefined, { fresh, hidden, popular, units, seriesEnds }: Marks, cancellations: Map<string, Cancellation>, earliestDay = ""): EventSummary {
  const startsAt = new Date(row.starts_at);
  const startKey = dayKey(startsAt);
  const mine = row.rsvps.find((r) => r.member_id === me);
  const leads = row.pace_groups.some((g) => g.lead_id === me);
  const sweeps = row.pace_groups.some((g) => g.sweep_id === me);
  const ended = eventEnd(startsAt, row.ends_at ? new Date(row.ends_at) : null).getTime() < Date.now();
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
    vibe: row.vibe,
    noDrop: row.no_drop,
    cafeStop: row.cafe_stop,
    audience: row.audience,
    rideArea: row.ride_area,
    timesTbd: row.times_tbd,
    discipline: row.discipline,
    subdiscipline: row.subdiscipline?.name ?? null,
    runType: row.run_type,
    runWorkout: row.run_workout,
    wtfnbOnly: row.wtfnb_only,
    canceled: row.canceled_at !== null,
    canceledPart: cancellations.get(row.id)?.part ?? null,
    ours: row.organizer?.is_team ?? false,
    importedFrom: importedFrom(row.source),
    dateChanged: dateChangedLately(row.date_changed_at),
    movedFrom: row.moved_from ? new Date(row.moved_from) : null,
    wasTbd: row.was_tbd,
    newPlace: ended ? null : newPlaceOf(row),
    newRoute: !ended && dateChangedLately(row.route_changed_at),
    repeats: row.series_id ? withEnd(repeatsText(row.series?.rrule ?? null), seriesEnds.get(row.series_id)) : null,
    // Nobody needs pointing to an event that's over.
    isNew: fresh.has(row.id) && !ended,
    hidden: hidden.get(row.id) ?? null,
    highlights: highlightsOf(row, popular),
    leadlessGroups: leadlessGroups(row, units),
    ended,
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
    past: null,
  };
}

/** What the filters need to know. */
export type FilterChoices = {
  disciplines: string[];
  /** Whether to offer "Admin only". */
  admin: boolean;
  /** Whether they can add events from a calendar day: admins and event managers. */
  canAdd: boolean;
  /** Whether the member sees WSBA races, or null when none are coming up. */
  showsWsba: boolean | null;
};

/** What the filters offer: the main disciplines, in order, and "Admin only" for admins. */
export async function getFilterChoices(): Promise<FilterChoices> {
  await io();
  const supabase = await createClient();
  const [{ data, error }, role, wsba, viewer] = await Promise.all([
    supabase.from("disciplines").select("name").is("parent_id", null).order("sort").order("name"),
    getMyRole(),
    supabase.from("events").select("id").eq("source", "wsba").gte("starts_at", new Date().toISOString()).limit(1),
    supabase.from("wsba_viewers").select("member_id").limit(1),
  ]);
  if (error) throw new Error(`Could not load disciplines: ${error.message}`);
  for (const r of [wsba, viewer]) if (r.error) console.error("Could not check for WSBA races", r.error.code, r.error.message);
  return {
    disciplines: (data ?? []).map((d) => d.name as string),
    admin: role === "admin",
    canAdd: role === "admin" || role === "event_manager",
    showsWsba: wsba.data?.length ? !!viewer.data?.length : null };
}
