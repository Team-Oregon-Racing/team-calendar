import { formatMonth } from "@/lib/format";

/** Where a page's way back goes, and what it says. */
export type Back = { href: string; label: string };

/** What the way back says for each page a member can come from. Anything else just says "Back". */
const PAGES: [RegExp, string][] = [
  [/^\/$/, "Upcoming"],
  [/^\/calendar$/, "Calendar"],
  [/^\/me$/, "My events"],
  [/^\/me\/past$/, "Past events"],
  [/^\/me\/suggestions$/, "Your suggestions"],
  [/^\/suggestions\/[^/]+$/, "Your suggestion"],
  [/^\/admin$/, "To do"],
  [/^\/admin\/obra$/, "Integrations"],
  [/^\/admin\/reports$/, "Reports"],
  [/^\/admin\/organizers$/, "Organizers"],
  [/^\/admin\/suggestions\/[^/]+$/, "Suggestion"],
  [/^\/profile$/, "Profile"],
  [/^\/members\/[^/]+$/, "Member"],
  [/^\/events\/[^/]+$/, "Back to the event"],
];

/**
 * Reads the `from` in a page's address, which says where the member came
 * from, or null when there's none. It's a page of the app, such as
 * "/calendar?month=2027-03" (which can have a `from` of its own, so the way
 * back goes all the way), or one of the short forms cards use:
 * "me", "past", "suggestions", a day or month of the calendar ("2027-03-13"),
 * a day in My events ("me-2027-03-13"), or a search ("search:coffee",
 * "calendar-search:coffee").
 */
export function readFrom(from: unknown): Back | null {
  if (typeof from !== "string") return null;
  if (from === "upcoming") return { href: "/", label: "Upcoming" };
  if (from === "past") return { href: "/me/past", label: "Past events" };
  if (from === "suggestions") return { href: "/me/suggestions", label: "Your suggestions" };
  if (from === "me") return { href: "/me", label: "My events" };
  const day = /^(me-)?((\d{4}-(?:0[1-9]|1[0-2]))(?:-\d{2})?)$/.exec(from);
  if (day) {
    const [, mine, key, month] = day;
    const query = `month=${month}${key === month ? "" : `&day=${key}`}`;
    return mine ? { href: `/me?view=calendar&${query}`, label: "My events" } : { href: `/calendar?${query}`, label: `Calendar, ${formatMonth(month)}` };
  }
  const search = /^(calendar-)?search:(.+)$/.exec(from);
  if (search) return { href: `${search[1] ? "/calendar" : "/"}?q=${encodeURIComponent(search[2])}`, label: "Search results" };
  if (from.startsWith("reports:")) {
    const query = new URLSearchParams(from.slice("reports:".length));
    return { href: `/admin/reports?${query}#${query.get("open") === "members" ? "members" : "events"}`, label: "Reports" };
  }
  // Only pages of this app, never another site's.
  if (!/^\/(?![/\\])/.test(from)) return null;
  const url = new URL(from, "https://app.invalid");
  if (url.host !== "app.invalid") return null;
  if (url.searchParams.get("q")) return { href: from, label: "Search results" };
  const month = url.pathname === "/calendar" && /^\d{4}-(0[1-9]|1[0-2])$/.exec(url.searchParams.get("month") ?? "")?.[0];
  if (month) return { href: from, label: `Calendar, ${formatMonth(month)}` };
  return { href: from, label: PAGES.find(([page]) => page.test(url.pathname))?.[1] ?? "Back" };
}

/** Adds a `from` to a link, if there is one. */
export function withFrom(href: string, from: unknown) {
  if (typeof from !== "string" || !from) return href;
  return `${href}${href.includes("?") ? "&" : "?"}from=${encodeURIComponent(from)}`;
}

/** The event a `from` leads to, or null when it's another page. */
export function eventIn(from: unknown) {
  return typeof from === "string" ? (/^\/events\/([0-9a-f-]{36})(?:\?|$)/i.exec(from)?.[1] ?? null) : null;
}

/** The day of the calendar a `from` leads to, such as "2027-01-09" (and not "2027-02-31"), or null. */
export function dayIn(from: unknown) {
  if (typeof from !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(from)) return null;
  const date = new Date(`${from}T00:00:00Z`);
  return !isNaN(date.getTime()) && date.toISOString().startsWith(from) ? from : null;
}
