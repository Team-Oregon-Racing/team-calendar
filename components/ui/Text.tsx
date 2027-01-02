import Image from "next/image";
import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { cn } from "./cn";
import { DownloadIcon, ExternalIcon } from "./icons";

const headingStyles = {
  1: "text-h2 sm:text-h1 font-semibold",
  2: "text-h3 sm:text-h2 font-semibold",
  3: "text-h4 sm:text-h3 font-semibold",
  4: "text-h4 font-semibold",
  5: "text-h5 font-semibold",
  6: "text-small font-semibold",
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
  size?: 1 | 2 | 3 | 4 | 5 | 6;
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

/**
 * Link with an arrow beside it: "← Admin" back to a page, or "January →" on
 * to the next. Only the words are underlined. Pass Next.js's Link as `as`.
 */
export function ArrowLink<T extends ElementType = "a">({
  as,
  arrow = "back",
  className,
  children,
  ...props
}: { as?: T; arrow?: "back" | "next"; className?: string; children: ReactNode } & Omit<
  ComponentPropsWithoutRef<T>,
  "as" | "className" | "children"
>) {
  const Tag: ElementType = as ?? "a";
  return (
    <Tag className={cn("group/link inline-flex items-baseline gap-1 self-start text-small text-brand", className)} {...props}>
      {arrow === "back" && <span aria-hidden>←</span>}
      <span className="underline underline-offset-2 group-hover/link:decoration-2">{children}</span>
      {arrow === "next" && <span aria-hidden>→</span>}
    </Tag>
  );
}

/** Opens in a new tab, since it leaves the calendar; the arrow says so. Only the words are underlined. `logo` puts the site's own logo in front. */
export function ExternalLink({
  url,
  logo,
  app,
  children,
}: {
  url: string;
  logo?: "ridewithgps";
  /** Opens the calendar app on the device, rather than a page. */
  app?: boolean;
  children: ReactNode;
}) {
  return (
    <a href={url} {...(app ? {} : { target: "_blank", rel: "noopener noreferrer" })} className="group/link text-small text-brand">
      {/* Their own file, unchanged, as their rules ask. The link's words name the site. */}
      {logo && (
        <Image src={`/brands/${logo}.svg`} alt="" width={23} height={16} unoptimized className="mr-2 inline h-4 w-auto align-[-3px]" />
      )}
      <span className="underline underline-offset-2 group-hover/link:decoration-2">{children}</span>
      <ExternalIcon className="ml-1 inline size-4 align-[-2px]" />
      <span className="sr-only">{app ? " (opens your calendar app)" : " (opens in a new tab)"}</span>
    </a>
  );
}

/** Link that saves a file instead of opening a page. */
export function DownloadLink({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a href={url} download className="group/link text-small text-brand">
      <span className="underline underline-offset-2 group-hover/link:decoration-2">{children}</span>
      <DownloadIcon className="ml-1 inline size-4 align-[-2px]" />
    </a>
  );
}

/** Thin line between sections. */
export function Divider({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-stroke-weak", className)} />;
}
