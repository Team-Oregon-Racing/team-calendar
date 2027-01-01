"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const areIds = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length <= 1000 && v.every((id) => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id));

/** The member has read that they're leading or sweeping. The database only lets them dismiss their own. */
export async function dismissLeads(ids: string[]): Promise<boolean> {
  if (!areIds(ids)) return false;
  const supabase = await createClient();
  // In parts, as the list goes in the request's address.
  for (let i = 0; i < ids.length; i += 100) {
    const { error } = await supabase.from("lead_notices").delete().in("id", ids.slice(i, i + 100));
    if (error) {
      console.error("Could not dismiss lead messages", error.code, error.message);
      return false;
    }
  }
  return true;
}

/** The member has read that these events are canceled. */
export async function dismissCanceled(ids: string[]): Promise<boolean> {
  if (!areIds(ids)) return false;
  const supabase = await createClient();
  const { error } = await supabase.rpc("dismiss_canceled", { events: ids });
  if (error) console.error("Could not dismiss cancellations", error.code, error.message);
  return !error;
}

/** The member has read the answers to these suggestions. */
export async function dismissAnswers(ids: string[]): Promise<boolean> {
  if (!areIds(ids)) return false;
  const supabase = await createClient();
  const { error } = await supabase.rpc("dismiss_answers", { suggestions: ids });
  if (error) {
    console.error("Could not dismiss answers", error.code, error.message);
    return false;
  }
  // "New" on My events was about these too.
  refresh();
  return true;
}
