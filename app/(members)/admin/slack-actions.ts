"use server";

import { refresh } from "next/cache";
import type { ObraState } from "@/app/(members)/admin/obra/actions";
import { isAdmin } from "@/lib/admin-events";
import type { RoundupTime } from "@/lib/roundup-time";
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

/** Changes when the roundup posts itself. The database checks for an admin. */
export async function saveRoundupTime({ on, day, hour }: RoundupTime): Promise<ObraState> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("slack_settings")
    .update({ roundup_on: on, roundup_day: day, roundup_hour: hour })
    .eq("id", true)
    .select("id");
  if (error || data.length === 0) {
    if (error) console.error("Saving the roundup's time failed", error.code, error.message);
    return { status: "error", message: "That didn't save. Reload the page and try again." };
  }
  refresh();
  return { status: "done", message: "Saved" };
}
