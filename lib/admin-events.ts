import { io } from "next/cache";
import type { EventForm, FormChoices, LinkKind } from "@/lib/event-form";
import type { CommunityType, EventType, RideType } from "@/lib/event-types";
import { clockTime, dayKey, fromKm, isDistanceName, type Units } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/** Whether the signed-in member is an admin. */
export async function isAdmin() {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return false;
  const { data } = await supabase.from("members").select("role").eq("id", me).single<{ role: string }>();
  return data?.role === "admin";
}

/** The event form's menus, or null when the visitor isn't an admin. */
export async function getFormChoices(): Promise<FormChoices | null> {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return null;

  const [member, organizers, disciplines, members] = await Promise.all([
    supabase.from("members").select("role, units").eq("id", me).single<{ role: string; units: Units }>(),
    supabase.from("organizers").select("id, name").order("name"),
    supabase
      .from("disciplines")
      .select("id, name, parent_id, for_rides, for_races, for_community")
      .order("sort")
      .order("name"),
    supabase.from("members").select("id, full_name, wtfnb").is("removed_at", null).order("full_name"),
  ]);
  if (member.data?.role !== "admin") return null;
  for (const r of [organizers, disciplines, members]) {
    if (r.error) throw new Error(`Could not load the form: ${r.error.message}`);
  }

  return {
    units: member.data.units,
    organizers: organizers.data ?? [],
    disciplines: (disciplines.data ?? []).map((d) => ({
      id: d.id,
      name: d.name,
      parentId: d.parent_id,
      forRides: d.for_rides,
      forRaces: d.for_races,
      forCommunity: d.for_community,
    })),
    members: (members.data ?? []).map((m) => ({ id: m.id, name: m.full_name, wtfnb: m.wtfnb })),
  };
}

/** Extra details on the edit page of a race imported from OBRA. */
export type ObraInfo = {
  /** Fields an admin changed, which the sync leaves alone. */
  pinned: string[];
  /** What OBRA says now. */
  values: {
    title: string;
    start_date: string;
    end_date: string;
    location: string | null;
    discipline: string | null;
    website: string | null;
  };
  dropped: boolean;
  lastSync: Date | null;
};

type EventRow = {
  id: string;
  type: EventType;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  location_type: "in_person" | "virtual";
  location_name: string | null;
  address: string | null;
  map_url: string | null;
  virtual_platform: string | null;
  join_url: string | null;
  organizer_id: string | null;
  discipline_id: string | null;
  subdiscipline_id: string | null;
  ride_type: RideType | null;
  community_type: CommunityType | null;
  registration_url: string | null;
  website_url: string | null;
  wtfnb_only: boolean;
  canceled_at: string | null;
  updated_at: string;
  source: "manual" | "obra";
  pinned_fields: string[];
  sync_flag: string | null;
  obra_values: ObraInfo["values"] | null;
  options: { id: string; name: string; distance_km: number | null; womens_specific: boolean; event_day: string | null; sort: number }[];
  pace_groups: {
    id: string;
    option_id: string | null;
    name: string;
    speed_min_kph: number | null;
    speed_max_kph: number | null;
    description: string;
    lead_id: string | null;
    sweep_id: string | null;
    sort: number;
  }[];
  links: { id: string; option_id: string | null; kind: LinkKind; label: string; url: string; sort: number }[];
};

/** An existing event as the form shows it, in the admin's units. Null if it doesn't exist. */
export async function getEventForm(
  id: string,
  units: Units,
): Promise<{ form: EventForm; canceled: boolean; title: string; version: string; obra: ObraInfo | null } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  await io();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select(
      `id, type, title, description, starts_at, ends_at, location_type, location_name, address, map_url,
       virtual_platform, join_url, organizer_id, discipline_id, subdiscipline_id, ride_type, community_type,
       registration_url, website_url, wtfnb_only, canceled_at, updated_at,
       source, pinned_fields, sync_flag, obra_values,
       options:event_options (id, name, distance_km, womens_specific, event_day, sort),
       pace_groups (id, option_id, name, speed_min_kph, speed_max_kph, description, lead_id, sweep_id, sort),
       links:event_links (id, option_id, kind, label, url, sort)`,
    )
    .eq("id", id)
    .maybeSingle<EventRow>();
  if (error) throw new Error(`Could not load the event: ${error.message}`);
  if (!data) return null;

  let obra: ObraInfo | null = null;
  if (data.source === "obra" && data.obra_values) {
    const { data: run } = await supabase
      .from("obra_sync_runs")
      .select("ran_at")
      .eq("ok", true)
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle<{ ran_at: string }>();
    obra = {
      pinned: data.pinned_fields,
      values: data.obra_values,
      dropped: data.sync_flag === "dropped",
      lastSync: run ? new Date(run.ran_at) : null,
    };
  }

  const bySort = <T extends { sort: number }>(rows: T[]) => [...rows].sort((a, b) => a.sort - b.sort);
  const num = (v: number | null) => (v == null ? "" : String(Math.round(fromKm(Number(v), units) * 10) / 10));
  const start = new Date(data.starts_at);
  const end = data.ends_at ? new Date(data.ends_at) : null;
  const endDay = end ? dayKey(end) : "";

  return {
    title: data.title,
    canceled: data.canceled_at !== null,
    version: data.updated_at,
    obra,
    form: {
      id: data.id,
      type: data.type,
      title: data.title,
      description: data.description,
      startDate: dayKey(start),
      startTime: clockTime(start) === "00:00" ? "" : clockTime(start),
      endDate: endDay && endDay !== dayKey(start) ? endDay : "",
      // 23:59 is how a multi-day event with no end time is stored.
      endTime: end && clockTime(end) !== "23:59" ? clockTime(end) : "",
      locationType: data.location_type,
      locationName: data.location_name ?? "",
      address: data.address ?? "",
      mapUrl: data.map_url ?? "",
      virtualPlatform: data.virtual_platform ?? "",
      joinUrl: data.join_url ?? "",
      organizerId: data.organizer_id ?? "",
      newOrganizer: "",
      disciplineId: data.discipline_id ?? "",
      subdisciplineId: data.subdiscipline_id ?? "",
      rideType: data.ride_type ?? "",
      communityType: data.community_type ?? "",
      registrationUrl: data.registration_url ?? "",
      websiteUrl: data.website_url ?? "",
      wtfnbOnly: data.wtfnb_only,
      options: bySort(data.options).map((o) => ({
        key: o.id,
        id: o.id,
        // A name that's just the distance ("40 mi") was filled in on save;
        // leave it empty so it follows the distance if that changes.
        name: isDistanceName(o.name, o.distance_km) ? "" : o.name,
        distance: num(o.distance_km),
        womensSpecific: o.womens_specific,
        eventDay: o.event_day ?? "",
      })),
      paceGroups: bySort(data.pace_groups).map((g) => ({
        key: g.id,
        id: g.id,
        optionKey: g.option_id ?? "",
        name: g.name,
        speedMin: num(g.speed_min_kph),
        speedMax: num(g.speed_max_kph),
        description: g.description,
        leadId: g.lead_id ?? "",
        sweepId: g.sweep_id ?? "",
      })),
      links: bySort(data.links).map((l) => ({
        key: l.id,
        id: l.id,
        optionKey: l.option_id ?? "",
        kind: l.kind,
        label: l.label,
        url: l.url,
      })),
    },
  };
}
