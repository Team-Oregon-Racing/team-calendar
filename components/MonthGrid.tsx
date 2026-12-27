"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { EventCard } from "@/components/EventCard";
import { ArrowLink, Drawer, Heading, cn } from "@/components/ui";
import type { EventSummary } from "@/lib/event-types";
import { addDays, dayKey, formatDayHeading, formatMonth, formatMonthName, formatShortDay } from "@/lib/format";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The month's name, between links to the ones either side. Leave out a link where the calendar ends. */
export function MonthNav({ month, prev, next }: { month: string; prev?: MonthLink; next?: MonthLink }) {
  return (
    <nav aria-label="Months" className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
      <span>
        {prev && (
          <ArrowLink
            as={Link}
            href={prev.href}
            scroll={false}
            aria-label={`Previous month, ${formatMonth(prev.month)}`}
            className="whitespace-nowrap"
          >
            <MonthName month={prev.month} />
          </ArrowLink>
        )}
      </span>
      <Heading level={2} size={3} className="whitespace-nowrap">
        {formatMonth(month)}
      </Heading>
      <span className="text-right">
        {next && (
          <ArrowLink
            as={Link}
            arrow="next"
            href={next.href}
            scroll={false}
            aria-label={`Next month, ${formatMonth(next.month)}`}
            className="whitespace-nowrap"
          >
            <MonthName month={next.month} />
          </ArrowLink>
        )}
      </span>
    </nav>
  );
}

type MonthLink = { month: string; href: string };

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
}) {
  // Every day of the month, as "2027-01-09".
  const first = `${month}-01`;
  const days: string[] = [];
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) days.push(d);
  const leadingBlanks = new Date(`${first}T12:00:00Z`).getUTCDay();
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
      </Drawer>
    </>
  );
}

/** "Nov" on phones, "November" on wider screens. */
function MonthName({ month }: { month: string }) {
  const name = formatMonthName(month);
  return (
    <>
      <span className="sm:hidden">{name.slice(0, 3)}</span>
      <span className="hidden sm:inline">{name}</span>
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
  const label = `${formatShortDay(day)}${isToday ? ", today" : ""}: ${
    events.length === 0 ? "no events" : events.length === 1 ? "1 event" : `${events.length} events`
  }${canceled > 0 ? `, ${canceled} canceled` : ""}`;
  const extra = events.length - TITLES_SHOWN;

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
      <span
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-full text-small sm:self-start",
          isToday ? "bg-fill-brand font-semibold text-on-fill" : "text-strong",
        )}
      >
        {Number(day.slice(8))}
      </span>

      {/* Phones: a dot per event, up to three. */}
      <span className="flex gap-1 sm:hidden">
        {events.slice(0, 3).map((e) => (
          <span key={e.id} className={cn("size-1.5 rounded-full", e.canceled ? "bg-fill-error" : "bg-fill-brand")} />
        ))}
      </span>

      {/* Wider screens: short titles. */}
      <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
        {events.slice(0, TITLES_SHOWN).map((e) => (
          <span
            key={e.id}
            className={cn(
              "line-clamp-2 rounded-[4px] px-1 text-left text-tiny break-words",
              e.canceled ? "bg-fill-error-weak text-error line-through" : "bg-fill-brand-weak text-brand",
            )}
          >
            {e.cafeStop && "☕ "}
            {e.title}
          </span>
        ))}
        {extra > 0 && <span className="px-1 text-left text-tiny text-weak">+{extra} more</span>}
      </span>
    </button>
  );
}
