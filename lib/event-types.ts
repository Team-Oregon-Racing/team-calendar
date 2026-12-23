// Event types, labels and the shape of an event in a list. Safe to use in
// browser code (no database access here; that is in lib/events.ts).

export type EventType = "ride" | "race" | "community" | "off_bike";
export type RideType = "no_drop" | "drop" | "spirited" | "cafe";
export type CommunityType = "skills_clinic";
export type Audience = "team" | "community";
export type Response = "going" | "maybe" | "not_going" | "registered" | "considering";

export const eventTypeLabels: Record<EventType, string> = {
  ride: "Group ride",
  race: "Race",
  community: "Community",
  off_bike: "Off-bike",
};

export const rideTypeLabels: Record<RideType, string> = {
  no_drop: "No-drop",
  drop: "Drop",
  spirited: "Spirited",
  cafe: "☕\u00a0 Café",
};

export const communityTypeLabels: Record<CommunityType, string> = {
  skills_clinic: "Skills clinic",
};

/** The kinds an admin picks from. */
export const eventKinds: { label: string; type: EventType; communityType: CommunityType | "" }[] = [
  { label: "Group ride", type: "ride", communityType: "" },
  { label: "Race", type: "race", communityType: "" },
  { label: "Skills clinic", type: "community", communityType: "skills_clinic" },
  { label: "Community event", type: "community", communityType: "" },
  { label: "Off-bike", type: "off_bike", communityType: "" },
];

/** The type tag on cards and event pages, such as "Race" or "Skills clinic". */
export function typeLabel({ type, communityType }: { type: EventType; communityType: CommunityType | null }) {
  return type === "community" && communityType ? communityTypeLabels[communityType] : eventTypeLabels[type];
}

/** Races are open to anyone who registers, and a community event says so in its name. */
export function hasAudience(type: EventType, communityType: CommunityType | "" | null) {
  return type !== "race" && !(type === "community" && !communityType);
}

/** Who it's open to, for the tag beside the type. Null when it goes without saying, or nobody has said. */
export function audienceLabel(e: { type: EventType; communityType: CommunityType | null; audience: Audience | null }) {
  if (!e.audience || !hasAudience(e.type, e.communityType)) return null;
  return e.audience === "team" ? "Team only" : "Open to community";
}

/** What the signed-in member is doing at an event, if anything. */
export type MyStatus =
  | { kind: "lead" }
  | { kind: "sweep" }
  | { kind: "rsvp"; response: Response; racing: boolean; volunteering: boolean; spectating: boolean }
  | null;

/** How long the "Date changed" label stays. */
const DATE_CHANGED_MS = 14 * 24 * 60 * 60 * 1000;
export function dateChangedLately(changedAt: string | null) {
  return changedAt !== null && Date.now() - Date.parse(changedAt) < DATE_CHANGED_MS;
}

export type EventSummary = {
  id: string;
  type: EventType;
  title: string;
  startsAt: Date;
  endsAt: Date | null;
  /** Oregon date the event is listed under (today, for one already under way). */
  listDay: string;
  locationType: "in_person" | "virtual";
  locationName: string | null;
  virtualPlatform: string | null;
  rideType: RideType | null;
  communityType: CommunityType | null;
  audience: Audience | null;
  rideArea: string | null;
  discipline: { id: string; name: string } | null;
  subdiscipline: string | null;
  wtfnbOnly: boolean;
  canceled: boolean;
  /** Imported from OBRA's schedule. */
  fromObra: boolean;
  /** OBRA moved it to another date in the last 14 days. */
  dateChanged: boolean;
  counts: { going: number; maybe: number };
  my: MyStatus;
};
