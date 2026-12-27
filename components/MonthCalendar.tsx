"use client";

import Link from "next/link";
import { NoMatches, useEventFilters, type FilterChoices } from "@/components/EventFilters";
import { MonthGrid, MonthNav, eventsByDay } from "@/components/MonthGrid";
import { ButtonLink, CalendarIcon, EmptyState } from "@/components/ui";
import type { EventSummary } from "@/lib/event-types";
import { formatMonth } from "@/lib/format";

/**
 * Month grid with the same filters as the home page. Each day shows dots
 * (phones) or short titles (wider screens); tapping a day opens its events in
 * a drawer.
 */
export function MonthCalendar({
  month,
  prevMonth,
  nextMonth,
  events,
  todayKey,
  filterChoices,
  initialDay,
}: {
  month: string;
  prevMonth: string;
  nextMonth: string;
  events: EventSummary[];
  todayKey: string;
  filterChoices: FilterChoices;
  /** The day to open on, when coming back from an event. */
  initialDay?: string;
}) {
  const { matches, filtered, chosen, clear, bar, hiddenNote } = useEventFilters(
    filterChoices,
    <>
      <ButtonLink as={Link} href="/calendar" variant="tertiary" size="sm">
        Go to today
      </ButtonLink>
      {filterChoices.admin && (
        <ButtonLink as={Link} href={`/admin/events/new?from=${month}`} size="sm">
          Add event
        </ButtonLink>
      )}
    </>,
  );

  const shown = events.filter(matches);
  const noMatches = filtered && eventsByDay(month, shown).size === 0;

  return (
    <div className="flex flex-col gap-8">
      <MonthNav
        month={month}
        prev={{ month: prevMonth, href: `/calendar?month=${prevMonth}` }}
        next={{ month: nextMonth, href: `/calendar?month=${nextMonth}` }}
      />

      {bar}

      {noMatches && (
        <NoMatches title={`No events in ${formatMonth(month)} match`} chosen={chosen} onClear={clear} />
      )}

      <div hidden={noMatches}>
        <MonthGrid
          month={month}
          events={shown}
          todayKey={todayKey}
          initialDay={initialDay}
          empty={
            filtered ? (
              <NoMatches title="No events on this day match" chosen={chosen} onClear={clear} />
            ) : (
              <EmptyState icon={CalendarIcon} title="No events on this day" />
            )
          }
        />
      </div>

      {hiddenNote(events)}
    </div>
  );
}
