// Which events a member is going to at the same time as another one. Server only.

import { addDays, dayKey, eventEnd, formatShortDay, formatTimeRange, startOfDay } from "@/lib/format";
import type { createClient } from "@/lib/supabase/server";

/** An event the member is going to that's on at the same time. */
export type Overlap = { id: string; title: string; when: string };

type Times = { id: string; starts_at: string; ends_at: string | null; camp_id: string | null };
type Going = { camp_days: string[] | null; event: Times & { title: string; times_tbd: boolean } };

/** Longer than any event lasts. */
const LONGEST = 32 * 86_400_000;

/**
 * Other events the member is going to that overlap with this one. Without an
 * end time an event counts for 4 hours, and without any times for the whole
 * day. A camp doesn't overlap with its own schedule, and counts only on the
 * days the member picked.
 */
export async function getOverlaps(supabase: Awaited<ReturnType<typeof createClient>>, me: string, self: Times): Promise<Overlap[]> {
  const start = new Date(self.starts_at);
  const end = eventEnd(start, self.ends_at ? new Date(self.ends_at) : null);
  const { data, error } = await supabase
    .from("rsvps")
    .select("camp_days, event:events!inner (id, title, starts_at, ends_at, times_tbd, camp_id)")
    .eq("member_id", me)
    .in("response", ["going", "registered"])
    .neq("event_id", self.id)
    .is("event.canceled_at", null)
    .lt("event.starts_at", end.toISOString())
    .gte("event.starts_at", new Date(start.getTime() - LONGEST).toISOString())
    .returns<Going[]>();
  // Only a warning, so not being able to tell doesn't stop anyone.
  if (error) {
    console.error("Could not look for overlapping events", error.code, error.message);
    return [];
  }

  const overlaps = (from: Date, to: Date) => from < end && to > start;
  return (data ?? [])
    .filter(({ camp_days, event: e }) => {
      if (e.id === self.camp_id || e.camp_id === self.id) return false;
      if (camp_days) return camp_days.some((d) => overlaps(startOfDay(d), startOfDay(addDays(d, 1))));
      const from = new Date(e.starts_at);
      return overlaps(from, eventEnd(from, e.ends_at ? new Date(e.ends_at) : null));
    })
    .sort((a, b) => a.event.starts_at.localeCompare(b.event.starts_at))
    .map(({ event: e }) => {
      const from = new Date(e.starts_at);
      const to = e.ends_at ? new Date(e.ends_at) : null;
      const [first, last] = [dayKey(from), dayKey(to ?? from)];
      const when = first === last ? `${formatShortDay(first)} · ${formatTimeRange(from, to, e.times_tbd)}` : `${formatShortDay(first)} to ${formatShortDay(last)}`;
      return { id: e.id, title: e.title, when };
    });
}
