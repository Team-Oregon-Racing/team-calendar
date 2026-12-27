"use server";

import { refresh } from "next/cache";
import type { RaceResult } from "@/lib/after-event";
import { isPraise, type Praise } from "@/lib/ratings";
import { stravaActivity } from "@/lib/strava";
import { createClient } from "@/lib/supabase/server";

export type AfterState = { status: "saved" } | { status: "error"; message: string };

/** A rating, from someone who was there. */
export type Feedback = {
  stars: number | null;
  spice: number | null;
  comment: string;
  leads: { id: string; stars: number; praise: Praise[]; comment: string }[];
  /** For a race, how it went in each category (null for none). Otherwise null. */
  results: ({ option: string | null } & RaceResult)[] | null;
  /** What they pasted to link their Strava activity. Null when it wasn't asked. */
  strava: string | null;
};

/** Saves what a member says about a past event. The database checks the rules and keeps it anonymous. */
export async function saveFeedback(eventId: string, f: Feedback): Promise<AfterState> {
  const pasted = f.strava?.trim();
  const url = pasted ? stravaActivity(pasted) : null;
  if (pasted && !url) return { status: "error", message: "That doesn't look like a link to a Strava activity. In Strava, share the activity and copy its link." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: "You've been signed out. Sign in again, then try once more." };
  const said = {
    event: eventId,
    event_stars: f.stars,
    event_comment: f.comment.slice(0, 1000),
    leads: f.leads.map((l) => ({ ...l, praise: l.praise.filter(isPraise), comment: l.comment.slice(0, 1000) })),
  };
  const { error } = f.results
    ? await supabase.rpc("save_race_feedback", { ...said, results: f.results })
    : await supabase.rpc("save_feedback", { ...said, was_there: true, event_spice: f.spice });
  if (error) return failed(error);
  if (f.strava !== null) {
    const { error } = url
      ? await supabase.from("activity_links").upsert({ event_id: eventId, member_id: me, url })
      : await supabase.from("activity_links").delete().eq("event_id", eventId).eq("member_id", me);
    if (error) return failed(error);
  }
  refresh();
  return { status: "saved" };
}

/** Says whether the member made it to a past event, for someone who hasn't rated it. */
export async function setAttendance(eventId: string, attended: boolean): Promise<AfterState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_attendance", { event: eventId, was_there: attended });
  if (error) return failed(error);
  refresh();
  return { status: "saved" };
}

/** For admins: adds people who came to a past event, and takes back ones an admin added. */
export async function addPeople(eventId: string, add: string[], remove: string[]): Promise<AfterState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_attendance", { event: eventId, add_people: add, remove_people: remove });
  if (error) return failed(error);
  refresh();
  return { status: "saved" };
}

/** Saves the member's private note about an event. An empty one is removed. */
export async function saveNote(eventId: string, note: string): Promise<AfterState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: "You've been signed out. Sign in again, then try once more." };
  const text = note.trim().slice(0, 5000);
  const { error } = text
    ? await supabase
        .from("event_notes")
        .upsert({ event_id: eventId, member_id: me, note: text, updated_at: new Date().toISOString() })
    : await supabase.from("event_notes").delete().eq("event_id", eventId).eq("member_id", me);
  if (error) return failed(error);
  refresh();
  return { status: "saved" };
}

function failed(error: { code?: string; message: string }): AfterState {
  if (error.code === "P0001") return { status: "error", message: error.message };
  // Only the code: the message could repeat what someone wrote.
  console.error("Saving after an event failed", error.code);
  return { status: "error", message: "Something went wrong saving. Try again in a minute." };
}
