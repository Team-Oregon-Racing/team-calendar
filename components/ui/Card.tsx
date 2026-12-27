import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

const padding = {
  md: "p-6 sm:p-8",
  // For cards in a list, such as events on the home page.
  sm: "p-4 sm:p-6",
};

// The strip across the top: solid red for bad news, soft yellow for a change.
// Brand, info and success are for standing out: solid for the most important, soft for the rest.
const strips = {
  error: { card: "border-stroke-error-strong", strip: "bg-fill-error text-on-fill" },
  warning: { card: "border-stroke-warning-strong", strip: "bg-fill-warning-weak text-warning" },
  brand: { card: "border-stroke-brand-strong", strip: "bg-fill-brand text-on-fill" },
  info: { card: "border-stroke-info-strong", strip: "bg-fill-info-weak text-info" },
  success: { card: "border-stroke-success-strong", strip: "bg-fill-success-weak text-success" },
};

/**
 * Raised surface with the kit's border, corner radius and shadow.
 * Set `interactive` when the whole card is a link, for the kit's hover tint.
 * `strip` runs across the top, for something that changes the whole card,
 * such as "Canceled" or "Featured".
 */
export function Card({
  className,
  size = "md",
  interactive,
  strip,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  size?: keyof typeof padding;
  interactive?: boolean;
  strip?: { tone: keyof typeof strips; content: ReactNode };
}) {
  if (strip) {
    const look = strips[strip.tone];
    return (
      <div
        className={cn(
          "overflow-hidden rounded-lg border bg-raised shadow-raised",
          look.card,
          interactive && "state-layer",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-2 py-2 text-tiny font-semibold",
            size === "sm" ? "px-4 sm:px-6" : "px-6 sm:px-8",
            look.strip,
          )}
        >
          {strip.content}
        </div>
        <div className={cn(padding[size], className)} {...props} />
      </div>
    );
  }
  return (
    <div
      className={cn(
        "rounded-lg border border-stroke-weak bg-raised shadow-raised",
        padding[size],
        interactive && "state-layer",
        className,
      )}
      {...props}
    />
  );
}
