"use client";

import Link from "next/link";
import { EventDayGroups } from "@/components/EventDayGroups";
import { NoMatches, useEventFilters, type FilterChoices } from "@/components/EventFilters";
import { ButtonLink, CalendarIcon, EmptyState } from "@/components/ui";
import type { EventSummary } from "@/lib/event-types";

/** Upcoming events grouped by day, with filters and a button to add one. */
export function UpcomingList({
  events,
  todayKey,
  filterChoices,
}: {
  events: EventSummary[];
  todayKey: string;
  filterChoices: FilterChoices;
}) {
  // Admins add events themselves; everyone else suggests them.
  const { admin } = filterChoices;
  const addButton = (
    <ButtonLink as={Link} href={admin ? "/admin/events/new?from=upcoming" : "/suggestions/new"} size="sm">
      {admin ? "Add event" : "Suggest an event"}
    </ButtonLink>
  );
  const { matches, filtered, chosen, clear, bar } = useEventFilters(filterChoices, addButton);
  const shown = events.filter(matches);

  return (
    <div className="flex flex-col gap-8">
      {events.length > 0 && bar}

      {shown.length === 0 ? (
        filtered ? (
          <NoMatches title="No upcoming events match" chosen={chosen} onClear={clear} />
        ) : (
          <EmptyState icon={CalendarIcon} title="No events in the next two months yet" action={addButton}>
            New rides and races show up here as soon as they&apos;re added.
          </EmptyState>
        )
      ) : (
        <EventDayGroups events={shown} todayKey={todayKey} />
      )}
    </div>
  );
}
