import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { NavBadge } from "./Badge";
import { cn } from "./cn";
import { Eyebrow } from "./Text";
import type { IconProps } from "./icons";

/** A titled group of actions, one under the other. Fill it with ActionRows. */
export function ActionList({ title, label, children }: { title: string; label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="overflow-hidden rounded-lg border border-stroke-brand bg-raised shadow-raised">
      <div className="bg-fill-brand-weak px-4 py-2">
        <Eyebrow>{title}</Eyebrow>
      </div>
      {children}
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
  count = 0,
  countLabel,
  children,
  ...props
}: {
  as?: T;
  icon: (props: IconProps) => ReactNode;
  count?: number;
  countLabel?: string;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "icon" | "count" | "className" | "children">) {
  const Component: ElementType = as ?? "button";
  return (
    <Component
      {...(as ? {} : { type: "button" })}
      className={cn(
        "state-layer flex min-h-12 w-full cursor-pointer items-center gap-2 border-t border-stroke-weak px-4 py-2 text-left text-small text-strong",
        "focus-visible:-outline-offset-2! disabled:cursor-not-allowed disabled:text-disabled",
      )}
      {...props}
    >
      <span className="min-w-0 flex-1">{children}</span>
      {count > 0 && (
        <>
          <NavBadge tone="neutral">{count}</NavBadge>
          {countLabel && <span className="sr-only">, {countLabel}</span>}
        </>
      )}
      <Icon className="size-5 shrink-0 text-weak" />
    </Component>
  );
}
