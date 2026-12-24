import { timingSafeEqual } from "node:crypto";
import { runObraSync } from "@/lib/obra";
import { siteOrigin } from "@/lib/site";
import { isRoundupDay, postRoundup, slackIsOn } from "@/lib/slack";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The once-a-day job. Vercel calls it on the schedule in vercel.json, on the
 * live site only, and proves it's Vercel by sending CRON_SECRET.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !matches(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return new Response("Not allowed", { status: 401 });
  }
  const supabase = createAdminClient();
  const obra = await runObraSync(supabase, "daily");
  // Links go to the site's own address, not the one Vercel gives each build.
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const roundup =
    slackIsOn() && isRoundupDay()
      ? await postRoundup(supabase, site ? `https://${site}` : await siteOrigin()).catch((e) => {
          console.error("The Slack roundup failed", e);
          return false;
        })
      : null;
  return Response.json({ obra, roundup }, { status: obra.ok && roundup !== false ? 200 : 500 });
}

/** Compares without giving away, through timing, how much was right. */
function matches(given: string, expected: string) {
  const [a, b] = [Buffer.from(given), Buffer.from(expected)];
  return a.length === b.length && timingSafeEqual(a, b);
}
