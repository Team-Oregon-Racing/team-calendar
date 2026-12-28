"use server";

import { revalidatePath } from "next/cache";
import { getNewEventIds } from "@/lib/events";
import { createClient } from "@/lib/supabase/server";

/** Ends "New" on an event's card, for the member who opened it. */
export async function markEventOpened(id: string) {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return;
  const supabase = await createClient();
  const wasNew = (await getNewEventIds(supabase)).has(id);
  const { error } = await supabase.rpc("mark_event_opened", { event: id });
  if (error) console.error("Could not note an opened event", error.code, error.message);
  // The browser keeps pages for going back to; without this they'd still say "New".
  else if (wasNew) revalidatePath("/", "layout");
}

/** The member has seen the answers to their suggestions. */
export async function markAnswersSeen() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_suggestions_seen");
  if (error) console.error("Could not note seen answers", error.code, error.message);
}
