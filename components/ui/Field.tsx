"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";
import { ChevronDownIcon, ErrorIcon, InfoIcon, XIcon } from "./icons";
import { useFieldError } from "./useFieldError";

/**
 * Question text with the kit's required star or "(optional)" marker.
 * `marker={false}` leaves both off, for settings that apply straight away
 * rather than questions in a form.
 */
export function LabelText({ label, optional, marker = true }: { label: ReactNode; optional?: boolean; marker?: boolean }) {
  return (
    <span className="flex items-baseline gap-1 text-small text-strong">
      {label}
      {!marker ? null : optional ? (
        <span className="text-tiny text-weak">(optional)</span>
      ) : (
        // The control itself tells screen readers it is required.
        <span aria-hidden className="text-weak">
          *
        </span>
      )}
    </span>
  );
}

/** Red error line with an icon, shown above the control as in the kit. */
export function ErrorMessage({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="flex items-center gap-2 py-1 text-tiny font-semibold text-error">
      <ErrorIcon className="size-6 shrink-0 text-icon-error" />
      {children}
    </p>
  );
}

type FieldProps = {
  label: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
};

/** Label and error message above a form control, and a hint below it, so controls side by side line up. */
export function Field({ label, hint, error, optional, children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex w-full flex-col gap-1">
      <label htmlFor={id}>
        <LabelText label={label} optional={optional} />
      </label>
      {error && <ErrorMessage id={errorId}>{error}</ErrorMessage>}
      {children({ id, describedBy, invalid: Boolean(error) })}
      {hint && (
        <p id={hintId} className="flex items-start gap-1 text-tiny text-weak">
          <InfoIcon className="size-5 shrink-0 text-icon" />
          <span>{hint}</span>
        </p>
      )}
    </div>
  );
}

const control =
  "w-full rounded-sm bg-raised px-4 text-small placeholder:text-placeholder " +
  "disabled:cursor-not-allowed disabled:border-stroke-disabled disabled:bg-fill-disabled disabled:text-disabled";

function border(invalid: boolean) {
  return invalid ? "border-2 border-stroke-error-strong bg-fill-error-weak" : "border border-stroke-strong";
}

type Common = {
  label: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  /** What to say when it's required and left empty, such as "Please enter a title". */
  missing?: string;
};

/** A number, with or without decimals. Applied to every field with a decimal keypad. */
const NUMBER = "\\s*(\\d+\\.?\\d*|\\.\\d+)\\s*";

/** `onClear` adds a clear button while there is a value, for dates and times that are hard to empty by hand. */
export function TextInput({
  label,
  hint,
  error,
  optional,
  missing,
  className,
  onClear,
  ...props
}: Common & InputHTMLAttributes<HTMLInputElement> & { onClear?: () => void }) {
  const { errorFor, onInvalid, clear } = useFieldError(error, missing);
  return (
    <Field label={label} hint={hint} error={errorFor(props.value)} optional={optional}>
      {({ id, describedBy, invalid }) => (
        <div className="flex items-center gap-2">
          <input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            required={!optional}
            className={cn(
              control,
              "h-12 min-w-0",
              // An empty date or time shows "mm/dd/yyyy" in the text colour, so it gets the placeholder's.
              (props.type === "date" || props.type === "time") && props.value === ""
                ? "text-placeholder focus:text-strong"
                : "text-strong",
              border(invalid),
              className,
            )}
            pattern={props.inputMode === "decimal" ? NUMBER : undefined}
            {...props}
            onInvalid={onInvalid}
            onChange={(e) => {
              clear();
              props.onChange?.(e);
            }}
          />
          {onClear && props.value && (
            <button
              type="button"
              onClick={onClear}
              aria-label={`Clear ${label.toLowerCase()}`}
              className="state-layer grid size-12 shrink-0 cursor-pointer place-items-center rounded-sm text-icon"
            >
              <XIcon className="size-5" />
            </button>
          )}
        </div>
      )}
    </Field>
  );
}

export function TextArea({
  label,
  hint,
  error,
  optional,
  missing,
  className,
  ...props
}: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { errorFor, onInvalid, clear } = useFieldError(error, missing);
  return (
    <Field label={label} hint={hint} error={errorFor(props.value)} optional={optional}>
      {({ id, describedBy, invalid }) => (
        <textarea
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          required={!optional}
          rows={4}
          className={cn(control, "py-3 text-strong", border(invalid), className)}
          {...props}
          onInvalid={onInvalid}
          onChange={(e) => {
            clear();
            props.onChange?.(e);
          }}
        />
      )}
    </Field>
  );
}

export function Select({
  label,
  hint,
  error,
  optional,
  missing,
  className,
  children,
  ...props
}: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const { errorFor, onInvalid, clear } = useFieldError(error, missing);
  return (
    <Field label={label} hint={hint} error={errorFor(props.value)} optional={optional}>
      {({ id, describedBy, invalid }) => (
        <div className="relative w-full">
          <select
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            required={!optional}
            className={cn(control, "h-12 cursor-pointer text-strong appearance-none pr-12", border(invalid), className)}
            {...props}
            onInvalid={onInvalid}
            onChange={(e) => {
              clear();
              props.onChange?.(e);
            }}
          >
            {children}
          </select>
          <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-icon" />
        </div>
      )}
    </Field>
  );
}
