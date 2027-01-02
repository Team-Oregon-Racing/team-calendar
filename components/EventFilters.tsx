"use client";

import { useId, useState, type ReactNode } from "react";
import { HighlightIcon } from "@/components/HighlightIcon";
import { DisciplineIcon } from "@/components/DisciplineIcon";
import { EventTypeIcon } from "@/components/EventTypeIcon";
import { WsbaSwitch } from "@/components/WsbaSwitch";
import { Button, ChevronDownIcon, EmptyState, FilterIcon, FilterTag, LogoMark, RepeatIcon, ScreenIcon, ShieldLockIcon, cn } from "@/components/ui";
import { CoffeeIcon } from "@/components/ui/icons";
import { CAFE_STOP, NO_DROP, TRACK_WORKOUT, audienceLabel, audienceLabels, eventTypeLabels, highlightLabels, vibeLabels, type EventSummary, type EventType, type Highlight, type RunType } from "@/lib/event-types";
import type { FilterChoices } from "@/lib/events";

type Group = {
  label: string;
  /** What an event counts as here, worded as on its card. */
  of: (e: EventSummary) => (string | null | undefined | false)[];
  /** Every choice, in order. */
  options: string[];
  /** The picture beside a choice, as on the cards. */
  icon?: (option: string) => ReactNode;
  /** An event has to match every choice, not just one of them. */
  every?: boolean;
  /** Except these, where one of them is enough: a race is never both OBRA's and WSBA's. */
  either?: string[];
};

const EXTRAS = { recurring: "Recurring", noDrop: NO_DROP, cafe: CAFE_STOP, virtual: "Virtual", obra: "OBRA", wsba: "WSBA" };

// Shorter than elsewhere: the row already says "Open to".
const COMMUNITY = "Community";
const WTFNB = "WTFNB+ only";

const HIDDEN = "Hidden by you";
const hiddenByThem = (e: EventSummary) => e.hidden !== null && e.hidden !== "wsba";

const RUNS: Record<RunType, string> = { road: "Road run", trail: "Trail run", track: "Track run" };

const NEW = "New";
const CANCELED = "Canceled";
const RESCHEDULED = "Rescheduled";
const NEW_PLACE = "New location";
const NEW_ROUTE = "New route";

export type { FilterChoices };

// Everything on a camp's schedule counts as Team camp too.
const filterGroups = ({ disciplines, admin, showsWsba }: FilterChoices): Group[] => [
  { label: "Kind of event", of: (e) => [eventTypeLabels[e.type], e.camp && eventTypeLabels.camp], options: Object.values(eventTypeLabels), icon: (o) => <EventTypeIcon type={(Object.keys(eventTypeLabels) as EventType[]).find((t) => eventTypeLabels[t] === o)!} /> },
  { label: "Vibe", of: (e) => [e.vibe && vibeLabels[e.vibe]], options: Object.values(vibeLabels) },
  {
    label: "Open to",
    // Open unless it says otherwise, races included.
    of: (e) => [e.audience === "community" ? COMMUNITY : (audienceLabel(e) ?? COMMUNITY), e.wtfnbOnly && WTFNB],
    options: [audienceLabels.team, COMMUNITY, WTFNB, ...(admin ? [audienceLabels.admins] : [])],
  },
  { label: "Discipline", of: (e) => [e.discipline?.name], options: disciplines, icon: (o) => <DisciplineIcon name={o} /> },
  { label: "Runs", of: (e) => [e.runType && RUNS[e.runType], e.runWorkout && TRACK_WORKOUT], options: [...Object.values(RUNS), TRACK_WORKOUT] },
  { label: "Changes", of: (e) => [e.isNew && NEW, ...(e.canceled ? [CANCELED] : [e.dateChanged && RESCHEDULED, e.newPlace && NEW_PLACE, e.newRoute && NEW_ROUTE])], options: [NEW, CANCELED, RESCHEDULED, NEW_PLACE, NEW_ROUTE] },
  {
    label: "More",
    of: (e) => [
      e.repeats && EXTRAS.recurring,
      e.noDrop && EXTRAS.noDrop,
      e.cafeStop && EXTRAS.cafe,
      e.locationType === "virtual" && EXTRAS.virtual,
      e.importedFrom === "OBRA" && EXTRAS.obra,
      e.importedFrom === "WSBA" && EXTRAS.wsba,
      ...e.highlights.map((h) => highlightLabels[h]),
      hiddenByThem(e) && HIDDEN,
    ],
    // WSBA only with its switch on.
    options: [...Object.values(EXTRAS).filter((o) => o !== EXTRAS.wsba || showsWsba), ...Object.values(highlightLabels), HIDDEN],
    every: true,
    either: [EXTRAS.obra, EXTRAS.wsba],
    icon: (o) => {
      if (o === EXTRAS.recurring) return <RepeatIcon className="size-4 shrink-0" />;
      if (o === EXTRAS.cafe) return <CoffeeIcon className="size-4 shrink-0" />;
      if (o === EXTRAS.virtual) return <ScreenIcon className="size-4 shrink-0" />;
      const highlight = (Object.keys(highlightLabels) as Highlight[]).find((h) => highlightLabels[h] === o);
      return highlight && <HighlightIcon kind={highlight} />;
    },
  },
];

