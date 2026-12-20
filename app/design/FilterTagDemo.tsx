"use client";

import { useState } from "react";
import { FilterTag } from "@/components/ui";

const disciplines = ["Road", "Gravel", "Mountain", "Cyclocross", "Track"];

/** Clickable filter tags, so the selected look can be tried on /design. */
export function FilterTagDemo() {
  const [selected, setSelected] = useState<string[]>(["Road"]);
  const toggle = (name: string) =>
    setSelected((current) => (current.includes(name) ? current.filter((n) => n !== name) : [...current, name]));
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Show disciplines">
      {disciplines.map((name) => (
        <FilterTag key={name} selected={selected.includes(name)} onClick={() => toggle(name)}>
          {name}
        </FilterTag>
      ))}
      <FilterTag selected={false} disabled>
        E-bike
      </FilterTag>
    </div>
  );
}
