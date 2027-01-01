"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "./cn";
import { LabelText } from "./Field";
import { StarIcon } from "./icons";

function Mark({ kind, on, className }: { kind: "star" | "spice"; on: boolean; className: string }) {
  if (kind === "star") {
    return <StarIcon className={cn(className, on ? "fill-current text-brand" : "text-icon")} />;
  }
  return <span className={cn("leading-none text-strong", !on && "opacity-30 grayscale")}>🌶️</span>;
}

/**
 * Rate something with stars, or chilies for how spicy it was. Tapping the
 * same one again clears it. `labels` names each step, and sets how many
 * there are.
 */
export function RatingInput({
  legend,
  name,
  labels,
  kind = "star",
  defaultValue,
  onChange,
}: {
  legend: ReactNode;
  name: string;
  labels: string[];
  kind?: "star" | "spice";
  defaultValue?: number | null;
  onChange?: (value: number | null) => void;
}) {
  const id = useId();
  const [value, setValue] = useState(defaultValue ?? null);
  function pick(n: number | null) {
    setValue(n);
    onChange?.(n);
  }
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="contents">
        <LabelText label={legend} optional />
      </legend>
      <div className="-ml-2 flex flex-wrap items-center">
        {labels.map((label, i) => {
          const n = i + 1;
          return (
            <label
              key={n}
              // `relative` keeps the hidden input here, or focusing it could scroll a drawer.
              className="state-layer relative grid size-12 cursor-pointer place-items-center rounded-sm text-h3 has-focus-visible:outline-2 has-focus-visible:outline-stroke-selected"
            >
              <input
                type="radio"
                name={name}
                value={n}
                checked={value === n}
                aria-describedby={`${id}-chosen`}
                aria-label={`${n} of ${labels.length}: ${label}`}
                onChange={() => pick(n)}
                onClick={() => value === n && pick(null)}
                className="sr-only"
              />
              <Mark kind={kind} on={value !== null && n <= value} className="size-8" />
            </label>
          );
        })}
      </div>
      <p id={`${id}-chosen`} className="text-tiny text-weak">
        {value ? labels[value - 1] : "Not rated"}
      </p>
    </fieldset>
  );
}

/** A rating to read, such as an average of 4.3 stars, to the nearest half. */
export function RatingMarks({ value, max, kind = "star" }: { value: number; max: number; kind?: "star" | "spice" }) {
  const shown = Math.round(value * 2) / 2;
  return (
    <span
      role="img"
      aria-label={`${value} of ${max} ${kind === "star" ? "stars" : "chilies"}`}
      className="inline-flex items-center gap-0.5 align-middle"
    >
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className="relative">
          <Mark kind={kind} on={i + 1 <= shown} className="size-5" />
          {i + 0.5 === shown && (
            <span className="absolute inset-0 [clip-path:inset(0_50%_0_0)]">
              <Mark kind={kind} on className="size-5" />
            </span>
          )}
        </span>
      ))}
    </span>
  );
}
