// The admin event form's shape, shared by the form (browser) and its save
// action (server). Distances and speeds here are in the form's `units`;
// the save action turns them into kilometres. No database access here.

import type { CommunityType, EventType, RideType } from "@/lib/event-types";
import type { Units } from "@/lib/format";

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
  speedMin: string;
  speedMax: string;
  description: string;
  leadId: string;
  sweepId: string;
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

export type EventForm = {
  id?: string;
  /** What distances and speeds are typed in. Starts as the admin's own unit. */
  units?: Units;
  type: EventType;
  title: string;
  description: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  locationType: "in_person" | "virtual";
  locationName: string;
  address: string;
  mapUrl: string;
  virtualPlatform: string;
  joinUrl: string;
  organizerId: string;
  newOrganizer: string;
  disciplineId: string;
  subdisciplineId: string;
  rideType: RideType | "";
  communityType: CommunityType | "";
  registrationUrl: string;
  websiteUrl: string;
  wtfnbOnly: boolean;
  options: FormOption[];
  paceGroups: FormPaceGroup[];
  links: FormLink[];
};

/** Lists the form's menus are built from. */
export type FormChoices = {
  units: Units;
  organizers: { id: string; name: string }[];
  disciplines: {
    id: string;
    name: string;
    parentId: string | null;
    forRides: boolean;
    forRaces: boolean;
    forCommunity: boolean;
  }[];
  members: { id: string; name: string; wtfnb: boolean }[];
};

export const VIRTUAL_PLATFORMS = ["Zwift", "Rouvy", "Slack Huddle", "Google Meet"];

export function emptyEventForm(): EventForm {
  return {
    type: "ride",
    title: "",
    description: "",
    startDate: "",
    startTime: "",
    endDate: "",
    endTime: "",
    locationType: "in_person",
    locationName: "",
    address: "",
    mapUrl: "",
    virtualPlatform: "",
    joinUrl: "",
    organizerId: "",
    newOrganizer: "",
    disciplineId: "",
    subdisciplineId: "",
    rideType: "",
    communityType: "",
    registrationUrl: "",
    websiteUrl: "",
    wtfnbOnly: false,
    options: [],
    paceGroups: [],
    links: [],
  };
}
