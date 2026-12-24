import { io } from "next/cache";
import { cleanForm, type EventForm } from "@/lib/event-form";
import { createClient } from "@/lib/supabase/server";

export type SuggestionStatus = "waiting" | "approved" | "declined";

export type Suggestion = {
  id: string;
  form: EventForm;
  note: string;
  status: SuggestionStatus;
  /** What the admin wrote when declining. */
  reply: string;
  /** The event it became, unless that was deleted since. */
  eventId: string | null;
  /** Who suggested it. */
  by: string;
  mine: boolean;
  createdAt: Date;
};

type Row = {
  id: string;
  form: unknown;
  note: string;
  status: SuggestionStatus;
  reply: string;
  event_id: string | null;
  member_id: string;
  created_at: string;
  member: { full_name: string } | null;
};

const COLUMNS =
  "id, form, note, status, reply, event_id, member_id, created_at, member:members!event_suggestions_member_id_fkey (full_name)";

// Row-level security decides what comes back: members get their own, admins get all.
async function load() {
  await io();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = auth?.claims?.sub;
  const toSuggestion = (r: Row): Suggestion => ({
    id: r.id,
    form: cleanForm(r.form),
    note: r.note,
    status: r.status,
    reply: r.reply,
    eventId: r.event_id,
    by: r.member?.full_name || "A member",
    mine: r.member_id === me,
    createdAt: new Date(r.created_at),
  });
  return { supabase, me, toSuggestion };
}

/** The signed-in member's own suggestions, newest first. */
export async function getMySuggestions(): Promise<Suggestion[]> {
  const { supabase, me, toSuggestion } = await load();
  if (!me) return [];
  const { data, error } = await supabase
    .from("event_suggestions")
    .select(COLUMNS)
    .eq("member_id", me)
    .order("created_at", { ascending: false })
    .limit(30)
    .returns<Row[]>();
  if (error) throw new Error(`Could not load your suggestions: ${error.message}`);
  return data.map(toSuggestion);
}

/** For admins: everything waiting, oldest first, and the latest decisions. */
export async function getAllSuggestions(): Promise<{ waiting: Suggestion[]; decided: Suggestion[] }> {
  const { supabase, toSuggestion } = await load();
  const [waiting, decided] = await Promise.all([
    supabase.from("event_suggestions").select(COLUMNS).eq("status", "waiting").order("created_at").returns<Row[]>(),
    supabase
      .from("event_suggestions")
      .select(COLUMNS)
      .neq("status", "waiting")
      .order("decided_at", { ascending: false })
      .limit(10)
      .returns<Row[]>(),
  ]);
  if (waiting.error || decided.error) {
    throw new Error(`Could not load suggestions: ${(waiting.error ?? decided.error)!.message}`);
  }
  return { waiting: waiting.data.map(toSuggestion), decided: decided.data.map(toSuggestion) };
}

/** One suggestion, or null when it doesn't exist or isn't the visitor's to see. */
export async function getSuggestion(id: string): Promise<Suggestion | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { supabase, toSuggestion } = await load();
  const { data, error } = await supabase.from("event_suggestions").select(COLUMNS).eq("id", id).maybeSingle<Row>();
  if (error) throw new Error(`Could not load the suggestion: ${error.message}`);
  return data && toSuggestion(data);
}

/** For the Admin page: how many suggestions are waiting. */
export async function countWaiting(): Promise<number> {
  await io();
  const supabase = await createClient();
  const { count } = await supabase
    .from("event_suggestions")
    .select("id", { count: "exact", head: true })
    .eq("status", "waiting");
  return count ?? 0;
}
