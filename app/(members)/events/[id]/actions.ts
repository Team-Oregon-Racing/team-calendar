"use server";

import { refresh } from "next/cache";
import { isRideOrRun, type EventType, type Response } from "@/lib/event-types";
import { dayKey } from "@/lib/format";
import { carryOver, getComingDates, type DateRow } from "@/lib/series-reply";
import { createClient } from "@/lib/supabase/server";

export type RsvpState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  | { status: "error"; message: string };

const DATES_CHANGED = "Some of these dates have changed. Reload the page, then try again.";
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
    .select("type, starts_at, ends_at, series_id, event_options (id, name), pace_groups (id, name)")
    .eq("id", eventId)
    .maybeSingle<{
      type: EventType;
      starts_at: string;
      ends_at: string | null;
      series_id: string | null;
      event_options: { id: string; name: string }[];
      pace_groups: { id: string; name: string }[];
    }>();
  if (!event) return { status: "error", message: "This event no longer exists." };
  const others = await otherDates(supabase, me, eventId, event.series_id, form);
  if (!others) return { status: "error", message: DATES_CHANGED };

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

  if (event.type === "race" && answer !== "no") {
    const racing = checked("racing");
    const volunteering = checked("volunteering");
    const spectating = checked("spectating");
    if (answer !== "yes" && answer !== "maybe") {
      return { status: "error", message: "Pick going, maybe or not going." };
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
    if (!["yes", "maybe", "no"].includes(answer)) {
      return { status: "error", message: "Pick going, maybe or not going." };
    }
    const riding = isRideOrRun(event.type) && answer !== "no";
    row = {
      response: answer === "yes" ? "going" : answer === "maybe" ? "maybe" : "not_going",
      option_id: riding ? text("optionId") : null,
      pace_group_id: riding ? text("paceGroupId") : null,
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

  const nameOf = (rows: { id: string; name: string }[], id: string | null) => rows.find((r) => r.id === id)?.name ?? null;
  const picked = { option: nameOf(event.event_options, row.option_id), group: nameOf(event.pace_groups, row.pace_group_id) };
  const riding = isRideOrRun(event.type) && answer !== "no";
  // All of them in one go: either every date is saved or none is.
  const { data: saved, error } = await supabase
    .from("rsvps")
    .upsert(
      [
        { event_id: eventId, member_id: me, ...row },
        ...others.map((date) => ({
          event_id: date.id,
          member_id: me,
          ...row,
          ...(riding ? carryOver(date, me, picked) : {}),
          // Signing up on the race website is for one date, so the others stay as they were.
          ...(row.racing && answer === "yes"
            ? { response: date.rsvps[0]?.response === "registered" ? "registered" : "going" }
            : {}),
        })),
      ],
      { onConflict: "event_id,member_id" },
    )
    .select("id, event_id")
    .returns<{ id: string; event_id: string }[]>();
  if (error) return { status: "error", message: friendly(error) };

  // Race categories: replace whatever was picked before.
  if (event.type === "race") {
    const { error: clearError } = await supabase.from("rsvp_categories").delete().in("rsvp_id", saved.map((r) => r.id));
    if (clearError) return { status: "error", message: friendly(clearError) };
    const categories = row.racing ? form.getAll("categoryIds").map(String).filter(Boolean) : [];
    const names = categories.map((id) => nameOf(event.event_options, id));
    const entries = saved.flatMap(({ id: rsvp_id, event_id }) => {
      // Each date has its own categories, with the same names.
      const date = others.find((d) => d.id === event_id);
      const ids = date ? date.event_options.filter((o) => names.includes(o.name)).map((o) => o.id) : categories;
      return ids.map((option_id) => ({ rsvp_id, option_id }));
    });
    if (entries.length > 0) {
      const { error: addError } = await supabase.from("rsvp_categories").insert(entries);
      if (addError) return { status: "error", message: friendly(addError) };
    }
  }

  refresh();
  return { status: "saved", message: others.length > 0 ? `Your reply is saved for ${others.length + 1} dates.` : "Your reply is saved." };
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

/** Takes back the signed-in member's reply to an event, and to other dates of its series if they chose any. */
export async function removeRsvp(form: FormData): Promise<RsvpState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: "You've been signed out. Sign in again, then try once more." };

  const eventId = String(form.get("eventId") ?? "");
  let others: DateRow[] | null = [];
  if (form.has("alsoDates")) {
    const { data: event } = await supabase.from("events").select("series_id").eq("id", eventId).maybeSingle<{ series_id: string | null }>();
    others = await otherDates(supabase, me, eventId, event?.series_id ?? null, form);
  }
  if (!others) return { status: "error", message: DATES_CHANGED };

  const { data: removed, error } = await supabase
    .from("rsvps")
    .delete()
    .in("event_id", [eventId, ...others.map((d) => d.id)])
    .eq("member_id", me)
    .select("id");
  if (error) return { status: "error", message: friendly(error) };

  refresh();
  return { status: "saved", message: removed.length > 1 ? `Your ${removed.length} replies are removed.` : "Your reply is removed." };
}

/** The other dates of the series the member chose, or null when one of them is no longer on. */
async function otherDates(
  supabase: Awaited<ReturnType<typeof createClient>>,
  me: string,
  eventId: string,
  seriesId: string | null,
  form: FormData,
): Promise<DateRow[] | null> {
  const asked = new Set(form.getAll("alsoDates").map(String));
  if (asked.size === 0) return [];
  if (!seriesId) return null;
  const dates = (await getComingDates(supabase, me, seriesId, eventId)).filter((d) => asked.has(d.id));
  return dates.length === asked.size ? dates : null;
}

/** Rule messages from the database (raised as P0001) are already plain English. */
function friendly(error: { code?: string; message: string }) {
  if (error.code === "P0001") return error.message;
  console.error("RSVP failed", error.code, error.message);
  return SOMETHING_WENT_WRONG;
}
