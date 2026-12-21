import { getCalendarEvent } from "@/lib/event-calendar";
import { buildCalendar, icsFileName } from "@/lib/ical";
import { siteOrigin } from "@/lib/site";

/** One event as a calendar file, for Apple Calendar, Outlook and others. Members only. */
export async function GET(_request: Request, ctx: RouteContext<"/events/[id]/event.ics">) {
  const found = await getCalendarEvent((await ctx.params).id);
  if (!found) return new Response("Event not found.", { status: 404 });

  const body = buildCalendar({
    name: "Team Oregon",
    events: [found.event],
    units: found.units,
    origin: await siteOrigin(),
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${icsFileName(found.event.title)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
