"use client";

import { useId, useState, type ReactNode } from "react";
import { Button, ChevronDownIcon, FilterTag, cn } from "@/components/ui";
import { eventTypeLabels, type EventSummary, type EventType } from "@/lib/event-types";

const typeFilterLabels: Record<EventType, string> = {
  ride: "Rides",
  race: "Races",
  community: "Skills clinics",
  off_bike: "Off-bike",
};

export type DisciplineOption = { id: string; name: string };

/**
 * Filter tags for event type, discipline and OBRA races, used by the upcoming list and
 * the month calendar. No tag selected in a row means "show all" for that row.
 *
 * The tags stay hidden behind a "Filter by" button, which says how many are on.
 *
 * By default the tags offered are the ones the events have. The calendar
 * passes `allTypes` and `disciplineOptions` so the tags stay put from month
 * to month.
 */
export function useEventFilters(
  events: EventSummary[],
  { allTypes, disciplineOptions }: { allTypes?: boolean; disciplineOptions?: DisciplineOption[] } = {},
) {
  const [types, setTypes] = useState<EventType[]>([]);
  const [disciplines, setDisciplines] = useState<string[]>([]);
  const [obraOnly, setObraOnly] = useState(false);
  const [open, setOpen] = useState(false);
  const rowsId = useId();

  const typeOptions = (Object.keys(eventTypeLabels) as EventType[]).filter(
    (t) => allTypes || events.some((e) => e.type === t),
  );
  const disciplineChoices =
    disciplineOptions ??
    [...new Map(events.filter((e) => e.discipline).map((e) => [e.discipline!.id, e.discipline!.name]))].map(
      ([id, name]) => ({ id, name }),
    );

  const matches = (e: EventSummary) =>
    (!obraOnly || e.fromObra) &&
    (types.length === 0 || types.includes(e.type)) &&
    (disciplines.length === 0 || (e.discipline !== null && disciplines.includes(e.discipline.id)));

  const filtered = types.length > 0 || disciplines.length > 0 || obraOnly;
  const count = types.length + disciplines.length + (obraOnly ? 1 : 0);
  const clear = () => {
    setTypes([]);
    setDisciplines([]);
    setObraOnly(false);
  };

  const bar = (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <Button variant="secondary" size="sm" aria-expanded={open} aria-controls={rowsId} onClick={() => setOpen(!open)}>
          {count > 0 ? `Filter by (${count})` : "Filter by"}
          <ChevronDownIcon className={cn("size-4", open && "rotate-180")} />
        </Button>
        {filtered && (
          <Button variant="tertiary" size="sm" onClick={clear}>
            Clear filters
          </Button>
        )}
      </div>
    <div id={rowsId} hidden={!open} className={cn("flex-col gap-3", open && "flex")}>
      <FilterRow label="Event type">
        {typeOptions.map((t) => (
          <FilterTag key={t} selected={types.includes(t)} onClick={() => setTypes(toggle(types, t))}>
            {typeFilterLabels[t]}
          </FilterTag>
        ))}
      </FilterRow>
      {disciplineChoices.length > 0 && (
        <FilterRow label="Discipline">
          {disciplineChoices.map(({ id, name }) => (
            <FilterTag key={id} selected={disciplines.includes(id)} onClick={() => setDisciplines(toggle(disciplines, id))}>
              {name}
            </FilterTag>
          ))}
        </FilterRow>
      )}
      {(allTypes || obraOnly || events.some((e) => e.fromObra)) && (
        <FilterRow label="Source">
          <FilterTag selected={obraOnly} onClick={() => setObraOnly(!obraOnly)}>
            OBRA
          </FilterTag>
        </FilterRow>
      )}
    </div>
    </div>
  );

  return { matches, filtered, clear, bar };
}

/** Grey box for "nothing to show", with a button to clear the filters when they are why. */
export function EmptyEvents({ filtered, onClear, children }: { filtered: boolean; onClear: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-lg border border-stroke-weak bg-sunken p-6">
      <p className="text-strong">{children}</p>
      {filtered && (
        <Button variant="secondary" size="sm" onClick={onClear}>
          Show all events
        </Button>
      )}
    </div>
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
