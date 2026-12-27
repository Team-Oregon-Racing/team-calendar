import { io } from "next/cache";
import type { MedalKind } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

/** Badges for how many events someone has been to. */
export const levels: { events: number; kind: MedalKind; name: string }[] = [
  { events: 1, kind: "first", name: "Out the door" },
  { events: 5, kind: "rolling", name: "Rolling along" },
  { events: 10, kind: "warm", name: "Warmed up" },
  { events: 25, kind: "regular", name: "Regular" },
  { events: 50, kind: "bigring", name: "Big ring" },
  { events: 100, kind: "century", name: "Century" },
];

type CountedBadge = {
  kind: MedalKind;
  name: string;
  text: string;
  count: "leads" | "sweeps" | "finishes" | "podiums" | "wins";
  needed: number;
};

/** Badges for leading and sweeping rides and runs. */
export const helperBadges: CountedBadge[] = [
  { kind: "follow", name: "Follow me", text: "Led once", count: "leads", needed: 1 },
  { kind: "wind", name: "Wind breaker", text: "Led 5 times", count: "leads", needed: 5 },
  { kind: "piper", name: "Pied piper", text: "Led 10 times", count: "leads", needed: 10 },
  { kind: "back", name: "Got your back", text: "Swept once", count: "sweeps", needed: 1 },
  { kind: "broom", name: "Clean sweep", text: "Swept 5 times", count: "sweeps", needed: 5 },
  { kind: "angel", name: "Guardian angel", text: "Swept 10 times", count: "sweeps", needed: 10 },
];

/** Badges for races: finishing, the top 3, and winning. */
export const raceBadges: CountedBadge[] = [
  { kind: "finish", name: "Pinned it", text: "Finished a race", count: "finishes", needed: 1 },
  { kind: "finishes", name: "Checkered past", text: "10 finishes", count: "finishes", needed: 10 },
  { kind: "podium", name: "Three's company", text: "Top 3 in a race", count: "podiums", needed: 1 },
  { kind: "champagne", name: "Champagne shower", text: "5 podiums", count: "podiums", needed: 5 },
  { kind: "hunter", name: "Podium hunter", text: "10 podiums", count: "podiums", needed: 10 },
  { kind: "topstep", name: "Top step", text: "Won a race", count: "wins", needed: 1 },
];

export type Achievements = {
  /** How many past events they've been to. */
  events: number;
  /** How many rides and runs they've led, and swept. */
  leads: number;
  sweeps: number;
  /** Races finished, how many of those were in the top 3, and how many were 1st. */
  finishes: number;
  podiums: number;
  wins: number;
  /** Each race result, newest first. Only for the member themselves. */
  results: { title: string; startsAt: Date; category: string | null; finished: boolean; place: number | null }[];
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
  if (!found) return { events: 0, leads: 0, sweeps: 0, finishes: 0, podiums: 0, wins: 0, results: [], firsts: [] };
  return {
    ...found,
    results: found.results.map((r) => ({ ...r, startsAt: new Date(r.startsAt) })),
    firsts: found.firsts.map((f) => ({ ...f, startsAt: new Date(f.startsAt) })),
  };
}
