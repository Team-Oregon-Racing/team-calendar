"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** The least room between the bubble and the edge of the screen. */
const EDGE = 16;

/**
 * A short explanation of something small, such as a badge. It shows on hover,
 * on tap and with the keyboard, and goes with Escape or a tap elsewhere.
 * Never put anything here that people need to know: it's easy to miss.
 */
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrapper = useRef<HTMLSpanElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);

  // Slide it left if it would run off the screen.
  useLayoutEffect(() => {
    const el = bubble.current;
    if (!open || !el) return;
    el.style.translate = "";
    const over = el.getBoundingClientRect().right - (document.documentElement.clientWidth - EDGE);
    if (over > 0) el.style.translate = `${-over}px`;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <span
      ref={wrapper}
      className="relative inline-flex"
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
    >
      <button
        type="button"
        aria-describedby={id}
        // The area to tap is bigger than what's inside.
        className="relative inline-flex cursor-help rounded-full after:absolute after:-inset-2"
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setOpen(true)}
        onBlur={() => setOpen(false)}
        // A mouse is already hovering, so a click shouldn't take it away.
        onClick={(e) => setOpen((now) => (e.nativeEvent as PointerEvent).pointerType === "mouse" || !now)}
      >
        {children}
      </button>
      {/* The gap is inside, so moving the mouse onto the words doesn't close it. */}
      <span hidden={!open} ref={bubble} className="absolute top-full left-0 z-10 w-max max-w-64 pt-2">
        <span id={id} role="tooltip" className="block rounded-sm bg-inverse px-3 py-2 text-tiny text-on-inverse shadow-overlay">
          {text}
        </span>
      </span>
    </span>
  );
}
