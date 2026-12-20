"use client";

import { EventCard } from "@/components/EventCard";
import { EmptyEvents, useEventFilters } from "@/components/EventFilters";
import { Heading } from "@/components/ui";
import type { EventSummary } from "@/lib/event-types";
import { formatDayHeading } from "@/lib/format";

/** Upcoming events grouped by day, with filter tags for event type and discipline. */
export function UpcomingList({ events, todayKey }: { events: EventSummary[]; todayKey: string }) {
  const { matches, filtered, clear, bar } = useEventFilters(events);

  const shown = events.filter(matches);
  const days = new Map<string, EventSummary[]>();
  for (const e of shown) days.set(e.listDay, [...(days.get(e.listDay) ?? []), e]);

  return (
    <div className="flex flex-col gap-8">
      {events.length > 0 && bar}

      {shown.length === 0 ? (
        <EmptyEvents filtered={filtered} onClear={clear}>
          {filtered ? "No upcoming events match these filters." : "No events in the next two months yet."}
        </EmptyEvents>
      ) : (
        [...days].map(([day, dayEvents]) => (
          <section key={day} className="flex flex-col gap-3" aria-label={formatDayHeading(day, todayKey)}>
            <Heading level={2} size={4}>
              {formatDayHeading(day, todayKey)}
            </Heading>
            <ul className="flex flex-col gap-3">
              {dayEvents.map((e) => (
                <li key={e.id}>
                  <EventCard event={e} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
