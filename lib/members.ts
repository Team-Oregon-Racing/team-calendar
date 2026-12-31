import { io } from "next/cache";
import { avatarUrl } from "@/lib/avatar";
import type { Praise } from "@/lib/ratings";
import { createClient } from "@/lib/supabase/server";

/**
 * Who is WTFNB+, as far as the signed-in member may know. It's private: the
 * database tells admins about everyone, and other members only about themselves.
 */
export async function getWtfnbIds(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Set<string>> {
  const { data, error } = await supabase.rpc("wtfnb_members").returns<string[]>();
  if (error) throw new Error(`Could not load WTFNB+ settings: ${error.message}`);
  return new Set(data as string[]);
}

/** What members can see about each other. */
export type MemberProfile = {
  name: string;
  photo: string | null;
  admin: boolean;
  eventManager: boolean;
  /** Whether they identify as WTFNB+. Only ever true for an admin looking at someone else. */
  wtfnb: boolean;
  slackUrl: string | null;
  isMe: boolean;
  /** Their ratings, when it's their own page or an admin is looking. */
  leading: LeadingRating | null;
};

/** How someone does as a lead or sweep, without who said what. Not `ready` until 3 people have rated them. */
export type LeadingRating =
  | { ready: false }
  | { ready: true; people: number; stars: number; praise: Partial<Record<Praise, number>>; comments: string[] };

/** The rating of a lead or sweep. The database answers only the member themselves and admins. */
export async function getLeading(id: string): Promise<LeadingRating | null> {
  await io();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("lead_rating", { member: id }).returns<LeadingRating | null>();
  if (error) throw new Error(`Could not load ratings: ${error.message}`);
  return data as LeadingRating | null;
}

/** A member's profile, or null if there's no such member (or they've left). */
export async function getMember(id: string): Promise<MemberProfile | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const [{ data, error }, wtfnb, leading, viewer] = await Promise.all([
    supabase
      .from("members")
      .select("full_name, avatar_path, role, slack_url")
      .eq("id", id)
      .is("removed_at", null)
      .maybeSingle<{
        full_name: string;
        avatar_path: string | null;
        role: string;
        slack_url: string | null;
      }>(),
    getWtfnbIds(supabase),
    getLeading(id),
    supabase.from("members").select("role").eq("id", auth?.claims?.sub ?? "").maybeSingle<{ role: string }>(),
  ]);
  if (error) throw new Error(`Could not load the member: ${error.message}`);
  if (!data) return null;
  const isMe = id.toLowerCase() === auth?.claims?.sub;
  return {
    name: data.full_name || "Member",
    photo: avatarUrl(data.avatar_path),
    admin: data.role === "admin",
    eventManager: data.role === "event_manager",
    // Your own page is the way others see it, so it leaves out what they don't.
    // Event managers know too, to choose leads, but only admins see the label.
    wtfnb: wtfnb.has(id.toLowerCase()) && !isMe && viewer.data?.role === "admin",
    slackUrl: data.slack_url,
    isMe,
    leading,
  };
}
