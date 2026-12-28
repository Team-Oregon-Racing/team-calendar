"use server";

import { redirect } from "next/navigation";
import type { SaveState } from "@/app/(members)/admin/events/actions";
import { createClient } from "@/lib/supabase/server";

/** Declines a suggestion, with an optional message to the member. The database checks for an admin. */
export async function declineSuggestion(id: string, _prev: SaveState, data: FormData): Promise<SaveState> {
  const message = String(data.get("message") ?? "").trim();
  if (message.length > 2000) return { status: "error", message: "That message is too long. Use 2,000 characters or fewer." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_decline_suggestion", { suggestion: id, message });
  if (error) {
    if (error.code === "P0001") return { status: "error", message: error.message };
    console.error("Declining a suggestion failed", error.code, error.message);
    return { status: "error", message: "Something went wrong. Try again in a minute." };
  }
  redirect(`/admin?suggestion=${id}`);
}
