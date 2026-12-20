import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";

type FieldProps = {
  label: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
};

/** Label, hint and error message around a form control, as in the kit. */
export function Field({ label, hint, error, optional, children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex w-full flex-col gap-1">
      <label htmlFor={id} className="flex items-baseline gap-1 text-small text-strong">
        {label}
        {optional && <span className="text-tiny text-weak">(optional)</span>}
      </label>
      {hint && (
        <p id={hintId} className="text-tiny text-weak">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-tiny font-semibold text-error">
          {error}
        </p>
      )}
      {children({ id, describedBy, invalid: Boolean(error) })}
    </div>
  );
}

const control =
  "w-full rounded-sm border bg-raised px-4 text-small text-strong placeholder:text-weak " +
  "disabled:bg-fill-disabled disabled:text-disabled";

function border(invalid: boolean) {
  return invalid ? "border-stroke-error-strong border-2" : "border-stroke-strong";
}

type Common = { label: string; hint?: ReactNode; error?: string; optional?: boolean };

export function TextInput({ label, hint, error, optional, className, ...props }: Common & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional}>
      {({ id, describedBy, invalid }) => (
        <input
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          required={!optional}
          className={cn(control, "h-12", border(invalid), className)}
          {...props}
        />
      )}
    </Field>
  );
}

export function TextArea({ label, hint, error, optional, className, ...props }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional}>
      {({ id, describedBy, invalid }) => (
        <textarea
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          required={!optional}
          rows={4}
          className={cn(control, "py-3", border(invalid), className)}
          {...props}
        />
      )}
    </Field>
  );
}

export function Select({ label, hint, error, optional, className, children, ...props }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Field label={label} hint={hint} error={error} optional={optional}>
      {({ id, describedBy, invalid }) => (
        <select
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          required={!optional}
          className={cn(control, "h-12", border(invalid), className)}
          {...props}
        >
          {children}
        </select>
      )}
    </Field>
  );
}
