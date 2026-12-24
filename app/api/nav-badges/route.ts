import { getAttention } from "@/lib/attention";

/** What the navigation asks for as an admin moves around, to keep its badge up to date. */
export async function GET() {
  return Response.json(await getAttention(), { headers: { "Cache-Control": "no-store" } });
}
