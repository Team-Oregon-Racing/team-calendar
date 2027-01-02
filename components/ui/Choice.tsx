"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "./cn";
import { ErrorMessage, Hint, LabelText } from "./Field";
import { CheckIcon } from "./icons";
import { useFieldError } from "./useFieldError";

type ChoiceProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: ReactNode;
  hint?: ReactNode;
};

// The kit's 32px box or circle. The real input stays in the page (for
// keyboards and screen readers) and is styled to look like the kit.
const box =
  "peer size-8 shrink-0 cursor-pointer appearance-none border border-stroke-strong bg-raised " +
  "checked:border-transparent checked:bg-fill-selected " +
  "group-data-[invalid]:border-2 group-data-[invalid]:border-stroke-error-strong " +
  "disabled:cursor-not-allowed disabled:border-stroke-disabled disabled:bg-fill-disabled";

function Choice({ type, label, hint, className, ...props }: ChoiceProps & { type: "checkbox" | "radio" }) {
  return (
    <label className={cn("group/choice flex cursor-pointer items-start gap-3 has-disabled:cursor-not-allowed", className)}>
      <span className="relative grid shrink-0 place-items-center">
        <input type={type} className={cn(box, type === "checkbox" ? "rounded-[4px]" : "rounded-full")} {...props} />
        {type === "checkbox" ? (
          <CheckIcon className="pointer-events-none absolute size-6 text-on-fill opacity-0 peer-checked:opacity-100 peer-disabled:text-weak" />
        ) : (
          <span className="pointer-events-none absolute size-3 rounded-full bg-on-fill opacity-0 peer-checked:opacity-100" />
        )}
      </span>
      <span className="flex flex-col pt-1">
        {/* One that's ticked for good still has something to say, so it stays readable. */}
        <span className="text-small text-strong group-has-[:disabled:not(:checked)]/choice:text-disabled">{label}</span>
        {hint && <span className="text-tiny text-weak">{hint}</span>}
      </span>
    </label>
  );
}

export function Checkbox(props: ChoiceProps) {
  return <Choice type="checkbox" {...props} />;
}

export function Radio(props: ChoiceProps) {
  return <Choice type="radio" {...props} />;
}

/**
 * One of a few short choices joined in a row, with or without icons. Use them in a
 * ChoiceGroup with `joined`. The chosen one is filled and bolder.
 */
export function RadioSegment({ label, icon, className, ...props }: Omit<ChoiceProps, "hint"> & { icon?: ReactNode }) {
  return (
    <label
      className={cn(
        "state-layer group/choice relative flex h-10 cursor-pointer items-center gap-1 border border-stroke-strong bg-raised text-tiny whitespace-nowrap text-strong " +
          "not-first:-ml-px first:rounded-l-sm last:rounded-r-sm " +
          "has-checked:z-10 has-checked:border-transparent has-checked:bg-fill-selected has-checked:font-semibold has-checked:text-on-fill " +
          "has-focus-visible:z-20 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-fill-selected " +
          "has-disabled:cursor-not-allowed has-disabled:border-stroke-disabled has-disabled:text-disabled",
        icon ? "px-2 sm:gap-2 sm:px-3" : "px-4",
        className,
      )}
    >
      <input type="radio" className="sr-only" {...props} />
      {icon && <span className="shrink-0 *:size-4">{icon}</span>}
      {label}
    </label>
  );
}

/** On/off switch, for a setting that opens or closes part of a form. */
export function Switch({ label, hint, className, ...props }: ChoiceProps) {
  return (
    <label className={cn("group/choice flex cursor-pointer items-start gap-3 has-disabled:cursor-not-allowed", className)}>
      <span className="relative shrink-0">
        <input
          type="checkbox"
          role="switch"
          className={
            "peer block h-8 w-14 cursor-pointer appearance-none rounded-full border border-stroke-strong bg-raised " +
            "checked:border-transparent checked:bg-fill-selected " +
            "disabled:cursor-not-allowed disabled:border-stroke-disabled disabled:bg-fill-disabled"
          }
          {...props}
        />
        <span className="pointer-events-none absolute top-1 left-1 size-6 rounded-full bg-icon transition-transform peer-checked:translate-x-6 peer-checked:bg-on-fill motion-reduce:transition-none" />
      </span>
      <span className="flex flex-col pt-1">
        <span className="text-small text-strong group-has-disabled/choice:text-disabled">{label}</span>
        {hint && <span className="text-tiny text-weak">{hint}</span>}
      </span>
    </label>
  );
}

/**
 * Groups checkboxes or radios under one question, as in the kit. For
 * checkboxes, `needsOne` says what's wrong when none is ticked, other than
 * ones that can't be changed.
 */
export function ChoiceGroup({
  legend,
  legendHidden,
  hint,
  error,
  missing,
  needsOne,
  optional,
  marker,
  joined,
  children,
}: {
  legend: string;
  /** Keeps the legend for screen readers only, when the choices speak for themselves. */
  legendHidden?: boolean;
  hint?: ReactNode;
  error?: string;
  /** What to say when a required choice isn't made. */
  missing?: string;
  needsOne?: string;
  optional?: boolean;
  /** false: no star or "(optional)", for settings that apply straight away. */
  marker?: boolean;
  /** The choices are RadioSegments, joined in a row. */
  joined?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const { errorFor, onInvalid, clear } = useFieldError(error, missing);
  const shown = errorFor();
  // One of the boxes carries the problem for the whole group, so the form can't be sent.
  const check = (group: HTMLFieldSetElement | null) => {
    if (!group || !needsOne) return;
    const boxes = [...group.querySelectorAll<HTMLInputElement>("input[type=checkbox]:enabled")];
    boxes[0]?.setCustomValidity(boxes.some((b) => b.checked) ? "" : needsOne);
  };
  return (
    <fieldset
      ref={check}
      className="group flex flex-col gap-1"
      data-invalid={shown ? "" : undefined}
      aria-describedby={shown ? `${id}-error` : hint ? `${id}-hint` : undefined}
      onInvalidCapture={onInvalid}
      onChange={(e) => {
        check(e.currentTarget);
        clear();
      }}
    >
      <legend className={legendHidden ? "sr-only" : "contents"}>
        <LabelText label={legend} optional={optional} marker={marker} />
      </legend>
      {joined ? (
        // isolate: the chosen one sits over its neighbours' borders, not over the navigation.
        <div className={cn("isolate flex", !legendHidden && "pt-2")}>{children}</div>
      ) : (
        <div className="flex flex-col gap-4 pt-2">{children}</div>
      )}
      {/* An error takes the hint's place until it's fixed, as on other fields. */}
      {(shown || hint) && (
        <div className="pt-2">
          {shown ? (
            <ErrorMessage id={`${id}-error`}>{shown}</ErrorMessage>
          ) : (
            <Hint id={`${id}-hint`}>{hint}</Hint>
          )}
        </div>
      )}
    </fieldset>
  );
}
