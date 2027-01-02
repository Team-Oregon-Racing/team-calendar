// Checks the event form and turns it into what the database saves. Used when
// an admin saves an event and when a member suggests one. Server only.

import { EVENT_PAGES, NEW_ORGANIZER, NO_SUBTYPE, canBeRunWorkout, isBlankGroup, isLoneGroup, settleDistances, wholeName, type EventForm } from "@/lib/event-form";
import { hasAudience, isRideOrRun } from "@/lib/event-types";
import { kphFromPace, toKm, type Units } from "@/lib/format";
import { repeatDates } from "@/lib/recurrence";

const TYPES = ["ride", "run", "race", "community", "off_bike", "camp"];

/** Every date of a recurring event, or what's wrong with its pattern. */
export function datesOf(form: EventForm): { dates: string[] } | { error: string } {
  const repeat = form.repeat!;
  if (repeat.pattern !== "custom" && !repeat.until) return { error: "Choose the date to repeat until." };
  const dates = repeatDates(repeat, form.startDate);
  if (repeat.pattern === "custom") {
    if (dates.length < 2) return { error: "Choose at least two different dates, or remove the extra one." };
    if (repeat.extra.some((d) => d && !dates.includes(d))) return { error: "All the dates have to be within a year of each other." };
  }
  // An event that's already on the calendar keeps its own date.
  if (form.id && !dates.includes(form.startDate)) dates.unshift(form.startDate);
  if (dates.length < 2) {
    return { error: "The repeat pattern gives fewer than two dates. Check it, or switch off Recurring." };
  }
  return { dates };
}

