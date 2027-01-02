// Event types, labels and the shape of an event in a list. Safe to use in
// browser code (no database access here; that is in lib/events.ts).

import { dayKey, formatShortDate, formatTime } from "@/lib/format";

export type EventType = "ride" | "run" | "race" | "community" | "off_bike" | "camp";
/** How much of a recurring event is canceled: one date, every date still to come, or all of them. */
export type CanceledPart = "date" | "rest" | "series";
export const canceledLabels: Record<CanceledPart, string> = {
  date: "This date is canceled",
  rest: "Rest of the series canceled",
  series: "Whole series canceled",
};

/** What a ride is like. On a "mixed" one, each pace group has its own. */
export type Vibe = "social" | "spicy" | "extra_spicy" | "mixed";
export type GroupVibe = Exclude<Vibe, "mixed">;
/** "admins" events are hidden from everyone else by the database. */
export type Audience = "team" | "community" | "admins";
export type Response = "going" | "maybe" | "not_going" | "registered" | "considering";

/** What an event is. Each has a drawing, and camps a tent (see EventTypeIcon). In the database, "community" means a skills clinic. Forms, filters and reports list them in this order. */
export const eventTypeLabels: Record<EventType, string> = {
  ride: "Group ride",
  race: "Race",
  community: "Skills clinic",
  off_bike: "Off-bike",
  run: "Run",
  camp: "Team camp",
};

/** What a run is on. Rides have disciplines instead. */
export type RunType = "road" | "trail" | "track";
export const runTypeLabels: Record<RunType, string> = { road: "Road", trail: "Trail", track: "Track" };

export const TRACK_WORKOUT = "Track workout";

/** What an event is, for its tag, such as "Race", "Run · Trail" or "Run · Track workout". */
export function kindLabel(type: EventType, runType: RunType | null, runWorkout: boolean) {
  if (type !== "run" || !runType) return eventTypeLabels[type];
  return `${eventTypeLabels.run} · ${runWorkout ? TRACK_WORKOUT : runTypeLabels[runType]}`;
}

/** Rides and runs, which have a vibe, distances, pace groups, and a lead and sweep. */
export const isRideOrRun = (type: EventType) => type === "ride" || type === "run";

/** Short, as "Group ride" is beside them. */
export const vibeLabels: Record<Vibe, string> = {
  social: "Social",
  spicy: "🌶️\u00a0 Spicy",
  extra_spicy: "🌶️🌶️\u00a0 Extra spicy",
  mixed: "Mixed",
};

/** What each one means, for the event form. */
export const vibeHints: Record<Vibe, string> = {
  social: "Easygoing, and more about the company than the workout.",
  spicy: "Intermediate. Expect to work.",
  extra_spicy: "Advanced. Fast and competitive.",
  mixed: "Pace groups with different vibes, who might meet up at a café or at the end.",
};

/** On rides where nobody gets left behind, whatever the vibe. */
export const NO_DROP = "No-drop";

/** On rides that stop at a café, whatever their type. */
export const CAFE_STOP = "Café stop";

/** "Road · Criterium", but just "Gravel" for a gravel race, since the Race tag says the rest. */
export function disciplineLabel(discipline: string, subdiscipline: string | null) {
  if (!subdiscipline || subdiscipline.toLowerCase() === `${discipline} race`.toLowerCase()) return discipline;
  return `${discipline} · ${subdiscipline}`;
}

