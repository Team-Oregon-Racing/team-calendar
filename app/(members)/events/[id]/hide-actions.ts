"use server";

import { refresh } from "next/cache";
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

function done(error: { code?: string; message: string } | null): HideState {
  if (!error) {
    refresh();
    return { status: "idle" };
  }
  if (error.code === "P0001") return { status: "error", message: error.message };
  console.error("Hiding an event failed", error.code, error.message);
  return { status: "error", message: "Something went wrong. Try again in a minute." };
}
