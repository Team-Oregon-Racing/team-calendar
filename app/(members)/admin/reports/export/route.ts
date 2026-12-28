import { eventsCsv, getReport, membersCsv } from "@/lib/reports";

/** A report as a spreadsheet: ?list=members for the one with names. Admins only. */
export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const report = await getReport(params);
  if (!report) return new Response("Not found", { status: 404 });
  const names = params.list === "members";
  const { from, to } = report.choices;
  return new Response(names ? membersCsv(report) : eventsCsv(report), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="team-oregon-${names ? "members" : "participation"}-${from}-to-${to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
