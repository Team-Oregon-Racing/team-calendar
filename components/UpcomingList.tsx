"use client";

import { EventDayGroups } from "@/components/EventDayGroups";
import { EmptyEvents, useEventFilters } from "@/components/EventFilters";
import type { EventSummary } from "@/lib/event-types";

/** Upcoming events grouped by day, with filter tags for event type and discipline. */
export function UpcomingList({ events, todayKey }: { events: EventSummary[]; todayKey: string }) {
  const { matches, filtered, clear, bar } = useEventFilters(events);
  const shown = events.filter(matches);

  return (
    <div className="flex flex-col gap-8">
      {events.length > 0 && bar}

      {shown.length === 0 ? (
        <EmptyEvents filtered={filtered} onClear={clear}>
          {filtered ? "No upcoming events match these filters." : "No events in the next two months yet."}
        </EmptyEvents>
      ) : (
        <EventDayGroups events={shown} todayKey={todayKey} />
      )}
    </div>
  );
}
