"use server";

import { redirect } from "next/navigation";
import { getEventForm, getLaterForms } from "@/lib/admin-events";
import { readFrom, withFrom } from "@/lib/back";
import { CHANGED, changedSince } from "@/lib/editing";
import { settleDistances, type EventForm } from "@/lib/event-form";
import { isRideOrRun } from "@/lib/event-types";
import { datesOf, toPayload } from "@/lib/event-payload";
import { formatShortDay, startOfDay, addDays, type Units } from "@/lib/format";
import { daysFrom, moveRule, toRule } from "@/lib/recurrence";
import { carryOver, copyToDate, withoutLeads } from "@/lib/series";
import { announceChange, announceNew, announceStatus, eventForSlack } from "@/lib/slack";
import { createClient } from "@/lib/supabase/server";

export type SaveState = { status: "idle" } | { status: "error"; message: string };

const SIGNED_OUT = "You've been signed out. Sign in again, then save once more.";

/**
 * Saves the admin event form, then opens the event's page. The database
 * function admin_save_event does the saving and checks the rules (admins
 * only, WTFNB+ leads); its messages are written for people, so they show as is.
 */
export async function saveEvent(_prev: SaveState, data: FormData): Promise<SaveState> {
  let form: EventForm;
  try {
    form = JSON.parse(String(data.get("form") ?? ""));
  } catch {
    return { status: "error", message: "Something went wrong reading the form. Reload the page and try again." };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: SIGNED_OUT };
  // A form left open must not undo what another admin saved in the meantime.
  const updatedAt = String(data.get("updatedAt") ?? "");
  if (form.id && updatedAt && (await changedSince(form.id, updatedAt))) return { status: "error", message: CHANGED };
  const { data: member } = await supabase.from("members").select("units").eq("id", me).single<{ units: Units }>();
  const units = form.units === "mph" || form.units === "km" ? form.units : (member?.units ?? "mph");

  form = settleDistances(form);
  const checked = toPayload(form, units);
  if ("error" in checked) return { status: "error", message: checked.error };

  // Recurring events: work out every date to save, then save them together.
  let series: Record<string, string> | null = null;
  const payloads = [checked.payload];
  const others: EventForm[] = [];
  if (form.id && form.scope === "future") {
    const [before, later] = await Promise.all([getEventForm(form.id, units), getLaterForms(form.id, units)]);
    if (!before) return { status: "error", message: "That event no longer exists." };
    others.push(...later.map((l) => carryOver(before.form, form, l)));
    // Moved to another day: these dates become their own series, so the
    // earlier ones keep saying "Every Tuesday" and these say "Every Wednesday".
    const moved = daysFrom(before.form.startDate, form.startDate);
    if (moved !== 0) {
      const { data: row } = await supabase
        .from("events")
        .select("series:event_series (rrule)")
        .eq("id", form.id)
        .maybeSingle<{ series: { rrule: string | null } | null }>();
      const dates = [form.startDate, ...others.map((o) => o.startDate)].sort();
      series = {
        rrule: moveRule(row?.series?.rrule ?? null, moved),
        start_date: dates[0],
        end_date: dates[dates.length - 1],
        start_time: checked.payload.start_time as string,
      };
    }
  } else if (form.repeat && form.repeat.pattern !== "none" && form.type !== "camp" && !form.campId) {
    const repeat = datesOf(form);
    if ("error" in repeat) return { status: "error", message: repeat.error };
    const { dates } = repeat;
    series = {
      rrule: toRule(form.repeat, form.startDate),
      start_date: dates[0],
      end_date: dates[dates.length - 1],
      start_time: checked.payload.start_time as string,
    };
    if (!form.id) payloads.pop();
    others.push(...dates.filter((d) => !form.id || d !== form.startDate).map((d) => copyToDate(form.leadsVary ? withoutLeads(form) : form, d)));
  }
  for (const other of others) {
    const payload = toPayload(other, units);
    if ("error" in payload) return { status: "error", message: `${formatShortDay(other.startDate)}: ${payload.error}` };
    payloads.push(payload.payload);
  }

  const before = form.id ? await eventForSlack(supabase, form.id) : null;

  // Reviewing a member's suggestion: adding it also marks the suggestion approved.
  const suggestion = String(data.get("suggestion") ?? "");
  const { data: id, error } = suggestion
    ? await supabase.rpc("admin_approve_suggestion", { suggestion, forms: payloads, series })
    : payloads.length === 1 && !series
      ? await supabase.rpc("admin_save_event", { form: payloads[0] })
      : await supabase.rpc("admin_save_events", { forms: payloads, series });
  if (error) {
    if (error.code === "P0001") return { status: "error", message: error.message };
    console.error("Saving event failed", error.code, error.message);
    return { status: "error", message: "Something went wrong saving the event. Check the fields and try again." };
  }
  // Where the admin came from, for the way back.
  const from = data.get("from");
  const saved = await eventForSlack(supabase, form.id || String(id));
  if (form.id) await announceChange(before, saved, form.scope === "future" ? others.length : 0);
  else await announceNew(saved, payloads.length);
  // Different leads for each date: that's the next thing to fill in.
  if (form.leadsVary && !form.noLeads && isRideOrRun(form.type) && others.length > 0) redirect(withFrom(`/admin/events/${id}/leads`, from));
  redirect(suggestion ? `/admin?suggestion=${suggestion}` : withFrom(`/events/${id}`, from));
}

