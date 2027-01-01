import { getLeadPeople } from "@/lib/leads";
import type { Staff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

/** A member an admin can add to a past event, or already has. */
export type PersonToAdd = { id: string; name: string; staff: Staff | null; added: boolean };

/**
 * For admins: who isn't listed at a past event yet, plus whoever an admin
 * added. Members who answered for themselves are left out, there or not.
 */
export async function getPeopleToAdd(eventId: string): Promise<PersonToAdd[]> {
  const supabase = await createClient();
  const [people, { data, error }] = await Promise.all([
    // The same members as could lead it: not removed, and allowed at the event.
    getLeadPeople([eventId]),
    supabase
      .from("attendance")
      .select("member_id, attended, added_by")
      .eq("event_id", eventId)
      .returns<{ member_id: string; attended: boolean; added_by: string | null }[]>(),
  ]);
  if (error) throw new Error(`Could not load who was there: ${error.message}`);
  const answers = new Map(data.map((a) => [a.member_id, a.attended && a.added_by !== null]));
  return (people[eventId] ?? [])
    .filter((p) => p.reply !== "going" && p.reply !== "registered" && answers.get(p.id) !== false)
    .map((p) => ({ id: p.id, name: p.name, staff: p.staff, added: answers.has(p.id) }));
}
