import { avatarUrl } from "@/lib/avatar";
import { io } from "next/cache";
import { getCancellations } from "@/lib/cancellations";
import { isLoneGroup } from "@/lib/event-form";
import { dateChangedLately, newPlaceOf, importedFrom, type Audience, type Camp, type CanceledPart, type EventType, type GroupVibe, type Hidden, type ImportSource, type MyStatus, type Response, type RunType, type Vibe } from "@/lib/event-types";
import { addDays, dayKey, distanceName, eventEnd, eventLocked, formatResult, type Units } from "@/lib/format";
import { getSeriesEnds } from "@/lib/events";
import { describeRule, repeatsText, withEnd } from "@/lib/recurrence";
import { getWtfnbIds } from "@/lib/members";
import { organizerLogo, type OrganizerLogo } from "@/lib/organizer-logo";
import type { LeadRole, OfferStatus } from "@/lib/offers";
import { getOverlaps, type Overlap } from "@/lib/overlaps";
import { getComingDates, toSeriesDate, type SeriesDate } from "@/lib/series-reply";
import { praiseByMember, type Praise } from "@/lib/ratings";
import { staffOf, type Staff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

/** Someone on a roster. Removed members show as "Former member". */
export type Person = { id: string; name: string; photo: string | null; /** An admin or event manager. */ staff: Staff | null; isMe: boolean; former?: boolean };

/** `site` names the route service, when it is one we know. */
export type Link = { id: string; label: string; url: string; site: string | null };

export type PaceGroup = {
  id: string;
  /** Null for the only pace group under its distance, as there's no other to tell it from. */
  name: string | null;
  speedMinKph: number | null;
  speedMaxKph: number | null;
  description: string;
  /** On a mixed ride. */
  vibe: GroupVibe | null;
  lead: Person | null;
  sweep: Person | null;
  /** Everyone going in this group, lead and sweep included. */
  riders: Person[];
};

/** The member's own offer to lead or sweep. */
export type MyOffer = { id: string; groupId: string; role: LeadRole; status: OfferStatus; reply: string };

/** A distance (rides) or category (races). */
export type Option = {
  id: string;
  name: string;
  distanceKm: number | null;
  womensSpecific: boolean;
  /** For multi-day races: the day this category runs, as "2027-01-09". */
  day: string | null;
  discipline: string | null;
  links: Link[];
  paceGroups: PaceGroup[];
  /** Rides: going on this distance without a pace group. */
  noPaceGroup: Person[];
  /** Races: racers who picked this category. */
  registered: Person[];
  /** Racing, but not signed up on the race website yet. */
  racersGoing: Person[];
  considering: Person[];
};

export type EventDetail = {
  id: string;
  type: EventType;
  title: string;
  description: string;
  startsAt: Date;
  endsAt: Date | null;
  locationType: "in_person" | "virtual";
  locationName: string | null;
  address: string | null;
  mapUrl: string | null;
  virtualPlatform: string | null;
  joinUrl: string | null;
  organizer: string | null;
  organizerLogo: OrganizerLogo | null;
  /** The organizer's club page on Ride with GPS. */
  clubUrl: string | null;
  /** Team Oregon organizes it, so its pace groups have a lead and sweep. */
  ledByTeam: boolean;
  /** Whether it has leads and sweeps: Team Oregon's own, unless it needs none. */
  hasLeads: boolean;
  /** The signed-in member put it on the calendar. */
  addedByMe: boolean;
  /** Who leads and sweeps a ride without pace groups. */
  wholeRide: { id: string; lead: Person | null; sweep: Person | null } | null;
  discipline: string | null;
  subdiscipline: string | null;
  runType: RunType | null;
  runWorkout: boolean;
  vibe: Vibe | null;
  noDrop: boolean;
  cafeStop: boolean;
  /** Where the café stop is, or null while it's to be decided. */
  cafeName: string | null;
  cafeAddress: string | null;
  audience: Audience | null;
  /** Rides: where it goes, when it leaves ("18:00") and where it ends, if given. */
  rideArea: string | null;
  rolloutTime: string | null;
  /** The day is set, but not the times. */
  timesTbd: boolean;
  endName: string | null;
  endAddress: string | null;
  /** For a recurring event: the pattern in words, and its next other dates. */
  series: { id: string | null; summary: string; next: { id: string; startsAt: Date }[] } | null;
  /** The team camp it's part of. */
  camp: Camp | null;
  /** For a team camp: every day of it, and who is there for only some. */
  campDays: string[];
  /** Other events the member is going to at the same time. Empty once it's over or canceled. */
  overlaps: Overlap[];
  /** The other coming dates of its series, which a reply can also be for. */
  seriesDates: SeriesDate[];
  daysOf: Record<string, string[]>;
  registrationUrl: string | null;
  websiteUrl: string | null;
  wtfnbOnly: boolean;
  canceled: boolean;
  /** How much of a recurring event is off with it, and the next date that's still on. */
  canceledPart: CanceledPart | null;
  canceledNext: { id: string; startsAt: Date } | null;
  /** An admin made its card stand out. */
  featured: boolean;
  /** The race calendar it was imported from. */
  importedFrom: ImportSource | null;
  dateChanged: boolean;
  /** When it was before it moved. */
  movedFrom: Date | null;
  /** Whether its time was still to be decided before that. */
  wasTbd: boolean;
  /** Where it was before its location changed, and whether its route did, both lately. */
  newPlace: { was: string | null } | null;
  newRoute: boolean;
  /** How it repeats, such as "Every Tuesday". */
  repeats: string | null;
  /** Over: replies close, and ratings open (see lib/after-event.ts). */
  ended: boolean;
  /** Over, so admins can change only its words, links, attendees and leads. */
  locked: boolean;
  updatedAt: string;
  /** Once it's over: who had replied but couldn't make it. */
  absent: string[];
  /** Once it's over: who was there without having said they'd come. */
  cameToo: Person[];
  /** Links for the whole event, not one distance. */
  links: Link[];
  options: Option[];
  /** Pace groups that are not under a distance. */
  paceGroups: PaceGroup[];
  /** Going, but no distance or pace group chosen (or none offered). */
  goingOther: Person[];
  maybe: Person[];
  /** Races: racing but no category picked yet. */
  racingNoCategory: { registered: Person[]; racersGoing: Person[]; considering: Person[] };
  volunteers: (Person & { note: string | null })[];
  /** Races, once over: how teammates did, by category, best first. */
  results: { category: string | null; people: (Person & { note: string })[] }[];
  spectators: Person[];
  /** `absent` is how many of those going couldn't make it, once it's over. */
  counts: { going: number; maybe: number; notGoing: number; absent: number };
  my: MyStatus;
  /** Whether the member hid it, and how. */
  hidden: Hidden | null;
  /** My own reply, to fill in the RSVP form. */
  myRsvp: MyRsvp | null;
  /** Whether I have said I identify as WTFNB+ (needed for WTFNB+ only events). */
  myWtfnb: boolean;
  /** The pace groups I lead or sweep, by name. */
  /** `group` is the distance for the only pace group under it, and null for the whole ride. */
  myRoles: { role: "lead" | "sweep"; group: string | null }[];
  myUnits: Units;
  /** Whether I can offer to take an open lead or sweep spot. Admins choose people instead. */
  canVolunteer: boolean;
  myOffers: MyOffer[];
  /** What this event's leads and sweeps have earned titles for, most praised first, by member. */
  praised: Record<string, Praise[]>;
};

export type MyRsvp = {
  response: Response;
  optionId: string | null;
  paceGroupId: string | null;
  racing: boolean;
  volunteering: boolean;
  spectating: boolean;
  volunteerNote: string | null;
  categoryIds: string[];
  /** Team camps: the days I'm there. Null means all of it. */
  campDays: string[] | null;
};

type ResultRow = { member_id: string; option_id: string | null; finished: boolean; place: number | null; seconds: number | null };

type Row = {
  id: string;
  type: EventType;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
  location_type: "in_person" | "virtual";
  location_name: string | null;
  address: string | null;
  map_url: string | null;
  virtual_platform: string | null;
  join_url: string | null;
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
  camp: Camp | null;
  registration_url: string | null;
  wtfnb_only: boolean;
  canceled_at: string | null;
  featured: boolean;
  website_url: string | null;
  created_by: string | null;
  date_changed_at: string | null;
  moved_from: string | null;
  was_tbd: boolean;
  place_changed_at: string | null;
  old_place: string | null;
  old_address: string | null;
  route_changed_at: string | null;
  source: "manual" | "obra" | "wsba";
  organizer: { name: string; is_team: boolean; ridewithgps_url: string | null; logo_path: string | null; logo_dark_path: string | null } | null;
  discipline: { name: string } | null;
  subdiscipline: { name: string } | null;
  event_options: {
    id: string;
    name: string;
    distance_km: number | null;
    womens_specific: boolean;
    event_day: string | null;
    sort: number;
    discipline: { name: string } | null;
  }[];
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
  event_links: { id: string; option_id: string | null; kind: string; label: string; url: string; sort: number }[];
  rsvps: {
    id: string;
    member_id: string;
    response: Response;
    option_id: string | null;
    pace_group_id: string | null;
    racing: boolean;
    volunteering: boolean;
    spectating: boolean;
    volunteer_note: string | null;
    camp_days: string[] | null;
    created_at: string;
    rsvp_categories: { option_id: string }[];
  }[];
};

/** The route service a link goes to: from its address, or how it was saved. */
export function linkSite(url: string, kind: string) {
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {}
  if (/(^|\.)strava\.(com|app\.link)$/.test(host) || kind === "strava") return "Strava";
  if (/(^|\.)ridewithgps\.com$/.test(host) || kind === "ridewithgps") return "Ride with GPS";
  return null;
}

/**
 * One event with everything its page shows: details, distances or
 * categories with their links and pace groups, and who is going.
 * Returns null when there is no such event (or the visitor is not a member).
 */
export async function getEventDetail(id: string): Promise<EventDetail | null> {
  await io();
  // Supabase rejects anything that is not a UUID with an error; treat it as "not found".
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;

  const { data: row, error } = await supabase
    .from("events")
    .select(
      `id, type, title, description, starts_at, ends_at, location_type, location_name, address, map_url,
       virtual_platform, join_url, run_type, run_workout, vibe, no_drop, no_leads, cafe_stop, cafe_name, cafe_address, audience, ride_area, rollout_time, times_tbd, end_name, end_address,
       created_at, created_by, updated_at, series_id, series:event_series (rrule), registration_url, wtfnb_only, canceled_at, featured,
       website_url, date_changed_at, moved_from, was_tbd, place_changed_at, old_place, old_address, route_changed_at, source, camp:camp_id (id, title),
       organizer:organizers (name, is_team, ridewithgps_url, logo_path, logo_dark_path),
       discipline:disciplines!events_discipline_id_fkey (name),
       subdiscipline:disciplines!events_subdiscipline_id_fkey (name),
       event_options (id, name, distance_km, womens_specific, event_day, sort, discipline:disciplines (name)),
       pace_groups (id, option_id, name, speed_min_kph, speed_max_kph, description, lead_id, sweep_id, whole_ride, vibe, sort),
       event_links (id, option_id, kind, label, url, sort),
       rsvps (id, member_id, response, option_id, pace_group_id, racing, volunteering, spectating,
              volunteer_note, camp_days, created_at, rsvp_categories (option_id))`,
    )
    .eq("id", id)
    .maybeSingle<Row>();

  if (error) throw new Error(`Could not load the event: ${error.message}`);
  if (!row) return null;

  const cancellation = (await getCancellations(supabase, [row])).get(row.id);

  // The next few other dates of a recurring event.
  let nextDates: { id: string; startsAt: Date }[] = [];
  let seriesEnd: string | undefined;
  if (row.series_id) {
    seriesEnd = (await getSeriesEnds(supabase)).get(row.series_id);
    const { data: dates } = await supabase
      .from("events")
      .select("id, starts_at")
      .eq("series_id", row.series_id)
      .neq("id", row.id)
      .is("canceled_at", null)
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(3);
    nextDates = (dates ?? []).map((d) => ({ id: d.id, startsAt: new Date(d.starts_at) }));
  }

  // Once it's over, the lists leave out whoever couldn't make it after all, and
  // add whoever came without having said so.
  const ended = eventEnd(new Date(row.starts_at), row.ends_at ? new Date(row.ends_at) : null).getTime() < Date.now();
  let absent = new Set<string>();
  let cameToo = new Set<string>();
  if (ended) {
    const [a, c] = await Promise.all([
      supabase.rpc("event_absent", { event: row.id }).returns<string[]>(),
      supabase.rpc("event_came_too", { event: row.id }).returns<string[]>(),
    ]);
    const failed = a.error ?? c.error;
    if (failed) throw new Error(`Could not load who made it: ${failed.message}`);
    absent = new Set(a.data as string[]);
    cameToo = new Set(c.data as string[]);
  }

  let raceResults: ResultRow[] = [];
  if (ended && row.type === "race") {
    const { data, error: resultsError } = await supabase
      .from("race_results")
      .select("member_id, option_id, finished, place, seconds")
      .eq("event_id", row.id)
      .returns<ResultRow[]>();
    if (resultsError) throw new Error(`Could not load the results: ${resultsError.message}`);
    raceResults = data;
  }

  // Names for everyone on the page, plus my own distance unit.
  const memberIds = new Set<string>([...row.rsvps.map((r) => r.member_id), ...cameToo, ...raceResults.map((r) => r.member_id)]);
  for (const g of row.pace_groups) {
    if (g.lead_id) memberIds.add(g.lead_id);
    if (g.sweep_id) memberIds.add(g.sweep_id);
  }
  if (me) memberIds.add(me);
  const spotIds = row.pace_groups.map((g) => g.id);
  const leadIds = [...new Set(row.pace_groups.flatMap((g) => [g.lead_id, g.sweep_id]).filter((x) => x !== null))];
  const [{ data: members, error: membersError }, wtfnb, offers, titles] = await Promise.all([
    supabase.from("members").select("id, full_name, units, role, removed_at, avatar_path").in("id", [...memberIds]),
    getWtfnbIds(supabase),
    supabase
      .from("lead_offers")
      .select("id, pace_group_id, role, status, reply")
      .eq("member_id", me ?? "")
      .in("pace_group_id", spotIds)
      .returns<{ id: string; pace_group_id: string; role: LeadRole; status: OfferStatus; reply: string }[]>(),
    praiseByMember(supabase, leadIds),
  ]);
  if (offers.error) throw new Error(`Could not load your offers to lead: ${offers.error.message}`);
  if (membersError) throw new Error(`Could not load member names: ${membersError.message}`);

  const byId = new Map((members ?? []).map((m) => [m.id as string, m]));
  const person = (memberId: string): Person => {
    const m = byId.get(memberId);
    if (!m || m.removed_at) return { id: memberId, name: "Former member", photo: null, staff: null, isMe: false, former: true };
    return { id: memberId, name: m.full_name || "Member", photo: avatarUrl(m.avatar_path), staff: staffOf(m.role), isMe: memberId === me };
  };
  const byName = (a: Person, b: Person) => Number(b.isMe) - Number(a.isMe) || a.name.localeCompare(b.name);
  const people = (rsvps: Row["rsvps"]) => rsvps.map((r) => person(r.member_id)).sort(byName);
  const links = (optionId: string | null) =>
    row.event_links
      .filter((l) => l.option_id === optionId)
      .sort((a, b) => a.sort - b.sort)
      .map((l) => {
        const site = linkSite(l.url, l.kind);
        return { id: l.id, url: l.url, label: l.label || (site ? "Route" : "Link"), site };
      });

  const isRace = row.type === "race";
  const replies = row.rsvps.filter((r) => !absent.has(r.member_id) && !cameToo.has(r.member_id));
  const isGoing = (r: Row["rsvps"][number]) => r.response === "going" || r.response === "registered";
  const goingRiders = isRace ? [] : replies.filter(isGoing);

  const myUnits = (byId.get(me ?? "")?.units as Units | undefined) ?? "mph";
  const wholeRide = row.pace_groups.find((g) => g.whole_ride);
  const groups = row.pace_groups.filter((g) => !g.whole_ride).sort((a, b) => a.sort - b.sort);
  const groupIds = new Set(groups.map((g) => g.id));
  const groupOption = new Map(groups.map((g) => [g.id, g.option_id]));
  const groupDistances = groups.map((g) => g.option_id);
  const isLone = (g: Row["pace_groups"][number]) => isLoneGroup(g.option_id, groupDistances, row.event_options.length);
  // With only one distance, everyone is on it, and the same goes for its pace groups.
  const onlyOption = !isRace && row.event_options.length === 1 ? row.event_options[0].id : null;
  const groupOf = (r: Row["rsvps"][number]) =>
    r.pace_group_id && groupIds.has(r.pace_group_id)
      ? r.pace_group_id
      : (groups.find((g) => isLone(g) && g.option_id === (r.option_id ?? onlyOption))?.id ?? null);

  const paceGroup = (g: Row["pace_groups"][number]): PaceGroup => ({
    id: g.id,
    name: isLone(g) ? null : g.name,
    speedMinKph: g.speed_min_kph,
    speedMaxKph: g.speed_max_kph,
    description: g.description,
    vibe: row.vibe === "mixed" ? g.vibe : null,
    lead: g.lead_id ? person(g.lead_id) : null,
    sweep: g.sweep_id ? person(g.sweep_id) : null,
    riders: people(goingRiders.filter((r) => groupOf(r) === g.id)),
  });

  // A rider's distance comes from their pace group when they picked one.
  const optionOf = (r: Row["rsvps"][number]) =>
    (r.pace_group_id && groupIds.has(r.pace_group_id) ? groupOption.get(r.pace_group_id) : null) ??
    r.option_id ??
    onlyOption;
  const racers = replies.filter((r) => r.racing);
  const racerHasCategory = (r: Row["rsvps"][number]) => r.rsvp_categories.length > 0;

  const options = [...row.event_options]
    .sort((a, b) => (a.event_day ?? "").localeCompare(b.event_day ?? "") || a.sort - b.sort)
    .map(
      (o): Option => ({
        id: o.id,
        name: o.name,
        distanceKm: o.distance_km,
        womensSpecific: o.womens_specific,
        day: o.event_day,
        discipline: o.discipline?.name ?? null,
        links: links(o.id),
        paceGroups: groups.filter((g) => g.option_id === o.id).map(paceGroup),
        noPaceGroup: people(
          goingRiders.filter((r) => optionOf(r) === o.id && !groupOf(r)),
        ),
        registered: people(
          racers.filter((r) => r.response === "registered" && r.rsvp_categories.some((c) => c.option_id === o.id)),
        ),
        racersGoing: people(
          racers.filter((r) => r.response === "going" && r.rsvp_categories.some((c) => c.option_id === o.id)),
        ),
        considering: people(
          racers.filter((r) => r.response === "considering" && r.rsvp_categories.some((c) => c.option_id === o.id)),
        ),
      }),
    );
  const optionIds = new Set(options.map((o) => o.id));

  // Places first, then those who finished without giving one, then DNFs.
  const rank = (r: ResultRow) => (r.finished ? (r.place ?? 1000) : 1001);
  const results = [...options, null]
    .map((o) => ({
      category: o?.name ?? null,
      people: raceResults
        .filter((r) => r.option_id === (o?.id ?? null))
        .sort((a, b) => rank(a) - rank(b) || (a.seconds ?? Infinity) - (b.seconds ?? Infinity) || 0)
        .map((r) => ({ ...person(r.member_id), note: formatResult(r) })),
    }))
    .filter((c) => c.people.length > 0);

  // A team camp's days. If it moved since someone replied, days it no longer covers are left out.
  const campDays: string[] = [];
  if (row.type === "camp") {
    const last = dayKey(new Date(row.ends_at ?? row.starts_at));
    for (let d = dayKey(new Date(row.starts_at)); d <= last && campDays.length < 31; d = addDays(d, 1)) campDays.push(d);
  }
  const daysOf: Record<string, string[]> = {};
  for (const r of row.rsvps) {
    const days = r.camp_days?.filter((d) => campDays.includes(d)) ?? [];
    if (days.length > 0) daysOf[r.member_id] = days;
  }

  // For replying: what clashes, and the other dates the reply could be for.
  const replying = me && !ended && !row.canceled_at;
  const [hiddenRow, overlapsWith, comingDates] = await Promise.all([
    supabase.rpc("my_hidden_events").eq("event_id", row.id).maybeSingle<{ how: Hidden }>(),
    replying ? getOverlaps(supabase, me, new Date()) : null,
    replying && row.series_id ? getComingDates(supabase, me, row.series_id, row.id) : [],
  ]);
  if (hiddenRow.error) console.error("Could not tell if the event is hidden", hiddenRow.error.code, hiddenRow.error.message);

  const mine = row.rsvps.find((r) => r.member_id === me);
  const my: MyStatus = row.pace_groups.some((g) => g.lead_id === me)
    ? { kind: "lead" }
    : row.pace_groups.some((g) => g.sweep_id === me)
      ? { kind: "sweep" }
      : mine
        ? { kind: "rsvp", ...mine }
        : null;

  return {
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description,
    startsAt: new Date(row.starts_at),
    endsAt: row.ends_at ? new Date(row.ends_at) : null,
    locationType: row.location_type,
    locationName: row.location_name,
    address: row.address,
    mapUrl: row.map_url,
    virtualPlatform: row.virtual_platform,
    joinUrl: row.join_url,
    organizer: row.organizer?.name ?? null,
    organizerLogo: organizerLogo(row.organizer),
    clubUrl: row.organizer?.ridewithgps_url ?? null,
    ledByTeam: row.organizer?.is_team ?? false,
    hasLeads: (row.organizer?.is_team ?? false) && !row.no_leads,
    addedByMe: row.created_by !== null && row.created_by === me,
    wholeRide: wholeRide
      ? {
          id: wholeRide.id,
          lead: wholeRide.lead_id ? person(wholeRide.lead_id) : null,
          sweep: wholeRide.sweep_id ? person(wholeRide.sweep_id) : null,
        }
      : null,
    discipline: row.discipline?.name ?? null,
    subdiscipline: row.subdiscipline?.name ?? null,
    runType: row.run_type,
    runWorkout: row.run_workout,
    vibe: row.vibe,
    noDrop: row.no_drop,
    cafeStop: row.cafe_stop,
    cafeName: row.cafe_name,
    cafeAddress: row.cafe_address,
    audience: row.audience,
    rideArea: row.ride_area,
    rolloutTime: row.rollout_time?.slice(0, 5) ?? null,
    timesTbd: row.times_tbd,
    endName: row.end_name,
    endAddress: row.end_address,
    series: row.series_id ? { id: row.series_id, summary: withEnd(describeRule(row.series?.rrule ?? null), seriesEnd), next: nextDates } : null,
    camp: row.camp,
    campDays,
    overlaps: overlapsWith?.({ ...row, camp_id: row.camp?.id ?? null }) ?? [],
    seriesDates: comingDates
      .filter((d) => !d.wtfnb_only || wtfnb.has(me ?? ""))
      .map((d) => toSeriesDate(d, me ?? "", overlapsWith?.({ ...d, camp_id: null }) ?? [])),
    daysOf,
    registrationUrl: row.registration_url,
    websiteUrl: row.website_url,
    wtfnbOnly: row.wtfnb_only,
    canceled: row.canceled_at !== null,
    canceledPart: cancellation?.part ?? null,
    canceledNext: cancellation?.next ?? null,
    featured: row.featured,
    importedFrom: importedFrom(row.source),
    dateChanged: dateChangedLately(row.date_changed_at),
    movedFrom: row.moved_from ? new Date(row.moved_from) : null,
    wasTbd: row.was_tbd,
    newPlace: ended ? null : newPlaceOf(row),
    newRoute: !ended && dateChangedLately(row.route_changed_at),
    repeats: row.series_id ? withEnd(repeatsText(row.series?.rrule ?? null), seriesEnd) : null,
    ended,
    updatedAt: row.updated_at,
    locked: eventLocked(new Date(row.starts_at), row.ends_at ? new Date(row.ends_at) : null, new Date(row.created_at)),
    absent: [...absent],
    cameToo: [...cameToo].map(person).sort(byName),
    links: links(null),
    options,
    paceGroups: groups.filter((g) => !g.option_id || !optionIds.has(g.option_id)).map(paceGroup),
    goingOther: people(
      goingRiders.filter((r) => {
        const option = optionOf(r);
        return !groupOf(r) && !(option && optionIds.has(option));
      }),
    ),
    maybe: people(replies.filter((r) => r.response === "maybe" || (!isRace && r.response === "considering"))),
    racingNoCategory: {
      registered: people(racers.filter((r) => r.response === "registered" && !racerHasCategory(r))),
      racersGoing: people(racers.filter((r) => r.response === "going" && !racerHasCategory(r))),
      considering: people(racers.filter((r) => r.response === "considering" && !racerHasCategory(r))),
    },
    volunteers: replies
      .filter((r) => r.volunteering)
      .map((r) => ({ ...person(r.member_id), note: r.volunteer_note }))
      .sort(byName),
    spectators: people(replies.filter((r) => r.spectating)),
    results,
    counts: {
      going: row.rsvps.filter(isGoing).length,
      maybe: row.rsvps.filter((r) => r.response === "maybe" || r.response === "considering").length,
      notGoing: row.rsvps.filter((r) => r.response === "not_going").length,
      absent: row.rsvps.filter((r) => isGoing(r) && absent.has(r.member_id)).length,
    },
    my,
    hidden: hiddenRow.data?.how ?? null,
    myRsvp: mine
      ? {
          response: mine.response,
          optionId: mine.option_id,
          paceGroupId: mine.pace_group_id,
          racing: mine.racing,
          volunteering: mine.volunteering,
          spectating: mine.spectating,
          volunteerNote: mine.volunteer_note,
          categoryIds: mine.rsvp_categories.map((c) => c.option_id),
          campDays: daysOf[mine.member_id] ?? null,
        }
      : null,
    myWtfnb: wtfnb.has(me ?? ""),
    myRoles: [...groups, ...(wholeRide ? [wholeRide] : [])].flatMap((g) => {
      const option = options.length > 1 && options.find((o) => o.id === g.option_id);
      const distance = option ? distanceName(option.name, option.distanceKm, myUnits) : null;
      const group = g.whole_ride ? null : isLone(g) ? distance : g.name;
      return [
        ...(g.lead_id === me ? [{ role: "lead" as const, group }] : []),
        ...(g.sweep_id === me ? [{ role: "sweep" as const, group }] : []),
      ];
    }),
    canVolunteer:
      (row.organizer?.is_team ?? false) &&
      !row.no_leads &&
      row.canceled_at === null &&
      new Date(row.starts_at) > new Date() &&
      (!row.wtfnb_only || wtfnb.has(me ?? "")) &&
      // Admins and event managers choose leads themselves.
      !["admin", "event_manager"].includes(byId.get(me ?? "")?.role ?? ""),
    myOffers: offers.data.map((o) => ({ id: o.id, groupId: o.pace_group_id, role: o.role, status: o.status, reply: o.reply })),
    praised: titles,
    myUnits,
  };
}
