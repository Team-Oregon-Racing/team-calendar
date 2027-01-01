// Calendar files (.ics) for the private feeds and single-event downloads,
// written by hand following the iCalendar standard (RFC 5545), and the
// one-tap "Add to Google Calendar" addresses. No database access here.

import { addDays, dayKey, formatDistance, formatMeeting, formatShortDate, formatShortDay, formatTime, isAllDay, isDistanceName, type Units } from "@/lib/format";
import type { EventType } from "@/lib/event-types";

/** One event, as the feed function (calendar_feed) returns it. */
export type CalendarEvent = {
  id: string;
  type: EventType;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  location_type: "in_person" | "virtual";
  location_name: string | null;
  address: string | null;
  map_url: string | null;
  ride_area: string | null;
  rollout_time: string | null;
  times_tbd: boolean;
  end_name: string | null;
  end_address: string | null;
  cafe_stop: boolean;
  cafe_name: string | null;
  cafe_address: string | null;
  virtual_platform: string | null;
  join_url: string | null;
  registration_url: string | null;
  canceled: boolean;
  updated_at: string;
  /** `event_day` is the day of a race weekend a category is on, such as "2027-01-10". */
  options: { name: string; distance_km: number | null; event_day?: string | null }[];
};

/** Events with no end time are shown as two hours long. */
const DEFAULT_LENGTH_MS = 2 * 60 * 60 * 1000;

/** Longer than this and into another day, it's a weekend or a camp rather than a late night. */
const OVERNIGHT_MS = 12 * 60 * 60 * 1000;

/** Over several days with a start and end time: calendars would show one block right through the night. */
function overDays(start: Date, end: Date | null): end is Date {
  return end !== null && !isAllDay(start, end) && dayKey(end) !== dayKey(start) && end.getTime() - start.getTime() > OVERNIGHT_MS;
}

