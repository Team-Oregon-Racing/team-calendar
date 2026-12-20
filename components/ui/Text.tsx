import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { cn } from "./cn";

const headingStyles = {
  1: "text-h2 sm:text-h1 font-semibold",
  2: "text-h3 sm:text-h2 font-semibold",
  3: "text-h4 sm:text-h3 font-semibold",
  4: "text-h4 font-semibold",
} as const;

/**
 * Headings use the kit's scale and shrink one step on phones. `size` sets the
 * look when it should differ from the level, e.g. a small h2 above a list.
 */
export function Heading({
  level = 2,
  size = level,
  className,
  children,
}: {
  level?: 1 | 2 | 3 | 4;
  size?: 1 | 2 | 3 | 4;
  className?: string;
  children: ReactNode;
}) {
  const Tag = `h${level}` as const;
  return <Tag className={cn(headingStyles[size], "text-strong", className)}>{children}</Tag>;
}

/** Small caps label used above headings, such as a date or event type. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-tiny font-semibold tracking-[2px] text-weak uppercase">{children}</p>;
}

/**
 * Underlined link for use inside text. For a link to another page, pass
 * Next.js's Link as `as`, e.g. <TextLink as={Link} href="/events">.
 */
export function TextLink<T extends ElementType = "a">({
  as,
  className,
  ...props
}: { as?: T; className?: string } & Omit<ComponentPropsWithoutRef<T>, "as" | "className">) {
  const Tag = as ?? "a";
  return (
    <Tag
      className={cn("text-brand underline underline-offset-2 hover:decoration-2", className)}
      {...props}
    />
  );
}

/** Thin line between sections. */
export function Divider({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-stroke-weak", className)} />;
}
