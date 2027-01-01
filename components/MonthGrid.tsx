"use client";

import { useState, type ReactNode } from "react";
import { EventCard } from "@/components/EventCard";
import { Drawer, NavBadge, cn } from "@/components/ui";
import { CoffeeIcon } from "@/components/ui/icons";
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
  const label = `${formatShortDay(day)}${isToday ? ", today" : ""}: ${
    events.length === 0 ? "no events" : events.length === 1 ? "1 event" : `${events.length} events`
  }${canceled > 0 ? `, ${canceled} canceled` : ""}${fresh > 0 ? `, ${fresh} new` : ""}`;
  const extra = events.length - TITLES_SHOWN;
  // Team Oregon's own get the room there is. The drawer lists everything by time.
  const titles = [...events.filter((e) => e.ours), ...events.filter((e) => !e.ours)].slice(0, TITLES_SHOWN);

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
      <span className="flex gap-1 sm:hidden">
        {events.slice(0, 3).map((e) => (
          <span key={e.id} className={cn("size-1.5 rounded-full", e.canceled ? "bg-fill-error" : "bg-fill-brand")} />
        ))}
      </span>
      {fresh > 0 && <span className="text-tiny leading-none font-semibold text-brand sm:hidden">New</span>}

      {/* Wider screens: short titles. */}
      <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
        {titles.map((e) => (
          <span
            key={e.id}
            className={cn(
              "rounded-[4px] px-1 text-left text-tiny",
              // One line each when there's more to come, so "+2 more" fits.
              extra > 0 ? "line-clamp-1 shrink-0 break-all" : "line-clamp-2 break-words",
              e.canceled ? "bg-fill-error-weak text-error line-through" : "bg-fill-brand-weak text-brand",
            )}
          >
            {e.cafeStop && <CoffeeIcon className="mr-1 inline size-3.5 align-[-2px]" />}
            {e.title}
          </span>
        ))}
        {extra > 0 && <span className="px-1 text-left text-tiny text-weak">+{extra} more</span>}
      </span>
    </button>
  );
}
