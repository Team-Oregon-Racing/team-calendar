import { timingSafeEqual } from "node:crypto";
import { siteOrigin } from "@/lib/site";

/** Whether a scheduled job was really started by Vercel, which proves it by sending CRON_SECRET. */
export function isFromVercel(request: Request) {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && matches(request.headers.get("authorization") ?? "", `Bearer ${secret}`);
}

/** Links in a job's posts go to the site's own address, not the one Vercel gives each build. */
export async function jobOrigin() {
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return site ? `https://${site}` : siteOrigin();
}

/** Compares without giving away, through timing, how much was right. */
function matches(given: string, expected: string) {
  const [a, b] = [Buffer.from(given), Buffer.from(expected)];
  return a.length === b.length && timingSafeEqual(a, b);
}
