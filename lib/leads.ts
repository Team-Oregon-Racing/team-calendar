import { io } from "next/cache";
import type { Audience, Response } from "@/lib/event-types";
import { getWtfnbIds } from "@/lib/members";
import { createClient } from "@/lib/supabase/server";

/** Someone who could lead or sweep an event, with their reply to it. */
export type LeadPerson = { id: string; name: string; reply: Response | null };

/** Who could lead or sweep each of these events, by event id. Names are in alphabetical order. */
export async function getLeadPeople(eventIds: string[]): Promise<Record<string, LeadPerson[]>> {
  if (eventIds.length === 0) return {};
  await io();
  const supabase = await createClient();
  const [events, members, rsvps, wtfnb] = await Promise.all([
    supabase
      .from("events")
      .select("id, wtfnb_only, audience")
      .in("id", eventIds)
      .returns<{ id: string; wtfnb_only: boolean; audience: Audience | null }[]>(),
    supabase.from("members").select("id, full_name, role").is("removed_at", null).order("full_name"),
    supabase
      .from("rsvps")
      .select("event_id, member_id, response")
      .in("event_id", eventIds)
      .returns<{ event_id: string; member_id: string; response: Response }[]>(),
    getWtfnbIds(supabase),
  ]);
  for (const r of [events, members, rsvps]) {
    if (r.error) throw new Error(`Could not load who can lead or sweep: ${r.error.message}`);
  }
  const replies = new Map((rsvps.data ?? []).map((r) => [`${r.event_id} ${r.member_id}`, r.response]));
  return Object.fromEntries(
    (events.data ?? []).map((e) => [
      e.id,
      (members.data ?? [])
        // The database has the same rules (see check_lead_sweep_wtfnb).
        .filter((m) => (!e.wtfnb_only || wtfnb.has(m.id)) && (e.audience !== "admins" || m.role === "admin"))
        .map((m) => ({ id: m.id, name: m.full_name || "Unnamed member", reply: replies.get(`${e.id} ${m.id}`) ?? null })),
    ]),
  );
}
