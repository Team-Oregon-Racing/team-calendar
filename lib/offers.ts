import { io } from "next/cache";
import { getMyBasics } from "@/lib/admin-events";
import { isWholeName } from "@/lib/event-form";
import type { EventType } from "@/lib/event-types";
import { staffOf, type Staff } from "@/lib/staff";
import { distanceName, type Units } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export type LeadRole = "lead" | "sweep";

/** An offer to lead or sweep. "filled" means someone else got the spot. */
export type OfferStatus = "waiting" | "accepted" | "declined" | "filled";

export type Offer = {
  id: string;
  role: LeadRole;
  note: string;
  status: OfferStatus;
  /** What the admin wrote when declining it. */
  reply: string;
  groupId: string;
  /** The pace group's name, or null for the entire ride. */
  group: string | null;
  who: string;
  /** Whether they're an admin or event manager. */
  staff: Staff | null;
  eventId: string;
  title: string;
  type: EventType;
  startsAt: Date;
};

type Row = {
  id: string;
  role: LeadRole;
  note: string;
  status: OfferStatus;
  reply: string;
  member: { full_name: string; role: string } | null;
  spot: {
    id: string;
    name: string;
    whole_ride: boolean;
    lead_id: string | null;
    sweep_id: string | null;
    option: { distance_km: number | null } | null;
    event: { id: string; title: string; type: EventType; starts_at: string };
  };
};

const COLUMNS = `id, role, note, status, reply, member:members!lead_offers_member_id_fkey (full_name, role),
  spot:pace_groups!inner (id, name, whole_ride, lead_id, sweep_id, option:event_options (distance_km), event:events!inner (id, title, type, starts_at))`;

const toOffer = (r: Row, units: Units): Offer => ({
  id: r.id,
  role: r.role,
  note: r.note,
  status: r.status,
  reply: r.reply,
  groupId: r.spot.id,
  // A distance's only pace group goes by the distance.
  group: isWholeName(r.spot.name) ? null : distanceName(r.spot.name, r.spot.option?.distance_km ?? null, units),
  who: r.member?.full_name || "A member",
  staff: staffOf(r.member?.role),
  eventId: r.spot.event.id,
  title: r.spot.event.title,
  type: r.spot.event.type,
  startsAt: new Date(r.spot.event.starts_at),
});

async function toOffers(rows: Row[]) {
  const units = (await getMyBasics())?.units ?? "mph";
  return rows.map((r) => toOffer(r, units));
}

const soonest = (a: Offer, b: Offer) => a.startsAt.getTime() - b.startsAt.getTime();

/** For admins: offers waiting for an answer, for events still to come or just one of them, soonest first. */
export async function getWaitingOffers(eventId?: string): Promise<Offer[]> {
  await io();
  const supabase = await createClient();
  let query = supabase
    .from("lead_offers")
    .select(COLUMNS)
    .eq("status", "waiting")
    .gte("spot.event.starts_at", new Date().toISOString())
    .is("spot.event.canceled_at", null);
  if (eventId) query = query.eq("spot.event.id", eventId);
  const { data, error } = await query.order("created_at").returns<Row[]>();
  if (error) throw new Error(`Could not load offers to lead: ${error.message}`);
  return (await toOffers(data)).sort(soonest);
}

/**
 * For admins: offers that were declined for a spot that's still empty, on
 * events still to come. The spot needs someone else.
 */
export async function getDeclinedOffers(): Promise<Offer[]> {
  await io();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lead_offers")
    .select(COLUMNS)
    .eq("status", "declined")
    .gte("spot.event.starts_at", new Date().toISOString())
    .is("spot.event.canceled_at", null)
    .eq("spot.event.no_leads", false)
    .returns<Row[]>();
  if (error) throw new Error(`Could not load declined offers to lead: ${error.message}`);
  return toOffers(data.filter((r) => (r.role === "lead" ? r.spot.lead_id : r.spot.sweep_id) === null));
}

/** The signed-in member's own offers for events still to come. Accepted ones show as "You're leading" instead. */
export async function getMyOffers(): Promise<Offer[]> {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return [];
  const { data, error } = await supabase
    .from("lead_offers")
    .select(COLUMNS)
    .eq("member_id", me)
    .neq("status", "accepted")
    .gte("spot.event.starts_at", new Date().toISOString())
    .is("spot.event.canceled_at", null)
    .returns<Row[]>();
  if (error) throw new Error(`Could not load your offers to lead: ${error.message}`);
  return (await toOffers(data)).sort(soonest);
}
