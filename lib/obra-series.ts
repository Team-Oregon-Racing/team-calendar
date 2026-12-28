// Spots imported races that repeat. OBRA lists every date by itself, and WSBA
// often does, so a weekly race looks like many separate ones. An admin decides about each suggestion.
// No database access here.

import { daysFrom, noRepeat, toRule, weekdayOf } from "@/lib/recurrence";

export type DatedRace = {
  id: string;
  title: string;
  /** Oregon date, "2027-04-12" */
  day: string;
  seriesId: string | null;
  /** An admin said it isn't part of one. */
  notASeries: boolean;
};

export type SeriesSuggestion<R extends DatedRace = DatedRace> = {
  races: R[];
  /** "" when the dates follow no pattern. */
  rule: string;
  /** Set when these are new dates for races that are already grouped. */
  seriesId: string | null;
};

/** Races further apart than this belong to different seasons, or are yearly. */
const MAX_GAP_DAYS = 35;
/** Two dates could be a coincidence. */
const MIN_RACES = 3;

/** With `irregular`, also races with the same name whose dates follow no pattern. */
export function findSeries<R extends DatedRace>(races: R[], irregular = false): SeriesSuggestion<R>[] {
  const regular = alike(races, (r) => `${nameKey(r.title)}|${weekdayOf(r.day)}`)
    .flatMap((season): SeriesSuggestion<R>[] => {
      const open = season.filter((r) => !r.seriesId && !r.notASeries);
      const seriesId = season.find((r) => r.seriesId)?.seriesId ?? null;
      if (seriesId) return open.length > 0 ? [{ races: open, rule: "", seriesId }] : [];
      const rule = open.length >= MIN_RACES ? ruleFor(open.map((r) => r.day)) : null;
      return rule ? [{ races: open, rule, seriesId: null }] : [];
    });
  const found = new Set(regular.flatMap((s) => s.races));
  const others = irregular ? alike(races.filter((r) => !found.has(r)), (r) => nameKey(r.title)).flatMap(withoutPattern) : [];
  return [...regular, ...others].sort((a, b) => a.races[0].day.localeCompare(b.races[0].day));
}

/** Races that share a key, one list per season. */
function alike<R extends DatedRace>(races: R[], key: (race: R) => string) {
  const groups = new Map<string, R[]>();
  for (const race of [...races].sort((a, b) => a.day.localeCompare(b.day))) {
    groups.set(key(race), [...(groups.get(key(race)) ?? []), race]);
  }
  return [...groups.values()].flatMap(seasons);
}

/** One season of races with the same name. Two are enough if they're numbered: "Mason Lake 1" and "Mason Lake 2". */
function withoutPattern<R extends DatedRace>(season: R[]): SeriesSuggestion<R>[] {
  const open = season.filter((r) => !r.seriesId && !r.notASeries);
  const seriesId = season.find((r) => r.seriesId)?.seriesId ?? null;
  if (seriesId) return open.length > 0 ? [{ races: open, rule: "", seriesId }] : [];
  const numbers = open.map((r) => r.title.match(/ #?(\d{1,2})$/)?.[1]);
  const numbered = numbers.every(Boolean) && new Set(numbers).size === open.length;
  const days = new Set(open.map((r) => r.day)).size;
  return days >= (numbered ? 2 : MIN_RACES) ? [{ races: open, rule: "", seriesId: null }] : [];
}

/** The same race, whatever its number or year: "Twilight TT #2" and "Twilight TT 3". */
function nameKey(title: string) {
  const words = title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return words.replace(/( (race|round|week|no|part))? \d+$/, "");
}

/** Splits dates wherever there's a long break. */
function seasons<R extends DatedRace>(races: R[]) {
  const result: R[][] = [];
  for (const race of races) {
    const season = result.at(-1);
    if (season && daysFrom(season.at(-1)!.day, race.day) <= MAX_GAP_DAYS) season.push(race);
    else result.push([race]);
  }
  return result;
}

/** The pattern the dates follow, allowing for skipped ones, or null. They all fall on the same weekday. */
function ruleFor(days: string[]) {
  const weeks = days.slice(1).map((day, i) => daysFrom(days[i], day) / 7);
  if (weeks.includes(0)) return null; // Two on one day: not one race that repeats.
  const mostly = (n: number) => weeks.filter((w) => w === n).length * 2 >= weeks.length;
  if (mostly(1)) return toRule({ ...noRepeat, pattern: "weekly" }, days[0]);
  if (mostly(2) && weeks.every((w) => w % 2 === 0)) return toRule({ ...noRepeat, pattern: "weekly", interval: 2 }, days[0]);

  const nth = (day: string) => Math.ceil(Number(day.slice(8)) / 7);
  if (days.every((d) => nth(d) === nth(days[0]))) return toRule({ ...noRepeat, pattern: "monthly_weekday" }, days[0]);
  const isLast = (day: string) => {
    const [year, month] = day.split("-").map(Number);
    return Number(day.slice(8)) + 7 > new Date(Date.UTC(year, month, 0)).getUTCDate();
  };
  if (days.every(isLast)) return toRule({ ...noRepeat, pattern: "monthly_weekday", nth: -1 }, days[0]);
  return null;
}
