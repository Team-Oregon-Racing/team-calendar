"use client";

import { EventDayGroups } from "@/components/EventDayGroups";
import { useHere } from "@/components/HereLink";
import type { EventSummary } from "@/lib/event-types";

/** What's on a team camp's schedule, as cards that lead back to the camp. */
export function CampEvents({ events, todayKey }: { events: EventSummary[]; todayKey: string }) {
  return <EventDayGroups events={events} todayKey={todayKey} level={3} from={useHere()} />;
}
