import { io } from "next/cache";
import { getOpenSpots, isAdmin } from "@/lib/admin-events";
import { getObraOverview, obraToReview } from "@/lib/obra";
import { countWaiting } from "@/lib/suggestions";

/** How many things need an admin, and when that was counted. */
export type Attention = { count: number; asOf: number };

/**
 * For the badge on Admin in the navigation: open lead and sweep spots,
 * suggested events, and OBRA races to review, the same as the Admin page
 * lists. Null for anyone who isn't an admin. The navigation is on every page,
 * so if counting fails there's just no badge.
 */
export async function getAttention(): Promise<Attention | null> {
  await io();
  const asOf = Date.now();
  if (!(await isAdmin())) return null;
  try {
    const [spots, waiting, obra] = await Promise.all([getOpenSpots(), countWaiting(), getObraOverview()]);
    return { count: spots.length + waiting + (obra ? obraToReview(obra) : 0), asOf };
  } catch (e) {
    console.error("Could not count what needs an admin", e);
    return { count: 0, asOf };
  }
}
