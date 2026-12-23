"use server";

import { redirect } from "next/navigation";
import { getEventForm, getLaterForms } from "@/lib/admin-events";
import { NEW_ORGANIZER, type EventForm } from "@/lib/event-form";
import { hasAudience } from "@/lib/event-types";
import { formatShortDay, startOfDay, toKm, addDays, type Units } from "@/lib/format";
import { daysFrom, moveRule, repeatDates, toRule } from "@/lib/recurrence";
import { carryOver, copyToDate } from "@/lib/series";
import { createClient } from "@/lib/supabase/server";

export type SaveState = { status: "idle" } | { status: "error"; message: string };

const TYPES = ["ride", "race", "community", "off_bike"];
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
  const { data: member } = await supabase.from("members").select("units").eq("id", me).single<{ units: Units }>();
  const units = form.units === "mph" || form.units === "km" ? form.units : (member?.units ?? "mph");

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
  } else if (form.repeat && form.repeat.pattern !== "none") {
    if (form.repeat.pattern !== "custom" && !form.repeat.until) {
      return { status: "error", message: "Choose the date to repeat until." };
    }
    const dates = repeatDates(form.repeat, form.startDate);
    // An event that's already on the calendar keeps its own date.
    if (form.id && !dates.includes(form.startDate)) dates.unshift(form.startDate);
    if (dates.length < 2) {
      return { status: "error", message: "The repeat pattern gives fewer than two dates. Check it, or choose Doesn't repeat." };
    }
    series = {
      rrule: toRule(form.repeat, form.startDate),
      start_date: dates[0],
      end_date: dates[dates.length - 1],
      start_time: checked.payload.start_time as string,
    };
    if (!form.id) payloads.pop();
    others.push(...dates.filter((d) => !form.id || d !== form.startDate).map((d) => copyToDate(form, d)));
  }
  for (const other of others) {
    const payload = toPayload(other, units);
    if ("error" in payload) return { status: "error", message: `${formatShortDay(other.startDate)}: ${payload.error}` };
    payloads.push(payload.payload);
  }

  const { data: id, error } =
    payloads.length === 1 && !series
      ? await supabase.rpc("admin_save_event", { form: payloads[0] })
      : await supabase.rpc("admin_save_events", { forms: payloads, series });
  if (error) {
    if (error.code === "P0001") return { status: "error", message: error.message };
    console.error("Saving event failed", error.code, error.message);
    return { status: "error", message: "Something went wrong saving the event. Check the fields and try again." };
  }
  redirect(`/events/${id}`);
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

  const copy = copyToDate(event.form, date);
  copy.paceGroups = copy.paceGroups.map((g) => ({ ...g, leadId: "", sweepId: "" }));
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
  redirect(`/events/${added}`);
}

/** Just this event, or it and the later dates of the same recurring event. */
export type Scope = "this" | "future";

/** Marks an event canceled. It stays on the calendar with a Canceled label. */
export async function cancelEvent(id: string, scope: Scope): Promise<SaveState> {
  return setCanceled(id, scope, new Date().toISOString());
}

/** Undoes a cancellation. */
export async function restoreEvent(id: string, scope: Scope): Promise<SaveState> {
  return setCanceled(id, scope, null);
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

async function setCanceled(id: string, scope: Scope, canceledAt: string | null): Promise<SaveState> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .update({ canceled_at: canceledAt })
    .in("id", await idsFor(id, scope))
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("Cancel or restore failed", error.code, error.message);
    return { status: "error", message: "Couldn't change the event. Only admins can cancel events." };
  }
  redirect(`/events/${id}`);
}

/** Deletes an event with its replies, for good. */
export async function deleteEvent(id: string, scope: Scope): Promise<SaveState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("events").delete().in("id", await idsFor(id, scope)).select("id");
  if (error || !data?.length) {
    if (error) console.error("Delete failed", error.code, error.message);
    return { status: "error", message: "Couldn't delete the event. Only admins can delete events." };
  }
  redirect("/");
}

// ---------------------------------------------------------------------------

