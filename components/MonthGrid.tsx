"use client";

import { useState, type ReactNode } from "react";
import { EventCard } from "@/components/EventCard";
import { Drawer, NavBadge, cn } from "@/components/ui";
import { CanceledIcon, CoffeeIcon, XIcon } from "@/components/ui/icons";
import type { EventSummary } from "@/lib/event-types";
import { addDays, dayKey, formatDayHeading, formatShortDay } from "@/lib/format";
import { weekdayOf } from "@/lib/recurrence";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Which events are on each day of a month. A multi-day event shows on every day it covers. */
export function eventsByDay(month: string, events: EventSummary[]) {
  const byDay = new Map<string, EventSummary[]>();
  for (const e of events) {
    const last = e.endsAt ? dayKey(e.endsAt) : dayKey(e.startsAt);
    for (let d = dayKey(e.startsAt); d <= last; d = addDays(d, 1)) {
      if (d.startsWith(month)) byDay.set(d, [...(byDay.get(d) ?? []), e]);
    }
  }
  return byDay;
}

/** What an event is to the member, which is how the calendar draws it. Canceled comes before anything else. */
type Kind = "leading" | "going" | "maybe" | "not_going" | "none" | "canceled";

function kindOf({ my, canceled }: EventSummary): Kind {
  if (canceled) return "canceled";
  if (!my) return "none";
  if (my.kind !== "rsvp") return "leading";
  if (my.response === "not_going") return "not_going";
  return my.response === "maybe" || my.response === "considering" ? "maybe" : "going";
}

/** What the marks mean, for the key under the calendar. */
const KEY: [Kind, string][] = [
  ["leading", "Leading or sweeping"],
  ["going", "Going"],
  ["maybe", "Maybe"],
  ["not_going", "Not going"],
  ["none", "Haven't replied"],
  ["canceled", "Canceled"],
];
/** My events never has these. */
const NOT_MINE: Kind[] = ["not_going", "none"];

/**
 * Phones: a diamond for what the member leads or sweeps, a cross for what
 * they're not going to, a crossed-out circle for canceled, and dots for the rest.
 */
function Mark({ kind }: { kind: Kind }) {
  if (kind === "canceled") return <CanceledIcon strokeWidth={4} className="-m-px size-2.5 shrink-0 text-icon-error" />;
  if (kind === "not_going") return <XIcon strokeWidth={4} className="-m-0.5 size-3 shrink-0 text-icon" />;
  return (
    <span
      className={cn(
        "size-2 shrink-0",
        kind === "leading" ? "rotate-45 rounded-[1px]" : "rounded-full",
        kind === "maybe"
          ? // Its line sits a little over the edge, so the ring looks as big as a dot.
            "outline-[1.5px] -outline-offset-1 outline-stroke-selected"
          : kind === "none"
            ? "bg-icon opacity-50"
            : "bg-fill-brand",
      )}
    />
  );
}

/**
 * A month of days. Each shows dots (phones) or short titles (wider screens);
 * tapping a day opens its events in a drawer.
 */
export function MonthGrid({
  month,
  events,
  todayKey,
  initialDay,
  mine = false,
  empty,
  below,
}: {
  month: string;
  events: EventSummary[];
  todayKey: string;
  /** The day to open on, when coming back from an event. */
  initialDay?: string;
  /** On My events, so the event page's way back leads there. */
  mine?: boolean;
  /** What the drawer says for a day with no events. */
  empty: ReactNode;
  /** What goes under a day's events in the drawer. */
  below?: (day: string) => ReactNode;
}) {
  // Every day of the month, as "2027-01-09".
  const first = `${month}-01`;
  const days: string[] = [];
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) days.push(d);
  // Weeks start on Monday.
  const leadingBlanks = (weekdayOf(first) + 6) % 7;
  const byDay = eventsByDay(month, events);

  // The day whose events are open in the drawer.
  const [openDay, setOpenDay] = useState<string | null>(initialDay ?? null);
  const dayEvents = (openDay && byDay.get(openDay)) || [];

  return (
    <>
      <div>
        <div aria-hidden className="grid grid-cols-7 border-b border-stroke-weak pb-2 text-center text-tiny font-semibold text-weak">
          {WEEKDAYS.map((w) => (
            <span key={w}>
              <span className="sm:hidden">{w[0]}</span>
              <span className="hidden sm:inline">{w.slice(0, 3)}</span>
            </span>
          ))}
        </div>
        <ol className="grid grid-cols-7 gap-1 pt-2">
          {Array.from({ length: leadingBlanks }, (_, i) => (
            <li key={`blank-${i}`} aria-hidden />
          ))}
          {days.map((d) => (
            <li key={d}>
              <DayCell
                day={d}
                events={byDay.get(d) ?? []}
                isToday={d === todayKey}
                isSelected={d === openDay}
                onSelect={() => setOpenDay(d)}
              />
            </li>
          ))}
        </ol>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-4 text-tiny text-weak">
          {KEY.filter(([mark]) => !mine || !NOT_MINE.includes(mark)).map(([mark, label]) => (
            <li key={mark} className="flex items-center gap-2">
              <span className="flex sm:hidden">
                <Mark kind={mark} />
              </span>
              {/* Wider screens: a small box that looks like the titles do. */}
              <span className={cn("hidden size-4 place-items-center rounded-[4px] border sm:grid", BOX[mark] ?? TITLE[mark])}>
                {mark === "leading" && <Diamond />}
                {mark === "not_going" && <XIcon strokeWidth={3} className="size-3" />}
                {/* Crossed out, as its title is. */}
                {mark === "canceled" && <span className="h-0.5 w-2 rounded-full bg-current" />}
              </span>
              {label}
            </li>
          ))}
        </ul>
      </div>

      <Drawer
        open={openDay !== null}
        onClose={() => setOpenDay(null)}
        title={openDay ? formatDayHeading(openDay, todayKey) : ""}
      >
        {dayEvents.length === 0 ? (
          empty
        ) : (
          <ul className="flex flex-col gap-3">
            {dayEvents.map((e) => (
              <li key={e.id}>
                <EventCard event={e} from={mine ? `me-${openDay}` : openDay!} />
              </li>
            ))}
          </ul>
        )}
        {openDay && below?.(openDay)}
      </Drawer>
    </>
  );
}

