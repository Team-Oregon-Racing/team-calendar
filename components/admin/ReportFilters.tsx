"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Select, TextInput, cn } from "@/components/ui";

type Values = { range: string; from: string; to: string; scope: string; kind: string; discipline: string };
type Options = { value: string; label: string }[];

/** What a report covers. Each choice goes in the address straight away, and the page comes back with the new numbers. */
export function ReportFilters({
  values,
  ranges,
  scopes,
  kinds,
  disciplines,
}: {
  values: Values;
  ranges: Options;
  scopes: Options;
  kinds: Options;
  disciplines: Options;
}) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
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
    <div aria-busy={pending} className={cn("grid gap-4 sm:grid-cols-2 print:hidden", pending && "opacity-60")}>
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
  );
}
