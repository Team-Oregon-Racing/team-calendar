"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { EventDayGroups } from "@/components/EventDayGroups";
import { NoMatches } from "@/components/EventFilters";
import { Button, EmptyState, Heading, SearchIcon, SearchInput, cn } from "@/components/ui";
import type { EventSummary } from "@/lib/event-types";
import type { SearchResults } from "@/lib/events";

/** How long to wait after a key press before looking. */
const PAUSE_MS = 300;

/**
 * A search box for the lists of events. What's typed goes in the address
 * (?q=…), and the page comes back with what it found, so a search can be
 * returned to. `q` is the search the page is showing.
 */
export function useEventSearch(q: string) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const [text, setText] = useState(q);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The address changed without typing here, such as by going back: follow it.
  const [asked, setAsked] = useState(q);
  const [seen, setSeen] = useState(q);
  if (q !== seen) {
    setSeen(q);
    if (q !== asked) {
      setAsked(q);
      setText(q);
    }
  }

  function look(value: string) {
    const next = value.trim();
    setAsked(next);
    const params = new URLSearchParams(window.location.search);
    if (next) params.set("q", next);
    else params.delete("q");
    start(() => router.replace(params.size > 0 ? `${path}?${params}` : path, { scroll: false }));
  }

  function change(value: string) {
    setText(value);
    clearTimeout(timer.current);
    // Clearing it is instant; typing waits for a pause.
    if (value.trim() === "") look("");
    else timer.current = setTimeout(() => look(value), PAUSE_MS);
  }

  const box = <SearchInput label="Search events" value={text} onChange={change} />;
  return { box, searching: q !== "" && text.trim() !== "", pending, clear: () => change("") };
}

/** What a search found, in place of the usual list or month. */
export function FoundEvents({
  q,
  results,
  matches,
  chosen,
  onClearFilters,
  onClearSearch,
  pending,
  from,
}: {
  q: string;
  results: SearchResults;
  /** The filters, which narrow a search too. */
  matches: (e: EventSummary) => boolean;
  chosen: string[];
  onClearFilters: () => void;
  onClearSearch: () => void;
  pending: boolean;
  /** Which page this is on, for the event page's way back. */
  from: "search" | "calendar-search";
}) {
  const coming = results.coming.filter(matches);
  const past = results.past.filter(matches);
  const count = coming.length + past.length;
  const back = `${from}:${q}`;
  return (
    <div className="flex flex-col gap-8" aria-busy={pending}>
      {/* With nothing found, the message below says so to everyone else. */}
      <p role="status" className={cn("text-small text-weak", count === 0 && !pending && "sr-only")}>
        {pending ? "Searching…" : `${count === 1 ? "1 event matches" : `${count} events match`} “${q}”`}
      </p>
      {count === 0 &&
        !pending &&
        (chosen.length > 0 && results.coming.length + results.past.length > 0 ? (
          <NoMatches title={`Nothing for “${q}” matches your filters`} chosen={chosen} onClear={onClearFilters} />
        ) : (
          <EmptyState
            icon={SearchIcon}
            title={`No events match “${q}”`}
            action={
              <Button variant="secondary" size="sm" onClick={onClearSearch}>
                Clear search
              </Button>
            }
          >
            Try fewer words, or part of a name, place or kind of ride.
          </EmptyState>
        ))}
      <Found key={`coming ${q}`} title={past.length > 0 ? "Coming up" : undefined} events={coming} todayKey={results.todayKey} from={back} />
      <Found key={`past ${q}`} title="Past" events={past} todayKey={results.todayKey} from={back} />
    </div>
  );
}

/** A weekly ride can match all year, so only this many show at first. */
const SHOWN = 20;

function Found({ title, events, todayKey, from }: { title?: string; events: EventSummary[]; todayKey: string; from: string }) {
  const [all, setAll] = useState(false);
  if (events.length === 0) return null;
  return (
    <section className="flex flex-col gap-6" aria-label={title ?? "Search results"}>
      {title && (
        <Heading level={2} size={3}>
          {title}
        </Heading>
      )}
      <EventDayGroups events={all ? events : events.slice(0, SHOWN)} todayKey={todayKey} level={title ? 3 : 2} from={from} />
      {!all && events.length > SHOWN && (
        <div className="text-center">
          <Button variant="secondary" size="sm" onClick={() => setAll(true)}>
            Show all {events.length}
          </Button>
        </div>
      )}
    </section>
  );
}
