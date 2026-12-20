"use client";

import { useState } from "react";
import { EventCard } from "@/components/EventCard";
import { Button, FilterTag, Heading } from "@/components/ui";
import { eventTypeLabels, type EventSummary, type EventType } from "@/lib/event-types";
import { formatDayHeading } from "@/lib/format";

const typeFilterLabels: Record<EventType, string> = {
  ride: "Rides",
  race: "Races",
  community: "Community",
  off_bike: "Off-bike",
};

/**
 * Upcoming events grouped by day, with filter tags for event type and
 * discipline. No tag selected in a row means "show all" for that row.
 */
export function UpcomingList({ events, todayKey }: { events: EventSummary[]; todayKey: string }) {
  const [types, setTypes] = useState<EventType[]>([]);
  const [disciplines, setDisciplines] = useState<string[]>([]);

  const typeOptions = (Object.keys(eventTypeLabels) as EventType[]).filter((t) => events.some((e) => e.type === t));
  const disciplineOptions = [
    ...new Map(events.filter((e) => e.discipline).map((e) => [e.discipline!.id, e.discipline!.name])),
  ];

  const shown = events.filter(
    (e) =>
      (types.length === 0 || types.includes(e.type)) &&
      (disciplines.length === 0 || (e.discipline && disciplines.includes(e.discipline.id))),
  );
  const days = new Map<string, EventSummary[]>();
  for (const e of shown) days.set(e.listDay, [...(days.get(e.listDay) ?? []), e]);
  const filtered = types.length > 0 || disciplines.length > 0;

  return (
    <div className="flex flex-col gap-8">
      {events.length > 0 && (
        <div className="flex flex-col gap-3">
          <FilterRow label="Event type">
            {typeOptions.map((t) => (
              <FilterTag key={t} selected={types.includes(t)} onClick={() => setTypes(toggle(types, t))}>
                {typeFilterLabels[t]}
              </FilterTag>
            ))}
          </FilterRow>
          {disciplineOptions.length > 0 && (
            <FilterRow label="Discipline">
              {disciplineOptions.map(([id, name]) => (
                <FilterTag
                  key={id}
                  selected={disciplines.includes(id)}
                  onClick={() => setDisciplines(toggle(disciplines, id))}
                >
                  {name}
                </FilterTag>
              ))}
            </FilterRow>
          )}
        </div>
      )}

      {shown.length === 0 ? (
        <div className="flex flex-col items-start gap-4 rounded-lg border border-stroke-weak bg-sunken p-6">
          <p className="text-strong">
            {filtered ? "No upcoming events match these filters." : "No events in the next two months yet."}
          </p>
          {filtered && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setTypes([]);
                setDisciplines([]);
              }}
            >
              Show all events
            </Button>
          )}
        </div>
      ) : (
        [...days].map(([day, dayEvents]) => (
          <section key={day} className="flex flex-col gap-3" aria-label={formatDayHeading(day, todayKey)}>
            <Heading level={2} size={4}>
              {formatDayHeading(day, todayKey)}
            </Heading>
            <ul className="flex flex-col gap-3">
              {dayEvents.map((e) => (
                <li key={e.id}>
                  <EventCard event={e} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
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