/** Checks the form, drops empty rows and fields that don't apply, and converts units. */
export function toPayload(form: EventForm, units: Units): { payload: Record<string, unknown> } | { error: string } {
  const f = settleDistances(form);
  const unitLabel = units === "mph" ? "mi" : "km";
  if (!TYPES.includes(f.type)) return { error: "Choose what kind of event this is." };
  if (!f.title.trim()) return { error: "Give the event a title." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.startDate)) return { error: "Choose the date the event starts." };
  if (f.endDate && !/^\d{4}-\d{2}-\d{2}$/.test(f.endDate)) return { error: "Check the end date." };
  if (f.endDate && f.endDate < f.startDate) return { error: "The end date is before the start date." };
  if (!f.organizerId && !f.fromObra) return { error: "Please select an organizer." };
  if (f.organizerId === NEW_ORGANIZER && !f.newOrganizer.trim()) return { error: "Type the new organizer's name." };

  const isRun = f.type === "run";
  /** Runs have all that rides do, except a discipline. */
  const isRide = isRideOrRun(f.type);
  const isRace = f.type === "race";
  const isCamp = f.type === "camp";
  const noDiscipline = isCamp || isRun || f.type === "off_bike";
  const virtual = f.locationType === "virtual";
  const outside = isRide && !virtual;
  // Races from OBRA may not say, and a clinic can be about anything.
  if (isRide && !f.vibe) return { error: "Please choose a vibe." };
  if ((f.type === "ride" || isRace) && !f.fromObra && !f.disciplineId) return { error: "Please choose a discipline." };
  const subtype = noDiscipline || !f.disciplineId || f.subdisciplineId === NO_SUBTYPE ? "" : f.subdisciplineId;
  const cafe = outside && f.cafeStop;
  if (cafe && !f.cafeTbd && !f.cafeName.trim()) return { error: "Please enter the café location, or tick TBD." };
  const cafePlace = cafe && !f.cafeTbd;
  const times = f.timing === "set" ? f : { startTime: "", rolloutTime: "", endTime: "" };
  const rolloutTime = outside ? times.rolloutTime : "";
  if (rolloutTime && times.startTime && rolloutTime < times.startTime) {
    return { error: "The roll-out time is before the meeting time." };
  }
  // With only a roll-out time, that's when the ride starts.
  const startTime = times.startTime || rolloutTime;
  if (times.endTime && !startTime) return { error: "Add a time it starts as well, or clear the end time." };

  const url = (value: string, what: string) => {
    if (!value.trim()) return { ok: "" };
    const ok = webAddress(value);
    return ok ? { ok } : { error: `Check the ${what}: it doesn't look like a web address.` };
  };
  const number = (value: string, what: string) => {
    const v = value.trim();
    if (!v) return { ok: "" };
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return { error: `Check the ${what}: use a number above 0.` };
    return { ok: String(Math.round(toKm(n, units) * 10) / 10) };
  };

  /** A pace such as "8:30" for runs, and a speed for rides. */
  const speed = (value: string, what: string) => {
    if (!isRun || !value.trim()) return number(value, `${what} speed`);
    const kph = kphFromPace(value, units);
    return kph
      ? { ok: String(Math.round(kph * 1000) / 1000) }
      : { error: `Check the ${what} pace: use minutes and seconds, such as 8:30.` };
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
  // A pace group under a distance that was removed goes with it.
  const filledGroups = (isRide ? f.paceGroups : []).filter(
    (g) => !g.wholeRide && !isBlankGroup(g) && (!g.optionKey || optionKeys.has(g.optionKey)),
  );
  const groupDistances = filledGroups.map((g) => g.optionKey);
  for (const g of filledGroups) {
    const lone = isLoneGroup(g.optionKey, groupDistances, options.length);
    const distance = options.length > 1 && options.find((o) => o.key === g.optionKey)?.name;
    const name = g.name.trim() || (lone ? distance || wholeName(f.type) : "");
    const where = lone ? distance || "Pace group" : name;
    if (!name) return { error: "Give every pace group a name, such as A group." };
    const min = speed(g.speedMin, "slowest");
    const max = speed(g.speedMax, "fastest");
    if ("error" in min) return { error: `${where}: ${min.error}` };
    if ("error" in max) return { error: `${where}: ${max.error}` };
    if (min.ok && max.ok && Number(min.ok) > Number(max.ok)) {
      return { error: `${where}: the slowest ${isRun ? "pace" : "speed"} is faster than the fastest.` };
    }
    paceGroups.push({
      id: g.id ?? "",
      option_key: g.optionKey,
      name,
      speed_min_kph: min.ok,
      speed_max_kph: max.ok,
      description: g.description.trim(),
      lead_id: g.leadId,
      sweep_id: g.sweepId,
      vibe: f.vibe === "mixed" ? g.vibe : "",
    });
  }
  if (isRide && f.vibe === "mixed") {
    if (paceGroups.length < 2) {
      return { error: "A mixed event needs at least two pace groups. Add them, or choose a different vibe." };
    }
    if (paceGroups.some((g) => !g.vibe)) return { error: "Please choose a vibe for each pace group." };
  }
  // A ride that stays together still has a lead and sweep.
  if (isRide && paceGroups.length === 0) {
    const whole = f.paceGroups.find((g) => g.wholeRide);
    paceGroups.push({
      id: whole?.id ?? "",
      option_key: "",
      name: wholeName(f.type),
      whole_ride: true,
      lead_id: whole?.leadId ?? "",
      sweep_id: whole?.sweepId ?? "",
    });
  }

  const links = [];
  for (const l of f.links) {
    // The event's page on Strava or Ride with GPS has its own field, and goes when that's emptied.
    const page = l.optionKey === "" && l.kind !== "other" ? EVENT_PAGES[l.kind] : "";
    if (!l.url.trim() && (page || !l.label.trim())) continue;
    if (l.optionKey && !optionKeys.has(l.optionKey)) continue;
    if (!l.url.trim()) return { error: `Add the web address for the link "${l.label.trim()}".` };
    const u = url(l.url, `link "${l.label.trim() || l.url.trim()}"`);
    if ("error" in u) return { error: u.error! };
    links.push({ id: l.id ?? "", option_key: l.optionKey, kind: l.kind, label: l.label.trim() || page, url: u.ok });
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
      discipline_id: noDiscipline ? "" : f.disciplineId,
      subdiscipline_id: subtype,
      run_type: isRun ? f.runType : "",
      run_workout: canBeRunWorkout(f) && f.runWorkout,
      vibe: isRide ? f.vibe : "",
      no_drop: isRide && f.noDrop,
      no_leads: isRide && f.noLeads,
      community_type: f.type === "community" ? "skills_clinic" : "",
      // Camps are always for the team.
      audience: isCamp ? "team" : hasAudience(f.type) ? f.audience : "",
      ride_area: outside ? f.rideArea : "",
      rollout_time: rolloutTime,
      cafe_stop: cafe,
      cafe_name: cafePlace ? f.cafeName : "",
      cafe_address: cafePlace ? f.cafeAddress : "",
      end_name: outside ? f.endName : "",
      end_address: outside ? f.endAddress : "",
      registration_url: registrationUrl.ok,
      website_url: websiteUrl.ok,
      wtfnb_only: f.wtfnbOnly,
      camp_id: isCamp ? "" : (f.campId ?? ""),
      options,
      pace_groups: paceGroups,
      links,
    },
  };
}

/** A web address as typed, with https:// added when it's missing. Null when it isn't one. */
export function webAddress(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  const address = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  return URL.canParse(address) ? address : null;
}
