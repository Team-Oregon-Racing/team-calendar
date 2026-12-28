import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { getOpenSpots } from "@/lib/admin-events";
import { audienceLabels, type Audience } from "@/lib/event-types";
import { addDays, clockTime, dayKey, eventEnd, formatShortDate, formatShortDay, formatTimeRange, startOfDay } from "@/lib/format";
import { repeatsText, weekdayOf } from "@/lib/recurrence";
import { siteOrigin } from "@/lib/site";

/**
 * Posts to the club's Slack. The address to post to is a secret, kept in
 * SLACK_WEBHOOK_URL: whoever has it can post to that channel. Without it nothing
 * is posted, and on a laptop the post is printed in the terminal instead.
 *
 * A problem with Slack never gets in the way of saving an event.
 */

const isLaptop = () => process.env.NODE_ENV === "development";
const isLiveSite = () => process.env.VERCEL_ENV === "production";

/** Whether posts go anywhere. */
export const slackIsOn = () => Boolean(process.env.SLACK_WEBHOOK_URL) || isLaptop();

type ForWhom = { audience: Audience | null; wtfnb_only: boolean };

/**
 * Staging posts everything to the board's test channel. The live site leaves
 * out Admins only and WTFNB+ only events until they have a channel of their own.
 */
const mayPost = (e: ForWhom) => !isLiveSite() || (e.audience !== "admins" && !e.wtfnb_only);

/** Who can come, or nothing for a race: those are open to anyone who registers. */
function whoFor(e: ForWhom) {
  return [e.audience && audienceLabels[e.audience], e.wtfnb_only && "WTFNB+ only"].filter(Boolean).join(", ");
}

export type SlackEvent = ForWhom & {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  times_tbd: boolean;
  location_name: string | null;
  address: string | null;
  virtual_platform: string | null;
  canceled_at: string | null;
  camp_id: string | null;
  series: { rrule: string | null } | null;
};

const FIELDS =
  "id, title, audience, wtfnb_only, starts_at, ends_at, times_tbd, location_name, address, virtual_platform, canceled_at, camp_id, series:event_series (rrule)";

/** An event as it is now, or null. Read it before a change to tell what's different after. */
export async function eventForSlack(supabase: SupabaseClient, id: string): Promise<SlackEvent | null> {
  if (!slackIsOn()) return null;
  const { data, error } = await supabase.from("events").select(FIELDS).eq("id", id).maybeSingle<SlackEvent>();
  if (error) console.error("Reading an event for Slack failed", error.code, error.message);
  return data;
}

/** A new event. `dates` is how many were added at once, for a recurring one. */
export async function announceNew(event: SlackEvent | null, dates: number) {
  // A camp's own post covers its schedule.
  if (!event || event.camp_id || isOver(event)) return;
  const repeats = dates > 1 && [repeatsText(event.series?.rrule ?? null), `${dates} dates`].filter(Boolean).join(", ");
  await announce(event, (origin) => [
    `*New:* ${link(origin, event)}`,
    [when(event), where(event)].filter(Boolean).join(" · "),
    [repeats, whoFor(event)].filter(Boolean).join(" · "),
  ]);
}

/** A new time or place. Other edits aren't worth a post. `later` is how many later dates changed too. */
export async function announceChange(before: SlackEvent | null, now: SlackEvent | null, later: number) {
  if (!before || !now || now.canceled_at || isOver(now)) return;
  const changes = [
    when(before) !== when(now) && `${when(now)} (was ${when(before)})`,
    where(before) !== where(now) && `${where(now) || "No place yet"} (was ${where(before) || "not set"})`,
  ].filter((line) => line !== false);
  if (changes.length === 0) return;
  await announce(now, (origin) => [
    `*Changed:* ${link(origin, now)}`,
    ...changes,
    [later > 0 && `Also changes ${later === 1 ? "1 later date" : `${later} later dates`}`, whoFor(now)].filter(Boolean).join(" · "),
  ]);
}

/** Canceled, back on, or deleted. `dates` is how many dates it covers. */
export async function announceStatus(event: SlackEvent | null, status: "canceled" | "restored" | "deleted", dates: number) {
  if (!event || isOver(event)) return;
  // Already how it should be, or already announced as canceled.
  if (Boolean(event.canceled_at) !== (status === "restored")) return;
  const label = { canceled: "Canceled", restored: "Back on", deleted: "Removed from the calendar" }[status];
  await announce(event, (origin) => [
    `*${label}:* ${status === "deleted" ? escape(event.title) : link(origin, event)}`,
    [when(event), dates > 1 && `and ${dates - 1 === 1 ? "1 later date" : `${dates - 1} later dates`}`].filter(Boolean).join(" "),
    whoFor(event),
  ]);
}

