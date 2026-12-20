import type { HTMLAttributes } from "react";
import { cn } from "./cn";

const padding = {
  md: "p-6 sm:p-8",
  // For cards in a list, such as events on the home page.
  sm: "p-4 sm:p-6",
};

/**
 * Raised surface with the kit's border, corner radius and shadow.
 * Set `interactive` when the whole card is a link, for the kit's hover tint.
 */
export function Card({
  className,
  size = "md",
  interactive,
  ...props
}: HTMLAttributes<HTMLDivElement> & { size?: keyof typeof padding; interactive?: boolean }) {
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
