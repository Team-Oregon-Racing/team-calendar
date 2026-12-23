import { io } from "next/cache";
import { avatarUrl } from "@/lib/avatar";
import type { Units } from "@/lib/format";
import { siteOrigin } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export type MyProfile = {
  name: string;
  email: string;
  role: "admin" | "member";
  units: Units;
  wtfnb: boolean;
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

  const [member, secret, origin] = await Promise.all([
    supabase
      .from("members")
      .select("full_name, role, units, wtfnb, avatar_path")
      .eq("id", me)
      .single<{
        full_name: string;
        role: MyProfile["role"];
        units: Units;
        wtfnb: boolean;
        avatar_path: string | null;
      }>(),
    // Row-level security lets each member read only their own token.
    supabase.from("member_secrets").select("ical_token").eq("member_id", me).single<{ ical_token: string }>(),
    siteOrigin(),
  ]);
  if (member.error) throw new Error(`Could not load your details: ${member.error.message}`);
  if (secret.error) throw new Error(`Could not load your calendar link: ${secret.error.message}`);

  const base = `${origin}/ical/${secret.data.ical_token}`;
  return {
    name: member.data.full_name,
    email: typeof auth.claims.email === "string" ? auth.claims.email : "",
    role: member.data.role,
    units: member.data.units,
    wtfnb: member.data.wtfnb,
    photo: avatarUrl(member.data.avatar_path),
    feeds: { all: `${base}/all.ics`, mine: `${base}/mine.ics` },
  };
}
