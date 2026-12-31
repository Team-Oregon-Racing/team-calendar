import { io } from "next/cache";
import { addDays, dayKey, formatTimeRange, startOfDay } from "@/lib/format";
import { canAddEvents } from "@/lib/admin-events";
import { createClient } from "@/lib/supabase/server";

/** What's already on the calendar on one day. */
export type BusyDay = { day: string; events: { id: string; title: string; time: string }[] };

type Row = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  times_tbd: boolean;
  camp_id: string | null;
};

/** More days than any repeating event has. */
const MOST_DAYS = 400;

/**
 * Admins only: what's already on the days an event is planned for. Leaves out
 * canceled events, WSBA races the admin has switched off, and the event itself.
 * A camp's schedule counts as the camp, except for something being added to it.
 */
export async function getBusyDays(asked: string[], self: { id: string; campId: string }): Promise<BusyDay[]> {
  await io();
  const days = [...new Set(asked)].filter((d) => /^2\d{3}-\d{2}-\d{2}$/.test(d)).sort().slice(0, MOST_DAYS);
  if (days.length === 0 || !(await canAddEvents())) return [];

  const supabase = await createClient();
  const from = startOfDay(days[0]).toISOString();
  const until = startOfDay(addDays(days[days.length - 1], 1)).toISOString();
  const [{ data, error }, hidden] = await Promise.all([
    supabase
      .from("events")
      .select("id, title, starts_at, ends_at, times_tbd, camp_id")
      .is("canceled_at", null)
      .or(`starts_at.gte."${from}",ends_at.gt."${from}"`)
      .lt("starts_at", until)
      .order("starts_at")
      .returns<Row[]>(),
    supabase.rpc("my_hidden_events"),
  ]);
  // Only a warning, so not being able to tell doesn't stop anyone.
  if (error) {
    console.error("Could not look for events on the same day", error.code, error.message);
    return [];
  }
  const switchedOff = new Set(
    ((hidden.data as { event_id: string; how: string }[] | null) ?? []).filter((h) => h.how === "wsba").map((h) => h.event_id),
  );

  const events = (data ?? [])
    .filter((e) => e.id !== self.id && e.id !== self.campId && !switchedOff.has(e.id))
    .filter((e) => !e.camp_id || e.camp_id === self.campId)
    .map((e) => {
      const start = new Date(e.starts_at);
      const end = e.ends_at ? new Date(e.ends_at) : null;
      return {
        first: dayKey(start),
        // One that ends at midnight isn't on the next day.
        last: dayKey(end && end > start ? new Date(end.getTime() - 1) : start),
        event: { id: e.id, title: e.title, time: formatTimeRange(start, end, e.times_tbd) },
      };
    });
  return days
    .map((day) => ({ day, events: events.filter((e) => e.first <= day && day <= e.last).map((e) => e.event) }))
    .filter((d) => d.events.length > 0);
}
