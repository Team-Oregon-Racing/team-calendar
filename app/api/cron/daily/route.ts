import { isFromVercel } from "@/lib/cron";
import { runObraSync } from "@/lib/obra";
import { createAdminClient } from "@/lib/supabase/admin";
import { runWsbaSync } from "@/lib/wsba";

/** The once-a-day job. Vercel calls it on the schedule in vercel.json, on the live site only. */
export async function GET(request: Request) {
  if (!isFromVercel(request)) return new Response("Not allowed", { status: 401 });
  const supabase = createAdminClient();
  // OBRA first, so WSBA's copies of the same races can be left out.
  const obra = await runObraSync(supabase, "daily");
  const wsba = await runWsbaSync(supabase, "daily");
  return Response.json({ obra, wsba }, { status: obra.ok && wsba.ok ? 200 : 500 });
}
