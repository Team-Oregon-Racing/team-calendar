import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { NavBadge } from "./Badge";
import { cn } from "./cn";
import { Eyebrow } from "./Text";
import { ChevronDownIcon, type IconProps } from "./icons";

/**
 * A titled group of actions, one under the other. Fill it with ActionRows.
 * It opens and closes under its title, and starts closed. While it's closed,
 * `count` beside the title says how many things wait inside.
 */
export function ActionList({
  title,
  icon: Icon,
  label,
  count = 0,
  countLabel,
  children,
}: {
  title: string;
  /** Shown right before the title. */
  icon?: (props: IconProps) => ReactNode;
  label: string;
  count?: number;
  countLabel?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={label}>
      <details className="group/actions overflow-hidden rounded-lg border border-stroke-brand bg-raised shadow-raised">
        <summary className="state-layer flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-lg group-open/actions:rounded-b-none bg-fill-brand-weak px-4 py-2 focus-visible:-outline-offset-2! [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2">
            {/* Icons have a little empty room at their sides, so this moves over to line up with the actions' text. */}
            {Icon && <Icon className="relative -top-px -ml-0.5 size-4 shrink-0 text-weak" />}
            <Eyebrow>{title}</Eyebrow>
          </span>
          {count > 0 && (
            <span className="group-open/actions:hidden">
              <NavBadge tone="neutral">{count}</NavBadge>
              {countLabel && <span className="sr-only">, {countLabel}</span>}
            </span>
          )}
          <ChevronDownIcon className="ml-auto size-5 shrink-0 text-weak group-open/actions:rotate-180" />
        </summary>
        {children}
      </details>
    </section>
  );
}

/**
 * One action in an ActionList: a button, or a link with `as` and `href`.
 * `count` is how many things wait there, and `countLabel` says it to screen readers.
 */
export function ActionRow<T extends ElementType = "button">({
  as,
  icon: Icon,
  tone = "neutral",
  count = 0,
  countLabel,
  children,
  ...props
}: {
  as?: T;
  icon: (props: IconProps) => ReactNode;
  /** destructive = cancels something. */
  tone?: "neutral" | "destructive";
  count?: number;
  countLabel?: string;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "icon" | "tone" | "count" | "className" | "children">) {
  const Component: ElementType = as ?? "button";
  return (
    <Component
      {...(as ? {} : { type: "button" })}
      className={cn(
        "state-layer flex min-h-12 w-full cursor-pointer items-center gap-2 border-t border-stroke-weak px-4 py-2 text-left text-small",
        tone === "destructive" ? "text-error" : "text-strong",
        "focus-visible:-outline-offset-2! disabled:cursor-not-allowed disabled:text-disabled",
      )}
      {...props}
    >
      <span className="min-w-0">{children}</span>
      {count > 0 && (
        <>
          <NavBadge tone="neutral">{count}</NavBadge>
          {countLabel && <span className="sr-only">, {countLabel}</span>}
        </>
      )}
      <Icon className={cn("ml-auto size-5 shrink-0", tone === "destructive" ? "text-icon-error" : "text-weak")} />
    </Component>
  );
}
