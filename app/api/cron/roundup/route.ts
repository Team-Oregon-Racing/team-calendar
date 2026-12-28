import { isFromVercel, jobOrigin } from "@/lib/cron";
import { claimRoundup, getRoundupTime, isRoundupTime } from "@/lib/roundup-time";
import { postRoundup, slackIsOn } from "@/lib/slack";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The weekly Slack roundup, at the day and hour admins chose. Vercel's schedules
 * can't change without a new build, so vercel.json has it call every hour, as 24
 * daily jobs (the free plan allows no hourly one), and all but one do nothing.
 * Live site only.
 */
export async function GET(request: Request) {
  if (!isFromVercel(request)) return new Response("Not allowed", { status: 401 });
  const notNow = () => Response.json({ roundup: "not now" });
  if (!slackIsOn()) return notNow();
  const now = new Date();
  const supabase = createAdminClient();
  const time = await getRoundupTime(supabase);
  if (!time) return Response.json({ roundup: "failed" }, { status: 500 });
  if (!isRoundupTime(time, now) || !(await claimRoundup(supabase, now))) return notNow();
  const posted = await postRoundup(supabase, await jobOrigin()).catch((e) => {
    console.error("The Slack roundup failed", e);
    return false;
  });
  return Response.json({ roundup: posted ? "posted" : "failed" }, { status: posted ? 200 : 500 });
}
