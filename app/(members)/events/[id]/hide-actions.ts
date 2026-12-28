"use server";

import { refresh, revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type HideState = { status: "idle" } | { status: "error"; message: string };

/** Hides an event the member isn't interested in, or every date of a recurring one. */
export async function hideEvent(id: string, wholeSeries: boolean): Promise<HideState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("hide_event", { event: id, whole_series: wholeSeries });
  return done(error);
}

/** Shows it again, with its other dates if they were hidden too. */
export async function unhideEvent(id: string): Promise<HideState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("unhide_event", { event: id });
  return done(error);
}

/** Switches WSBA races on or off for the member, on every page and in calendar apps. */
export async function showWsba(on: boolean): Promise<HideState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: "You've been signed out. Sign in again." };
  const { error } = on
    ? await supabase.from("wsba_viewers").upsert({ member_id: me }, { ignoreDuplicates: true })
    : await supabase.from("wsba_viewers").delete().eq("member_id", me);
  // The browser keeps pages for going back to; those need to change too.
  if (!error) revalidatePath("/", "layout");
  return done(error);
}

function done(error: { code?: string; message: string } | null): HideState {
  if (!error) {
    refresh();
    return { status: "idle" };
  }
  if (error.code === "P0001") return { status: "error", message: error.message };
  console.error("Hiding an event failed", error.code, error.message);
  return { status: "error", message: "Something went wrong. Try again in a minute." };
}
