import { io } from "next/cache";
import type { Units } from "@/lib/format";
import type { CalendarEvent } from "@/lib/ical";
import { createClient } from "@/lib/supabase/server";

/**
 * One event in calendar-file form, for its download and "Add to Google
 * Calendar" link, plus the signed-in member's units. Null if the event
 * doesn't exist or the visitor can't see it.
 */
export async function getCalendarEvent(id: string): Promise<{ event: CalendarEvent; units: Units } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return null;

  const [event, member] = await Promise.all([
    supabase
      .from("events")
      .select(
        `id, type, title, description, starts_at, ends_at, location_type, location_name, address, map_url,
         ride_area, rollout_time, times_tbd, end_name, end_address, cafe_stop, cafe_name, cafe_address,
         virtual_platform, join_url, registration_url, canceled_at, updated_at,
         options:event_options (name, distance_km, event_day, sort)`,
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("members").select("units").eq("id", me).single<{ units: Units }>(),
  ]);
  if (event.error) throw new Error(`Could not load the event: ${event.error.message}`);
  if (!event.data) return null;

  const { canceled_at, options, ...rest } = event.data as Omit<CalendarEvent, "canceled" | "options"> & {
    canceled_at: string | null;
    options: { name: string; distance_km: number | null; event_day: string | null; sort: number }[];
  };
  return {
    event: {
      ...rest,
      canceled: canceled_at !== null,
      options: [...options]
        .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name))
        .map(({ name, distance_km, event_day }) => ({ name, distance_km: distance_km == null ? null : Number(distance_km), event_day })),
    },
    units: member.data?.units ?? "mph",
  };
}
