import { io } from "next/cache";
import { addDays, dayKey, startOfDay } from "@/lib/format";
import type { EventSummary, EventType, Response, RideType } from "@/lib/event-types";
import { createClient } from "@/lib/supabase/server";

export * from "@/lib/event-types";

type Row = {
  id: string;
  type: EventType;
  title: string;
  starts_at: string;
  ends_at: string | null;
  location_type: "in_person" | "virtual";
  location_name: string | null;
  virtual_platform: string | null;
  ride_type: RideType | null;
  wtfnb_only: boolean;
  canceled_at: string | null;
  discipline: { id: string; name: string } | null;
  subdiscipline: { name: string } | null;
  rsvps: { member_id: string; response: Response; racing: boolean; volunteering: boolean; spectating: boolean }[];
  pace_groups: { lead_id: string | null; sweep_id: string | null }[];
};

/** How far ahead the home page looks. Later events are on the month calendar. */
export const UPCOMING_DAYS = 60;

/**
 * Events from today through the next 60 days, for the home page, with RSVP
 * counts and the signed-in member's own status. Row-level security means
 * this only returns anything for a signed-in member.
 */
export async function getUpcomingEvents(): Promise<{ events: EventSummary[]; todayKey: string }> {
  // Wait for a real visit: this reads the clock and the member's data, so
  // it must never be baked into a page built ahead of time.
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;

  const todayKey = dayKey(new Date());
  const from = startOfDay(todayKey).toISOString();
  const until = startOfDay(addDays(todayKey, UPCOMING_DAYS + 1)).toISOString();
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from("events")
    .select(
      `id, type, title, starts_at, ends_at, location_type, location_name, virtual_platform,
       ride_type, wtfnb_only, canceled_at,
       discipline:disciplines!events_discipline_id_fkey (id, name),
       subdiscipline:disciplines!events_subdiscipline_id_fkey (name),
       rsvps (member_id, response, racing, volunteering, spectating),
       pace_groups (lead_id, sweep_id)`,
    )
    // Starting today or later, or started earlier and still going (multi-day).
    .or(`starts_at.gte."${from}",ends_at.gte."${now}"`)
    .lt("starts_at", until)
    .order("starts_at")
    .returns<Row[]>();

  if (error) throw new Error(`Could not load events: ${error.message}`);

  const events = (data ?? []).map((row): EventSummary => {
    const startsAt = new Date(row.starts_at);
    const startKey = dayKey(startsAt);
    const mine = row.rsvps.find((r) => r.member_id === me);
    const leads = row.pace_groups.some((g) => g.lead_id === me);
    const sweeps = row.pace_groups.some((g) => g.sweep_id === me);
    return {
      id: row.id,
      type: row.type,
      title: row.title,
      startsAt,
      endsAt: row.ends_at ? new Date(row.ends_at) : null,
      listDay: startKey < todayKey ? todayKey : startKey,
      locationType: row.location_type,
      locationName: row.location_name,
      virtualPlatform: row.virtual_platform,
      rideType: row.ride_type,
      discipline: row.discipline,
      subdiscipline: row.subdiscipline?.name ?? null,
      wtfnbOnly: row.wtfnb_only,
      canceled: row.canceled_at !== null,
      counts: {
        going: row.rsvps.filter((r) => r.response === "going" || r.response === "registered").length,
        maybe: row.rsvps.filter((r) => r.response === "maybe" || r.response === "considering").length,
      },
      my: leads
        ? { kind: "lead" }
        : sweeps
          ? { kind: "sweep" }
          : mine
            ? { kind: "rsvp", ...mine }
            : null,
    };
  });

  return { events, todayKey };
}
