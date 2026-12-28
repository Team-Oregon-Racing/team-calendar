// Turns OBRA's two public schedule files into one list of races.
//
// * The JSON file has an ID for every race day, but no city or discipline.
// * The iCal file has city and discipline, but no ID, and lists a weekend or
//   series once with its first and last day.
//
// Neither is a documented format, so anything unexpected throws an error and
// the sync stops without changing events. No network or database access here.

export type ObraItem = {
  /** OBRA's ID for each day of the event, first day first. */
  ids: number[];
  type: "race" | "off_bike";
  title: string;
  /** "2027-05-01" */
  start_date: string;
  end_date: string;
  location: string | null;
  /** As OBRA names it, such as "Mountain Bike". Null when not found. */
  discipline: string | null;
  website: string | null;
};

type Day = { id: number; title: string; date: string; url: string };
type Listing = { title: string; start: string; end: string; discipline: string; location: string; url: string };

export function buildSchedule(json: string, ics: string): ObraItem[] {
  const days = withoutExtras(parseDays(json));
  const listings = parseListings(ics);

  const matched = days.map((day) => ({ day, ...findListing(day, listings) }));
  const withDiscipline = matched.filter((m) => m.discipline).length;
  if (days.length >= 10 && withDiscipline * 2 < days.length) {
    throw new Error("OBRA's two schedule files no longer line up, so cities and disciplines can't be read.");
  }

  // Days in a row with the same name are one event, such as a weekend omnium.
  const items: ObraItem[] = [];
  for (const { day, discipline, location } of matched) {
    const previous = items.find(
      (i) => simplify(i.title) === simplify(day.title) && nextDay(i.end_date) === day.date,
    );
    if (previous) {
      previous.ids.push(day.id);
      previous.end_date = day.date;
      previous.discipline ??= discipline;
      previous.location ??= location;
      previous.website ??= webAddress(day.url);
      continue;
    }
    // OBRA's own meetings are on the schedule too; they aren't races.
    const isMeeting = discipline === "Team" || /\bmeeting\b/i.test(day.title);
    items.push({
      ids: [day.id],
      type: isMeeting ? "off_bike" : "race",
      title: day.title,
      start_date: day.date,
      end_date: day.date,
      location,
      discipline: isMeeting ? "Team" : discipline,
      website: webAddress(day.url),
    });
  }
  return items;
}

function parseDays(json: string): Day[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error("OBRA's schedule isn't in the format we know (not JSON).");
  }
  if (!Array.isArray(data)) throw new Error("OBRA's schedule isn't in the format we know (not a list).");

  const seen = new Set<number>();
  return data
    .map((e): Day => {
      const title = typeof e?.title === "string" ? e.title.trim().replace(/\s+/g, " ") : "";
      if (!Number.isSafeInteger(e?.id) || !title || !isDate(e?.start) || seen.has(e.id)) {
        throw new Error("OBRA's schedule isn't in the format we know (an event has no ID, name or date).");
      }
      seen.add(e.id);
      return { id: e.id, title: title.slice(0, 200), date: e.start, url: typeof e.url === "string" ? e.url : "" };
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
}

/**
 * OBRA lists the standings of some series as an event of their own on race day,
 * such as "Twilight Cyclocross Series Results" beside "Twilight Cyclocross Series".
 */
function withoutExtras(days: Day[]) {
  return days.filter((day) => {
    const name = simplify(day.title);
    return !days.some((race) => {
      const base = simplify(race.title);
      if (race.date !== day.date || !name.startsWith(`${base} `)) return false;
      const rest = name.slice(base.length);
      // A points race is a real one, on the track.
      return /\b(results?|points?|totals?|standings)\b/.test(rest) && !/\bpoints? race\b/.test(rest);
    });
  });
}

function parseListings(ics: string): Listing[] {
  if (!ics.includes("BEGIN:VCALENDAR")) throw new Error("OBRA's calendar file isn't in the format we know.");
  // Long lines are folded onto the next line, which then starts with a space.
  const lines = ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const listings: Listing[] = [];
  let current: Record<string, string> | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") current = {};
    else if (line === "END:VEVENT" && current) {
      const start = icsDate(current.DTSTART);
      if (start && current.SUMMARY) {
        listings.push({
          title: current.SUMMARY,
          start,
          end: icsDate(current.DTEND) ?? start,
          discipline: (current.DESCRIPTION ?? "").trim(),
          location: (current.LOCATION ?? "").trim(),
          url: current.URL ?? "",
        });
      }
      current = null;
    } else if (current) {
      const colon = line.indexOf(":");
      if (colon > 0) {
        current[line.slice(0, colon).split(";")[0]] = line.slice(colon + 1).replace(/\\([,;\\])/g, "$1");
      }
    }
  }
  return listings;
}

/** The city and discipline for a race day, from the listing that covers it. */
function findListing(day: Day, listings: Listing[]): { discipline: string | null; location: string | null } {
  const name = simplify(day.title);
  const covering = listings.filter((l) => l.start <= day.date && day.date <= l.end);
  const sameName = covering.filter((l) => simplify(l.title) === name);
  // "Baker City Cycling Classic TT" is part of "Baker City Cycling Classic".
  const partOf = covering.filter((l) => `${name} `.startsWith(`${simplify(l.title)} `));
  // The shortest listing is the most specific one.
  const [best] = (sameName.length ? sameName : partOf).sort((a, b) => length(a) - length(b));
  if (!best) return { discipline: null, location: null };

  // A season-long series gives only its first venue, so its city would be
  // wrong for most dates. Leave the city out unless it's one long weekend.
  const cityIsRight = length(best) <= 6 || best.start === day.date;
  return { discipline: best.discipline || null, location: cityIsRight ? city(best.location) : null };
}

const DAY_MS = 86_400_000;
const length = (l: Listing) => (Date.parse(l.end) - Date.parse(l.start)) / DAY_MS;
const nextDay = (date: string) => new Date(Date.parse(date) + DAY_MS).toISOString().slice(0, 10);
const simplify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** "Independence , OR" becomes "Independence, OR"; just "OR" says nothing. */
function city(location: string) {
  const parts = location.split(",").map((p) => p.trim()).filter(Boolean);
  return parts.length > 1 ? parts.join(", ") : null;
}

function webAddress(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

function isDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

function icsDate(value: string | undefined) {
  const m = value?.match(/^(\d{4})(\d{2})(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
