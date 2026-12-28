// Turns WSBA's public Google calendars into one list of upcoming races. Each
// calendar is for one discipline. Races have a name and a date, sometimes a
// website, and hardly ever a time or place. No network or database access here.

import { addDays, dayKey } from "@/lib/format";
import { daysFrom, weekdayOf } from "@/lib/recurrence";

export type WsbaItem = {
  /** Google's ID for the race. For one date of a weekly race, followed by "/" and that date. */
  key: string;
  /** The same for every date of a weekly race. */
  series: string | null;
  /** How it repeats, in the standard calendar format. */
  rule: string | null;
  title: string;
  /** "2027-05-01" */
  start_date: string;
  end_date: string;
  location: string | null;
  discipline: string;
  website: string | null;
};

const CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
/** How far ahead to look: next season, but not years of a race with no last date. */
const AHEAD_DAYS = 400;

/** The races in one calendar file that aren't over yet. */
export function readCalendar(ics: string, discipline: string, today: string): WsbaItem[] {
  const entries = parse(ics);
  // Old seasons stay in these calendars, so an empty one means something is wrong.
  if (entries.length === 0) throw new Error(`WSBA's ${discipline} calendar isn't in the format we know, or is empty.`);
  const last = addDays(today, AHEAD_DAYS);

  // One date of a weekly race that was changed is listed again by itself.
  const changed = new Map(entries.filter((e) => e.replaces).map((e) => [`${e.uid}/${e.replaces}`, e]));

  const items: WsbaItem[] = [];
  for (const e of entries) {
    if (e.replaces) continue;
    const describe = (x: Entry, key: string, start: string, series: string | null, rule: string | null): WsbaItem => ({
      key,
      series,
      rule,
      title: x.title,
      start_date: start,
      end_date: addDays(start, daysFrom(x.start, x.end)),
      location: x.location,
      discipline,
      website: x.website,
    });
    if (!e.rule) {
      items.push(describe(e, e.uid, e.start, null, null));
      continue;
    }
    const { dates, rule } = repeats(e, last);
    for (const date of dates) {
      const key = `${e.uid}/${date}`;
      const own = changed.get(key);
      if (own?.canceled) continue;
      items.push(own ? describe(own, key, own.start, e.uid, rule) : describe(e, key, date, e.uid, rule));
    }
  }
  const canceled = new Set(entries.filter((e) => e.canceled && !e.replaces).map((e) => e.uid));
  return items.filter((i) => i.end_date >= today && i.start_date <= last && !canceled.has(i.series ?? i.key));
}

type Entry = {
  uid: string;
  title: string;
  start: string;
  end: string;
  location: string | null;
  website: string | null;
  canceled: boolean;
  rule: string | null;
  skipped: string[];
  /** For a changed date of a weekly race: the date it was first listed for. */
  replaces: string | null;
};

function parse(ics: string): Entry[] {
  if (!ics.includes("BEGIN:VCALENDAR")) throw new Error("WSBA's calendar isn't in the format we know.");
  // Long lines are folded onto the next line, which then starts with a space.
  const lines = ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const entries: Entry[] = [];
  let fields: Map<string, string[]> | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") fields = new Map();
    else if (line === "END:VEVENT" && fields) {
      const entry = toEntry(fields);
      if (entry) entries.push(entry);
      fields = null;
    } else if (fields) {
      const colon = line.indexOf(":");
      const name = line.slice(0, colon).split(";")[0];
      if (colon > 0) fields.set(name, [...(fields.get(name) ?? []), line.slice(colon + 1)]);
    }
  }
  return entries;
}

function toEntry(fields: Map<string, string[]>): Entry | null {
  const get = (name: string) => fields.get(name)?.[0] ?? "";
  const start = toDay(get("DTSTART"));
  const title = plain(get("SUMMARY")).replace(/\s+/g, " ").trim().slice(0, 200);
  if (!get("UID") || !start || !title) return null;
  const until = toDay(get("DTEND"));
  // An all-day event's end is the day after its last.
  const end = until && !get("DTEND").includes("T") ? addDays(until, -1) : until;
  return {
    uid: get("UID"),
    title,
    start,
    end: end && end > start ? end : start,
    location: plain(get("LOCATION")).replace(/\s+/g, " ").trim().slice(0, 200) || null,
    website: findWebsite(plain(get("DESCRIPTION"))),
    canceled: get("STATUS") === "CANCELLED",
    rule: get("RRULE") || null,
    skipped: (fields.get("EXDATE") ?? []).flatMap((v) => v.split(",")).map(toDay).filter((d) => d !== null),
    replaces: toDay(get("RECURRENCE-ID")),
  };
}

/** Every date a race falls on. Only weekly ones are used; anything else counts as its first date. */
function repeats(e: Entry, last: string): { dates: string[]; rule: string | null } {
  const part = (name: string) => e.rule?.match(new RegExp(`(?:^|;)${name}=([^;]+)`))?.[1];
  const listed = (part("BYDAY") ?? CODES[weekdayOf(e.start)]).split(",").filter((c) => CODES.includes(c));
  if (part("FREQ") !== "WEEKLY" || listed.length === 0) return { dates: [e.start], rule: null };
  const every = Math.max(1, Number(part("INTERVAL")) || 1);
  const count = Number(part("COUNT")) || Infinity;
  const until = toDay(part("UNTIL") ?? "") ?? last;
  const monday = addDays(e.start, -((weekdayOf(e.start) + 6) % 7));
  const dates: string[] = [];
  for (let d = e.start; d <= until && d <= last && dates.length < count; d = addDays(d, 1)) {
    if (Math.floor(daysFrom(monday, d) / 7) % every === 0 && listed.includes(CODES[weekdayOf(d)])) dates.push(d);
  }
  return {
    dates: dates.filter((d) => !e.skipped.includes(d)),
    rule: `FREQ=WEEKLY;${every > 1 ? `INTERVAL=${every};` : ""}BYDAY=${listed.join(",")}`,
  };
}

/** The Oregon date of "20270501", "20270501T180000" or "20270502T010000Z". */
function toDay(value: string): string | null {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/);
  if (!m) return null;
  const day = `${m[1]}-${m[2]}-${m[3]}`;
  if (Number.isNaN(Date.parse(day))) return null;
  return m[7] ? dayKey(new Date(`${day}T${m[4]}:${m[5]}:${m[6]}Z`)) : day;
}

const plain = (s: string) => s.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");

/** The first web address in a race's notes, which are often a bit of HTML. */
function findWebsite(notes: string) {
  const found = notes.match(/https?:\/\/[^\s"'<>]+/i)?.[0].replace(/&amp;/g, "&").replace(/[.,)]+$/, "");
  try {
    return found ? new URL(found).href : null;
  } catch {
    return null;
  }
}
