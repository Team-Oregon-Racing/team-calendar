// Small helpers shared by the proxy, the login page and the sign-in link page.

/**
 * Cookie that remembers which page a signed-out visitor wanted, so the
 * sign-in link can take them there. Only works in the same browser; if the
 * link is opened elsewhere, the member lands on the home page instead.
 */
export const NEXT_PATH_COOKIE = "signin_next";

/** Pages that work without signing in. Everything else needs a member. */
export function isPublicPath(pathname: string) {
  return (
    pathname === "/login" ||
    // Local and staging only; both check the setting and say "not found" elsewhere.
    pathname === "/test-as" ||
    pathname === "/highlights" ||
    pathname.startsWith("/auth/") ||
    // The calendar feed checks its own private token instead.
    pathname.startsWith("/ical/") ||
    // The daily job checks its own secret instead.
    pathname.startsWith("/api/cron/")
  );
}

/**
 * Only allow going back to a page on this site, never to another website
 * (a link like //evil.example would otherwise be accepted).
 */
export function safeNextPath(value: string | undefined | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/";
  }
  // Nor to something that isn't a page, such as the navigation checking its badges.
  if (value.startsWith("/api/") || isPublicPath(value.split("?")[0])) return "/";
  return value;
}
