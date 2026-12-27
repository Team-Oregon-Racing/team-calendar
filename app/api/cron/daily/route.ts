import { isFromVercel } from "@/lib/cron";
import { runObraSync } from "@/lib/obra";
import { createAdminClient } from "@/lib/supabase/admin";

/** The once-a-day job. Vercel calls it on the schedule in vercel.json, on the live site only. */
export async function GET(request: Request) {
  if (!isFromVercel(request)) return new Response("Not allowed", { status: 401 });
  const obra = await runObraSync(createAdminClient(), "daily");
  return Response.json({ obra }, { status: obra.ok ? 200 : 500 });
}
