import Link from "next/link";
import { ArrowLink } from "@/components/ui";

/** At the top of a page: back to where the member came from. */
export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <ArrowLink as={Link} href={href}>
      {children}
    </ArrowLink>
  );
}

/** The `from` of a link in a report, so the way back has the same filters and opens the list it was in. */
export const fromReport = (query: string, list: "events" | "members") => `reports:${query}&open=${list}`;

/** Where a report's `from` leads back to, or null if the member came from somewhere else. */
export function reportHref(from: string | string[] | undefined) {
  if (typeof from !== "string" || !from.startsWith("reports:")) return null;
  const query = new URLSearchParams(from.slice("reports:".length));
  return `/admin/reports?${query}#${query.get("open") === "members" ? "members" : "events"}`;
}
