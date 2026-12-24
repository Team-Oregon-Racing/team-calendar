// Event types, labels and the shape of an event in a list. Safe to use in
// browser code (no database access here; that is in lib/events.ts).

import { dayKey, formatShortDate, formatTime } from "@/lib/format";

export type EventType = "ride" | "race" | "community" | "off_bike" | "camp";
export type RideType = "no_drop" | "spirited";
/** "admins" events are hidden from everyone else by the database. */
export type Audience = "team" | "community" | "admins";
export type Response = "going" | "maybe" | "not_going" | "registered" | "considering";

/** What an event is. In the database, "community" means a skills clinic. */
export const eventTypeLabels: Record<EventType, string> = {
  ride: "🚲\u00a0 Group ride",
  race: "🏁\u00a0 Race",
  community: "🎓\u00a0 Skills clinic",
  off_bike: "👟\u00a0 Off-bike",
  camp: "⛺\u00a0 Team camp",
};

export const rideTypeLabels: Record<RideType, string> = {
  no_drop: "No-drop",
  spirited: "🌶️\u00a0 Spicy",
};

/** On easygoing no-drop rides. Short, as "Group ride" is beside it. */
export const SOCIAL = "Social";

/** On rides that stop at a café, whatever their type. */
export const CAFE_STOP = "☕\u00a0 w/Café stop";

/** "Road · Criterium", but just "Gravel" for a gravel race, since the Race tag says the rest. */
export function disciplineLabel(discipline: string, subdiscipline: string | null) {
  if (!subdiscipline || subdiscipline.toLowerCase() === `${discipline} race`.toLowerCase()) return discipline;
  return `${discipline} · ${subdiscipline}`;
}

/** Who an event is open to. */
export const audienceLabels: Record<Audience, string> = {
  team: "Team Oregon only",
  community: "Open to community",
  admins: "Admins only",
};

/** Races are open to anyone who registers, so they don't say who can come. */
export function hasAudience(type: EventType) {
  return type !== "race";
}

/** Who it's open to, for the tag beside the type. Null for races, or when nobody has said. */
export function audienceLabel(e: { type: EventType; audience: Audience | null }) {
  if (!e.audience || !hasAudience(e.type)) return null;
  return audienceLabels[e.audience];
}

/** What the signed-in member is doing at an event, if anything. */
export type MyStatus =
  | { kind: "lead" }
  | { kind: "sweep" }
  | { kind: "rsvp"; response: Response; racing: boolean; volunteering: boolean; spectating: boolean }
  | null;

/** How long an event says it was rescheduled. */
const DATE_CHANGED_MS = 14 * 24 * 60 * 60 * 1000;
export function dateChangedLately(changedAt: string | null) {
  return changedAt !== null && Date.now() - Date.parse(changedAt) < DATE_CHANGED_MS;
}

/** What changed about a rescheduled event, such as "Rescheduled · was Sat, Jan 9". */
export function rescheduledText({ movedFrom, startsAt }: { movedFrom: Date | null; startsAt: Date }) {
  // Moved before the calendar kept the old date.
  if (!movedFrom) return "Rescheduled";
  if (dayKey(movedFrom) === dayKey(startsAt)) return `New time · was ${formatTime(movedFrom)}`;
  return `Rescheduled · was ${formatShortDate(movedFrom)}`;
}

/** A team camp, as named on the events in its schedule. */
export type Camp = { id: string; title: string };

export type EventSummary = {
  id: string;
  type: EventType;
  title: string;
  startsAt: Date;
  endsAt: Date | null;
  /** The day is set, but not the times. */
  timesTbd: boolean;
  /** Oregon date the event is listed under (today, for one already under way). */
  listDay: string;
  locationType: "in_person" | "virtual";
  locationName: string | null;
  virtualPlatform: string | null;
  rideType: RideType | null;
  social: boolean;
  cafeStop: boolean;
  audience: Audience | null;
  rideArea: string | null;
  discipline: { id: string; name: string } | null;
  subdiscipline: string | null;
  wtfnbOnly: boolean;
  canceled: boolean;
  /** Imported from OBRA's schedule. */
  fromObra: boolean;
  /** It moved to another date or time in the last 14 days, and when it was before. */
  dateChanged: boolean;
  movedFrom: Date | null;
  /** How it repeats, such as "Every Tuesday", or null when it doesn't. */
  repeats: string | null;
  /** Added lately, and the member hasn't opened it yet. */
  isNew: boolean;
  /** The team camp it's part of. */
  camp: Camp | null;
  counts: { going: number; maybe: number };
  my: MyStatus;
};
