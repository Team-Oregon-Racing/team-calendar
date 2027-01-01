import { getNotices } from "@/lib/notices";

/** What the top of the app asks for while it's open, so a new message shows up by itself. */
export async function GET() {
  return Response.json(await getNotices(), { headers: { "Cache-Control": "no-store" } });
}
