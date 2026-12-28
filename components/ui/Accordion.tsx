"use client";

import { useState, type ReactNode } from "react";
import { NavBadge } from "./Badge";
import { ChevronDownIcon } from "./icons";
import { cn } from "./cn";
import { Heading } from "./Text";

/**
 * A card whose content opens and closes under its title. It starts closed.
 * `size` matches the padding of the cards around it, as on Card.
 * `count` is how many things are inside, so it's clear what a closed one holds.
 */
export function Accordion({
  title,
  count,
  size = "sm",
  children,
}: {
  title: string;
  count?: number;
  size?: "sm" | "md";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="overflow-hidden rounded-lg border border-stroke-weak bg-raised shadow-raised"
    >
      <summary className={cn(
          "state-layer flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-4 -outline-offset-2 [&::-webkit-details-marker]:hidden",
          size === "md" ? "px-6 sm:px-8" : "px-4 sm:px-6",
        )}>
        <span className="flex min-w-0 items-center gap-2">
          <Heading level={2} size={4}>
            {title}
          </Heading>
          {count !== undefined && (
            <>
              <NavBadge tone="neutral">{count}</NavBadge>
              <span className="sr-only">{count}</span>
            </>
          )}
        </span>
        <ChevronDownIcon className={cn("size-6 shrink-0 text-icon", open && "rotate-180")} />
      </summary>
      <div className={size === "md" ? "px-6 pb-6 sm:px-8 sm:pb-8" : "px-4 pb-4 sm:px-6 sm:pb-6"}>{children}</div>
    </details>
  );
}
