// Replying to several dates of a series at once: which dates there are, and how
// a reply to one date carries over to another. Server only.

import { dayKey, eventEnd, formatShortDay } from "@/lib/format";
import type { Response } from "@/lib/event-types";
import type { Overlap } from "@/lib/overlaps";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

export type Answer = "yes" | "maybe" | "no";

/** Another coming date of the series, with what the member said about it. */
export type SeriesDate = {
  id: string;
  startsAt: Date;
  /** "Tue, Jan 12" */
  day: string;
  answer: Answer | null;
  roles: ("lead" | "sweep")[];
  overlaps: Overlap[];
};

const ANSWERS: Record<Response, Answer> = { going: "yes", registered: "yes", maybe: "maybe", considering: "maybe", not_going: "no" };

export type DateRow = {
  id: string;
  starts_at: string;
  ends_at: string | null;
  wtfnb_only: boolean;
  event_options: { id: string; name: string }[];
  pace_groups: { id: string; option_id: string | null; name: string; whole_ride: boolean; lead_id: string | null; sweep_id: string | null }[];
  /** Only the member's own. */
  rsvps: { response: Response; option_id: string | null; pace_group_id: string | null }[];
};

/** The dates of a series that are still to come and still on, other than one of them. */
export async function getComingDates(supabase: Client, me: string, seriesId: string, except: string): Promise<DateRow[]> {
  const { data, error } = await supabase
    .from("events")
    .select(
      `id, starts_at, ends_at, wtfnb_only, event_options (id, name),
       pace_groups (id, option_id, name, whole_ride, lead_id, sweep_id), rsvps (response, option_id, pace_group_id)`,
    )
    .eq("series_id", seriesId)
    .neq("id", except)
    .is("canceled_at", null)
    .eq("rsvps.member_id", me)
    // A day's leeway, for one that's on right now.
    .gte("starts_at", new Date(Date.now() - 86_400_000).toISOString())
    .order("starts_at")
    .returns<DateRow[]>();
  if (error) {
    console.error("Could not look for the other dates", error.code, error.message);
    return [];
  }
  return (data ?? []).filter((e) => eventEnd(new Date(e.starts_at), e.ends_at ? new Date(e.ends_at) : null).getTime() > Date.now());
}

export function toSeriesDate(e: DateRow, me: string, overlaps: Overlap[]): SeriesDate {
  return {
    id: e.id,
    startsAt: new Date(e.starts_at),
    day: formatShortDay(dayKey(new Date(e.starts_at))),
    answer: e.rsvps[0] ? ANSWERS[e.rsvps[0].response] : null,
    roles: [
      ...(e.pace_groups.some((g) => g.lead_id === me) ? (["lead"] as const) : []),
      ...(e.pace_groups.some((g) => g.sweep_id === me) ? (["sweep"] as const) : []),
    ],
    overlaps,
  };
}

/**
 * The same distance and pace group on another date, found by name as each date
 * has its own. Whoever leads or sweeps there keeps what they had.
 */
export function carryOver(
  to: DateRow,
  me: string,
  picked: { option: string | null; group: string | null },
): { option_id: string | null; pace_group_id: string | null } {
  const mine = to.rsvps[0];
  if (mine && to.pace_groups.some((g) => g.lead_id === me || g.sweep_id === me)) {
    return { option_id: mine.option_id, pace_group_id: mine.pace_group_id };
  }
  // As in the reply itself, a distance that's the only one goes without saying.
  const option = to.event_options.length === 1 ? to.event_options[0] : to.event_options.find((o) => o.name === picked.option);
  const groups = to.pace_groups.filter((g) => !g.whole_ride);
  const inOption = option ? groups.filter((g) => g.option_id === option.id) : to.event_options.length === 0 ? groups : [];
  // The only pace group goes without saying too.
  const group =
    inOption.length === 1
      ? inOption[0]
      : picked.group === null
        ? undefined
        : [...inOption, ...groups.filter((g) => g.option_id === null)].find((g) => g.name === picked.group);
  return { option_id: option?.id ?? null, pace_group_id: group?.id ?? null };
}
