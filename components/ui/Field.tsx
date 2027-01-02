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
      {/* Kept together, so the gap never lands inside a label made of several parts. */}
      <span>{label}</span>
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

/** Help beneath a control. */
export function Hint({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="flex items-start gap-1 text-tiny text-weak">
      <InfoIcon className="size-5 shrink-0 text-icon" />
      <span>{children}</span>
    </p>
  );
}

/** Red error line with an icon, beneath the control. The same size as a hint, so swapping them moves nothing. */
export function ErrorMessage({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className="flex items-start gap-1 text-tiny font-semibold text-error">
      <ErrorIcon className="size-5 shrink-0 text-icon-error" />
      <span>{children}</span>
    </p>
  );
}

type FieldProps = {
  label: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  /** false: no star or "(optional)", for parts of a question that already says. */
  marker?: boolean;
  /** For screen readers only, when a heading just above says the same. */
  labelHidden?: boolean;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
};

/**
 * Label above a form control, and a hint below it, so controls side by side
 * line up. An error takes the hint's place until it's fixed.
 */
export function Field({ label, hint, error, optional, marker, labelHidden, children }: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex w-full flex-col gap-1">
      <label htmlFor={id} className={labelHidden ? "sr-only" : undefined}>
        <LabelText label={label} optional={optional} marker={marker} />
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error ? (
        <ErrorMessage id={describedBy}>{error}</ErrorMessage>
      ) : (
        hint && <Hint id={describedBy}>{hint}</Hint>
      )}
    </div>
  );
}

const control =
  "w-full rounded-sm bg-raised px-4 text-small placeholder:text-placeholder " +
  "disabled:cursor-not-allowed disabled:border-stroke-disabled disabled:bg-fill-disabled disabled:text-disabled";

function border(invalid: boolean) {
  // The second pixel of the red outline is drawn inside, so the text doesn't move.
  return invalid
    ? "border border-stroke-error-strong bg-fill-error-weak inset-ring-1 inset-ring-stroke-error-strong"
    : "border border-stroke-strong";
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

/**
 * `onClear` adds a clear button while there is a value, for dates and times that
 * are hard to empty by hand. `onRemove` adds one that takes the whole field away.
 * `action` is a button beside the field, such as "Add".
 */
export function TextInput({
  label,
  hint,
  error,
  optional,
  marker,
  missing,
  className,
  labelHidden,
  onClear,
  onRemove,
  action,
  ...props
}: Common &
  InputHTMLAttributes<HTMLInputElement> & {
    marker?: boolean;
    labelHidden?: boolean;
    onClear?: () => void;
    onRemove?: () => void;
    action?: ReactNode;
  }) {
  const { errorFor, onInvalid, clear } = useFieldError(error, missing);
  return (
    <Field label={label} hint={hint} error={errorFor(props.value)} optional={optional} marker={marker} labelHidden={labelHidden}>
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
          {(onRemove || (onClear && props.value)) && (
            <button
              type="button"
              onClick={onRemove ?? onClear}
              aria-label={`${onRemove ? "Remove" : "Clear"} ${label.toLowerCase()}`}
              className="state-layer grid size-12 shrink-0 cursor-pointer place-items-center rounded-sm text-icon"
            >
              <XIcon className="size-5" />
            </button>
          )}
          {action}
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
  labelHidden,
  className,
  ...props
}: Common & { labelHidden?: boolean } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { errorFor, onInvalid, clear } = useFieldError(error, missing);
  return (
    <Field label={label} hint={hint} error={errorFor(props.value)} optional={optional} labelHidden={labelHidden}>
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
  marker,
  missing,
  className,
  children,
  ...props
}: Common & { marker?: boolean } & SelectHTMLAttributes<HTMLSelectElement>) {
  const { errorFor, onInvalid, clear } = useFieldError(error, missing);
  return (
    <Field label={label} hint={hint} error={errorFor(props.value)} optional={optional} marker={marker}>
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
