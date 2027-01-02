// Dates and times are stored in UTC and always shown in Oregon time,
// whatever time zone the member's phone or computer is set to.

export const TIME_ZONE = "America/Los_Angeles";

const dayKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFormat = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" });
const weekdayDateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  weekday: "long",
  month: "long",
  day: "numeric",
});
const shortDateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  weekday: "short",
  month: "short",
  day: "numeric",
});

/** The Oregon calendar date of a moment, as "2027-01-09". */
export function dayKey(date: Date) {
  return dayKeyFormat.format(date);
}

const clockFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The Oregon clock time of a moment, as "18:00", for time fields in forms. */
export function clockTime(date: Date) {
  return clockFormat.format(date);
}

/** Adds whole days to a "2027-01-09" style date. */
export function addDays(key: string, days: number) {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "2027-01" plus or minus whole months. */
export function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/** Midnight at the start of an Oregon calendar date, as a UTC moment. */
export function startOfDay(key: string) {
  // Try both possible offsets (PST -8, PDT -7) and keep the one that lands on that date.
  for (const offset of ["-08:00", "-07:00"]) {
    const d = new Date(`${key}T00:00:00${offset}`);
    if (dayKey(d) === key && timeFormat.format(d) === "12:00 AM") return d;
  }
  return new Date(`${key}T00:00:00-08:00`);
}

/** A clock time ("18:00") on an Oregon calendar date, as a UTC moment. */
export function atTime(key: string, clock: string) {
  for (const offset of ["-08:00", "-07:00"]) {
    const d = new Date(`${key}T${clock}:00${offset}`);
    if (dayKey(d) === key && clockTime(d) === clock) return d;
  }
  return new Date(`${key}T${clock}:00-08:00`);
}

const weekdayFormat = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long" });

/** "Tuesday" for 2; 0 is Sunday. */
export function formatWeekday(day: number) {
  // January 3, 2027 is a Sunday.
  return weekdayFormat.format(new Date(Date.UTC(2027, 0, 3 + day, 12)));
}

/** "6:00 PM" for an "18:00" clock time. */
export function formatClock(clock: string) {
  const [h, m] = clock.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "9:00 AM" */
export function formatTime(date: Date) {
  return timeFormat.format(date);
}

/** "Meet 5:45 PM, roll out 6:00 PM", or just "Roll out 6:00 PM" when both are the same. */
export function formatMeeting(meet: Date, rollout: string) {
  const leaves = formatClock(rollout);
  return clockTime(meet) === rollout.slice(0, 5) ? `Roll out ${leaves}` : `Meet ${formatTime(meet)}, roll out ${leaves}`;
}

/**
 * Whether an event has days but no times. With no start time it is stored
 * from midnight, with no end or (over several days) to 23:59 on the last day.
 */
export function isAllDay(start: Date, end: Date | null) {
  return clockTime(start) === "00:00" && (!end || clockTime(end) === "23:59");
}

/**
 * When an event counts as over: its end; with no end, 4 hours after it
 * starts; with no times at all, when the day is over. The database has the
 * same rule (event_end).
 */
export function eventEnd(start: Date, end: Date | null) {
  if (end) return end;
  if (isAllDay(start, null)) return startOfDay(addDays(dayKey(start), 1));
  return new Date(start.getTime() + 4 * 3600_000);
}

/**
 * Whether most of an event can't change any more, because it's over. One added
 * after it took place can. The database has the same rule (event_locked).
 */
export function eventLocked(start: Date, end: Date | null, created: Date) {
  const over = eventEnd(start, end).getTime();
  return over < Date.now() && created.getTime() < over;
}

/** "9:00 – 11:30 AM" style range on one day, just the start time, "All day" or "Time TBD". */
export function formatTimeRange(start: Date, end: Date | null, timesTbd = false) {
  if (timesTbd) return "Time TBD";
  if (isAllDay(start, end)) return "All day";
  if (!end || dayKey(end) !== dayKey(start)) return formatTime(start);
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** Heading for a day in the list: "Today", "Tomorrow" or "Saturday, January 10". */
export function formatDayHeading(key: string, todayKey: string) {
  if (key === todayKey) return "Today";
  if (key === addDays(todayKey, 1)) return "Tomorrow";
  // Noon UTC is early morning the same day in Oregon.
  return weekdayDateFormat.format(new Date(`${key}T12:00:00Z`));
}

/** "Sat, Jan 10" */
export function formatShortDate(date: Date) {
  return shortDateFormat.format(date);
}

const fullDateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

/** "Saturday, January 9, 2027" */
export function formatFullDate(date: Date) {
  return fullDateFormat.format(date);
}

/** "Sat, Jan 9" for a "2027-01-09" style date (a day with no time). */
export function formatShortDay(key: string) {
  return shortDateFormat.format(new Date(`${key}T12:00:00Z`));
}

const monthDayFormat = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, month: "short", day: "numeric" });

/** "May 24", from "2027-05-24" */
export function formatMonthDay(key: string) {
  return monthDayFormat.format(new Date(`${key}T12:00:00Z`));
}

/** Some of a camp's days: "Fri, Sat". With the date when the camp is longer than a week. */
export function formatCampDays(days: string[], allDays: string[]) {
  return days.map((d) => (allDays.length > 7 ? formatShortDay(d) : formatShortDay(d).split(",")[0])).join(allDays.length > 7 ? " · " : ", ");
}

// Distances and speeds are stored in kilometres and shown in each member's unit.
export type Units = "mph" | "km";
const KM_PER_MILE = 1.609344;

/** Kilometres to the member's unit, and back, for form fields. */
export function fromKm(km: number, units: Units) {
  return units === "mph" ? km / KM_PER_MILE : km;
}
export function toKm(value: number, units: Units) {
  return units === "mph" ? value * KM_PER_MILE : value;
}

/** "40 miles" or "64 km" */
export function formatDistance(km: number, units: Units) {
  if (units !== "mph") return `${Math.round(km)} km`;
  const miles = Math.round(km / KM_PER_MILE);
  return miles === 1 ? "1 mile" : `${miles} miles`;
}

/**
 * A distance or category name that is only a length ("40 mi", "64 km"),
 * so it can be shown in the member's own unit instead.
 */
export function isDistanceName(name: string, km: number | null): km is number {
  return km != null && /^\s*[\d.]+\s*(mi|miles?|km)\s*$/i.test(name);
}

/** What to call a distance or category: a name that is only a length is shown in the member's own unit. */
export function distanceName(name: string, km: number | null, units: Units) {
  return isDistanceName(name, km) ? formatDistance(km, units) : name;
}

/** "18–20 mph" or "29–32 km/h"; either end may be missing. */
function formatSpeedRange(minKph: number | null, maxKph: number | null, units: Units) {
  const show = (kph: number) => Math.round(units === "mph" ? kph / KM_PER_MILE : kph);
  const label = units === "mph" ? "mph" : "km/h";
  if (minKph != null && maxKph != null) return `${show(minKph)}–${show(maxKph)} ${label}`;
  if (minKph != null) return `${show(minKph)}+ ${label}`;
  if (maxKph != null) return `up to ${show(maxKph)} ${label}`;
  return null;
}

/** Minutes and seconds per mile or km, such as "8:30", to the nearest 5 seconds. */
export function paceFromKph(kph: number, units: Units) {
  const perUnit = (3600 / kph) * (units === "mph" ? KM_PER_MILE : 1);
  const seconds = Math.round(perUnit / 5) * 5;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** The speed for a pace typed as "8:30" or just "8", or null if it isn't one. */
export function kphFromPace(pace: string, units: Units) {
  const match = pace.trim().match(/^(\d{1,2})(?::([0-5]\d))?$/);
  const seconds = match ? Number(match[1]) * 60 + Number(match[2] ?? 0) : 0;
  return seconds > 0 ? (3600 / seconds) * (units === "mph" ? KM_PER_MILE : 1) : null;
}

/** How fast a pace group goes: speeds for rides, and paces such as "8:30–9:30 per mile" for runs. */
export function formatGroupSpeed(g: { speedMinKph: number | null; speedMaxKph: number | null }, units: Units, run: boolean) {
  if (!run) return formatSpeedRange(g.speedMinKph, g.speedMaxKph, units);
  const label = units === "mph" ? "per mile" : "per km";
  const [slow, fast] = [g.speedMinKph, g.speedMaxKph].map((kph) => (kph == null ? null : paceFromKph(Number(kph), units)));
  if (slow && fast) return slow === fast ? `${slow} ${label}` : `${fast}–${slow} ${label}`;
  if (slow) return `${slow} ${label} or faster`;
  return fast ? `${fast} ${label} or slower` : null;
}

const monthFormat = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" });
const monthNameFormat = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long" });

/** "1:02:45", or "42:05" under an hour. */
export function formatDuration(seconds: number) {
  const two = (n: number) => String(n).padStart(2, "0");
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** "2nd place", "Finished" when the place isn't known, or "DNF", with their time if there is one: "2nd place in 42:05". */
export function formatResult({ finished, place, seconds }: { finished: boolean; place: number | null; seconds?: number | null }) {
  if (!finished) return "DNF";
  const time = seconds ? ` in ${formatDuration(seconds)}` : "";
  if (place === null) return `Finished${time}`;
  const suffix = { one: "st", two: "nd", few: "rd" }[new Intl.PluralRules("en-US", { type: "ordinal" }).select(place) as string] ?? "th";
  return `${place}${suffix} place${time}`;
}

/** "January 2027" for "2027-01" */
export function formatMonth(month: string) {
  return monthFormat.format(new Date(`${month}-15T12:00:00Z`));
}

/** "January" for "2027-01" */
export function formatMonthName(month: string) {
  return monthNameFormat.format(new Date(`${month}-15T12:00:00Z`));
}

/** "86%" for 6 of 7. Something tiny is "<1%", not "0%". */
export function percent(part: number, whole: number) {
  if (whole === 0 || part === 0) return "0%";
  const share = Math.round((part / whole) * 100);
  return share === 0 ? "<1%" : `${share}%`;
}

/** For a canceled event: who had replied before it was, such as "2 were going · 1 maybe". Null when no one had. */
export function wereGoing({ going, maybe }: { going: number; maybe: number }): string | null {
  const parts = [going > 0 && `${going} ${going === 1 ? "was" : "were"} going`, maybe > 0 && `${maybe} maybe`].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}
