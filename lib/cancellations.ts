import type { CanceledPart } from "@/lib/event-types";
import type { createClient } from "@/lib/supabase/server";

type SeriesDate = { id: string; series_id: string; starts_at: string; canceled_at: string | null };

/** What a canceled date says about its recurring event, and the next date that's still on. */
export type Cancellation = { part: CanceledPart | null; next: { id: string; startsAt: Date } | null };

/**
 * How much of a recurring event is off, for one of its canceled dates. When
 * it and every later date are canceled, the rest of the series is. A last date
 * canceled by itself is only that date.
 */
export function cancellationOf(dates: SeriesDate[], startsAt: string, now = Date.now()): Cancellation {
  if (dates.length < 2) return { part: null, next: null };
  const time = (d: SeriesDate) => new Date(d.starts_at).getTime();
  const on = dates.filter((d) => d.canceled_at === null).sort((a, b) => time(a) - time(b));
  const last = on.length > 0 ? time(on[on.length - 1]) : null;
  const mine = new Date(startsAt).getTime();
  const next = on.find((d) => time(d) > Math.max(mine, now));
  const found = next ? { id: next.id, startsAt: new Date(next.starts_at) } : null;
  if (last === null) return { part: "series", next: null };
  const off = dates.filter((d) => time(d) > last).length;
  return { part: mine > last && off > 1 ? "rest" : "date", next: found };
}

/** For the canceled events in a list: what's off in each one's series, by event. */
export async function getCancellations(
  supabase: Awaited<ReturnType<typeof createClient>>,
  events: { id: string; series_id: string | null; starts_at: string; canceled_at: string | null }[],
): Promise<Map<string, Cancellation>> {
  const canceled = events.filter((e) => e.canceled_at !== null && e.series_id !== null);
  if (canceled.length === 0) return new Map();
  const { data, error } = await supabase
    .from("events")
    .select("id, series_id, starts_at, canceled_at")
    .in("series_id", [...new Set(canceled.map((e) => e.series_id))])
    .returns<SeriesDate[]>();
  // They still say "Canceled", just not how much of the series.
  if (error) {
    console.error("Could not look up a canceled event's other dates", error.code, error.message);
    return new Map();
  }
  return new Map(canceled.map((e) => [e.id, cancellationOf(data.filter((d) => d.series_id === e.series_id), e.starts_at)]));
}
