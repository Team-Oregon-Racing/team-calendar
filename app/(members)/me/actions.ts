"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type FormState = { status: "idle" } | { status: "saved"; message: string } | { status: "error"; message: string };

const SIGNED_OUT = "You've been signed out. Sign in again, then try once more.";

/** Saves the member's own name, units and WTFNB+ setting. */
export async function saveDetails(_prev: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("name") ?? "").trim();
  const units = form.get("units");
  if (!name) return { status: "error", message: "Enter your name, as other members will see it." };
  if (name.length > 80) return { status: "error", message: "That name is too long. Use 80 characters or fewer." };
  if (units !== "mph" && units !== "km") return { status: "error", message: "Choose miles or kilometres." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: SIGNED_OUT };

  const { error } = await supabase
    .from("members")
    .update({ full_name: name, units, wtfnb: form.get("wtfnb") === "on" })
    .eq("id", me);
  if (error) {
    console.error("Saving details failed", error.code, error.message);
    return { status: "error", message: "Something went wrong saving your details. Try again in a minute." };
  }
  refresh();
  return { status: "saved", message: "Your details are saved." };
}

/** Makes new calendar links; the old ones stop working straight away. */
export async function resetCalendarLinks(): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("reset_ical_token");
  if (error) {
    console.error("Resetting calendar links failed", error.code, error.message);
    return { status: "error", message: "Something went wrong resetting your links. Try again in a minute." };
  }
  refresh();
  return {
    status: "saved",
    message: "Your calendar links are reset. Add the new ones to your calendar app; the old ones no longer work.",
  };
}
