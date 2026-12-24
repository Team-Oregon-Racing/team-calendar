// Calendar files (.ics) for the private feeds and single-event downloads,
// written by hand following the iCalendar standard (RFC 5545), and the
// one-tap "Add to Google Calendar" addresses. No database access here.

import { addDays, dayKey, formatDistance, formatMeeting, isAllDay, isDistanceName, type Units } from "@/lib/format";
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
  options: { name: string; distance_km: number | null }[];
};

/** Events with no end time are shown as two hours long. */
const DEFAULT_LENGTH_MS = 2 * 60 * 60 * 1000;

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
 * Start and end as calendar files write them. An event with no time takes up
 * whole days; the end is then the day after the last one, as the standard says.
 */
function when(e: CalendarEvent) {
  const start = new Date(e.starts_at);
  const end = e.ends_at ? new Date(e.ends_at) : null;
  if (isAllDay(start, end)) {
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

  const end = [e.end_name, e.end_address].filter(Boolean).join(", ");
  const ride = [
    e.ride_area && `Riding: ${e.ride_area}`,
    e.rollout_time && formatMeeting(new Date(e.starts_at), e.rollout_time),
    e.cafe_stop && `Café stop: ${[e.cafe_name, e.cafe_address].filter(Boolean).join(", ") || "TBD"}`,
    end && `Ends at: ${end}`,
  ].filter(Boolean);
  if (ride.length > 0) parts.push(ride.join("\n"));

  if (e.options.length > 0) {
    const names = e.options.map((o) =>
      isDistanceName(o.name, o.distance_km)
        ? formatDistance(o.distance_km, units)
        : o.distance_km != null
          ? `${o.name} (${formatDistance(o.distance_km, units)})`
          : o.name,
    );
    parts.push(`${e.type === "race" ? "Categories" : "Distances"}: ${names.join(", ")}`);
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
