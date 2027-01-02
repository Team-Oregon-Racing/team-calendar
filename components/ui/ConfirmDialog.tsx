"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button";
import { Heading } from "./Text";

/**
 * Small pop-up that checks before something is lost. `children` is the button
 * (or link) that goes ahead. Escape, tapping outside and the second button all
 * leave things as they were.
 */
export function ConfirmDialog({
  open,
  onClose,
  title,
  text,
  keepLabel,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  text: string;
  /** What not going ahead means, such as "Keep editing". */
  keepLabel: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const dialog = ref.current!;
    dialog.showModal();
    // Neither button is chosen yet, so pressing Enter twice can't lose anything.
    titleRef.current?.focus();
    // Also runs when the member moves to another page.
    return () => dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-text`}
      onCancel={(e) => {
        // Escape: let the page's own state close it.
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // The panel fills the dialog, so a click on the dialog itself is outside it.
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-32px)] max-w-[400px] rounded-lg bg-overlay text-strong shadow-overlay backdrop:bg-scrim"
    >
      {open && (
        <div className="flex flex-col gap-6 p-6">
          <div className="flex flex-col gap-2">
            <div ref={titleRef} tabIndex={-1} className="outline-none">
              <Heading level={2} size={4}>
                <span id={`${id}-title`}>{title}</span>
              </Heading>
            </div>
            <p id={`${id}-text`} className="text-small text-weak">
              {text}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {children}
            <Button variant="secondary" tone="neutral" onClick={onClose}>
              {keepLabel}
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
