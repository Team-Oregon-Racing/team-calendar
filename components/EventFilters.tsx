"use client";

import { useId, useState, type ReactNode } from "react";
import { Button, ChevronDownIcon, EmptyState, FilterIcon, FilterTag, cn } from "@/components/ui";
import { audienceLabel, audienceLabels, eventTypeLabels, rideTypeLabels, type EventSummary } from "@/lib/event-types";

type Group = {
  label: string;
  /** What an event counts as here, worded as on its card. */
  of: (e: EventSummary) => (string | null | undefined | false)[];
  /** The order to offer them in. Without one, they go A to Z. */
  order?: string[];
  /** Offer everything in `order`, even what no event has. */
  all?: boolean;
  /** An event has to match every choice, not just one of them. */
  every?: boolean;
};

const EXTRAS = { wtfnb: "WTFNB+ only", online: "Online", obra: "OBRA" };

const groups: Group[] = [
  { label: "Kind of event", of: (e) => [eventTypeLabels[e.type]], order: Object.values(eventTypeLabels) },
  { label: "Ride type", of: (e) => [e.rideType && rideTypeLabels[e.rideType]], order: Object.values(rideTypeLabels) },
  { label: "Open to", of: (e) => [audienceLabel(e)], order: Object.values(audienceLabels), all: true },
  { label: "Discipline", of: (e) => [e.discipline?.name] },
  {
    label: "More",
    of: (e) => [
      e.wtfnbOnly && EXTRAS.wtfnb,
      e.locationType === "virtual" && EXTRAS.online,
      e.fromObra && EXTRAS.obra,
    ],
    order: Object.values(EXTRAS),
    every: true,
  },
];

/**
 * Filter tags used by the upcoming list and the month calendar. No tag
 * selected in a row means "show all" for that row.
 *
 * Tags are worded as on the event cards, and only offered when some event has
 * them ("Open to" always offers both). A selected tag stays, so it can be
 * switched off, even in a month with no such events.
 *
 * The tags stay hidden behind a "Filter by" button, which says how many are on.
 */
export function useEventFilters(events: EventSummary[]) {
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [open, setOpen] = useState(false);
  const rowsId = useId();

  const chosen = (g: Group) => selected[g.label] ?? [];
  const rows = groups
    .map((g) => {
      const options = [...new Set([...(g.all ? g.order! : []), ...events.flatMap(g.of), ...chosen(g)])].filter((o) => typeof o === "string");
      options.sort((a, b) => (g.order ? g.order.indexOf(a) - g.order.indexOf(b) : a.localeCompare(b)));
      return { group: g, options };
    })
    .filter((r) => r.options.length > 0);

  const matches = (e: EventSummary) =>
    groups.every((g) => {
      const wanted = chosen(g);
      const has = (option: string) => g.of(e).includes(option);
      return wanted.length === 0 || (g.every ? wanted.every(has) : wanted.some(has));
    });

  const allChosen = groups.flatMap(chosen);
  const count = allChosen.length;
  const filtered = count > 0;
  const clear = () => setSelected({});

  const bar = (events.length > 0 || filtered) && (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <Button variant="secondary" size="sm" aria-expanded={open} aria-controls={rowsId} onClick={() => setOpen(!open)}>
          {filtered ? `Filter by (${count})` : "Filter by"}
          <ChevronDownIcon className={cn("size-4", open && "rotate-180")} />
        </Button>
        {filtered && (
          <Button variant="tertiary" size="sm" onClick={clear}>
            Clear filters
          </Button>
        )}
      </div>
      <div id={rowsId} hidden={!open} className={cn("flex-col gap-3", open && "flex")}>
        {rows.map(({ group, options }) => (
          <FilterRow key={group.label} label={group.label}>
            {options.map((o) => (
              <FilterTag
                key={o}
                selected={chosen(group).includes(o)}
                onClick={() => setSelected({ ...selected, [group.label]: toggle(chosen(group), o) })}
              >
                {o}
              </FilterTag>
            ))}
          </FilterRow>
        ))}
      </div>
    </div>
  );

  return { matches, filtered, chosen: allChosen, clear, bar };
}

/** Shown when the filters leave nothing: names them, and offers to clear them. */
export function NoMatches({ title, chosen, onClear }: { title: string; chosen: string[]; onClear: () => void }) {
  return (
    <EmptyState
      icon={FilterIcon}
      title={title}
      action={
        <Button variant="secondary" size="sm" onClick={onClear}>
          Clear filters
        </Button>
      }
    >
      You&apos;re filtering by <strong className="font-semibold text-strong">{chosen.join(", ")}</strong>.{" "}
      {chosen.length > 1 ? "Try taking one off, or clear them all." : "Clear it to see everything."}
    </EmptyState>
  );
}

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={`Filter by ${label.toLowerCase()}`} className="flex flex-wrap items-center gap-2">
      <span className="w-full text-tiny text-weak sm:w-28">{label}</span>
      {children}
    </div>
  );
}

function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}
