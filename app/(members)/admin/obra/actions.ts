"use server";

import { refresh } from "next/cache";
import { isAdmin } from "@/lib/admin-events";
import { getObraOverview, runObraSync } from "@/lib/obra";
import { announceStatus, eventForSlack } from "@/lib/slack";
import { createClient } from "@/lib/supabase/server";
import { getWsbaOverview, runWsbaSync } from "@/lib/wsba";

export type ObraState = { status: "idle" | "done" | "error"; message?: string };

const ADMINS_ONLY: ObraState = { status: "error", message: "Only admins can do this. Sign in again if you are one." };
const done = (message?: string): ObraState => {
  refresh();
  return { status: "done", message };
};

/** "Sync now" */
export async function syncNow(): Promise<ObraState> {
  return sync(runObraSync);
}

/** The same for WSBA's races. */
export async function syncWsbaNow(): Promise<ObraState> {
  return sync(runWsbaSync);
}

async function sync(run: typeof runObraSync): Promise<ObraState> {
  if (!(await isAdmin())) return ADMINS_ONLY;
  const result = await run(await createClient(), "admin");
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

/** Makes races that repeat one recurring event, or adds new dates to it. */
export async function groupRaces(ids: string[]): Promise<ObraState> {
  // Work the suggestion out again: the races may have changed since the page was opened.
  const [obra, wsba] = await Promise.all([getObraOverview(), getWsbaOverview()]);
  const found = [...(obra?.recurring ?? []), ...(wsba?.recurring ?? [])].find(
    ({ races }) => races.length === ids.length && races.every((r) => ids.includes(r.id)),
  );
  if (!found) return { status: "error", message: "These races have changed. Reload the page and try again." };
  return call("admin_group_obra", { p_events: ids, p_rule: found.rule, p_series: found.seriesId });
}

/** Undoes it: each race stands alone again, and is suggested again. */
export async function ungroupRaces(seriesId: string): Promise<ObraState> {
  return call("admin_ungroup_obra", { p_series: seriesId });
}

/** These races don't belong together, so stop suggesting it. Or, with false, suggest it again. */
export async function setNotASeries(ids: string[], value: boolean): Promise<ObraState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("events").update({ not_a_series: value }).in("id", ids).select("id");
  if (error?.code === "P0001") return { status: "error", message: error.message };
  if (error) console.error("OBRA change failed", error.code, error.message);
  return error || !data?.length ? ADMINS_ONLY : done();
}

async function call(name: string, args: Record<string, string | string[] | null>): Promise<ObraState> {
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

/** The same for a WSBA race, which the sync then leaves alone. */
export async function bringBackWsba(key: string): Promise<ObraState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("wsba_skipped").update({ brought_back: true }).eq("wsba_key", key).select("wsba_key");
  return error || !data?.length ? ADMINS_ONLY : done();
}

/** A WSBA race is the same as another: replies move there and WSBA's copy goes. */
export async function dropWsbaCopy(wsbaId: string, otherId: string): Promise<ObraState> {
  return call("admin_drop_wsba_copy", { p_wsba: wsbaId, p_other: otherId });
}
