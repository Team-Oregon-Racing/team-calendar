"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type OrganizerState =
  | { status: "saved" }
  /** `field` is the answer it's about, to show it there. */
  | { status: "error"; message: string; field?: "name" | "website" | "clubUrl" };

const failed = (message: string, field?: "name" | "website" | "clubUrl"): OrganizerState => ({ status: "error", message, field });
const isId = (v: unknown) => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

/** Adds an organizer, or changes the one with this `id`. The database allows admins only. */
export async function saveOrganizer(id: string | null, name: string, website: string, clubUrl: string): Promise<OrganizerState> {
  if (id !== null && !isId(id)) return failed("Something went wrong. Reload the page and try again.");
  const newName = String(name).trim();
  if (!newName) return failed("Please enter a name", "name");
  if (newName.length > 120) return failed("That name is too long", "name");
  // Only the site's address is kept, to match races from OBRA.
  const domain = String(website).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[/?#].*$/, "");
  if (domain && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) return failed("Please enter a web address like example.com", "website");

  const club = String(clubUrl).trim();
  if (club && !/^https?:\/\/([a-z0-9-]+\.)*ridewithgps\.com\/\S+$/i.test(club)) {
    return failed("Please enter a link that starts with https://ridewithgps.com/", "clubUrl");
  }

  const supabase = await createClient();
  const row = { name: newName, website_domain: domain || null, ridewithgps_url: club || null };
  const { data, error } = await (id
    ? supabase.from("organizers").update(row).eq("id", id)
    : supabase.from("organizers").insert(row)
  ).select("id");
  if (error?.code === "23505") return failed("There's already an organizer with that name", "name");
  if (error) {
    console.error("Saving an organizer failed", error.code, error.message);
    return failed("Something went wrong saving. Try again in a minute.");
  }
  if (!data.length) return failed("That organizer is no longer on the list. Reload the page.");
  refresh();
  return { status: "saved" };
}

/** Deletes an organizer without events. */
export async function deleteOrganizer(id: string): Promise<OrganizerState> {
  if (!isId(id)) return failed("Something went wrong. Reload the page and try again.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("organizers").delete().eq("id", id).select("id");
  if (error?.code === "23503") return failed("This organizer has events now, so it can't be deleted.");
  if (error?.code === "P0001") return failed(error.message);
  if (error) {
    console.error("Deleting an organizer failed", error.code, error.message);
    return failed("Something went wrong deleting. Try again in a minute.");
  }
  if (!data.length) return failed("That organizer is no longer on the list. Reload the page.");
  // Its logos go too.
  const store = supabase.storage.from("organizer-logos");
  const { data: logos } = await store.list(id);
  if (logos?.length) {
    const { error: cleanup } = await store.remove(logos.map((f) => `${id}/${f.name}`));
    if (cleanup) console.error("Deleting an organizer's logos failed", cleanup.message);
  }
  refresh();
  return { status: "saved" };
}
