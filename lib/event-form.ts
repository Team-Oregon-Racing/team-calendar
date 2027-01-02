// The admin event form's shape, shared by the form (browser) and its save
// action (server). Distances and speeds here are in the form's `units`;
// the save action turns them into kilometres. No database access here.

import type { Audience, EventType, GroupVibe, RunType, Vibe } from "@/lib/event-types";
import type { Units } from "@/lib/format";
import { noRepeat, type Repeat } from "@/lib/recurrence";

export type LinkKind = "strava" | "ridewithgps" | "other";

/** A distance (rides) or category (races). `key` ties pace groups and links to it. */
export type FormOption = {
  key: string;
  id?: string;
  name: string;
  distance: string;
  womensSpecific: boolean;
  eventDay: string;
};

export type FormPaceGroup = {
  key: string;
  id?: string;
  /** The distance it rides, or "" when the ride has no distances. */
  optionKey: string;
  name: string;
  /** For runs these are paces, such as "8:30". `speedMin` is still the slowest. */
  speedMin: string;
  speedMax: string;
  description: string;
  leadId: string;
  sweepId: string;
  /** Not a pace group: holds the lead and sweep of a ride without any. */
  wholeRide: boolean;
  /** Mixed rides: what this group is like. */
  vibe: GroupVibe | "";
};

export type FormLink = {
  key: string;
  id?: string;
  /** The distance it's a route for, or "" for a link about the whole event. */
  optionKey: string;
  kind: LinkKind;
  label: string;
  url: string;
};

/** "__new" in organizerId means the admin is typing a new organizer. */
export const NEW_ORGANIZER = "__new";

/** In subdisciplineId: none of the subtypes fits. Nothing is saved for it. */
export const NO_SUBTYPE = "__none";

/** Where a link about the whole event goes: its page on one of these sites. */
export const EVENT_PAGES = { strava: "Strava event", ridewithgps: "Ride with GPS event" } as const;

/** The subtype a social ride can't have: it's about the company, not the workout. */
export const WORKOUT = "Workout";

export type EventForm = {
  id?: string;
  /** What distances and speeds are typed in. Starts as the admin's own unit. */
  units?: Units;
  type: EventType;
  title: string;
  description: string;
  startDate: string;
  /** "set": the times below, any of which may be empty. Otherwise they are ignored. */
  timing: "set" | "all_day" | "tbd";
  startTime: string;
  endDate: string;
  endTime: string;
  /** Rides: when it leaves. startTime is when it meets; either can be given alone. */
  rolloutTime: string;
  locationType: "in_person" | "virtual";
  /** Rides: where the ride goes. */
  rideArea: string;
  /** The place, or where a ride meets and rolls out. */
  locationName: string;
  address: string;
  mapUrl: string;
  /** Rides: a café stop, and where. The place is needed unless it's to be decided. */
  cafeStop: boolean;
  cafeTbd: boolean;
  cafeName: string;
  cafeAddress: string;
  /** Rides: where it ends, if somewhere else. */
  endName: string;
  endAddress: string;
  virtualPlatform: string;
  joinUrl: string;
  organizerId: string;
  /** Imported from OBRA, which often doesn't say who organizes a race, so it can be left empty. */
  fromObra?: boolean;
  newOrganizer: string;
  disciplineId: string;
  subdisciplineId: string;
  /** Runs: on roads, trails or a track. */
  runType: RunType | "";
  /** Track runs that aren't social: a workout, such as intervals. */
  runWorkout: boolean;
  /** Rides: what it's like, and whether nobody gets left behind. */
  vibe: Vibe | "";
  noDrop: boolean;
  /** Rides and runs: nobody has to lead or sweep it. */
  noLeads: boolean;
  audience: Audience | "";
  registrationUrl: string;
  websiteUrl: string;
  wtfnbOnly: boolean;
  /** The team camp it's part of, or "". */
  campId: string;
  options: FormOption[];
  paceGroups: FormPaceGroup[];
  links: FormLink[];
  /** Set when the admin makes the event repeat. */
  repeat?: Repeat;
  /** Recurring: whether every date has the leads and sweeps chosen here, or each gets its own later. */
  leadsVary?: boolean;
  /** For a date of a recurring event: which dates to change. */
  scope?: "this" | "future";
};

