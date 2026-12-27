import { io } from "next/cache";
import type { MedalKind } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

/** Badges for how many events someone has been to. */
export const levels: { events: number; kind: MedalKind; name: string }[] = [
  { events: 1, kind: "first", name: "First ride out" },
  { events: 5, kind: "rolling", name: "Rolling along" },
  { events: 10, kind: "warm", name: "Warmed up" },
  { events: 25, kind: "regular", name: "Regular" },
  { events: 50, kind: "bigring", name: "Big ring" },
  { events: 100, kind: "century", name: "Century" },
];

/** Badges for races: any place, the top 3, and winning. */
export const raceBadges: { kind: MedalKind; name: string; text: string; count: "places" | "podiums" | "wins"; needed: number }[] = [
  { kind: "placed", name: "In the results", text: "Placed in a race", count: "places", needed: 1 },
  { kind: "hunter", name: "Points hunter", text: "10 places", count: "places", needed: 10 },
  { kind: "podium", name: "On the podium", text: "Top 3 in a race", count: "podiums", needed: 1 },
  { kind: "champagne", name: "Champagne shower", text: "5 podiums", count: "podiums", needed: 5 },
  { kind: "topstep", name: "Top step", text: "Won a race", count: "wins", needed: 1 },
];

export type Achievements = {
  /** How many past events they've been to. */
  events: number;
  /** Race places, how many of those were in the top 3, and how many were 1st. */
  places: number;
  podiums: number;
  wins: number;
  /** Each race place, newest first. Only for the member themselves. */
  results: { title: string; startsAt: Date; category: string | null; place: number }[];
  /** Recurring events they were at from the very first date, newest first. */
  firsts: { title: string; startsAt: Date }[];
};

/** The same, with dates as text the way the database sends them. */
type Raw<T> = { [K in keyof T]: T[K] extends { startsAt: Date }[] ? (Omit<T[K][number], "startsAt"> & { startsAt: string })[] : T[K] };

/**
 * What a member has earned. `asOthers` leaves out what would tell the team
 * about WTFNB+ only or Admins only events, even on your own page.
 */
export async function getAchievements(member: string, asOthers: boolean): Promise<Achievements> {
  await io();
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("member_badges", { member, as_others: asOthers })
    .returns<Raw<Achievements> | null>();
  // Only decoration, so the page still works without them.
  if (error) console.error("Could not load achievements", error.code, error.message);
  const found = data as Raw<Achievements> | null;
  if (!found) return { events: 0, places: 0, podiums: 0, wins: 0, results: [], firsts: [] };
  return {
    ...found,
    results: found.results.map((r) => ({ ...r, startsAt: new Date(r.startsAt) })),
    firsts: found.firsts.map((f) => ({ ...f, startsAt: new Date(f.startsAt) })),
  };
}
