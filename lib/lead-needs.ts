import { getOpenSpots } from "@/lib/admin-events";
import { getDeclinedOffers, getWaitingOffers, type LeadRole } from "@/lib/offers";
import type { Staff } from "@/lib/staff";

/** Someone who volunteered for a spot and is waiting for an answer. */
export type Volunteer = { id: string; who: string; staff: Staff | null; note: string };

/** A lead or sweep spot that needs an admin: it's empty, someone volunteered, or both. */
export type NeededSpot = {
  key: string;
  groupId: string;
  /** The pace group's name, or null for the entire ride. */
  group: string | null;
  role: LeadRole;
  /** Who had it and can't make it any more, or null when no one has had it yet. */
  was: { name: string; staff: Staff | null } | null;
  /** First to volunteer first. */
  volunteers: Volunteer[];
};

export type EventNeeds = { eventId: string; title: string; startsAt: Date; spots: NeededSpot[] };

/** For the Admin page: the spots that need an admin, by event, soonest first. */
export async function getLeadNeeds(): Promise<EventNeeds[]> {
  const [open, offers, declined] = await Promise.all([getOpenSpots(), getWaitingOffers(), getDeclinedOffers()]);
  const events = new Map<string, EventNeeds>();

  const spotFor = (s: { eventId: string; title: string; startsAt: Date; groupId: string; group: string | null; role: LeadRole }) => {
    const event = events.get(s.eventId) ?? { eventId: s.eventId, title: s.title, startsAt: s.startsAt, spots: [] };
    events.set(s.eventId, event);
    const key = `${s.groupId}-${s.role}`;
    let spot = event.spots.find((x) => x.key === key);
    if (!spot) {
      spot = { key, groupId: s.groupId, group: s.group, role: s.role, was: null, volunteers: [] };
      event.spots.push(spot);
    }
    return spot;
  };
  for (const s of open) spotFor(s).was = s.was;
  // Listed even when nobody is waiting, so an admin can choose someone else.
  for (const o of declined) spotFor(o);
  for (const o of offers) spotFor(o).volunteers.push({ id: o.id, who: o.who, staff: o.staff, note: o.note });

  for (const e of events.values()) {
    e.spots.sort((a, b) => (a.group ?? "").localeCompare(b.group ?? "") || a.role.localeCompare(b.role));
  }
  return [...events.values()].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/** How many spots need an admin. Two people who want the same spot are one thing to decide. */
export const countSpots = (events: EventNeeds[]) => events.reduce((n, e) => n + e.spots.length, 0);
