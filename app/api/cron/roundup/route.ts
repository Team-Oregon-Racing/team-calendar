import { isScheduled, jobOrigin } from "@/lib/cron";
import { isRoundupTime, postRoundup, slackIsOn } from "@/lib/slack";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The weekly Slack roundup, on Sundays at 5 AM in Portland. Vercel's schedules
 * don't know about daylight saving, so vercel.json has it call at both hours that
 * can be 5 AM, and the one that isn't does nothing. On staging, the database calls it
 * instead (supabase/staging_roundup.sql).
 */
export async function GET(request: Request) {
  if (!isScheduled(request)) return new Response("Not allowed", { status: 401 });
  if (!slackIsOn() || !isRoundupTime(new Date())) return Response.json({ roundup: "not now" });
  const posted = await postRoundup(createAdminClient(), await jobOrigin()).catch((e) => {
    console.error("The Slack roundup failed", e);
    return false;
  });
  return Response.json({ roundup: posted ? "posted" : "failed" }, { status: posted ? 200 : 500 });
}