/** What the edit page says about the recurring event this date belongs to. */
export type SeriesInfo = { summary: string; laterDates: number };

/** Lists the form's menus are built from. */
export type FormChoices = {
  units: Units;
  /** False for event managers, who can't make admins only events. */
  admin: boolean;
  /** `isTeam` marks Team Oregon, whose rides have leads and sweeps. */
  organizers: { id: string; name: string; isTeam: boolean }[];
  disciplines: {
    id: string;
    name: string;
    parentId: string | null;
    forRides: boolean;
    forRaces: boolean;
    forCommunity: boolean;
  }[];
  members: { id: string; name: string; wtfnb: boolean; admin: boolean }[];
  /** Team camps an event can be part of. */
  camps: { id: string; title: string; startDate: string }[];
};

/** What the lead and sweep of a ride or run without pace groups are saved under. */
export const wholeName = (type: EventType) => (type === "run" ? "Entire run" : "Entire ride");
/** Also what a lone pace group is saved under, unless its distance can name it. */
export const isWholeName = (name: string) => name === "Entire ride" || name === "Entire run";

/**
 * Whether a pace group is the only one under its distance (or of an event
 * without distances). It needs no name, as there's no other to tell it from.
 * `all` has the distance of every pace group, lone or not.
 */
export const isLoneGroup = (distance: string | null, all: (string | null)[], distances: number) =>
  all.filter((d) => (d || null) === (distance || null)).length === 1 &&
  (distance ? all.every(Boolean) : distances === 0);

/**
 * A ride whose distance was left empty has no distances, so its pace groups and
 * route links are for the whole ride.
 */
export function settleDistances(f: EventForm): EventForm {
  if (f.type !== "ride" && f.type !== "run") return f;
  if (f.options.length === 0 || f.options.some((o) => o.name.trim() || o.distance.trim())) return f;
  return {
    ...f,
    options: [],
    paceGroups: f.paceGroups.map((g) => ({ ...g, optionKey: "" })),
    links: f.links.map((l) => ({ ...l, optionKey: "" })),
  };
}

/** Only track runs can be workouts. Like rides, not social ones. */
export const canBeRunWorkout = (f: Pick<EventForm, "type" | "runType" | "vibe">) =>
  f.type === "run" && f.runType === "track" && f.vibe !== "social";

/** Nothing was filled in, so it isn't saved. */
export const isBlankGroup = (g: FormPaceGroup) =>
  ![g.name, g.speedMin, g.speedMax, g.description].some((v) => v.trim()) && !g.leadId && !g.sweepId;

/**
 * Who already has a spot, and which, such as "leading A group". Each person can
 * have only one on an event, so menus for the other spots don't offer them.
 * `except` is the spot the menu is for.
 */
export function takenSpots(spots: { groupId: string; group: string; role: "lead" | "sweep"; who: string }[], except: { groupId: string; role: "lead" | "sweep" }) {
  return new Map(
    spots
      .filter((s) => s.who && !(s.groupId === except.groupId && s.role === except.role))
      .map((s) => [s.who, `${s.role === "lead" ? "leading" : "sweeping"}${s.group && !isWholeName(s.group) ? ` ${s.group}` : ""}`]),
  );
}

export const VIRTUAL_PLATFORMS = ["Zwift", "Rouvy", "Slack Huddle", "Google Meet"];

export function emptyEventForm(): EventForm {
  return {
    type: "ride",
    title: "",
    description: "",
    startDate: "",
    timing: "set",
    startTime: "",
    endDate: "",
    endTime: "",
    rolloutTime: "",
    rideArea: "",
    locationType: "in_person",
    locationName: "",
    address: "",
    mapUrl: "",
    cafeStop: false,
    cafeTbd: false,
    cafeName: "",
    cafeAddress: "",
    endName: "",
    endAddress: "",
    virtualPlatform: "",
    joinUrl: "",
    organizerId: "",
    newOrganizer: "",
    disciplineId: "",
    subdisciplineId: "",
    runType: "",
    runWorkout: false,
    vibe: "",
    noDrop: false,
    noLeads: false,
    audience: "community",
    registrationUrl: "",
    websiteUrl: "",
    wtfnbOnly: false,
    campId: "",
    options: [],
    paceGroups: [],
    links: [],
  };
}

