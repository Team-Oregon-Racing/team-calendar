"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type FormState =
  | { status: "idle" }
  | { status: "saved"; message: string }
  /** `field` is the answer it's about, to show it there. */
  | { status: "error"; message: string; field?: "name" | "slack_url" };

/** The database checks the same pattern (see the event_suggestions migration). */
const SLACK_LINK = /^https:\/\/([a-z0-9-]+\.)+slack\.com\/\S+$/;

const SIGNED_OUT = "You've been signed out. Sign in again, then try once more.";

/** Saves the member's own name, Slack link, units and WTFNB+ setting. */
export async function saveDetails(_prev: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("name") ?? "").trim();
  const units = form.get("units");
  if (!name) return { status: "error", field: "name", message: "Please enter your name" };
  if (name.length > 80) return { status: "error", field: "name", message: "That name is too long. Use 80 characters or fewer." };
  if (units !== "mph" && units !== "km") return { status: "error", message: "Choose miles or kilometers." };

  let slack = String(form.get("slack_url") ?? "").trim();
  if (slack && !/^https?:\/\//i.test(slack)) slack = `https://${slack}`;
  if (slack && !SLACK_LINK.test(slack)) {
    return { status: "error", field: "slack_url", message: "Please enter a link like https://yourteam.slack.com/team/…" };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: SIGNED_OUT };

  const wtfnb = form.get("wtfnb") === "on";
  const { error } = await supabase
    .from("members")
    .update({
      full_name: name,
      units,
      wtfnb,
      wtfnb_shown: wtfnb && form.get("wtfnb_shown") === "on",
      slack_url: slack || null,
    })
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

const PHOTO_FAILED = "Something went wrong saving your photo. Try again in a minute.";
const MAX_PHOTO_BYTES = 512_000;

/** Saves the member's own photo, already cropped and shrunk by the browser. */
export async function savePhoto(form: FormData): Promise<FormState> {
  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0 || photo.size > MAX_PHOTO_BYTES) {
    return { status: "error", message: "That photo couldn't be used. Try a different one." };
  }
  // Every JPEG starts with these three bytes.
  const bytes = new Uint8Array(await photo.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return { status: "error", message: "That photo couldn't be used. Try a JPG or PNG." };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: SIGNED_OUT };

  const path = `${me}/${crypto.randomUUID()}`;
  const { error } = await supabase.storage.from("avatars").upload(path, bytes, { contentType: "image/jpeg" });
  if (error) {
    console.error("Uploading a photo failed", error.message);
    return { status: "error", message: PHOTO_FAILED };
  }
  if (!(await switchPhoto(supabase, me, path))) return { status: "error", message: PHOTO_FAILED };
  return { status: "saved", message: "Your photo is saved." };
}

/** Goes back to showing initials, and deletes the photo. */
export async function removePhoto(): Promise<FormState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { status: "error", message: SIGNED_OUT };
  if (!(await switchPhoto(supabase, me, null))) {
    return { status: "error", message: "Something went wrong removing your photo. Try again in a minute." };
  }
  return { status: "saved", message: "Your photo is removed." };
}

/** Points the member at a photo (or none), then deletes any others they had. */
async function switchPhoto(supabase: Awaited<ReturnType<typeof createClient>>, me: string, path: string | null) {
  const { error } = await supabase.from("members").update({ avatar_path: path }).eq("id", me);
  if (error) console.error("Changing a photo failed", error.code, error.message);

  const store = supabase.storage.from("avatars");
  if (error) {
    if (path) await store.remove([path]);
    return false;
  }
  const { data: files } = await store.list(me);
  const old = (files ?? []).map((f) => `${me}/${f.name}`).filter((p) => p !== path);
  if (old.length > 0) {
    const { error: cleanup } = await store.remove(old);
    if (cleanup) console.error("Deleting an old photo failed", cleanup.message);
  }
  refresh();
  return true;
}
