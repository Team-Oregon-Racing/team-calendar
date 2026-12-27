"use server";

import { redirect } from "next/navigation";
import type { SaveState } from "@/app/(members)/admin/events/actions";
import { cleanForm, type EventForm } from "@/lib/event-form";
import { datesOf, toPayload } from "@/lib/event-payload";
import { createClient } from "@/lib/supabase/server";

const SIGNED_OUT = "You've been signed out. Sign in again, then send it once more.";
const DECIDED = "An admin has already decided on this suggestion, or it was withdrawn.";

/** Sends a member's suggestion to the admins, or changes one that's still waiting. */
export async function saveSuggestion(_prev: SaveState, data: FormData): Promise<SaveState> {
  let form: EventForm;
  try {
    form = cleanForm(JSON.parse(String(data.get("form") ?? "")));
  } catch {
    return { status: "error", message: "Something went wrong reading the form. Reload the page and try again." };
  }
  const note = String(data.get("note") ?? "").trim();
  if (note.length > 2000) return { status: "error", message: "That note is too long. Use 2,000 characters or fewer." };

  // The same checks as when an admin saves an event, so approving it just works.
  const checked = toPayload(form, form.units ?? "mph");
  if ("error" in checked) return { status: "error", message: checked.error };
  if (form.repeat) {
    const repeat = datesOf(form);
    if ("error" in repeat) return { status: "error", message: repeat.error };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: SIGNED_OUT };

  const id = String(data.get("suggestion") ?? "");
  const { data: saved, error } = id
    ? await supabase
        .from("event_suggestions")
        .update({ form, note })
        .eq("id", id)
        .eq("member_id", me)
        .eq("status", "waiting")
        .select("id")
    : await supabase.from("event_suggestions").insert({ form, note }).select("id");
  if (error) {
    console.error("Saving a suggestion failed", error.code, error.message);
    return { status: "error", message: "Something went wrong sending your suggestion. Try again in a minute." };
  }
  if (!saved.length) return { status: "error", message: DECIDED };
  redirect("/me/suggestions");
}

/** Takes back a suggestion that's still waiting. */
export async function withdrawSuggestion(id: string): Promise<SaveState> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("event_suggestions")
    .delete()
    .eq("id", id)
    .eq("status", "waiting")
    .select("id");
  if (error) {
    console.error("Withdrawing a suggestion failed", error.code, error.message);
    return { status: "error", message: "Something went wrong. Try again in a minute." };
  }
  if (!data.length) return { status: "error", message: DECIDED };
  redirect("/me/suggestions");
}