/** Posts once the page has answered, so nobody waits for Slack. */
async function announce(event: ForWhom, lines: (origin: string) => string[]) {
  if (!slackIsOn() || !mayPost(event)) return;
  const text = lines(await siteOrigin()).filter(Boolean).join("\n");
  after(() => post(text));
}

/**
 * What's on in the next seven days, and what still needs a lead or sweep. Weeks start
 * on Monday, so on a Sunday it's the week ahead, Monday to Sunday.
 * Posted on Sundays at 5 AM by a scheduled job, or from the Admin page.
 */
export async function postRoundup(supabase: SupabaseClient, origin: string): Promise<boolean> {
  const today = dayKey(new Date());
  const first = weekdayOf(today) === 0 ? addDays(today, 1) : today;
  const { data, error } = await supabase
    .from("events")
    .select(FIELDS)
    .is("canceled_at", null)
    .is("camp_id", null)
    // Washington's races are only for members who switch them on.
    .neq("source", "wsba")
    .gte("starts_at", startOfDay(first).toISOString())
    .lt("starts_at", startOfDay(addDays(first, 7)).toISOString())
    .order("starts_at")
    .returns<SlackEvent[]>();
  if (error) {
    console.error("Reading events for the roundup failed", error.code, error.message);
    return false;
  }
  const events = data.filter(mayPost);
  const twoWeeks = startOfDay(addDays(first, 14));
  const spots = (await getOpenSpots(supabase)).filter(
    (s) => s.startsAt < twoWeeks && mayPost({ audience: s.audience, wtfnb_only: s.wtfnbOnly }),
  );

  const lines = [`*On the calendar ${formatShortDay(first)} – ${formatShortDay(addDays(first, 6))}*`];
  if (events.length === 0) lines.push("Nothing yet.");
  for (const e of events) {
    lines.push(`• ${[link(origin, e), when(e), where(e, false), whoFor(e)].filter(Boolean).join(" · ")}`);
  }
  if (spots.length > 0) {
    lines.push("", "*Can you lead or sweep?*");
    // One line per event, soonest first.
    for (const id of new Set(spots.map((s) => s.eventId))) {
      const own = spots.filter((s) => s.eventId === id);
      const needs = own.map((s) => `a ${s.role}${s.group ? ` for ${escape(s.group)}` : ""}`).join(", ");
      lines.push(`• ${link(origin, { id, title: own[0].title })} · ${formatShortDate(own[0].startsAt)} · needs ${needs}`);
    }
  }
  return post(lines.join("\n"));
}

/** Sundays from 5 to 6 AM in Portland. Vercel starts the job some time within the hour. */
export const isRoundupTime = (now: Date) => weekdayOf(dayKey(now)) === 0 && clockTime(now).startsWith("05:");

async function post(text: string): Promise<boolean> {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url) {
    if (isLaptop()) console.log(`Slack isn't set up here. This would be posted:\n${text}`);
    return isLaptop();
  }
  // Only ever Slack, whatever ends up in the setting. The address itself is never logged.
  if (!url.startsWith("https://hooks.slack.com/")) {
    console.error("SLACK_WEBHOOK_URL isn't a Slack address, so nothing was posted.");
    return false;
  }
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, unfurl_links: false, unfurl_media: false }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return true;
    console.error("Slack refused a post", response.status, (await response.text()).slice(0, 100));
  } catch (e) {
    console.error("Slack didn't answer", e instanceof Error ? e.name : "");
  }
  return false;
}

const isOver = (e: SlackEvent) => eventEnd(new Date(e.starts_at), e.ends_at ? new Date(e.ends_at) : null).getTime() < Date.now();

function when(e: SlackEvent) {
  const start = new Date(e.starts_at);
  const end = e.ends_at ? new Date(e.ends_at) : null;
  const severalDays = end && dayKey(end) !== dayKey(start);
  const day = severalDays ? `${formatShortDate(start)} – ${formatShortDate(end)}` : formatShortDate(start);
  return `${day}, ${formatTimeRange(start, end, e.times_tbd)}`;
}

function where(e: SlackEvent, withAddress = true) {
  if (e.virtual_platform) return `Virtual, ${escape(e.virtual_platform)}`;
  return escape([e.location_name, withAddress && e.address].filter(Boolean).join(", "));
}

const link = (origin: string, e: { id: string; title: string }) => `<${origin}/events/${e.id}|${escape(e.title)}>`;

/** Slack reads these three as its own code, such as a mention of the whole channel. */
const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