/**
 * A form from a browser or a stored suggestion, made safe to use: only the
 * fields we know, each of the right kind, and always for a new event.
 */
export function cleanForm(raw: unknown): EventForm {
  const from = record(raw);
  const form = fill(emptyEventForm(), from);
  if (!["ride", "run", "race", "community", "off_bike"].includes(form.type)) form.type = "ride";
  if (!["set", "all_day", "tbd"].includes(form.timing)) form.timing = "set";
  if (!["in_person", "virtual"].includes(form.locationType)) form.locationType = "in_person";
  // Suggestions sent when rides had a type instead of a vibe.
  if (from.rideType === "cafe") form.cafeStop = true;
  if (from.rideType === "no_drop") form.noDrop = true;
  if (!form.vibe) form.vibe = from.social === true ? "social" : from.rideType === "spirited" ? "spicy" : "";
  if (!["social", "spicy", "extra_spicy", "mixed"].includes(form.vibe)) form.vibe = "";
  if (!["road", "trail", "track"].includes(form.runType)) form.runType = "";
  // Members can't suggest admin only events, or put one on a camp's schedule.
  form.campId = "";
  if (form.audience !== "team") form.audience = "community";
  for (const field of ["startDate", "endDate"] as const) if (!isDate(form[field])) form[field] = "";
  form.units = from.units === "km" ? "km" : "mph";
  form.options = rows(from.options, { key: "", name: "", distance: "", womensSpecific: false, eventDay: "" });
  form.paceGroups = rows(from.paceGroups, {
    key: "",
    optionKey: "",
    name: "",
    speedMin: "",
    speedMax: "",
    description: "",
    leadId: "",
    sweepId: "",
    wholeRide: false,
    vibe: "" as FormPaceGroup["vibe"],
  }).map((g) => ({ ...g, vibe: ["social", "spicy", "extra_spicy"].includes(g.vibe) ? g.vibe : "" }));
  form.links = rows(from.links, { key: "", optionKey: "", kind: "other" as LinkKind, label: "", url: "" }).map((l) => ({
    ...l,
    kind: ["strava", "ridewithgps"].includes(l.kind) ? l.kind : "other",
  }));

  const r = record(from.repeat);
  const texts = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 400) : []);
  const number = (v: unknown) => (typeof v === "number" ? v : null);
  if (["weekly", "monthly_date", "monthly_weekday", "custom"].includes(String(r.pattern))) {
    form.repeat = {
      ...noRepeat,
      pattern: r.pattern as Repeat["pattern"],
      interval: number(r.interval) ?? 1,
      weekdays: Array.isArray(r.weekdays) ? r.weekdays.filter((d) => [0, 1, 2, 3, 4, 5, 6].includes(d)) : [],
      nth: number(r.nth),
      weekday: number(r.weekday),
      until: typeof r.until === "string" ? r.until : "",
      skipped: texts(r.skipped),
      extra: texts(r.extra),
    };
    // Dates chosen one by one used to be skipped rather than removed.
    if (form.repeat.pattern === "custom") {
      const { extra, skipped } = form.repeat;
      // They can be filled in in any order, but the event starts on the earliest.
      const dates = [...new Set([form.startDate, ...extra.filter((d) => !skipped.includes(d))])].filter(isDate).sort();
      if (dates.length > 0) form.startDate = dates[0];
      form.repeat = { ...form.repeat, extra: dates.slice(1), skipped: [] };
    }
  }
  form.leadsVary = form.repeat !== undefined && from.leadsVary === true;
  return form;
}

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));
const record = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;

/** `blank` with any text and yes/no values `from` has for the same fields. */
function fill<T extends object>(blank: T, from: Record<string, unknown>): T {
  const known = Object.entries(blank).map(([k, v]) => {
    const given = from[k];
    return [k, !Array.isArray(v) && typeof given === typeof v ? given : v];
  });
  return Object.fromEntries(known) as T;
}

const rows = <T extends object>(list: unknown, blank: T): T[] =>
  Array.isArray(list) ? list.slice(0, 50).map((row) => fill(blank, record(row))) : [];
