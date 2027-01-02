"use client";

import { usePathname, useRouter } from "next/navigation";
import { useId, useState, useTransition, type ReactNode } from "react";
import { Button, ChevronDownIcon, Select, TextInput, cn } from "@/components/ui";

type Values = { range: string; from: string; to: string; scope: string; kind: string; discipline: string };
type Options = { value: string; label: string }[];

/** What a report covers until something is chosen: the same as readChoices in lib/reports. */
const DEFAULTS = { range: "year", scope: "all", kind: "", discipline: "" };

/**
 * What a report covers, behind a button as on the calendar. `beside` goes at the
 * other end of its row, or above it when they don't both fit. Each choice goes in the address straight away, and the page comes back with the new numbers.
 */
export function ReportFilters({
  values,
  ranges,
  scopes,
  kinds,
  disciplines,
  beside,
}: {
  values: Values;
  ranges: Options;
  scopes: Options;
  kinds: Options;
  disciplines: Options;
  beside?: ReactNode;
}) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const fieldsId = useId();
  const [now, setNow] = useState(values);

  function choose(change: Partial<Values>) {
    const next = { ...now, ...change };
    setNow(next);
    // A date that's only half typed is empty: wait for the rest.
    if (next.range === "custom" && (!next.from || !next.to)) return;
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value && !(next.range !== "custom" && (key === "from" || key === "to")) && value !== "all") params.set(key, value);
    }
    start(() => router.replace(`${path}?${params}`, { scroll: false }));
  }

  const filtered = now.range !== DEFAULTS.range || now.scope !== DEFAULTS.scope || now.kind !== "" || now.discipline !== "";

  const select = (key: keyof Values, label: string, options: Options) => (
    <Select label={label} marker={false} value={now[key]} onChange={(e) => choose({ [key]: e.target.value })}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  );

  return (
    <div aria-busy={pending} className="flex flex-col gap-4 print:hidden">
      {/* Wrapping in reverse puts `beside` above when there's no room for both. */}
      <div className="flex flex-wrap-reverse items-center justify-between gap-x-2 gap-y-4">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" aria-expanded={open} aria-controls={fieldsId} onClick={() => setOpen(!open)}>
            Filter
            <ChevronDownIcon className={cn("size-4", open && "rotate-180")} />
          </Button>
          {filtered && (
            <Button variant="tertiary" size="sm" className="px-2" onClick={() => choose(DEFAULTS)}>
              Clear filters
            </Button>
          )}
        </div>
        {beside && <div className="flex flex-wrap gap-2">{beside}</div>}
      </div>
      <div id={fieldsId} hidden={!open} className={cn("gap-4 sm:grid-cols-2", open && "grid", pending && "opacity-60")}>
      {select("range", "Dates", ranges)}
      {select("scope", "Which events", scopes)}
      {now.range === "custom" && (
        <>
          <TextInput label="From" marker={false} type="date" value={now.from} max={now.to} onChange={(e) => choose({ from: e.target.value })} />
          <TextInput label="To" marker={false} type="date" value={now.to} min={now.from} onChange={(e) => choose({ to: e.target.value })} />
        </>
      )}
      {select("kind", "Kind of event", [{ value: "", label: "Any" }, ...kinds])}
      {select("discipline", "Discipline", [{ value: "", label: "Any" }, ...disciplines])}
      </div>
    </div>
  );
}
