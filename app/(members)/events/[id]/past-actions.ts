"use server";

import { refresh } from "next/cache";
import { CHANGED, changedSince } from "@/lib/editing";
import { webAddress } from "@/lib/event-payload";
import { createClient } from "@/lib/supabase/server";

/** A link about the whole event. One without an id is new. */
export type PastLink = { id: string; label: string; url: string };

export type PastState = { status: "saved" } | { status: "error"; message: string };

/** Saves what admins can still change once an event is over. The database keeps the rest as it was. */
export async function savePastEvent(
  eventId: string,
  form: { updatedAt: string; title: string; description: string; links: PastLink[] },
): Promise<PastState> {
  const links = [];
  for (const l of form.links) {
    const url = webAddress(l.url);
    if (!url || !l.label.trim()) {
      return { status: "error", message: `Check the link "${l.label.trim() || l.url.trim()}": it needs a label and a web address.` };
    }
    links.push({ id: l.id, label: l.label.trim(), url });
  }
  if (await changedSince(eventId, form.updatedAt)) return { status: "error", message: CHANGED };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_past_event", {
    event: eventId,
    new_title: form.title,
    new_description: form.description,
    links,
  });
  if (error) {
    if (error.code === "P0001") return { status: "error", message: error.message };
    console.error("Saving a past event failed", error.code, error.message);
    return { status: "error", message: "Something went wrong saving. Try again in a minute." };
  }
  refresh();
  return { status: "saved" };
}
