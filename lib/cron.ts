import { timingSafeEqual } from "node:crypto";
import { siteOrigin } from "@/lib/site";

const isLiveSite = () => process.env.VERCEL_ENV === "production";

/**
 * Whether a scheduled job was started by our own schedule, which proves it with a secret.
 * On the live site that's Vercel, sending CRON_SECRET. Vercel has no schedules on
 * staging, so staging's database does it (supabase/staging_roundup.sql), sending the
 * same secret that lets it past Vercel's sign-in.
 */
export function isScheduled(request: Request) {
  const secret = isLiveSite() ? process.env.CRON_SECRET : process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  return Boolean(secret) && matches(request.headers.get("authorization") ?? "", `Bearer ${secret}`);
}

/** Links in a job's posts go to the live site's own address, not the one Vercel gives each build. */
export async function jobOrigin() {
  const site = isLiveSite() && process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return site ? `https://${site}` : siteOrigin();
}

/** Compares without giving away, through timing, how much was right. */
function matches(given: string, expected: string) {
  const [a, b] = [Buffer.from(given), Buffer.from(expected)];
  return a.length === b.length && timingSafeEqual(a, b);
}
