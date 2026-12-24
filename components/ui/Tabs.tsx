"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useId, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "./cn";

const tabClass = (on: boolean) =>
  cn(
    "state-layer -mb-px flex h-12 flex-1 cursor-pointer items-center justify-center rounded-t-sm border-b-2 px-2 text-small whitespace-nowrap sm:flex-none sm:px-4",
    on ? "border-stroke-selected font-semibold text-brand" : "border-transparent text-weak",
  );

/** Pages that belong together, looking like tabs. Each is a page of its own. */
export function TabLinks({ label, tabs }: { label: string; tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="flex border-b border-stroke-weak">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.href === path ? "page" : undefined} className={tabClass(t.href === path)}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * A page's sections as tabs, one showing at a time. The open tab is kept in
 * the address (?tab=…), so links can point at one and a refresh stays on it.
 * Hidden tabs stay in the page, so anything half-typed isn't lost.
 * Use inside <Suspense>, since it reads the address.
 */
export function Tabs({ label, tabs }: { label: string; tabs: { id: string; label: string; content: ReactNode }[] }) {
  const base = useId();
  const path = usePathname();
  const params = useSearchParams();
  const current = tabs.find((t) => t.id === params.get("tab"))?.id ?? tabs[0].id;

  function open(id: string) {
    const next = new URLSearchParams(params);
    next.set("tab", id);
    window.history.replaceState(null, "", `${path}?${next}`);
  }

  // Arrow keys move between tabs, as screen readers expect.
  function onKeyDown(e: KeyboardEvent) {
    const i = tabs.findIndex((t) => t.id === current);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const { id } = tabs[(to + tabs.length) % tabs.length];
    open(id);
    document.getElementById(`${base}-tab-${id}`)?.focus();
  }

  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex border-b border-stroke-weak">
        {tabs.map((t) => {
          const on = t.id === current;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-selected={on}
              aria-controls={`${base}-panel-${t.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => open(t.id)}
              className={tabClass(on)}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`${base}-panel-${t.id}`}
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={t.id !== current}
        >
          {t.content}
        </div>
      ))}
    </div>
  );
}
