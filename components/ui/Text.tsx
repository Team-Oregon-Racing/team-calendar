import type { ReactNode } from "react";
import { cn } from "./cn";

const headingStyles = {
  1: "text-h2 sm:text-h1 font-semibold",
  2: "text-h3 sm:text-h2 font-semibold",
  3: "text-h4 sm:text-h3 font-semibold",
  4: "text-h4 font-semibold",
} as const;

/** Headings use the kit's scale and shrink one step on phones. */
export function Heading({ level = 2, className, children }: { level?: 1 | 2 | 3 | 4; className?: string; children: ReactNode }) {
  const Tag = `h${level}` as const;
  return <Tag className={cn(headingStyles[level], "text-strong", className)}>{children}</Tag>;
}

/** Small caps label used above headings, such as a date or event type. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-tiny font-semibold tracking-[2px] text-weak uppercase">{children}</p>;
}
