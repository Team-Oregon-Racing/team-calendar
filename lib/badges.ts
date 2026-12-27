import { io } from "next/cache";
import type { MedalKind } from "@/components/ui";
import { praiseByMember, type Praise } from "@/lib/ratings";
import { createClient } from "@/lib/supabase/server";

/** Badges for how many events someone has been to. */
export const levels: { events: number; kind: MedalKind; name: string }[] = [
  { events: 1, kind: "first", name: "Out the door" },
  { events: 5, kind: "rolling", name: "Rolling along" },
  { events: 10, kind: "warm", name: "Warmed up" },
  { events: 25, kind: "regular", name: "Regular" },
  { events: 50, kind: "bigring", name: "Big ring" },
  { events: 100, kind: "century", name: "Centurion" },
];

export type CountedBadge = {
  kind: MedalKind;
  name: string;
  text: string;
  count: "leads" | "sweeps" | "finishes" | "podiums" | "wins" | "kinds" | "months" | "bestWeek" | "camps" | "bikepacking" | "ideas";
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

/**
 * Badges for praise, for leads and sweeps, the same as the titles. Each has one
 * holder at a time: whoever the most people praise for it, with at least 3
 * people and an average of 4.5 stars.
 */
export const praiseBadges: { kind: MedalKind; name: string; text: string; praise: Praise }[] = [
  { kind: "welcome", name: "Warmest welcome", text: "Praised for welcoming everyone", praise: "welcome" },
  { kind: "shepherd", name: "Good shepherd", text: "Praised for keeping the group together", praise: "together" },
  { kind: "spiciest", name: "Spiciest lead", text: "Praised for bringing the spice", praise: "spice" },
  { kind: "pace", name: "Smoothest pace", text: "Praised for a steady pace", praise: "pace" },
  { kind: "navigator", name: "Human GPS", text: "Praised for knowing the route", praise: "route" },
  { kind: "cafe", name: "Café connoisseur", text: "Praised for a great café stop", praise: "cafe" },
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

/** Badges for trying different things. */
export const mixBadges: CountedBadge[] = [
  { kind: "allround", name: "All-rounder", text: "A ride, run, race and off-bike event", count: "kinds", needed: 4 },
  { kind: "evergreen", name: "Evergreen", text: "An event in all 12 months", count: "months", needed: 12 },
  { kind: "hattrick", name: "Hat trick", text: "3 events in one week", count: "bestWeek", needed: 3 },
  { kind: "camper", name: "Happy camper", text: "Went to a team camp", count: "camps", needed: 1 },
  { kind: "loaded", name: "Carried away", text: "Went bikepacking", count: "bikepacking", needed: 1 },
  { kind: "idea", name: "Bright idea", text: "Suggested an event that was added", count: "ideas", needed: 1 },
];

export type Achievements = {
  /** How many past events they've confirmed they were at. The rest count only those too. */
  events: number;
  /** How many rides and runs they've led, and swept. */
  leads: number;
  sweeps: number;
  /** What riders have praised them for, enough to earn a title. */
  praise: Praise[];
  /** Of rides, runs, races and off-bike events, how many kinds they've been to. */
  kinds: number;
  /** Of the 12 months, how many they've been to an event in, in any year. */
  months: number;
  /** The most events in one week, Monday to Sunday. */
  bestWeek: number;
  camps: number;
  /** Bikepacking trips. */
  bikepacking: number;
  /** Events they suggested that are on the calendar. */
  ideas: number;
  /** Races finished, how many of those were in the top 3, and how many were 1st. */
  finishes: number;
  podiums: number;
  wins: number;
  /** Each race result, newest first. Only for the member themselves. */
  results: { title: string; startsAt: Date; category: string | null; finished: boolean; place: number | null; seconds: number | null }[];
  /** Recurring events they were at from the very first date, newest first. */
  firsts: { title: string; startsAt: Date }[];
};

/** The same, with dates as text the way the database sends them. */
type Raw<T> = { [K in keyof T]: T[K] extends { startsAt: Date }[] ? (Omit<T[K][number], "startsAt"> & { startsAt: string })[] : T[K] };

/**
 * What a member has earned. `asOthers` gives what the team sees, even on your
 * own page: the same, without the list of race results. WTFNB+ only events
 * count, and Admins only events never do.
 */
export async function getAchievements(member: string, asOthers: boolean): Promise<Achievements> {
  await io();
  const supabase = await createClient();
  const [{ data, error }, titles] = await Promise.all([
    supabase.rpc("member_badges", { member, as_others: asOthers }).returns<Omit<Raw<Achievements>, "praise"> | null>(),
    praiseByMember(supabase, [member]),
  ]);
  const praise = titles[member] ?? [];
  // Only decoration, so the page still works without them.
  if (error) console.error("Could not load achievements", error.code, error.message);
  const found = data as Omit<Raw<Achievements>, "praise"> | null;
  if (!found) {
    const none = { events: 0, leads: 0, sweeps: 0, kinds: 0, months: 0, bestWeek: 0, camps: 0, bikepacking: 0, ideas: 0 };
    return { ...none, praise, finishes: 0, podiums: 0, wins: 0, results: [], firsts: [] };
  }
  return {
    ...found,
    praise,
    results: found.results.map((r) => ({ ...r, startsAt: new Date(r.startsAt) })),
    firsts: found.firsts.map((f) => ({ ...f, startsAt: new Date(f.startsAt) })),
  };
}
