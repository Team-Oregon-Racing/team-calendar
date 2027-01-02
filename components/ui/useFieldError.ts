"use client";

import { useState, type SyntheticEvent } from "react";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * The browser checks each form before it's sent. This shows what it finds in
 * the app's own error style instead of the browser's pop-up, and goes away as
 * soon as the answer changes. `given` is an error the page already knows of.
 */
export function useFieldError(given: string | undefined, missing: string | undefined) {
  const [found, setFound] = useState<{ message: string; value: string } | null>(null);

  const onInvalid = (e: SyntheticEvent) => {
    e.preventDefault();
    const control = e.target as Control;
    setFound({ message: explain(control, missing), value: control.value });
    // The browser would go to the first problem, so do that here too.
    const first = [...(control.form?.elements ?? [])].find((c) => (c as Control).willValidate && !(c as Control).validity.valid);
    if (first === control) {
      control.focus({ preventScroll: true });
      // A question's message is under its last choice, so bring all of it into view.
      const isChoice = control.type === "radio" || control.type === "checkbox";
      ((isChoice && control.closest("fieldset")) || control).scrollIntoView({ block: "center" });
    }
  };

  return {
    /** What to show, if anything. Pass `value` when the page holds it, since that can change without typing. */
    errorFor: (value?: unknown) => (found && (value === undefined || String(value) === found.value) ? found.message : given),
    onInvalid,
    clear: () => setFound(null),
  };
}

function explain(control: Control, missing = "Please fill this in") {
  const { validity } = control;
  if (validity.customError) return control.validationMessage;
  const type = control.type;
  if (validity.badInput) return type === "time" ? "Please enter the full time" : "Please enter the full date";
  if (validity.valueMissing) return missing;
  if (validity.typeMismatch) {
    return type === "email"
      ? "Please enter an email address like name@example.com"
      : "Please enter the full web address, starting with https://";
  }
  if (validity.patternMismatch) return "Please enter a number, such as 25 or 40.5";
  if (type === "date" && control instanceof HTMLInputElement) {
    if (validity.rangeUnderflow) return `Please choose ${day(control.min)} or later`;
    if (validity.rangeOverflow) return `Please choose ${day(control.max)} or earlier`;
  }
  return control.validationMessage;
}

const day = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
