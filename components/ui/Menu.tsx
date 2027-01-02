"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { MoreIcon } from "./icons";

export type MenuItem = {
  label: string;
  icon: ReactNode;
  /** Call `close` once it's done, or leave the menu open to show what happened. */
  onSelect: (close: () => void) => void;
};

/**
 * Three dots that open a short list of extra actions, for things worth having
 * but not worth a button of their own. It closes with Escape or a tap elsewhere.
 */
export function Menu({ label, items, onClose }: { label: string; items: MenuItem[]; onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const options = () => [...(list.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];

  function close({ refocus = true } = {}) {
    setOpen(false);
    onClose?.();
    if (refocus) button.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    options()[0]?.focus();
    const away = (e: PointerEvent) => {
      if (wrapper.current?.contains(e.target as Node)) return;
      setOpen(false);
      onClose?.();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
    // Only on opening: the first action gets the cursor once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Pages are kept when you leave them, so without this it would still be open on coming back.
  useLayoutEffect(() => () => setOpen(false), []);

  function onKeyDown(e: KeyboardEvent) {
    const all = options();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: (at + 1) % all.length, ArrowUp: (at - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      all[to]?.focus();
    } else if (e.key === "Escape") close();
    else if (e.key === "Tab") close({ refocus: false });
  }

  return (
    <div ref={wrapper} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close() : setOpen(true))}
        // The dots and the open list both line up with the right edge of what's around them.
        className="state-layer -mr-2 grid size-10 cursor-pointer place-items-center rounded-sm text-strong"
      >
        <MoreIcon className="size-6" />
      </button>
      {open && (
        <div
          ref={list}
          id={id}
          role="menu"
          aria-label={label}
          onKeyDown={onKeyDown}
          className="absolute top-full right-0 z-10 mt-1 w-max max-w-72 overflow-hidden rounded-md border border-stroke-weak bg-raised py-1 shadow-overlay"
        >
          {items.map((item, i) => (
            <button
              key={i}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => item.onSelect(close)}
              className="state-layer flex min-h-12 w-full cursor-pointer items-center gap-2 px-4 py-2 text-left text-small text-strong focus-visible:-outline-offset-2!"
            >
              <span className="shrink-0 text-icon *:size-5">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
