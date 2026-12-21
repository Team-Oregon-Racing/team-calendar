import { buildCalendar, type CalendarEvent } from "@/lib/ical";
import type { Units } from "@/lib/format";
import { siteOrigin } from "@/lib/site";
import { createPublicClient } from "@/lib/supabase/public";

const FEEDS = {
  "all.ics": { onlyMine: false, name: "Team Oregon" },
  "mine.ics": { onlyMine: true, name: "Team Oregon · My events" },
} as const;

/**
 * A member's private calendar feed, for Google Calendar, Apple Calendar and
 * Outlook to subscribe to. No sign-in: the token in the address is the
 * proof, checked by the database (see the calendar_feed migration).
 */
export async function GET(_request: Request, ctx: RouteContext<"/ical/[token]/[feed]">) {
  const { token, feed } = await ctx.params;
  const kind = FEEDS[feed as keyof typeof FEEDS];
  if (!kind || !/^[0-9a-f]{16,128}$/i.test(token)) return notFound();

  const { data, error } = await createPublicClient().rpc("calendar_feed", {
    p_token: token,
    p_only_mine: kind.onlyMine,
  });
  if (error) {
    console.error("Calendar feed failed", error.code, error.message);
    return new Response("The calendar is unavailable right now. Try again later.", { status: 503 });
  }
  if (!data) return notFound();

  const { units, events } = data as { units: Units; events: CalendarEvent[] };
  const body = buildCalendar({ name: kind.name, events, units, origin: await siteOrigin() });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="${feed}"`,
      // Private to this member: never stored by shared caches.
      "Cache-Control": "private, no-store",
    },
  });
}

function notFound() {
  return new Response("Calendar not found. The link may have been reset: get the new one from My events.", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
