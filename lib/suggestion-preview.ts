import { io } from "next/cache";
import { avatarUrl } from "@/lib/avatar";
import { linkSite, type EventDetail, type Person } from "@/lib/event-detail";
import { canBeRunWorkout, isBlankGroup, isLoneGroup, settleDistances, wholeName, type EventForm, type FormChoices } from "@/lib/event-form";
import { datesOf, webAddress } from "@/lib/event-payload";
import { hasAudience, isRideOrRun } from "@/lib/event-types";
import { atTime, dayKey, kphFromPace, startOfDay, toKm } from "@/lib/format";
import { organizerLogo } from "@/lib/organizer-logo";
import { describeRule, endWorthSaying, repeatsText, toRule, withEnd } from "@/lib/recurrence";
import { staffOf } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

type Organizer = {
  name: string;
  is_team: boolean;
  ridewithgps_url: string | null;
  logo_path: string | null;
  logo_dark_path: string | null;
};

/**
 * A suggestion as the event it would become, for its event page. Follows the
 * same rules as saving one (lib/event-payload.ts), but forgives gaps, so an
 * unfinished one can still be looked at. Null without a date.
 */
export async function previewSuggestion(id: string, form: EventForm, choices: FormChoices): Promise<EventDetail | null> {
  const f = settleDistances(form);
  if (!f.startDate) return null;
  await io();
  const supabase = await createClient();

  const isRide = isRideOrRun(f.type);
  const virtual = f.locationType === "virtual";
  const outside = isRide && !virtual;
  const units = f.units ?? "mph";
  const text = (v: string) => v.trim() || null;

  const spots = isRide ? f.paceGroups : [];
  const leadIds = [...new Set(spots.flatMap((g) => [g.leadId, g.sweepId]).filter(Boolean))];
  const [organizer, members] = await Promise.all([
    choices.organizers.some((o) => o.id === f.organizerId)
      ? supabase
          .from("organizers")
          .select("name, is_team, ridewithgps_url, logo_path, logo_dark_path")
          .eq("id", f.organizerId)
          .maybeSingle<Organizer>()
      : null,
    leadIds.length > 0
      ? supabase
          .from("members")
          .select("id, full_name, avatar_path, role")
          .in("id", choices.members.map((m) => m.id).filter((m) => leadIds.includes(m)))
      : null,
  ]);
  const failed = organizer?.error ?? members?.error;
  if (failed) throw new Error(`Could not show the suggestion: ${failed.message}`);
  const org = organizer?.data ?? null;
  const person = (memberId: string): Person | null => {
    const m = members?.data?.find((x) => x.id === memberId);
    return m ? { id: m.id, name: m.full_name || "Member", photo: avatarUrl(m.avatar_path), staff: staffOf(m.role), isMe: false } : null;
  };

  // Times, as the database works them out.
  const times = f.timing === "set" ? f : { startTime: "", rolloutTime: "", endTime: "" };
  const rolloutTime = outside ? times.rolloutTime : "";
  const startTime = times.startTime || rolloutTime;
  const lastDay = f.endDate || f.startDate;
  const startsAt = startTime ? atTime(f.startDate, startTime) : startOfDay(f.startDate);
  const endsAt = times.endTime ? atTime(lastDay, times.endTime) : lastDay > f.startDate ? atTime(lastDay, "23:59") : null;

  const km = (v: string) => (Number(v) > 0 ? Math.round(toKm(Number(v), units) * 10) / 10 : null);
  const speed = (v: string) => (f.type === "run" ? kphFromPace(v, units) || null : km(v));
  const links = (optionKey: string) =>
    f.links.flatMap((l) => {
      const url = l.optionKey === optionKey ? webAddress(l.url) : null;
      if (!url) return [];
      const site = linkSite(url, l.kind);
      return [{ id: l.key, url, label: l.label.trim() || (site ? "Route" : "Link"), site }];
    });
  const filledOptions = (isRide || f.type === "race" ? f.options : []).filter((o) => o.name.trim() || o.distance.trim());
  const filledGroups = spots.filter((g) => !g.wholeRide && !isBlankGroup(g));
  const groupDistances = filledGroups.map((g) => g.optionKey);
  const groups = (optionKey: string) =>
    filledGroups
      .filter((g) => g.optionKey === optionKey)
      .map((g) => ({
        id: g.key,
        name: isLoneGroup(g.optionKey, groupDistances, filledOptions.length) ? null : g.name.trim() || "New pace group",
        speedMinKph: speed(g.speedMin),
        speedMaxKph: speed(g.speedMax),
        description: g.description.trim(),
        vibe: f.vibe === "mixed" ? g.vibe || null : null,
        lead: person(g.leadId),
        sweep: person(g.sweepId),
        riders: [],
      }));
  const options = filledOptions.map((o) => ({
      id: o.key,
      name: o.name.trim() || `${o.distance.trim()} ${units === "mph" ? "mi" : "km"}`,
      distanceKm: km(o.distance),
      womensSpecific: o.womensSpecific,
      day: (f.type === "race" && o.eventDay) || null,
      discipline: null,
      links: links(o.key),
      paceGroups: groups(o.key),
      noPaceGroup: [],
      registered: [],
      racersGoing: [],
      considering: [],
    }));
  const whole = spots.find((g) => g.wholeRide);
  const hasGroups = filledGroups.length > 0;

  const discipline = (disciplineId: string) => choices.disciplines.find((d) => d.id === disciplineId)?.name ?? null;
  const noDiscipline = f.type === "run" || f.type === "off_bike";

  // How it repeats, and until when.
  let series: EventDetail["series"] = null;
  let repeats: string | null = null;
  if (f.repeat && f.repeat.pattern !== "none") {
    const rule = toRule(f.repeat, f.startDate);
    const all = datesOf(f);
    const dates = "dates" in all ? all.dates : [];
    const last = endWorthSaying(f.startDate, dates.at(-1));
    series = { id: null, summary: `${withEnd(describeRule(rule), last)}${dates.length > 0 ? ` · ${dates.length} dates` : ""}`, next: [] };
    repeats = withEnd(repeatsText(rule), last);
  }

  return {
    id,
    type: f.type,
    title: f.title.trim() || "No title yet",
    description: f.description.trim(),
    startsAt,
    endsAt,
    locationType: f.locationType,
    locationName: virtual ? null : text(f.locationName),
    address: virtual ? null : text(f.address),
    mapUrl: virtual ? null : webAddress(f.mapUrl),
    virtualPlatform: virtual ? text(f.virtualPlatform) : null,
    joinUrl: virtual ? webAddress(f.joinUrl) : null,
    organizer: org?.name ?? text(f.newOrganizer),
    organizerLogo: organizerLogo(org),
    clubUrl: org?.ridewithgps_url ?? null,
    ledByTeam: org?.is_team ?? false,
    hasLeads: (org?.is_team ?? false) && !f.noLeads,
    addedByMe: false,
    wholeRide:
      isRide && !hasGroups
        ? { id: whole?.key ?? wholeName(f.type), lead: person(whole?.leadId ?? ""), sweep: person(whole?.sweepId ?? "") }
        : null,
    discipline: noDiscipline ? null : discipline(f.disciplineId),
    subdiscipline: noDiscipline ? null : discipline(f.subdisciplineId),
    runType: (f.type === "run" && f.runType) || null,
    runWorkout: canBeRunWorkout(f) && f.runWorkout,
    vibe: (isRide && f.vibe) || null,
    noDrop: isRide && f.noDrop,
    cafeStop: outside && f.cafeStop,
    cafeName: f.cafeTbd ? null : text(f.cafeName),
    cafeAddress: f.cafeTbd ? null : text(f.cafeAddress),
    audience: (hasAudience(f.type) && f.audience) || null,
    rideArea: outside ? text(f.rideArea) : null,
    rolloutTime: rolloutTime || null,
    timesTbd: f.timing !== "all_day" && !startTime,
    endName: outside ? text(f.endName) : null,
    endAddress: outside ? text(f.endAddress) : null,
    series,
    camp: null,
    campDays: [dayKey(startsAt)],
    overlaps: [],
    seriesDates: [],
    daysOf: {},
    registrationUrl: f.type === "race" ? webAddress(f.registrationUrl) : null,
    websiteUrl: webAddress(f.websiteUrl),
    wtfnbOnly: f.wtfnbOnly,
    canceled: false,
    canceledPart: null,
    canceledNext: null,
    featured: false,
    importedFrom: null,
    dateChanged: false,
    movedFrom: null,
    wasTbd: false,
    newPlace: null,
    newRoute: false,
    repeats,
    ended: false,
    locked: false,
    updatedAt: "",
    absent: [],
    cameToo: [],
    links: links(""),
    options,
    paceGroups: groups(""),
    goingOther: [],
    maybe: [],
    racingNoCategory: { registered: [], racersGoing: [], considering: [] },
    volunteers: [],
    spectators: [],
    results: [],
    counts: { going: 0, maybe: 0, notGoing: 0, absent: 0 },
    my: null,
    hidden: null,
    myRsvp: null,
    myWtfnb: false,
    myRoles: [],
    myUnits: choices.units,
    canVolunteer: false,
    myOffers: [],
    praised: {},
  };
}
