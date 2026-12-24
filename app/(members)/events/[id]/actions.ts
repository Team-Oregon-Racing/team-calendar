"use server";

import { refresh } from "next/cache";
import type { Response } from "@/lib/event-types";
import { dayKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export type RsvpState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string };

const SOMETHING_WENT_WRONG = "Something went wrong saving your reply. Try again in a minute.";

/**
 * Saves the signed-in member's reply to an event, creating or updating it.
 * The database checks the rules for each event type (see the rsvps
 * migration); its messages are written for members, so they are shown as is.
 */
export async function saveRsvp(form: FormData): Promise<RsvpState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: "You've been signed out. Sign in again, then try once more." };

  const eventId = String(form.get("eventId") ?? "");
  const { data: event } = await supabase
    .from("events")
    .select("type, starts_at, ends_at")
    .eq("id", eventId)
    .maybeSingle<{ type: string; starts_at: string; ends_at: string | null }>();
  if (!event) return { status: "error", message: "This event no longer exists." };

  const answer = String(form.get("answer") ?? "");
  const text = (name: string) => String(form.get(name) ?? "").trim() || null;
  const checked = (name: string) => form.get(name) === "on";

  let row: {
    response: Response;
    option_id: string | null;
    pace_group_id: string | null;
    racing: boolean;
    volunteering: boolean;
    spectating: boolean;
    volunteer_note: string | null;
    /** Only sent for team camps. */
    camp_days?: string[] | null;
  };

  if (event.type === "race") {
    const racing = checked("racing");
    const volunteering = checked("volunteering");
    const spectating = checked("spectating");
    if (answer !== "yes" && answer !== "maybe") {
      return { status: "error", message: "Pick going or maybe." };
    }
    if (!racing && !volunteering && !spectating) {
      return { status: "error", message: "Pick racing, volunteering or spectating (or any mix)." };
    }
    // Racers are going until they've signed up on the race website, then registered.
    const response: Response =
      answer === "yes"
        ? racing && checked("registered") ? "registered" : "going"
        : racing ? "considering" : "maybe";
    row = {
      response,
      option_id: null,
      pace_group_id: null,
      racing,
      volunteering,
      spectating,
      volunteer_note: volunteering ? text("volunteerNote")?.slice(0, 200) ?? null : null,
    };
  } else {
    const allowed = event.type === "ride" ? ["yes", "maybe"] : ["yes", "maybe", "no"];
    if (!allowed.includes(answer)) {
      return { status: "error", message: event.type === "ride" ? "Pick going or maybe." : "Pick going, maybe or not going." };
    }
    row = {
      response: answer === "yes" ? "going" : answer === "maybe" ? "maybe" : "not_going",
      option_id: event.type === "ride" ? text("optionId") : null,
      pace_group_id: event.type === "ride" ? text("paceGroupId") : null,
      racing: false,
      volunteering: false,
      spectating: false,
      volunteer_note: null,
    };
    if (event.type === "camp") {
      const days = form.getAll("campDays").map(String);
      const severalDays = event.ends_at && dayKey(new Date(event.ends_at)) !== dayKey(new Date(event.starts_at));
      if (answer !== "no" && severalDays && days.length === 0) {
        return { status: "error", message: "Pick at least one day, or choose Not going." };
      }
      // The database checks the days, and saves all of them as "the whole camp".
      row.camp_days = answer === "no" || days.length === 0 ? null : days;
    }
  }

  const { data: saved, error } = await supabase
    .from("rsvps")
    .upsert({ event_id: eventId, member_id: me, ...row }, { onConflict: "event_id,member_id" })
    .select("id")
    .single();
  if (error) return { status: "error", message: friendly(error) };

  // Race categories: replace whatever was picked before.
  if (event.type === "race") {
    const { error: clearError } = await supabase.from("rsvp_categories").delete().eq("rsvp_id", saved.id);
    if (clearError) return { status: "error", message: friendly(clearError) };
    const categories = row.racing ? form.getAll("categoryIds").map(String).filter(Boolean) : [];
    if (categories.length > 0) {
      const { error: addError } = await supabase
        .from("rsvp_categories")
        .insert(categories.map((option_id) => ({ rsvp_id: saved.id, option_id })));
      if (addError) return { status: "error", message: friendly(addError) };
    }
  }

  refresh();
  return { status: "saved", message: "Your reply is saved." };
}

/** For racers who said they're going and have now signed up on the race website. */
export async function markRegistered(form: FormData): Promise<RsvpState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: "You've been signed out. Sign in again, then try once more." };

  const { error } = await supabase
    .from("rsvps")
    .update({ response: "registered" })
    .eq("event_id", String(form.get("eventId") ?? ""))
    .eq("member_id", me)
    .eq("racing", true);
  if (error) return { status: "error", message: friendly(error) };

  refresh();
  return { status: "saved", message: "You're marked as registered." };
}

/** Takes back the signed-in member's reply to an event. */
export async function removeRsvp(form: FormData): Promise<RsvpState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: "You've been signed out. Sign in again, then try once more." };

  const { error } = await supabase
    .from("rsvps")
    .delete()
    .eq("event_id", String(form.get("eventId") ?? ""))
    .eq("member_id", me);
  if (error) return { status: "error", message: friendly(error) };

  refresh();
  return { status: "saved", message: "Your reply is removed." };
}

/** Rule messages from the database (raised as P0001) are already plain English. */
function friendly(error: { code?: string; message: string }) {
  if (error.code === "P0001") return error.message;
  console.error("RSVP failed", error.code, error.message);
  return SOMETHING_WENT_WRONG;
}
