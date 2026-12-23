import { timingSafeEqual } from "node:crypto";
import { runObraSync } from "@/lib/obra";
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
  const obra = await runObraSync(createAdminClient(), "daily");
  return Response.json({ obra }, { status: obra.ok ? 200 : 500 });
}

/** Compares without giving away, through timing, how much was right. */
function matches(given: string, expected: string) {
  const [a, b] = [Buffer.from(given), Buffer.from(expected)];
  return a.length === b.length && timingSafeEqual(a, b);
}