/** Adds a date to a recurring event, copied from one of its dates. */
export async function addSeriesDate(id: string, _prev: SaveState, data: FormData): Promise<SaveState> {
  const date = String(data.get("date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { status: "error", message: "Choose a date." };

  const supabase = await createClient();
  const [event, { data: row }] = await Promise.all([
    getEventForm(id, "km"),
    supabase.from("events").select("series_id").eq("id", id).maybeSingle<{ series_id: string | null }>(),
  ]);
  if (!event || !row?.series_id) return { status: "error", message: "That recurring event no longer exists." };

  const { data: taken } = await supabase
    .from("events")
    .select("id")
    .eq("series_id", row.series_id)
    .gte("starts_at", startOfDay(date).toISOString())
    .lt("starts_at", startOfDay(addDays(date, 1)).toISOString())
    .limit(1);
  if (taken?.length) return { status: "error", message: `It's already on the calendar for ${formatShortDay(date)}.` };

  const copy = withoutLeads(copyToDate(event.form, date));
  const checked = toPayload(copy, "km");
  if ("error" in checked) return { status: "error", message: checked.error };
  const { data: added, error } = await supabase.rpc("admin_save_events", {
    forms: [checked.payload],
    series: { id: row.series_id },
  });
  if (error) {
    if (error.code === "P0001") return { status: "error", message: error.message };
    console.error("Adding a date failed", error.code, error.message);
    return { status: "error", message: "Something went wrong adding the date. Try again in a minute." };
  }
  await announceNew(await eventForSlack(supabase, String(added)), 1);
  redirect(withFrom(`/events/${added}`, data.get("from")));
}

/** Just this event, or it and the later dates of the same recurring event. */
export type Scope = "this" | "future";

/** Marks an event canceled. It stays on the calendar with a Canceled label. */
export async function cancelEvent(id: string, scope: Scope, from: string | null): Promise<SaveState> {
  return setCanceled(id, scope, new Date().toISOString(), from);
}

/** Undoes a cancellation. */
export async function restoreEvent(id: string, scope: Scope, from: string | null): Promise<SaveState> {
  return setCanceled(id, scope, null, from);
}

/** The ids a scope covers. */
async function idsFor(id: string, scope: Scope): Promise<string[]> {
  if (scope !== "future") return [id];
  const supabase = await createClient();
  const { data: event } = await supabase
    .from("events")
    .select("series_id, starts_at")
    .eq("id", id)
    .maybeSingle<{ series_id: string | null; starts_at: string }>();
  if (!event?.series_id) return [id];
  const { data } = await supabase
    .from("events")
    .select("id")
    .eq("series_id", event.series_id)
    .gt("starts_at", event.starts_at);
  return [id, ...(data ?? []).map((e) => e.id as string)];
}

async function setCanceled(id: string, scope: Scope, canceledAt: string | null, from: string | null): Promise<SaveState> {
  const supabase = await createClient();
  const { data: before } = await supabase
    .from("events")
    .select("type, canceled_at")
    .eq("id", id)
    .maybeSingle<{ type: string; canceled_at: string | null }>();
  // A team camp takes its schedule with it. Restoring brings back only what
  // was canceled along with the camp, which has the same time on it.
  if (before?.type === "camp") {
    // What's already over on it stays as it was.
    const now = new Date().toISOString();
    const schedule = supabase.from("events").update({ canceled_at: canceledAt }).eq("camp_id", id).gte("starts_at", now);
    const { error: scheduleError } = await (canceledAt
      ? schedule.is("canceled_at", null)
      : schedule.eq("canceled_at", before.canceled_at ?? ""));
    if (scheduleError?.code === "P0001") return { status: "error", message: scheduleError.message };
    if (scheduleError) {
      console.error("Cancel or restore of a camp's schedule failed", scheduleError.code, scheduleError.message);
      return { status: "error", message: "Couldn't change the camp's schedule. Try again in a minute." };
    }
  }
  const event = await eventForSlack(supabase, id);
  const { data, error } = await supabase
    .from("events")
    .update({ canceled_at: canceledAt })
    .in("id", await idsFor(id, scope))
    .select("id");
  if (error || !data?.length) {
    if (error?.code === "P0001") return { status: "error", message: error.message };
    if (error) console.error("Cancel or restore failed", error.code, error.message);
    return { status: "error", message: "Couldn't change the event. Only admins and event managers can cancel events." };
  }
  await announceStatus(event, canceledAt ? "canceled" : "restored", data.length);
  redirect(withFrom(`/events/${id}`, from));
}

/** Deletes an event with its replies, for good. */
export async function deleteEvent(id: string, scope: Scope, from: string | null): Promise<SaveState> {
  const supabase = await createClient();
  const event = await eventForSlack(supabase, id);
  const { data, error } = await supabase.from("events").delete().in("id", await idsFor(id, scope)).select("id");
  if (error || !data?.length) {
    if (error?.code === "P0001") return { status: "error", message: error.message };
    if (error) console.error("Delete failed", error.code, error.message);
    return { status: "error", message: "Couldn't delete the event. Only admins and event managers can delete events." };
  }
  await announceStatus(event, "deleted", data.length);
  // Back to the list they came from, now without it.
  redirect(readFrom(from)?.href ?? "/");
}
