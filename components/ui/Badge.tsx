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

/**
 * How many things need attention, on an icon in the navigation. Decoration
 * only: also say the number in the link's text for screen readers.
 */
export function CountBadge({ count }: { count: number }) {
  return (
    <span
      aria-hidden
      className="grid h-5 min-w-5 place-items-center rounded-full bg-fill-error px-1 text-tiny leading-none font-semibold text-on-fill"
    >
      {count > 99 ? "99+" : count}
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