/** Checks the form, drops empty rows and fields that don't apply, and converts units. */
function toPayload(f: EventForm, units: Units): { payload: Record<string, unknown> } | { error: string } {
  const unitLabel = units === "mph" ? "mi" : "km";
  if (!TYPES.includes(f.type)) return { error: "Choose what kind of event this is." };
  if (!f.title.trim()) return { error: "Give the event a title." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.startDate)) return { error: "Choose the date the event starts." };
  if (f.endDate && !/^\d{4}-\d{2}-\d{2}$/.test(f.endDate)) return { error: "Check the end date." };
  if (f.endDate && f.endDate < f.startDate) return { error: "The end date is before the start date." };
  if (f.organizerId === NEW_ORGANIZER && !f.newOrganizer.trim()) return { error: "Type the new organizer's name." };

  const isRide = f.type === "ride";
  const isRace = f.type === "race";
  const virtual = f.locationType === "virtual";
  const outside = isRide && !virtual;
  const times = f.timing === "set" ? f : { startTime: "", rolloutTime: "", endTime: "" };
  const rolloutTime = outside ? times.rolloutTime : "";
  if (rolloutTime && times.startTime && rolloutTime < times.startTime) {
    return { error: "The roll-out time is before the meeting time." };
  }
  // With only a roll-out time, that's when the ride starts.
  const startTime = times.startTime || rolloutTime;
  if (times.endTime && !startTime) return { error: "Add a time it starts as well, or clear the end time." };

  const url = (value: string, what: string) => {
    const v = value.trim();
    if (!v) return { ok: "" };
    const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
    try {
      new URL(withScheme);
      return { ok: withScheme };
    } catch {
      return { error: `Check the ${what}: it doesn't look like a web address.` };
    }
  };
  const number = (value: string, what: string) => {
    const v = value.trim();
    if (!v) return { ok: "" };
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return { error: `Check the ${what}: use a number above 0.` };
    return { ok: String(Math.round(toKm(n, units) * 10) / 10) };
  };

  const mapUrl = url(virtual ? "" : f.mapUrl, "map link");
  const joinUrl = url(virtual ? f.joinUrl : "", "join link");
  const registrationUrl = url(isRace ? f.registrationUrl : "", "registration link");
  const websiteUrl = url(f.websiteUrl ?? "", "website");
  for (const r of [mapUrl, joinUrl, registrationUrl, websiteUrl]) if ("error" in r) return { error: r.error! };

  // Distances (rides) or categories (races); other types have none.
  const options = [];
  for (const o of isRide || isRace ? f.options : []) {
    if (!o.name.trim() && !o.distance.trim()) continue;
    const km = number(o.distance, isRace ? "category distance" : "distance");
    if ("error" in km) return { error: km.error! };
    const name = o.name.trim() || `${o.distance.trim()} ${unitLabel}`;
    options.push({
      key: o.key,
      id: o.id ?? "",
      name,
      distance_km: km.ok,
      womens_specific: o.womensSpecific,
      event_day: isRace ? o.eventDay : "",
    });
  }
  const optionKeys = new Set(options.map((o) => o.key));

  const paceGroups = [];
  for (const g of isRide ? f.paceGroups : []) {
    const empty = !g.name.trim() && !g.speedMin.trim() && !g.speedMax.trim() && !g.leadId && !g.sweepId;
    if (empty) continue;
    // A pace group under a distance that was removed goes with it.
    if (g.optionKey && !optionKeys.has(g.optionKey)) continue;
    if (!g.name.trim()) return { error: "Give every pace group a name, such as A group." };
    const min = number(g.speedMin, `slowest speed for ${g.name}`);
    const max = number(g.speedMax, `fastest speed for ${g.name}`);
    if ("error" in min) return { error: min.error! };
    if ("error" in max) return { error: max.error! };
    if (min.ok && max.ok && Number(min.ok) > Number(max.ok)) {
      return { error: `For ${g.name}, the slowest speed is above the fastest.` };
    }
    paceGroups.push({
      id: g.id ?? "",
      option_key: g.optionKey,
      name: g.name.trim(),
      speed_min_kph: min.ok,
      speed_max_kph: max.ok,
      description: g.description.trim(),
      lead_id: g.leadId,
      sweep_id: g.sweepId,
    });
  }

  const links = [];
  for (const l of f.links) {
    if (!l.label.trim() && !l.url.trim()) continue;
    if (l.optionKey && !optionKeys.has(l.optionKey)) continue;
    if (!l.url.trim()) return { error: `Add the web address for the link "${l.label.trim()}".` };
    const u = url(l.url, `link "${l.label.trim() || l.url.trim()}"`);
    if ("error" in u) return { error: u.error! };
    links.push({ id: l.id ?? "", option_key: l.optionKey, kind: l.kind, label: l.label.trim(), url: u.ok });
  }

  return {
    payload: {
      id: f.id ?? "",
      type: f.type,
      title: f.title.trim(),
      description: f.description.trim(),
      start_date: f.startDate,
      start_time: startTime,
      end_date: f.endDate,
      end_time: times.endTime,
      // Left empty without ticking All day: the times aren't known yet.
      times_tbd: f.timing !== "all_day" && !startTime,
      location_type: f.locationType,
      location_name: virtual ? "" : f.locationName,
      address: virtual ? "" : f.address,
      map_url: mapUrl.ok,
      virtual_platform: virtual ? f.virtualPlatform : "",
      join_url: joinUrl.ok,
      organizer_id: f.organizerId === NEW_ORGANIZER ? "" : f.organizerId,
      new_organizer: f.organizerId === NEW_ORGANIZER ? f.newOrganizer.trim() : "",
      discipline_id: f.type === "off_bike" ? "" : f.disciplineId,
      subdiscipline_id: f.type === "off_bike" || !f.disciplineId ? "" : f.subdisciplineId,
      ride_type: isRide ? f.rideType : "",
      community_type: f.type === "community" ? "skills_clinic" : "",
      audience: hasAudience(f.type) ? f.audience : "",
      ride_area: outside ? f.rideArea : "",
      rollout_time: rolloutTime,
      end_name: outside ? f.endName : "",
      end_address: outside ? f.endAddress : "",
      registration_url: registrationUrl.ok,
      website_url: websiteUrl.ok,
      wtfnb_only: f.wtfnbOnly,
      options,
      pace_groups: paceGroups,
      links,
    },
  };
}
