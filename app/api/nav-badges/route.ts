import { getNavBadges, markSeen } from "@/lib/nav-badges";

const noStore = { headers: { "Cache-Control": "no-store" } };

/** What the navigation asks for as a member moves around, to keep its badges up to date. */
export async function GET() {
  return Response.json(await getNavBadges(), noStore);
}

/** The same, after noting that the member opened Upcoming or Calendar. */
export async function POST(request: Request) {
  const page = new URL(request.url).searchParams.get("page");
  if (page === "upcoming" || page === "calendar") await markSeen(page);
  return Response.json(await getNavBadges(), noStore);
}
