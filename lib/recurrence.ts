// Repeating events: which dates a pattern falls on, and how to say it in
// words. Dates are Oregon dates such as "2027-01-09". No database access here.

import { addDays, formatMonthDay, formatWeekday } from "@/lib/format";

export type Repeat = {
  pattern: "none" | "weekly" | "monthly_date" | "monthly_weekday" | "custom";
  /** Weekly: every this many weeks. */
  interval: number;
  /** Weekly: 0 is Sunday. Empty means the start date's weekday. */
  weekdays: number[];
  /** Monthly on a weekday: 1 to 5, or -1 for the last. Null means the start date's. */
  nth: number | null;
  weekday: number | null;
  /** Last possible date, at most a year after the start. */
  until: string;
  skipped: string[];
  extra: string[];
};

export const noRepeat: Repeat = {
  pattern: "none",
  interval: 1,
  weekdays: [],
  nth: null,
  weekday: null,
  until: "",
  skipped: [],
  extra: [],
};

const CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const isDate = (key: string) => /^\d{4}-\d{2}-\d{2}$/.test(key) && !Number.isNaN(Date.parse(`${key}T12:00:00Z`));

export function weekdayOf(key: string) {
  return new Date(`${key}T12:00:00Z`).getUTCDay();
}

/** Whole days from one date to another. */
export function daysFrom(a: string, b: string) {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

/** The latest date a series starting then may run to: 12 months on. */
export function latestUntil(start: string) {
  const d = new Date(`${start}T12:00:00Z`);
  const month = d.getUTCMonth();
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  // February 29 has no match next year; use the day before March 1.
  if (d.getUTCMonth() !== month) d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

/** Fills in what follows from the start date: its weekday, and which one of the month it is. */
export function withDefaults(r: Repeat, start: string) {
  return {
    ...r,
    weekdays: r.weekdays.length > 0 ? r.weekdays : [weekdayOf(start)],
    nth: r.nth ?? Math.ceil(Number(start.slice(8)) / 7),
    weekday: r.weekday ?? weekdayOf(start),
  };
}

/** Every date the pattern and the extra dates fall on, before skipping any. */
export function patternDates(repeat: Repeat, start: string): string[] {
  if (!isDate(start) || repeat.pattern === "none") return [];
  // Chosen one by one, in any order, so the first one filled in may not be the earliest.
  if (repeat.pattern === "custom") {
    const chosen = [...new Set([start, ...repeat.extra.filter(isDate)])].sort();
    return chosen.filter((d) => d <= latestUntil(chosen[0]));
  }
  const last = latestUntil(start);
  const until = isDate(repeat.until) && repeat.until < last ? repeat.until : last;
  const r = withDefaults(repeat, start);
  const dates = new Set(r.extra.filter((d) => isDate(d) && d >= start && d <= last));

  if (isDate(repeat.until)) {
    if (r.pattern === "weekly") {
      const every = Math.max(1, Math.min(12, Math.trunc(r.interval) || 1));
      // Weeks count from the Monday of the first week.
      const monday = addDays(start, -((weekdayOf(start) + 6) % 7));
      for (let d = start; d <= until; d = addDays(d, 1)) {
        const week = Math.floor(daysFrom(monday, d) / 7);
        if (week % every === 0 && r.weekdays.includes(weekdayOf(d))) dates.add(d);
      }
    } else {
      for (let d = start; d <= until; d = addDays(d, 1)) {
        const hit = r.pattern === "monthly_date" ? d.slice(8) === start.slice(8) : isNthWeekday(d, r.nth, r.weekday);
        if (hit) dates.add(d);
      }
    }
  }
  return [...dates].sort();
}

/** The dates to put on the calendar. */
export function repeatDates(repeat: Repeat, start: string) {
  return patternDates(repeat, start).filter((d) => !repeat.skipped.includes(d));
}

function isNthWeekday(key: string, nth: number, weekday: number) {
  if (weekdayOf(key) !== weekday) return false;
  // The last one: a week later is another month.
  if (nth === -1) return addDays(key, 7).slice(0, 7) !== key.slice(0, 7);
  return Math.ceil(Number(key.slice(8)) / 7) === nth;
}

/** Every day an event is on: each date it repeats, or its first day to its last. */
export function daysOf({ startDate, endDate, repeat }: { startDate: string; endDate: string; repeat?: Repeat }): string[] {
  if (!isDate(startDate)) return [];
  if (repeat && repeat.pattern !== "none") {
    const dates = repeatDates(repeat, startDate);
    return dates.length > 0 ? dates : [startDate];
  }
  const length = isDate(endDate) && endDate > startDate ? Math.min(daysFrom(startDate, endDate), 30) : 0;
  return Array.from({ length: length + 1 }, (_, i) => addDays(startDate, i));
}

/** The pattern in the standard calendar format (RFC 5545), or "" for hand-picked dates. */
export function toRule(repeat: Repeat, start: string) {
  const r = withDefaults(repeat, start);
  if (r.pattern === "weekly") {
    const days = [...r.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => CODES[d]);
    return `FREQ=WEEKLY;${r.interval > 1 ? `INTERVAL=${r.interval};` : ""}BYDAY=${days.join(",")}`;
  }
  if (r.pattern === "monthly_date") return `FREQ=MONTHLY;BYMONTHDAY=${Number(start.slice(8))}`;
  if (r.pattern === "monthly_weekday") return `FREQ=MONTHLY;BYDAY=${r.nth}${CODES[r.weekday]}`;
  return "";
}

/** The pattern after every date moves by some days: Tuesdays become Wednesdays. Monthly ones no longer follow a simple pattern. */
export function moveRule(rule: string | null, days: number) {
  if (!rule?.startsWith("FREQ=WEEKLY")) return "";
  return rule.replace(/BYDAY=([^;]+)/, (_, list: string) => {
    const moved = list.split(",").map((code) => (((CODES.indexOf(code) + days) % 7) + 7) % 7);
    return `BYDAY=${moved.sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => CODES[d]).join(",")}`;
  });
}

/** "Every Tuesday", "Every 2 weeks on Tuesday and Thursday", "Monthly on the last Sunday". */
export function describeRule(rule: string | null) {
  const part = (name: string) => rule?.match(new RegExp(`(?:^|;)${name}=([^;]+)`))?.[1];
  const days = part("BYDAY")?.split(",") ?? [];
  const dayName = (code: string) => formatWeekday(CODES.indexOf(code));
  if (part("FREQ") === "WEEKLY" && days.length > 0) {
    const names = days.map(dayName);
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
    const every = Number(part("INTERVAL") ?? 1);
    return every > 1 ? `Every ${every} weeks on ${list}` : `Every ${list}`;
  }
  if (part("BYMONTHDAY")) return `Monthly on the ${ordinal(Number(part("BYMONTHDAY")))}`;
  if (part("FREQ") === "MONTHLY" && days[0]) {
    const nth = Number(days[0].slice(0, -2));
    return `Monthly on the ${nth === -1 ? "last" : ordinal(nth)} ${dayName(days[0].slice(-2))}`;
  }
  return "On chosen dates";
}

/** The same for an event card, where "On chosen dates" alone would puzzle. */
export function repeatsText(rule: string | null) {
  const words = describeRule(rule);
  return words === "On chosen dates" ? "Recurring" : words;
}

/** Set up for about a year, the most the app allows: it goes on, rather than ending then. */
const ONGOING_DAYS = 330;

/** The last date worth mentioning, or null when an event goes on all year. Both are Oregon dates. */
export function endWorthSaying(start: string, last: string | undefined) {
  return last && daysFrom(start, last) < ONGOING_DAYS ? last : null;
}

/** "Every Monday through May 24" */
export function withEnd(words: string, last: string | null | undefined) {
  return last ? `${words} through ${formatMonthDay(last)}` : words;
}

export function ordinal(n: number) {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${n}${teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
}
