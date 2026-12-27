import { io } from "next/cache";
import type { EventDetail } from "@/lib/event-detail";
import { eventEnd } from "@/lib/format";
import { RATING_DAYS, type Praise } from "@/lib/ratings";
import { createClient } from "@/lib/supabase/server";

/** How a race went. `place` and the time in `seconds` are null if they don't say, or didn't finish. */
export type RaceResult = { finished: boolean; place: number | null; seconds: number | null };

export type LeadRating = { stars: number; praise: Praise[]; comment: string };

/** What the signed-in member said after an event. */
export type MyFeedback = {
  attended: boolean;
  /** Whether they said so themselves. If not, an admin added them. */
  confirmed: boolean;
  stars: number | null;
  spice: number | null;
  comment: string;
  /** Their ratings of its leads and sweeps, by member. */
  leads: Record<string, LeadRating>;
  /** Their results, by category ("" for none). Races only. */
  results: Record<string, RaceResult>;
};

/** What a past event's page shows besides the event itself. */
export type AfterEvent = {
  /** Whether this member can still rate it or say if they made it, and until when. */
  canRate: boolean;
  closesAt: Date;
  mine: MyFeedback | null;
  /** Averages. Null with fewer than 3 ratings, except for admins. */
  ratings: number;
  stars: number | null;
  spice: number | null;
  /** For admins: what people wrote, without names. */
  comments: string[];
  /** The member's own Strava activity for it. Nobody else sees it. */
  strava: string | null;
  /** The member's own private note. */
  note: string | null;
};

export async function getAfterEvent(event: EventDetail): Promise<AfterEvent> {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub ?? "";
  // Row-level security returns only the member's own rows, except that everyone
  // sees race results, and admins see everyone's attendance.
  const [attendance, rating, leads, average, comments, note, results, strava] = await Promise.all([
    supabase.from("attendance").select("attended, added_by").eq("event_id", event.id).eq("member_id", me).maybeSingle<{ attended: boolean; added_by: string | null }>(),
    supabase
      .from("event_ratings")
      .select("stars, spice, comment")
      .eq("event_id", event.id)
      .maybeSingle<{ stars: number | null; spice: number | null; comment: string }>(),
    supabase
      .from("lead_ratings")
      .select("rated_id, stars, praise, comment")
      .eq("event_id", event.id)
      .returns<({ rated_id: string } & LeadRating)[]>(),
    supabase.rpc("event_rating", { event: event.id }).maybeSingle<{ ratings: number; stars: number | null; spice: number | null }>(),
    supabase.rpc("event_comments", { event: event.id }).returns<string[]>(),
    supabase.from("event_notes").select("note").eq("event_id", event.id).maybeSingle<{ note: string }>(),
    supabase.from("race_results").select("option_id, finished, place, seconds").eq("event_id", event.id).eq("member_id", me).returns<({ option_id: string | null } & RaceResult)[]>(),
    supabase.from("activity_links").select("url").eq("event_id", event.id).maybeSingle<{ url: string }>(),
  ]);
  for (const r of [attendance, rating, leads, average, comments, note, results, strava]) {
    if (r.error) throw new Error(`Could not load ratings: ${r.error.message}`);
  }
  const closesAt = new Date(eventEnd(event.startsAt, event.endsAt).getTime() + RATING_DAYS * 86_400_000);
  return {
    canRate: !event.canceled && closesAt.getTime() > Date.now() && (!event.wtfnbOnly || event.myWtfnb),
    closesAt,
    mine: attendance.data && {
      attended: attendance.data.attended,
      confirmed: attendance.data.added_by === null,
      stars: rating.data?.stars ?? null,
      spice: rating.data?.spice ?? null,
      comment: rating.data?.comment ?? "",
      leads: Object.fromEntries((leads.data ?? []).map(({ rated_id, ...r }) => [rated_id, r])),
      results: Object.fromEntries((results.data ?? []).map(({ option_id, ...r }) => [option_id ?? "", r])),
    },
    ratings: average.data?.ratings ?? 0,
    stars: average.data?.stars ?? null,
    spice: average.data?.spice ?? null,
    comments: (comments.data as string[] | null) ?? [],
    strava: strava.data?.url ?? null,
    note: note.data?.note ?? null,
  };
}