/** A whole calendar: a feed, or a file with one event. */
export function buildCalendar({
  name,
  events,
  units,
  origin,
}: {
  name: string;
  events: CalendarEvent[];
  units: Units;
  /** The site's address, for links back to each event page. */
  origin: string;
}) {
  const now = stamp(new Date());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Team Oregon//Team Oregon Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${text(name)}`,
    "X-WR-TIMEZONE:America/Los_Angeles",
    // A hint to calendar apps to check for changes every few hours. Google
    // Calendar ignores it and refreshes on its own schedule (often 12–24 hours).
    "REFRESH-INTERVAL;VALUE=DURATION:PT4H",
    "X-PUBLISHED-TTL:PT4H",
  ];

  for (const e of events) {
    const { start, end, allDay } = when(e);
    const kind = allDay ? ";VALUE=DATE" : "";
    const page = `${origin}/events/${e.id}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@team-oregon-calendar`,
      `DTSTAMP:${now}`,
      `LAST-MODIFIED:${stamp(new Date(e.updated_at))}`,
      `DTSTART${kind}:${start}`,
      `DTEND${kind}:${end}`,
      `SUMMARY:${text(eventTitle(e))}`,
      `STATUS:${e.canceled ? "CANCELLED" : "CONFIRMED"}`,
    );
    const where = location(e);
    if (where) lines.push(`LOCATION:${text(where)}`);
    lines.push(`DESCRIPTION:${text(details(e, units, page))}`, `URL:${page}`, "END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** "Add to Google Calendar" for one event: opens Google's new-event page, filled in. */
export function googleEventUrl(e: CalendarEvent, units: Units, origin: string) {
  const { start, end } = when(e);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: eventTitle(e),
    dates: `${start}/${end}`,
    details: details(e, units, `${origin}/events/${e.id}`),
    location: location(e) ?? "",
    ctz: "America/Los_Angeles",
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** "Add to Google Calendar" for a whole feed: Google asks to subscribe to it. */
export function googleSubscribeUrl(feedUrl: string) {
  // Google wants the feed address with the webcal scheme.
  const webcal = feedUrl.replace(/^https?:\/\//, "webcal://");
  return `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`;
}

/** Apple Calendar and Outlook open webcal:// addresses as a subscription. */
export function webcalUrl(feedUrl: string) {
  return feedUrl.replace(/^https?:\/\//, "webcal://");
}

/** A tidy file name such as "tuesday-night-worlds.ics". */
export function icsFileName(title: string) {
  const slug = title
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 60);
  return `${slug || "event"}.ics`;
}

// ---------------------------------------------------------------------------

/**
 * Start and end as calendar files write them. An event with no time, or one
 * over several days, takes up whole days; the end is then the day after the last one, as the standard says.
 */
function when(e: CalendarEvent) {
  const start = new Date(e.starts_at);
  const end = e.ends_at ? new Date(e.ends_at) : null;
  if (isAllDay(start, end) || overDays(start, end)) {
    const day = (key: string) => key.replaceAll("-", "");
    return { allDay: true, start: day(dayKey(start)), end: day(addDays(dayKey(end ?? start), 1)) };
  }
  return { allDay: false, start: stamp(start), end: stamp(end ?? new Date(start.getTime() + DEFAULT_LENGTH_MS)) };
}

function eventTitle(e: CalendarEvent) {
  return e.canceled ? `Canceled: ${e.title}` : e.title;
}

function location(e: CalendarEvent) {
  if (e.location_type === "virtual") return `Virtual${e.virtual_platform ? ` · ${e.virtual_platform}` : ""}`;
  return [e.location_name, e.address].filter(Boolean).join(", ") || null;
}

/** The event's notes, in the member's units, with its links. */
function details(e: CalendarEvent, units: Units, page: string) {
  const parts: string[] = [];
  if (e.canceled) parts.push("This event is canceled.");
  if (e.description.trim()) parts.push(e.description.trim());

  if (e.times_tbd) parts.push("Time to be decided.");
  // The whole days don't say when to be there.
  const [starts, ends] = [new Date(e.starts_at), e.ends_at ? new Date(e.ends_at) : null];
  if (overDays(starts, ends)) {
    // Ending at 11:59 PM means only the last day was given.
    const last = formatTime(ends) === "11:59 PM" ? "" : `\nEnds ${formatShortDate(ends)}, ${formatTime(ends)}`;
    parts.push(`Starts ${formatShortDate(starts)}, ${formatTime(starts)}${last}`);
  }

  const end = [e.end_name, e.end_address].filter(Boolean).join(", ");
  const ride = [
    e.ride_area && `Route: ${e.ride_area}`,
    e.rollout_time && formatMeeting(new Date(e.starts_at), e.rollout_time),
    e.cafe_stop && `Café stop: ${[e.cafe_name, e.cafe_address].filter(Boolean).join(", ") || "TBD"}`,
    end && `Ends at: ${end}`,
  ].filter(Boolean);
  if (ride.length > 0) parts.push(ride.join("\n"));

  if (e.options.length > 0) {
    const names = (options: CalendarEvent["options"]) =>
      options
        .map((o) =>
          isDistanceName(o.name, o.distance_km)
            ? formatDistance(o.distance_km, units)
            : o.distance_km != null
              ? `${o.name} (${formatDistance(o.distance_km, units)})`
              : o.name,
        )
        .join("; ");
    const label = e.type === "race" ? "Categories" : "Distances";
    const days = [...new Set(e.options.map((o) => o.event_day ?? ""))].sort();
    if (days.length === 1 && !days[0]) parts.push(`${label}: ${names(e.options)}`);
    else {
      // A line for each day of a race weekend, and any without a day first.
      const lines = days.map((d) => `${d ? formatShortDay(d) : "Any day"}: ${names(e.options.filter((o) => (o.event_day ?? "") === d))}`);
      parts.push([label, ...lines].join("\n"));
    }
  }

  const links = [
    e.join_url && `Join: ${e.join_url}`,
    e.map_url && `Map: ${e.map_url}`,
    e.registration_url && `Register: ${e.registration_url}`,
    `Details and replies: ${page}`,
  ].filter(Boolean);
  parts.push(links.join("\n"));

  return parts.join("\n\n");
}

/** 2027-01-09T17:00:00Z → 20270109T170000Z */
function stamp(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Escapes text values: backslash, semicolon, comma and line breaks. */
function text(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 bytes continue on the next line after a space. */
function fold(line: string) {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    const limit = out.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + size > limit) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}
