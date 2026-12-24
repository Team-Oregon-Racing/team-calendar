"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type LogoVersion = "light" | "dark";
export type LogoState = { status: "saved" | "error"; message: string };

const MAX_BYTES = 512_000;
const PNG = [0x89, 0x50, 0x4e, 0x47];
const failed = (message: string): LogoState => ({ status: "error", message });
const known = (id: unknown, version: unknown) =>
  typeof id === "string" && /^[0-9a-f-]{36}$/.test(id) && (version === "light" || version === "dark");

/** Saves an organizer's logo, already trimmed and shrunk by the browser. The database allows admins only. */
export async function saveLogo(id: string, version: LogoVersion, form: FormData): Promise<LogoState> {
  if (!known(id, version)) return failed("Something went wrong. Reload the page and try again.");
  const logo = form.get("logo");
  if (!(logo instanceof File) || logo.size === 0) return failed("That logo couldn't be used. Try a different file.");
  if (logo.size > MAX_BYTES) return failed("That logo has too much detail. Try a simpler version.");
  const bytes = new Uint8Array(await logo.arrayBuffer());
  if (PNG.some((b, i) => bytes[i] !== b)) return failed("That logo couldn't be used. Try a different file.");

  const supabase = await createClient();
  const path = `${id}/${crypto.randomUUID()}`;
  const { error } = await supabase.storage.from("organizer-logos").upload(path, bytes, { contentType: "image/png" });
  if (error) {
    console.error("Uploading a logo failed", error.message);
    return failed("Something went wrong saving that logo. Try again in a minute.");
  }
  if (!(await switchLogo(supabase, id, version === "light" ? { logo_path: path } : { logo_dark_path: path }))) {
    await supabase.storage.from("organizer-logos").remove([path]);
    return failed("Something went wrong saving that logo. Try again in a minute.");
  }
  return { status: "saved", message: version === "light" ? "The logo is saved." : "The dark mode logo is saved." };
}

/** Takes a logo off. Without a logo there's no dark mode version either. */
export async function removeLogo(id: string, version: LogoVersion): Promise<LogoState> {
  if (!known(id, version)) return failed("Something went wrong. Reload the page and try again.");
  const supabase = await createClient();
  const change = version === "light" ? { logo_path: null, logo_dark_path: null } : { logo_dark_path: null };
  if (!(await switchLogo(supabase, id, change))) return failed("Something went wrong removing that logo. Try again in a minute.");
  return { status: "saved", message: version === "light" ? "The logo is removed." : "The dark mode logo is removed." };
}

/** Changes which logos an organizer uses, then deletes the files it no longer does. */
async function switchLogo(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: string,
  change: { logo_path?: string | null; logo_dark_path?: string | null },
) {
  const { data, error } = await supabase
    .from("organizers")
    .update(change)
    .eq("id", id)
    .select("logo_path, logo_dark_path")
    .maybeSingle<{ logo_path: string | null; logo_dark_path: string | null }>();
  if (error || !data) {
    console.error("Changing a logo failed", error?.code, error?.message);
    return false;
  }
  const store = supabase.storage.from("organizer-logos");
  const { data: files } = await store.list(id);
  const unused = (files ?? []).map((f) => `${id}/${f.name}`).filter((p) => p !== data.logo_path && p !== data.logo_dark_path);
  if (unused.length > 0) {
    const { error: cleanup } = await store.remove(unused);
    if (cleanup) console.error("Deleting an old logo failed", cleanup.message);
  }
  refresh();
  return true;
}
