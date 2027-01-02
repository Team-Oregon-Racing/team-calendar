"use client";

import Link from "next/link";
import { AddToDay } from "@/components/admin/AddToDay";
import { Fragment } from "react";
import { FoundEvents, useEventSearch } from "@/components/EventSearch";
import { NoMatches, useEventFilters, type FilterChoices } from "@/components/EventFilters";
import { MonthGrid, eventsByDay } from "@/components/MonthGrid";
import { MonthNav } from "@/components/MonthNav";
import { ButtonLink, CalendarIcon, EmptyState, TextLink } from "@/components/ui";
import type { EventSummary } from "@/lib/event-types";
import type { SearchResults } from "@/lib/events";
import { addMonths, formatMonth, formatMonthName } from "@/lib/format";

/**
 * Month grid with the same search and filters as the home page. Each day shows dots
 * (phones) or short titles (wider screens); tapping a day opens its events in
 * a drawer.
 */
export function MonthCalendar({
  month,
  events,
  todayKey,
  filterChoices,
  initialDay,
  newMonths,
  q,
  results,
}: {
  month: string;
  events: EventSummary[];
  todayKey: string;
  filterChoices: FilterChoices;
  /** The day to open on, when coming back from an event. */
  initialDay?: string;
  /** Months with events marked "New". */
  newMonths: string[];
  /** The search, if any, and what it found. */
  q: string;
  results: SearchResults | null;
}) {
  const { matches, filtered, chosen, clear, bar, hiddenNote } = useEventFilters(filterChoices);

  const search = useEventSearch(q);
  const shown = events.filter(matches);
  const noMatches = filtered && eventsByDay(month, shown).size === 0;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        {search.box}
        {!search.searching && (
          <>
            <MonthNav month={month} thisMonth={todayKey.slice(0, 7)} base="/calendar?month=" newMonths={newMonths} />
            <NewElsewhere months={newMonths.filter((m) => m !== month)} from={month} />
          </>
        )}
        {bar}
      </div>

      {search.searching && results ? (
        <FoundEvents
          q={q}
          results={results}
          matches={matches}
          chosen={chosen}
          onClearFilters={clear}
          onClearSearch={search.clear}
          pending={search.pending}
          from="calendar-search"
        />
      ) : (
        <>
          {noMatches && (
            <NoMatches title={`No events in ${formatMonth(month)} match`} chosen={chosen} onClear={clear} />
          )}

          <div hidden={noMatches}>
            <MonthGrid
              month={month}
              events={shown}
              todayKey={todayKey}
              initialDay={initialDay}
              below={(day) =>
                filterChoices.canAdd ? (
                  <AddToDay key={day} day={day} todayKey={todayKey} />
                ) : (
                  // Members suggest events that are still to come.
                  day >= todayKey && (
                    <ButtonLink as={Link} href={`/suggestions/new?from=${day}`} variant="secondary">
                      Suggest an event
                    </ButtonLink>
                  )
                )
              }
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
        </>
      )}
    </div>
  );
}

/** The other months name up to this many; the month picker marks them all. */
const MONTHS_NAMED = 3;

/** "New events in March, April and May", as links, so "New" on the tab leads somewhere. */
function NewElsewhere({ months, from }: { months: string[]; from: string }) {
  if (months.length === 0) return null;
  const named = months.slice(0, MONTHS_NAMED);
  const more = months.length > named.length;
  return (
    <p className="text-center text-small text-weak">
      New events in{" "}
      {named.map((m, i) => (
        <Fragment key={m}>
          {i > 0 && (i === named.length - 1 && !more ? " and " : ", ")}
          <TextLink as={Link} href={`/calendar?month=${m}`} scroll={false}>
            {/* The year only when the name alone could mean another one. */}
            {m.slice(0, 4) === from.slice(0, 4) || (m > from && m < addMonths(from, 12)) ? formatMonthName(m) : formatMonth(m)}
          </TextLink>
        </Fragment>
      ))}
      {more && " and later"}
    </p>
  );
}
