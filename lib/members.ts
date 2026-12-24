import { io } from "next/cache";
import { avatarUrl } from "@/lib/avatar";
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
  /** "shown" to everyone, "admins" when only an admin is being told, or null. */
  wtfnb: "shown" | "admins" | null;
  slackUrl: string | null;
  isMe: boolean;
};

/** A member's profile, or null if there's no such member (or they've left). */
export async function getMember(id: string): Promise<MemberProfile | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const [{ data, error }, wtfnb] = await Promise.all([
    supabase
      .from("members")
      .select("full_name, avatar_path, role, wtfnb_shown, slack_url")
      .eq("id", id)
      .is("removed_at", null)
      .maybeSingle<{
        full_name: string;
        avatar_path: string | null;
        role: string;
        wtfnb_shown: boolean;
        slack_url: string | null;
      }>(),
    getWtfnbIds(supabase),
  ]);
  if (error) throw new Error(`Could not load the member: ${error.message}`);
  if (!data) return null;
  const isMe = id.toLowerCase() === auth?.claims?.sub;
  return {
    name: data.full_name || "Member",
    photo: avatarUrl(data.avatar_path),
    admin: data.role === "admin",
    // Your own page is the way others see it, so it leaves out what they don't.
    wtfnb: data.wtfnb_shown ? "shown" : wtfnb.has(id.toLowerCase()) && !isMe ? "admins" : null,
    slackUrl: data.slack_url,
    isMe,
  };
}
