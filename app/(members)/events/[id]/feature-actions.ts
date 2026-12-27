"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type FeatureState = { status: "idle" } | { status: "error"; message: string };

/** Puts an event in the highlights, or takes it out. The database only lets admins change events. */
export async function featureEvent(id: string, featured: boolean): Promise<FeatureState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("events").update({ featured }).eq("id", id).select("id");
  if (error) {
    // Such as another admin having it open: written for people.
    if (error.code === "P0001") return { status: "error", message: error.message };
    console.error("Featuring an event failed", error.code, error.message);
    return { status: "error", message: "Something went wrong. Try again in a minute." };
  }
  if (!data.length) return { status: "error", message: "Only admins can feature an event." };
  refresh();
  return { status: "idle" };
}