/**
 * Filter tags used by the upcoming list and the month calendar. No tag
 * selected in a row means "show all" for that row.
 *
 * Tags are worded as on the event cards ("Community" is the one cards
 * leave out, since it's the usual). Every one is always offered, even
 * when no event on the page has it, so none seem to be missing.
 *
 * Events the member hid only show when they ask for them with "Hidden by you".
 *
 * WSBA races have a switch of their own beside the button, which is remembered.
 *
 * The tags stay hidden behind a "Filter" button, which says how many are on.
 * "Clear filters" comes last, so choosing a tag doesn't move the others.
 */
export function useEventFilters(choices: FilterChoices) {
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [open, setOpen] = useState(false);
  const rowsId = useId();

  const groups = filterGroups(choices);
  // Leaves out a tag that's no longer offered, such as WSBA after switching it off.
  const chosen = (g: Group) => (selected[g.label] ?? []).filter((o) => g.options.includes(o));

  const allChosen = groups.flatMap(chosen);
  const showingHidden = allChosen.includes(HIDDEN);

  const matches = (e: EventSummary) =>
    e.hidden !== "wsba" &&
    (showingHidden || !e.hidden) &&
    groups.every((g) => {
      const wanted = chosen(g);
      const has = (option: string) => g.of(e).includes(option);
      const any = (options: string[]) => options.length === 0 || options.some(has);
      if (!g.every) return any(wanted);
      const either = wanted.filter((o) => g.either?.includes(o));
      return any(either) && wanted.every((o) => either.includes(o) || has(o));
    });

  const count = allChosen.length;
  const filtered = count > 0;
  const clear = () => setSelected({});

  const bar = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-4">
        <Button variant="secondary" size="sm" aria-expanded={open} aria-controls={rowsId} onClick={() => setOpen(!open)}>
          {filtered ? `Filter (${count})` : "Filter"}
          <ChevronDownIcon className={cn("size-4", open && "rotate-180")} />
        </Button>
        {choices.showsWsba !== null && <WsbaSwitch on={choices.showsWsba} />}
      </div>
      <div id={rowsId} hidden={!open} className={cn("flex-col gap-3", open && "flex")}>
        {groups.map((group) => (
          <FilterRow key={group.label} label={group.label}>
            {group.options.map((o) => (
              <FilterTag
                key={o}
                selected={chosen(group).includes(o)}
                onClick={() => setSelected((now) => ({ ...now, [group.label]: toggle(now[group.label] ?? [], o) }))}
              >
                {o === audienceLabels.team && !chosen(group).includes(o) && <LogoMark className="h-2.5" />}
                {o === audienceLabels.admins && <ShieldLockIcon className="size-4 shrink-0" />}
                {group.icon?.(o)}
                {o}
              </FilterTag>
            ))}
          </FilterRow>
        ))}
      </div>
      {filtered && (
        <div className="flex flex-wrap items-center gap-x-4">
          <p className="text-tiny text-weak">Showing {allChosen.join(", ")}</p>
          <Button variant="tertiary" size="sm" onClick={clear}>
            Clear filters
          </Button>
        </div>
      )}
    </div>
  );

  /** How many of these events are hidden, with a way to see them. */
  const hiddenNote = (events: EventSummary[]) => {
    const hidden = events.filter(hiddenByThem).length;
    if (hidden === 0 || filtered) return null;
    return (
      <div className="flex flex-wrap items-center justify-center gap-x-2 text-small text-weak">
        {hidden === 1 ? "1 event you've hidden isn't shown." : `${hidden} events you've hidden aren't shown.`}
        <Button variant="tertiary" size="sm" onClick={() => setSelected({ More: [HIDDEN] })}>
          {hidden === 1 ? "See it" : "See them"}
        </Button>
      </div>
    );
  };

  return { matches, filtered, chosen: allChosen, clear, bar, hiddenNote };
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
      {chosen.length > 1 ? "Try removing one, or clear them all." : "Clear it to see everything."}
    </EmptyState>
  );
}

function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={`Filter by ${label.toLowerCase()}`} className="flex flex-col gap-2 sm:flex-row">
      {/* As tall as one line of tags, so it lines up with the first. */}
      <span className="flex shrink-0 items-center text-tiny text-weak sm:h-8 sm:w-28">{label}</span>
      {/* Their own column, so tags that wrap start under the tags above, not under the label. */}
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}
