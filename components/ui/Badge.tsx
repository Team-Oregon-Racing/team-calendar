import type { ReactNode } from "react";
import { cn } from "./cn";

export type Tone = "neutral" | "brand" | "success" | "warning" | "error" | "info";

const tones: Record<Tone, string> = {
  neutral: "bg-fill-weak border-stroke-weak text-strong",
  brand: "bg-fill-brand-weak border-stroke-brand text-brand",
  success: "bg-fill-success-weak border-stroke-success text-success",
  warning: "bg-fill-warning-weak border-stroke-warning text-warning",
  error: "bg-fill-error-weak border-stroke-error text-error",
  info: "bg-fill-info-weak border-stroke-info text-info",
};

// Kit sizes: medium 32px, small 24px tall.
const sizes = {
  md: "h-8 px-3 text-small",
  sm: "h-6 px-2 text-tiny",
};

// red = something to do; brand = good to know; neutral = a plain count, on tabs; onNav = on the phone navigation bar.
const navTones = {
  red: "bg-fill-error text-on-fill",
  brand: "bg-fill-brand text-on-fill",
  neutral: "border border-stroke-weak bg-fill-weak text-strong",
  onNav: "bg-on-nav text-nav",
};

/**
 * Tiny badge in the navigation or on a tab: a count, or "New".
 * Decoration only: also say it in the link's text for screen readers.
 */
export function NavBadge({ tone, children }: { tone: keyof typeof navTones; children: number | string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid h-5 min-w-5 place-items-center rounded-full px-1 text-tiny leading-none font-semibold",
        navTones[tone],
      )}
    >
      {typeof children === "number" && children > 99 ? "99+" : children}
    </span>
  );
}

/** Status label, such as "Canceled" or "WTFNB+ only". Not clickable. */
export function Badge({
  tone = "neutral",
  size = "md",
  children,
}: {
  tone?: Tone;
  size?: keyof typeof sizes;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border whitespace-nowrap",
        tones[tone],
        sizes[size],
      )}
    >
      {children}
    </span>
  );
}
