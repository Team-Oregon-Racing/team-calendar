"use server";

import type { ObraState } from "@/app/(members)/admin/obra/actions";
import { isAdmin } from "@/lib/admin-events";
import { siteOrigin } from "@/lib/site";
import { postRoundup } from "@/lib/slack";
import { createClient } from "@/lib/supabase/server";

/** "Post roundup now" */
export async function postRoundupNow(): Promise<ObraState> {
  if (!(await isAdmin())) return { status: "error", message: "Only admins can do this. Sign in again if you are one." };
  const posted = await postRoundup(await createClient(), await siteOrigin()).catch((e) => {
    console.error("The Slack roundup failed", e);
    return false;
  });
  return posted
    ? { status: "done", message: "The roundup is posted." }
    : { status: "error", message: "Slack didn't take the roundup. Try again in a minute." };
}
