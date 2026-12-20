import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

type ChoiceProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: ReactNode;
  hint?: ReactNode;
};

function Choice({ type, label, hint, className, ...props }: ChoiceProps & { type: "checkbox" | "radio" }) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-3 py-2", className)}>
      <input
        type={type}
        className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[var(--fill-brand)]"
        {...props}
      />
      <span className="flex flex-col">
        <span className="text-small text-strong">{label}</span>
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

/** Groups checkboxes or radios under one question. */
export function ChoiceGroup({ legend, hint, children }: { legend: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col">
      <legend className="text-small font-semibold text-strong">{legend}</legend>
      {hint && <p className="text-tiny text-weak">{hint}</p>}
      <div className="mt-1 flex flex-col">{children}</div>
    </fieldset>
  );
}
