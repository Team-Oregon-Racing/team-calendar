"use server";

import { refresh } from "next/cache";
import { isAdmin } from "@/lib/admin-events";
import { runObraSync } from "@/lib/obra";
import { announceStatus, eventForSlack } from "@/lib/slack";
import { createClient } from "@/lib/supabase/server";

export type ObraState = { status: "idle" | "done" | "error"; message?: string };

const ADMINS_ONLY: ObraState = { status: "error", message: "Only admins can do this. Sign in again if you are one." };
const done = (message?: string): ObraState => {
  refresh();
  return { status: "done", message };
};

/** "Sync now" */
export async function syncNow(): Promise<ObraState> {
  if (!(await isAdmin())) return ADMINS_ONLY;
  const result = await runObraSync(await createClient(), "admin");
  if (!result.ok) {
    refresh();
    return { status: "error", message: result.error };
  }
  return done(`Up to date: ${result.added} added, ${result.updated} updated, ${result.flagged} newly flagged.`);
}

/** Keeps a race OBRA no longer lists, and stops flagging it. */
export async function keepDropped(id: string): Promise<ObraState> {
  return changeEvent(id, { sync_flag: "kept" });
}

/** Cancels a race OBRA no longer lists. */
export async function cancelDropped(id: string): Promise<ObraState> {
  const event = await eventForSlack(await createClient(), id);
  const result = await changeEvent(id, { canceled_at: new Date().toISOString() });
  if (result.status === "done") await announceStatus(event, "canceled", 1);
  return result;
}

/** Two similar events are different after all: don't suggest linking them again. */
export async function notDuplicate(obraId: string, manualId: string): Promise<ObraState> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("events")
    .select("not_duplicate_of")
    .eq("id", obraId)
    .maybeSingle<{ not_duplicate_of: string[] }>();
  return changeEvent(obraId, { not_duplicate_of: [...(data?.not_duplicate_of ?? []), manualId] });
}

async function changeEvent(id: string, change: Record<string, unknown>): Promise<ObraState> {
  const supabase = await createClient();
  // The database lets only admins change events; for anyone else nothing comes back.
  const { data, error } = await supabase.from("events").update(change).eq("id", id).select("id");
  if (error) console.error("OBRA change failed", error.code, error.message);
  return error || !data?.length ? ADMINS_ONLY : done();
}

/** The admin wants to look at a pair they kept both of again. */
export async function reviewAgain(obraId: string, manualId: string): Promise<ObraState> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("events")
    .select("not_duplicate_of")
    .eq("id", obraId)
    .maybeSingle<{ not_duplicate_of: string[] }>();
  return changeEvent(obraId, { not_duplicate_of: (data?.not_duplicate_of ?? []).filter((id) => id !== manualId) });
}

/** Keeps the imported race, moves replies to it and deletes the hand-entered event. */
export async function keepObraVersion(obraId: string, manualId: string): Promise<ObraState> {
  return call("admin_keep_obra", { p_manual: manualId, p_obra: obraId });
}

/** Keeps the hand-entered event, connects it to OBRA and removes the imported copy. */
export async function linkDuplicate(obraId: string, manualId: string): Promise<ObraState> {
  return call("admin_link_obra", { p_manual: manualId, p_obra: obraId });
}

/** Puts OBRA's value back in one field and lets the sync update it again. */
export async function resetField(id: string, field: string): Promise<ObraState> {
  return call("admin_reset_obra", { p_event: id, p_field: field });
}

async function call(name: string, args: Record<string, string>): Promise<ObraState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(name, args);
  if (!error) return done();
  console.error(`${name} failed`, error.code, error.message);
  return {
    status: "error",
    message: error.code === "P0001" ? error.message : "Something went wrong. Reload the page and try again.",
  };
}

/** Lets the next sync import a race an admin deleted. */
export async function bringBack(obraId: number): Promise<ObraState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("obra_skipped").delete().eq("obra_id", obraId).select("obra_id");
  return error || !data?.length ? ADMINS_ONLY : done();
}