/** Who an event is open to. */
export const audienceLabels: Record<Audience, string> = {
  team: "Team Oregon only",
  community: "Open to community",
  admins: "Admin only",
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

/** How long an event says it was rescheduled, or has a new location or route. */
const DATE_CHANGED_MS = 14 * 24 * 60 * 60 * 1000;
export function dateChangedLately(changedAt: string | null) {
  return changedAt !== null && Date.now() - Date.parse(changedAt) < DATE_CHANGED_MS;
}

/** What changed about a rescheduled event, such as "Rescheduled · was Sat, Jan 9". */
export function rescheduledText({ movedFrom, startsAt, wasTbd }: { movedFrom: Date | null; startsAt: Date; wasTbd: boolean }) {
  if (wasTbd) return "New time · was TBD";
  // Moved before the calendar kept the old date.
  if (!movedFrom) return "Rescheduled";
  if (dayKey(movedFrom) === dayKey(startsAt)) return `New time · was ${formatTime(movedFrom)}`;
  return `Rescheduled · was ${formatShortDate(movedFrom)}`;
}

/** What `newPlaceOf` needs from the database. */
export type PlaceRow = {
  location_type: string;
  location_name: string | null;
  virtual_platform: string | null;
  place_changed_at: string | null;
  old_place: string | null;
  old_address: string | null;
};

/** Where an event was before its location changed in the last 14 days (`was` is null for TBD), or null when it didn't. */
export function newPlaceOf(row: PlaceRow): { was: string | null } | null {
  if (!dateChangedLately(row.place_changed_at)) return null;
  const now = row.location_type === "virtual" ? row.virtual_platform : row.location_name;
  // The same name at another address: the address says what changed.
  return { was: row.old_place === now ? (row.old_address ?? row.old_place) : row.old_place };
}

export type Change = { kind: "date" | "place" | "route"; text: string };

/** What changed lately about an event, the date first. */
export function changesOf(
  event: Parameters<typeof rescheduledText>[0] & { dateChanged: boolean; newPlace: { was: string | null } | null; newRoute: boolean },
): Change[] {
  const changes: Change[] = [];
  if (event.dateChanged) changes.push({ kind: "date", text: rescheduledText(event) });
  if (event.newPlace) changes.push({ kind: "place", text: `New location · was ${event.newPlace.was ?? "TBD"}` });
  if (event.newRoute) changes.push({ kind: "route", text: "New route" });
  return changes;
}

/** A team camp, as named on the events in its schedule. */
export type Camp = { id: string; title: string };

/** Why an event is worth noticing, most important first. */
export const highlightLabels = { featured: "Featured", needs_lead: "Needs a lead", popular: "Popular" };
export type Highlight = keyof typeof highlightLabels;

/** Why the member doesn't see an event: they hid it, its series, or the camp it's part of. Or it's a WSBA race, and they haven't switched those on. */
export type Hidden = "event" | "series" | "camp" | "wsba";

/** Where races are imported from, and how members see it. */
export type ImportSource = "OBRA" | "WSBA";
export const importedFrom = (source: "manual" | "obra" | "wsba"): ImportSource | null =>
  source === "manual" ? null : source === "obra" ? "OBRA" : "WSBA";

/** What the member said about a past event, for its card. */
export type PastInfo = {
  attended: boolean | null;
  /** They said so themselves, rather than an admin adding them. */
  confirmed: boolean;
  /** How their race went, such as "2nd place in 42:05", with one for each category. */
  result: string | null;
  stars: number | null;
  hasNote: boolean;
  /** Whether they can still confirm and report, and until when. */
  canRate: boolean;
  closesAt: Date;
};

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
  vibe: Vibe | null;
  noDrop: boolean;
  cafeStop: boolean;
  audience: Audience | null;
  rideArea: string | null;
  discipline: { id: string; name: string } | null;
  subdiscipline: string | null;
  /** Runs: on roads, trails or a track, when it says. */
  runType: RunType | null;
  /** Track runs: a workout, such as intervals. */
  runWorkout: boolean;
  wtfnbOnly: boolean;
  canceled: boolean;
  /** How much of a recurring event is off with it, or null when it isn't canceled or doesn't repeat. */
  canceledPart: CanceledPart | null;
  /** Organized by Team Oregon. */
  ours: boolean;
  /** The race calendar it was imported from. */
  importedFrom: ImportSource | null;
  /** It moved to another date or time in the last 14 days, and when it was before. */
  dateChanged: boolean;
  movedFrom: Date | null;
  /** Whether its time was still to be decided before that. */
  wasTbd: boolean;
  /** Its location changed in the last 14 days, and where it was before. */
  newPlace: { was: string | null } | null;
  /** So did its route. */
  newRoute: boolean;
  /** How it repeats, such as "Every Tuesday", or null when it doesn't. */
  repeats: string | null;
  /** Added since the member's last session, and they haven't opened it yet. */
  isNew: boolean;
  /** The member isn't interested, so lists leave it out. */
  hidden: Hidden | null;
  /** Said across the top of its card. None once it's canceled or over. */
  highlights: Highlight[];
  /** The pace groups that need a lead, when another one already has one. */
  leadlessGroups: string[];
  ended: boolean;
  /** The team camp it's part of. */
  camp: Camp | null;
  counts: { going: number; maybe: number };
  my: MyStatus;
  /** Once it's over: what they said about it. Null when they weren't part of it. */
  past: PastInfo | null;
};
