import { io } from "next/cache";
import { avatarUrl } from "@/lib/avatar";
import type { Units } from "@/lib/format";
import { getWtfnbIds } from "@/lib/members";
import { siteOrigin } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export type MyProfile = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "member";
  units: Units;
  wtfnb: boolean;
  /** Whether other members see it on their profile. */
  wtfnbShown: boolean;
  /** Link to their Slack profile, or "". */
  slackUrl: string;
  /** Address of their photo, or null for initials. */
  photo: string | null;
  /** Private calendar-feed addresses. Anyone with one can read the feed. */
  feeds: { all: string; mine: string };
};

/** The signed-in member's own details and private calendar links. */
export async function getMyProfile(): Promise<MyProfile> {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) throw new Error("Not signed in.");

  const [member, secret, origin, wtfnb] = await Promise.all([
    supabase
      .from("members")
      .select("id, full_name, role, units, wtfnb_shown, avatar_path, slack_url")
      .eq("id", me)
      .single<{
        id: string;
        full_name: string;
        role: MyProfile["role"];
        units: Units;
        wtfnb_shown: boolean;
        avatar_path: string | null;
        slack_url: string | null;
      }>(),
    // Row-level security lets each member read only their own token.
    supabase.from("member_secrets").select("ical_token").eq("member_id", me).single<{ ical_token: string }>(),
    siteOrigin(),
    getWtfnbIds(supabase),
  ]);
  if (member.error) throw new Error(`Could not load your details: ${member.error.message}`);
  if (secret.error) throw new Error(`Could not load your calendar link: ${secret.error.message}`);

  const base = `${origin}/ical/${secret.data.ical_token}`;
  return {
    id: member.data.id,
    name: member.data.full_name,
    email: typeof auth.claims.email === "string" ? auth.claims.email : "",
    role: member.data.role,
    units: member.data.units,
    wtfnb: wtfnb.has(me),
    wtfnbShown: member.data.wtfnb_shown,
    slackUrl: member.data.slack_url ?? "",
    photo: avatarUrl(member.data.avatar_path),
    feeds: { all: `${base}/all.ics`, mine: `${base}/mine.ics` },
  };
}
