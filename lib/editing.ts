import { createClient } from "@/lib/supabase/server";

/** The name of another admin who is editing this event right now, or null. */
export async function getEditor(eventId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("event_editor", { event: eventId });
  if (error) throw new Error(`Could not check who is editing: ${error.message}`);
  return data;
}

/** Whether an event was saved since a form with it was opened, so saving that form would undo it. */
export async function changedSince(eventId: string, updatedAt: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.from("events").select("updated_at").eq("id", eventId).maybeSingle<{ updated_at: string }>();
  return data !== null && data.updated_at !== updatedAt;
}

export const CHANGED = "Someone else changed this event while you had it open, so nothing was saved. Copy anything you want to keep, then reload the page.";