function Diamond({ className }: { className?: string }) {
  return <span className={cn("inline-block size-2 rotate-45 rounded-[1px] bg-current", className)} />;
}

/** The member's own events are filled in, a maybe is outlined, and what they're not going to is gray. */
const TITLE = {
  leading: "border-transparent bg-fill-brand text-on-fill",
  going: "border-transparent bg-fill-brand text-on-fill",
  maybe: "border-stroke-selected bg-fill-brand-weak text-brand",
  not_going: "border-transparent bg-fill-weak text-weak",
  none: "border-transparent bg-fill-brand-weak text-brand",
  canceled: "border-transparent bg-fill-error-weak text-error line-through",
};

/** In the key, the palest ones need an edge to be seen at all. */
const BOX: Partial<Record<Kind, string>> = {
  not_going: "border-stroke-weak bg-fill-weak text-weak",
  none: "border-stroke-brand bg-fill-brand-weak",
  canceled: "border-stroke-error bg-fill-error-weak text-error",
};

/** Wider screens show this many titles in a day before "+2 more". */
const TITLES_SHOWN = 2;

function DayCell({
  day,
  events,
  isToday,
  isSelected,
  onSelect,
}: {
  day: string;
  events: EventSummary[];
  isToday: boolean;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const canceled = events.filter((e) => e.canceled).length;
  const fresh = events.filter((e) => e.isNew).length;
  const on = events.map(kindOf);
  const yours = on.filter((m) => m === "going" || m === "maybe").length;
  const leading = on.filter((m) => m === "leading").length;
  const notGoing = on.filter((m) => m === "not_going").length;
  const label = `${formatShortDay(day)}${isToday ? ", today" : ""}: ${
    events.length === 0 ? "no events" : events.length === 1 ? "1 event" : `${events.length} events`
  }${yours > 0 ? `, ${yours} you're going to or might` : ""}${leading > 0 ? `, ${leading} you lead or sweep` : ""}${notGoing > 0 ? `, ${notGoing} you're not going to` : ""}${canceled > 0 ? `, ${canceled} canceled` : ""}${fresh > 0 ? `, ${fresh} new` : ""}`;
  const extra = events.length - TITLES_SHOWN;
  // The member's own events get the room there is, then Team Oregon's. What they're not going to comes last. The drawer lists everything by time.
  const rank = (e: EventSummary) => {
    const response = e.my?.kind === "rsvp" ? e.my.response : null;
    return response === "not_going" ? 3 : e.my ? 0 : e.ours ? 1 : 2;
  };
  const sorted = [...events].sort((a, b) => rank(a) - rank(b));
  const titles = sorted.slice(0, TITLES_SHOWN);

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-haspopup="dialog"
      aria-label={label}
      className={cn(
        "state-layer flex h-16 w-full cursor-pointer flex-col items-center gap-1 overflow-hidden rounded-sm border p-1 sm:h-32 sm:items-stretch",
        isSelected ? "border-2 border-stroke-selected" : "border-stroke-weak",
        events.length > 0 ? "bg-raised" : "bg-base",
      )}
    >
      <span className="flex shrink-0 items-center justify-between">
        <span
          className={cn(
            "grid size-7 place-items-center rounded-full text-small",
            isToday ? "bg-fill-brand font-semibold text-on-fill" : "text-strong",
          )}
        >
          {Number(day.slice(8))}
        </span>
        {fresh > 0 && (
          <span className="hidden sm:block">
            <NavBadge tone="brand">New</NavBadge>
          </span>
        )}
      </span>

      {/* Phones: a dot per event, up to three. */}
      <span className="flex items-center gap-1 sm:hidden">
        {sorted.slice(0, 3).map((e) => (
          <Mark key={e.id} kind={kindOf(e)} />
        ))}
      </span>
      {fresh > 0 && <span className="text-tiny leading-none font-semibold text-brand sm:hidden">New</span>}

      {/* Wider screens: short titles. */}
      <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
        {titles.map((e) => (
          <span
            key={e.id}
            className={cn(
              "rounded-[4px] border px-1 text-left text-tiny",
              // One line each when there's more to come, so "+2 more" fits.
              extra > 0 ? "line-clamp-1 shrink-0 break-all" : "line-clamp-2 break-words",
              TITLE[kindOf(e)],
            )}
          >
            {kindOf(e) === "leading" && (
              <Diamond className="mr-1 ml-0.5 align-[1px]" />
            )}
            {kindOf(e) === "not_going" && <XIcon strokeWidth={3} className="mr-0.5 inline size-3.5 align-[-2px]" />}
            {e.cafeStop && <CoffeeIcon className="mr-1 inline size-3.5 align-[-2px]" />}
            {e.title}
          </span>
        ))}
        {extra > 0 && <span className="px-1 text-left text-tiny text-weak">+{extra} more</span>}
      </span>
    </button>
  );
}
