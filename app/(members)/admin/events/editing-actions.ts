"use server";

import { createClient } from "@/lib/supabase/server";

/** Who has the edit lock: this admin, someone else, or unknown when it couldn't be checked. */
export type Editing = { status: "yours" } | { status: "taken"; by: string } | { status: "unknown" };

const call = async (name: "start_editing" | "event_editor", eventId: string): Promise<Editing> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, { event: eventId });
  // Saving checks again, so a failed check here needn't stop anyone.
  if (error) return { status: "unknown" };
  return data ? { status: "taken", by: data } : { status: "yours" };
};

/** Takes the edit lock, or keeps it for another 5 minutes. */
export async function startEditing(eventId: string) {
  return call("start_editing", eventId);
}

/** Whether another admin is still editing, without taking the lock. */
export async function checkEditing(eventId: string) {
  return call("event_editor", eventId);
}

/** Lets other admins edit. */
export async function stopEditing(eventId: string) {
  const supabase = await createClient();
  await supabase.rpc("stop_editing", { event: eventId });
}
