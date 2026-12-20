import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";
import { CheckIcon } from "./icons";

// Kit sizes: medium 32px, small 24px tall.
const sizes = {
  md: "h-8 px-3 text-small",
  sm: "h-6 px-2 text-tiny",
};

const base = "inline-flex items-center gap-1 rounded-full whitespace-nowrap";
const unselected = "border border-stroke-weak bg-fill-weak text-strong";

/** Grey label for categories, such as "Gravel" or "No-drop". Not clickable. */
export function Tag({ size = "md", children }: { size?: keyof typeof sizes; children: ReactNode }) {
  return <span className={cn(base, unselected, sizes[size])}>{children}</span>;
}

/**
 * Tag that can be switched on and off, for filters such as
 * "Road" or "Gravel". Shows a tick when selected.
 */
export function FilterTag({
  selected,
  size = "md",
  className,
  children,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-pressed"> & {
  selected: boolean;
  size?: keyof typeof sizes;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        base,
        "state-layer cursor-pointer disabled:cursor-not-allowed disabled:text-disabled",
        selected ? "border border-transparent bg-fill-selected text-on-fill" : unselected,
        sizes[size],
        className,
      )}
      {...props}
    >
      {selected && <CheckIcon className="size-4 shrink-0" />}
      {children}
    </button>
  );
}
