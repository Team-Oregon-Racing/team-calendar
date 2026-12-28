import type { SupabaseClient } from "@supabase/supabase-js";
import { clockTime, dayKey } from "@/lib/format";
import { weekdayOf } from "@/lib/recurrence";

/** When the weekly Slack roundup goes out, in Oregon time. */
export type RoundupTime = {
  on: boolean;
  /** 0 is Sunday. */
  day: number;
  /** 5 for 5 AM, 17 for 5 PM. */
  hour: number;
};

/** Null when it can't be read. */
export async function getRoundupTime(supabase: SupabaseClient): Promise<RoundupTime | null> {
  const { data, error } = await supabase
    .from("slack_settings")
    .select("roundup_on, roundup_day, roundup_hour")
    .maybeSingle<{ roundup_on: boolean; roundup_day: number; roundup_hour: number }>();
  if (error) console.error("Could not read the roundup's time", error.code, error.message);
  return data && { on: data.roundup_on, day: data.roundup_day, hour: data.roundup_hour };
}

/** Whether it's the chosen day and hour. Vercel starts the job some time within each hour. */
export const isRoundupTime = ({ on, day, hour }: RoundupTime, now: Date) =>
  on && weekdayOf(dayKey(now)) === day && Number(clockTime(now).slice(0, 2)) === hour;

/** Notes that today's roundup is being posted. False when it already was, since a job can be started twice. */
export async function claimRoundup(supabase: SupabaseClient, now: Date): Promise<boolean> {
  const today = dayKey(now);
  const { data, error } = await supabase
    .from("slack_settings")
    .update({ roundup_posted_on: today })
    .or(`roundup_posted_on.is.null,roundup_posted_on.neq.${today}`)
    .select("id");
  if (error) console.error("Could not note the roundup", error.code, error.message);
  return !error && data.length > 0;
}
