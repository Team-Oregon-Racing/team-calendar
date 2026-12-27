"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { EventDayGroups } from "@/components/EventDayGroups";
import { FoundEvents, useEventSearch } from "@/components/EventSearch";
import { NoMatches, useEventFilters, type FilterChoices } from "@/components/EventFilters";
import { Button, ButtonLink, CalendarIcon, EmptyState, TextLink } from "@/components/ui";
import type { SearchResults, Upcoming } from "@/lib/events";
import { formatFullDate } from "@/lib/format";

/** Upcoming events grouped by day, with search, filters and a button to add one. */
export function UpcomingList({
  events,
  todayKey,
  lastDay,
  more,
  later,
  filterChoices,
  q,
  results,
}: Upcoming & { filterChoices: FilterChoices; q: string; results: SearchResults | null }) {
  const router = useRouter();
  const [loading, start] = useTransition();
  // Admins add events themselves; everyone else suggests them.
  const { admin } = filterChoices;
  const addButton = (
    <ButtonLink as={Link} href={admin ? "/admin/events/new?from=upcoming" : "/suggestions/new"} size="sm">
      {admin ? "Add event" : "Suggest an event"}
    </ButtonLink>
  );
  const { matches, filtered, chosen, clear, bar, hiddenNote } = useEventFilters(filterChoices, addButton);
  const search = useEventSearch(q);
  const shown = events.filter(matches);
  // Noon UTC is the same day in Oregon.
  const until = formatFullDate(new Date(`${lastDay}T12:00:00Z`));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        {search.box}
        {(events.length > 0 || search.searching) && bar}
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
          from="search"
        />
      ) : (
        <>
          {shown.length === 0 ? (
            filtered ? (
              <NoMatches title="No upcoming events match" chosen={chosen} onClear={clear} />
            ) : (
              <EmptyState icon={CalendarIcon} title={`No events through ${until} yet`} action={addButton}>
                New rides and races show up here as soon as they&apos;re added.
              </EmptyState>
            )
          ) : (
            <EventDayGroups events={shown} todayKey={todayKey} />
          )}

          <div className="flex flex-col items-center gap-3 border-t border-stroke-weak pt-6 text-center">
            {hiddenNote(events)}
            <p className="text-small text-weak" role="status">
              {later ? `Showing events through ${until}.` : "That's everything on the calendar so far."}
            </p>
            {more ? (
              <Button
                variant="secondary"
                size="sm"
                disabled={loading}
                // Keeps the filters and the place on the page.
                onClick={() => start(() => router.replace(`/?show=${more}`, { scroll: false }))}
              >
                {loading ? "Loading…" : "Show two more months"}
              </Button>
            ) : (
              later && (
                <p className="text-small text-weak">
                  Later events are on the <TextLink as={Link} href="/calendar">calendar</TextLink>.
                </p>
              )
            )}
          </div>
        </>
      )}
    </div>
  );
}
