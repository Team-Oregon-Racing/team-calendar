import { io } from "next/cache";
import { avatarUrl } from "@/lib/avatar";
import { createClient } from "@/lib/supabase/server";

/** What members can see about each other. */
export type MemberProfile = {
  name: string;
  photo: string | null;
  admin: boolean;
  wtfnb: boolean;
  slackUrl: string | null;
  isMe: boolean;
};

/** A member's profile, or null if there's no such member (or they've left). */
export async function getMember(id: string): Promise<MemberProfile | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const { data, error } = await supabase
    .from("members")
    .select("full_name, avatar_path, role, wtfnb, slack_url")
    .eq("id", id)
    .is("removed_at", null)
    .maybeSingle<{
      full_name: string;
      avatar_path: string | null;
      role: string;
      wtfnb: boolean;
      slack_url: string | null;
    }>();
  if (error) throw new Error(`Could not load the member: ${error.message}`);
  if (!data) return null;
  return {
    name: data.full_name || "Member",
    photo: avatarUrl(data.avatar_path),
    admin: data.role === "admin",
    wtfnb: data.wtfnb,
    slackUrl: data.slack_url,
    isMe: id.toLowerCase() === auth?.claims?.sub,
  };
}
