"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Heading } from "./Text";
import { XIcon } from "./icons";

/**
 * Panel over the page: slides up from the bottom on phones and in from the
 * right on wider screens. Use it for anything opened from a page and closed
 * again, such as a calendar day or a reply, so they all behave the same.
 * Escape, the X and tapping outside close it. The browser's own <dialog>
 * keeps the keyboard inside and puts it back afterwards.
 */
export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const dialog = ref.current!;
    dialog.showModal();
    // Also runs when the member moves to another page.
    return () => dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // Escape: let the page's own state close it.
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // The panel fills the dialog, so a click on the dialog itself is outside it.
        if (e.target === e.currentTarget) onClose();
      }}
      className="drawer fixed inset-x-0 top-auto bottom-0 max-h-[85dvh] w-full max-w-none flex-col overflow-hidden rounded-t-xl bg-overlay text-strong shadow-overlay backdrop:bg-scrim open:flex md:inset-y-0 md:right-0 md:left-auto md:h-dvh md:max-h-none md:w-[448px] md:rounded-none"
    >
      {open && (
        <>
          <div className="flex shrink-0 items-center justify-between gap-4 border-b border-stroke-weak py-2 pr-2 pl-4 md:pl-6">
            <Heading level={2} size={4}>
              <span id={titleId}>{title}</span>
            </Heading>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="state-layer grid size-12 shrink-0 cursor-pointer place-items-center rounded-sm text-icon"
            >
              <XIcon className="size-6" />
            </button>
          </div>
          {/* flex-auto, not flex-1: older Safari can shrink flex-1 to nothing when the drawer's height comes from its contents. */}
          {/* relative: hidden parts, such as a star's own input, scroll with the contents. Otherwise reaching one pushes the title out of view. */}
          <div className="relative flex min-h-0 flex-auto flex-col gap-6 *:shrink-0 overflow-y-auto overscroll-contain p-4 pb-[calc(32px+env(safe-area-inset-bottom,0px))] md:p-6">{children}</div>
        </>
      )}
    </dialog>
  );
}
