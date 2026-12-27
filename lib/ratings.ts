// Ratings after an event, and the titles leads and sweeps earn from them.
// Safe to use in browser code.

import type { Vibe } from "@/lib/event-types";
import type { createClient } from "@/lib/supabase/server";

/** Ratings stay open this long after an event. The database has the same rule (see save_feedback). */
export const RATING_DAYS = 14;

/** What people can praise a lead or sweep for. */
export type Praise = "together" | "spice" | "welcome" | "cafe" | "route" | "pace";

type Fits = { vibe: Vibe | null; noDrop: boolean; cafeStop: boolean };

/** Each praise as asked in the form, the title it earns, and the rides that title fits. */
export const praises: Record<Praise, { label: string; title: string; fits: (ride: Fits) => boolean }> = {
  welcome: { label: "Made everyone feel welcome", title: "🤙\u00a0 Warmest welcome", fits: (r) => r.vibe === "social" || r.vibe === "mixed" },
  together: { label: "Kept everyone together", title: "🐑\u00a0 Good shepherd", fits: (r) => r.noDrop },
  spice: { label: "Brought the spice", title: "🌶️\u00a0 Spiciest", fits: (r) => r.vibe === "spicy" || r.vibe === "extra_spicy" },
  pace: { label: "Held a steady pace", title: "🎯\u00a0 Smoothest pace", fits: () => true },
  route: { label: "Knew the route", title: "🧭\u00a0 Best navigator", fits: () => true },
  cafe: { label: "Great café stop", title: "☕\u00a0 Café connoisseur", fits: (r) => r.cafeStop },
};

export const isPraise = (v: unknown): v is Praise => typeof v === "string" && v in praises;

/** The title to show with a lead's or sweep's name on this ride: the most praised one that fits it. */
export function titleFor(earned: Praise[] | undefined, ride: Fits) {
  const praise = earned?.find((p) => praises[p].fits(ride));
  return praise ? praises[praise].title : null;
}

/** How spicy a ride really was, from 1 to 3. */
export const spiceLabels = ["Mild", "Spicy", "Extra spicy"];
export const starLabels = ["Not for me", "Could be better", "Good", "Great", "Loved it"];

/** What each of these members holds the title for, most praised first. Only one member holds each. */
export async function praiseByMember(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ids: string[],
): Promise<Record<string, Praise[]>> {
  if (ids.length === 0) return {};
  const { data, error } = await supabase
    .rpc("lead_titles", { members: ids })
    .returns<{ member_id: string; praise: Praise }[]>();
  // Only decoration, so the page still works without them.
  if (error) console.error("Could not load titles", error.code, error.message);
  const earned: Record<string, Praise[]> = {};
  for (const t of (data as { member_id: string; praise: Praise }[] | null) ?? []) (earned[t.member_id] ??= []).push(t.praise);
  return earned;
}
