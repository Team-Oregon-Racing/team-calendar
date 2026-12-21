import { io } from "next/cache";
import { headers } from "next/headers";
import type { Units } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export type MyProfile = {
  name: string;
  email: string;
  role: "admin" | "member";
  units: Units;
  wtfnb: boolean;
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
      .select("full_name, role, units, wtfnb")
      .eq("id", me)
      .single<{ full_name: string; role: MyProfile["role"]; units: Units; wtfnb: boolean }>(),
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
    feeds: { all: `${base}/all.ics`, mine: `${base}/mine.ics` },
  };
}

/** This site's address as the visitor reached it, such as https://team-oregon-staging.vercel.app. */
async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
