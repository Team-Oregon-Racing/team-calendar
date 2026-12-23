"use client";

import Link from "next/link";
import { useState } from "react";
import { EventCard } from "@/components/EventCard";
import { EmptyEvents, useEventFilters, type DisciplineOption } from "@/components/EventFilters";
import { ButtonLink, Heading, TextLink, cn } from "@/components/ui";
import type { EventSummary } from "@/lib/event-types";
import { addDays, dayKey, formatDayHeading, formatMonth, formatMonthName, formatShortDay } from "@/lib/format";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * Month grid with the same filters as the home page. Each day shows dots
 * (phones) or short titles (wider screens); tapping a day lists its events
 * below the grid.
 */
export function MonthCalendar({
  month,
  prevMonth,
  nextMonth,
  events,
  todayKey,
  disciplines,
  initialDay,
}: {
  month: string;
  prevMonth: string;
  nextMonth: string;
  events: EventSummary[];
  todayKey: string;
  disciplines: DisciplineOption[];
  /** The day to open on, when coming back from an event. */
  initialDay?: string;
}) {
  const { matches, filtered, clear, bar } = useEventFilters(events, { allTypes: true, disciplineOptions: disciplines });

  // Every day of the month, as "2027-01-09".
  const first = `${month}-01`;
  const days: string[] = [];
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) days.push(d);
  const leadingBlanks = new Date(`${first}T12:00:00Z`).getUTCDay();

  // Events on each day; a multi-day event shows on every day it covers.
  const byDay = new Map<string, EventSummary[]>();
  for (const e of events.filter(matches)) {
    const last = e.endsAt ? dayKey(e.endsAt) : dayKey(e.startsAt);
    for (let d = dayKey(e.startsAt); d <= last; d = addDays(d, 1)) {
      if (d.startsWith(month)) byDay.set(d, [...(byDay.get(d) ?? []), e]);
    }
  }

  const defaultDay = todayKey.startsWith(month) ? todayKey : (days.find((d) => byDay.has(d)) ?? first);
  const [picked, setPicked] = useState<string | null>(initialDay ?? null);
  // A picked day from another month (after moving months) falls back to the default.
  const selected = picked && picked.startsWith(month) ? picked : defaultDay;
  const selectedEvents = byDay.get(selected) ?? [];

  return (
    <div className="flex flex-col gap-8">
      <nav aria-label="Months" className="flex items-start justify-between gap-4">
        <TextLink
          as={Link}
          href={`/calendar?month=${prevMonth}`}
          aria-label={`Previous month, ${formatMonth(prevMonth)}`}
          className="text-small whitespace-nowrap"
        >
          ← <MonthName month={prevMonth} />
        </TextLink>
        <div className="flex flex-col items-center gap-1">
          <Heading level={2} size={3} className="whitespace-nowrap">
            {formatMonth(month)}
          </Heading>
          <ButtonLink as={Link} href="/calendar" size="sm" onClick={() => setPicked(todayKey)}>
            Today
          </ButtonLink>
        </div>
        <TextLink
          as={Link}
          href={`/calendar?month=${nextMonth}`}
          aria-label={`Next month, ${formatMonth(nextMonth)}`}
          className="text-small whitespace-nowrap"
        >
          <MonthName month={nextMonth} /> →
        </TextLink>
      </nav>

      {bar}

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
                isSelected={d === selected}
                onSelect={() => setPicked(d)}
              />
            </li>
          ))}
        </ol>
      </div>

      <section className="flex flex-col gap-4" aria-live="polite" aria-label="Events on the chosen day">
        <Heading level={2} size={4}>
          {formatDayHeading(selected, todayKey)}
        </Heading>
        {selectedEvents.length === 0 ? (
          <EmptyEvents filtered={filtered} onClear={clear}>
            {filtered ? "No events on this day match these filters." : "No events on this day."}
          </EmptyEvents>
        ) : (
          <ul className="flex flex-col gap-4">
            {selectedEvents.map((e) => (
              <li key={e.id}>
                <EventCard event={e} from={selected} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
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
  const label = `${formatShortDay(day)}${isToday ? ", today" : ""}: ${
    events.length === 0 ? "no events" : events.length === 1 ? "1 event" : `${events.length} events`
  }`;
  const extra = events.length - TITLES_SHOWN;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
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
          <span key={e.id} className={cn("size-1.5 rounded-full", e.canceled ? "bg-stroke-strong" : "bg-fill-brand")} />
        ))}
      </span>

      {/* Wider screens: short titles. */}
      <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
        {events.slice(0, TITLES_SHOWN).map((e) => (
          <span
            key={e.id}
            className={cn(
              "line-clamp-2 rounded-[4px] bg-fill-brand-weak px-1 text-left text-tiny break-words text-brand",
              e.canceled && "text-weak line-through",
            )}
          >
            {e.rideType === "cafe" && "☕ "}
            {e.title}
          </span>
        ))}
        {extra > 0 && <span className="px-1 text-left text-tiny text-weak">+{extra} more</span>}
      </span>
    </button>
  );
}
