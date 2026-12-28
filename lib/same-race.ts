// Tells whether two events are the same race, listed twice.

import { dayKey } from "@/lib/format";

type Dated = { starts_at: string; ends_at: string | null };

/** Whether two events share at least one day. */
export function sameDays(a: Dated, b: Dated) {
  const first = (e: Dated) => dayKey(new Date(e.starts_at));
  const last = (e: Dated) => dayKey(new Date(e.ends_at ?? e.starts_at));
  return first(a) <= last(b) && first(b) <= last(a);
}

// Too common to mean two events are the same: "Tuesday Night PIR" isn't "Tuesday Night Worlds".
const FILLER = new Set(
  `the a of at and race races series event obra wsba annual night weekend
   monday tuesday wednesday thursday friday saturday sunday`.split(/\s+/),
);
const words = (s: string) => new Set((s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !FILLER.has(w)));

/** Whether two names share most of their words ("Echo Red to Red XC" and "Echo Red 2 Red"), so someone should look. */
export function similar(a: string, b: string) {
  const [x, y] = [words(a), words(b)];
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared > 0 && shared / Math.min(x.size, y.size) >= 0.6;
}

/** Whether one name has every word of the other, and at least two, as in "Baker City Classic" and "Baker City Cycling Classic". */
export function clearlySame(a: string, b: string) {
  const [short, long] = [words(a), words(b)].sort((x, y) => x.size - y.size);
  return short.size >= 2 && [...short].every((w) => long.has(w));
}
