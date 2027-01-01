import { io } from "next/cache";
import type { EventType } from "@/lib/event-types";
import type { LeadRole } from "@/lib/offers";
import { createClient } from "@/lib/supabase/server";

/** Someone else made the member lead or sweep an event, or several dates of a recurring one. */
export type LeadNotice = {
  /** One for each date. */
  ids: string[];
  role: LeadRole;
  /** The first of the dates. */
  eventId: string;
  title: string;
  type: EventType;
  startsAt: string;
};

/** A suggestion of theirs was answered. */
export type AnswerNotice = { id: string; title: string; approved: boolean; reply: string; eventId: string | null };

/** An event they're part of was canceled, or several dates of a recurring one. */
export type CanceledNotice = { /** One for each date. */ eventIds: string[]; title: string; startsAt: string };

/** What the member still has to read, shown at the top of every page until they dismiss it. */
export type Notices = { canceled: CanceledNotice[]; leads: LeadNotice[]; answers: AnswerNotice[] };

type LeadRow = { id: string; role: LeadRole; event_id: string; series_id: string | null; title: string; type: EventType; starts_at: string };
type CanceledRow = { event_id: string; series_id: string | null; title: string; starts_at: string };
type AnswerRow = { id: string; status: "approved" | "declined"; reply: string; event_id: string | null; title: string };

/** It's on every page, so if something here fails there's just no message. */
export async function getNotices(): Promise<Notices> {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  if (!me) return { canceled: [], leads: [], answers: [] };
  const [canceled, leads, answers] = await Promise.all([
    supabase.rpc("my_canceled_notices").returns<CanceledRow[]>(),
    supabase.rpc("my_lead_notices").returns<LeadRow[]>(),
    supabase
      .from("event_suggestions")
      .select("id, status, reply, event_id, title:form->>title")
      .eq("member_id", me)
      .neq("status", "waiting")
      .is("answer_seen_at", null)
      // Not about what they answered themselves.
      .or(`decided_by.is.null,decided_by.neq.${me}`)
      .order("decided_at")
      .returns<AnswerRow[]>(),
  ]);
  if (canceled.error) console.error("Could not check for cancellations", canceled.error.code, canceled.error.message);
  if (leads.error) console.error("Could not check for lead messages", leads.error.code, leads.error.message);
  if (answers.error) console.error("Could not check for answers", answers.error.code, answers.error.message);

  // Dates of the same recurring event are told about together.
  const groups = new Map<string, LeadNotice>();
  for (const r of (leads.data ?? []) as LeadRow[]) {
    const key = `${r.role} ${r.series_id ?? r.event_id}`;
    const group = groups.get(key);
    if (group) group.ids.push(r.id);
    else groups.set(key, { ids: [r.id], role: r.role, eventId: r.event_id, title: r.title, type: r.type, startsAt: r.starts_at });
  }
  const off = new Map<string, CanceledNotice>();
  for (const r of (canceled.data ?? []) as CanceledRow[]) {
    const key = r.series_id ?? r.event_id;
    const group = off.get(key);
    if (group) group.eventIds.push(r.event_id);
    else off.set(key, { eventIds: [r.event_id], title: r.title, startsAt: r.starts_at });
  }
  return {
    canceled: [...off.values()],
    leads: [...groups.values()],
    answers: (answers.data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      approved: r.status === "approved",
      reply: r.reply,
      eventId: r.event_id,
    })),
  };
}
