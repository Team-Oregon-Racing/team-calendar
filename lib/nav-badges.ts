import { io } from "next/cache";
import { getMyRole } from "@/lib/admin-events";
import { upcomingUntil } from "@/lib/events";
import { countSpots, getLeadNeeds } from "@/lib/lead-needs";
import { getObraOverview, obraToReview } from "@/lib/obra";
import { countWaiting, hasNewAnswer } from "@/lib/suggestions";
import { createClient } from "@/lib/supabase/server";
import { getWsbaOverview, wsbaToReview } from "@/lib/wsba";

/** What the navigation's badges show, and when that was worked out. */
export type NavBadges = {
  /** How many things need an admin or event manager, or null for other members. */
  admin: number | null;
  /** Event managers get the Admin page with only what's theirs, called Manage. */
  manager: boolean;
  /** Whether events were added since the member last opened each page. */
  upcoming: boolean;
  calendar: boolean;
  /** Whether a suggestion of theirs was answered since they last looked. */
  me: boolean;
  asOf: number;
};

/** The navigation is on every page, so if something here fails there's just no badge. */
export async function getNavBadges(): Promise<NavBadges> {
  await io();
  const asOf = Date.now();
  // What's new depends on the visit being noted first. The rest doesn't wait for it.
  const [[role, admin], news, me] = await Promise.all([
    getMyRole().then(async (role) => [role, role === "admin" ? await countForAdmin() : role === "event_manager" ? await countForManager() : null] as const),
    noteActivity().then(getNews),
    hasNewAnswer(),
  ]);
  return { admin, manager: role === "event_manager", ...news, me, asOf };
}

/** Lead and sweep spots to fill or answer, suggested events and OBRA races to review: the same as the Admin page lists. */
async function countForAdmin() {
  try {
    const [needs, waiting, obra, wsba] = await Promise.all([getLeadNeeds(), countWaiting(), getObraOverview(), getWsbaOverview()]);
    return countSpots(needs) + waiting + (obra ? obraToReview(obra) : 0) + (wsba ? wsbaToReview(wsba) : 0);
  } catch (e) {
    console.error("Could not count what needs an admin", e);
    return 0;
  }
}

/** Event managers: the lead and sweep spots on Team Oregon's events, the same as their Manage page lists. */
async function countForManager() {
  try {
    return countSpots(await getLeadNeeds());
  } catch (e) {
    console.error("Could not count what needs an event manager", e);
    return 0;
  }
}

async function getNews() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("event_news", { upcoming_until: upcomingUntil().toISOString() })
    .maybeSingle<{ upcoming: boolean; calendar: boolean }>();
  if (error) console.error("Could not check for new events", error.code, error.message);
  return { upcoming: data?.upcoming ?? false, calendar: data?.calendar ?? false };
}

/** Remembers that the member is here, so what's new to them lasts for this session only. */
async function noteActivity() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("note_activity");
  if (error) console.error("Could not note activity", error.code, error.message);
}

/** Remembers that the member just opened Upcoming or Calendar. */
export async function markSeen(page: "upcoming" | "calendar") {
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_events_seen", { page });
  if (error) console.error("Could not record a visit", error.code, error.message);
}
