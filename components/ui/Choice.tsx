"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "./cn";
import { ErrorMessage, LabelText } from "./Field";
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
          <CheckIcon className="pointer-events-none absolute size-6 text-on-fill opacity-0 peer-checked:opacity-100" />
        ) : (
          <span className="pointer-events-none absolute size-3 rounded-full bg-on-fill opacity-0 peer-checked:opacity-100" />
        )}
      </span>
      <span className="flex flex-col pt-1">
        <span className="text-small text-strong group-has-disabled/choice:text-disabled">{label}</span>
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
 * On/off switch, for a setting that opens or closes part of a form.
 * `size="sm"` is as tall as a line of text, to sit beside small buttons.
 */
export function Switch({ label, hint, className, size = "md", ...props }: Omit<ChoiceProps, "size"> & { size?: "sm" | "md" }) {
  const small = size === "sm";
  return (
    <label
      className={cn(
        "group/choice flex cursor-pointer has-disabled:cursor-not-allowed",
        small ? "items-center gap-2" : "items-start gap-3",
        className,
      )}
    >
      <span className="relative shrink-0">
        <input
          type="checkbox"
          role="switch"
          className={cn(
            "peer block cursor-pointer appearance-none rounded-full border border-stroke-strong bg-raised " +
              "checked:border-transparent checked:bg-fill-selected " +
              "disabled:cursor-not-allowed disabled:border-stroke-disabled disabled:bg-fill-disabled",
            small ? "h-5 w-9" : "h-8 w-14",
          )}
          {...props}
        />
        <span
          className={cn(
            "pointer-events-none absolute top-1 left-1 rounded-full bg-icon transition-transform peer-checked:bg-on-fill motion-reduce:transition-none",
            small ? "size-3 peer-checked:translate-x-4" : "size-6 peer-checked:translate-x-6",
          )}
        />
      </span>
      <span className={cn("flex flex-col", !small && "pt-1")}>
        <span className={cn("text-strong group-has-disabled/choice:text-disabled", small ? "text-tiny" : "text-small")}>{label}</span>
        {hint && <span className="text-tiny text-weak">{hint}</span>}
      </span>
    </label>
  );
}

/**
 * Groups checkboxes or radios under one question, as in the kit. For
 * checkboxes, `needsOne` says what's wrong when none is ticked.
 */
export function ChoiceGroup({
  legend,
  hint,
  error,
  missing,
  needsOne,
  optional,
  marker,
  children,
}: {
  legend: string;
  hint?: ReactNode;
  error?: string;
  /** What to say when a required choice isn't made. */
  missing?: string;
  needsOne?: string;
  optional?: boolean;
  /** false: no star or "(optional)", for settings that apply straight away. */
  marker?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const { errorFor, onInvalid, clear } = useFieldError(error, missing);
  const shown = errorFor();
  // One of the boxes carries the problem for the whole group, so the form can't be sent.
  const check = (group: HTMLFieldSetElement | null) => {
    if (!group || !needsOne) return;
    const boxes = [...group.querySelectorAll<HTMLInputElement>("input[type=checkbox]")];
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
      <legend className="contents">
        <LabelText label={legend} optional={optional} marker={marker} />
      </legend>
      <div className="flex flex-col gap-4 pt-2">{children}</div>
      {/* An error takes the hint's place until it's fixed, as on other fields. */}
      {(shown || hint) && (
        <div className="pt-2">
          {shown ? (
            <ErrorMessage id={`${id}-error`}>{shown}</ErrorMessage>
          ) : (
            <p id={`${id}-hint`} className="text-tiny text-weak">
              {hint}
            </p>
          )}
        </div>
      )}
    </fieldset>
  );
}
