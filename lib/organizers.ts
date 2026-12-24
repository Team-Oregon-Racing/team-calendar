import { io } from "next/cache";
import { isAdmin } from "@/lib/admin-events";
import { organizerLogo, type OrganizerLogo } from "@/lib/organizer-logo";
import { createClient } from "@/lib/supabase/server";

export type Organizer = {
  id: string;
  name: string;
  /** Such as "teamoregon.cc", or "" when there isn't one. */
  website: string;
  /** Its club page on Ride with GPS, or "". */
  clubUrl: string;
  /** Team Oregon itself, which can be renamed but not deleted. */
  isTeam: boolean;
  events: number;
  logo: OrganizerLogo | null;
};

/** For the Organizers page: everyone on the list, by name. Null for anyone who isn't an admin. */
export async function getOrganizers(): Promise<Organizer[] | null> {
  await io();
  if (!(await isAdmin())) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizers")
    .select("id, name, website_domain, ridewithgps_url, is_team, logo_path, logo_dark_path, events (count)")
    .order("name")
    .returns<{ id: string; name: string; website_domain: string | null; ridewithgps_url: string | null; is_team: boolean; logo_path: string | null; logo_dark_path: string | null; events: { count: number }[] }[]>();
  if (error) throw new Error(`Could not load the organizers: ${error.message}`);
  return (data ?? []).map((o) => ({
    id: o.id,
    name: o.name,
    website: o.website_domain ?? "",
    clubUrl: o.ridewithgps_url ?? "",
    isTeam: o.is_team,
    events: o.events[0]?.count ?? 0,
    logo: organizerLogo(o),
  }));
}
