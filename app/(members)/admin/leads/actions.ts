"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type LeadChange = {
  groupId: string;
  role: "lead" | "sweep";
  /** Who had the spot when the drawer opened, or "" for no one. */
  from: string;
  /** Who gets it, or "" for no one. */
  to: string;
};

export type LeadState = { status: "saved" } | { status: "error"; message: string };

const isId = (v: unknown) => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

/**
 * Changes only the leads and sweeps of an event. The database allows admins
 * only, and signs up whoever is assigned (see the rsvps migration).
 */
export async function saveLeads(changes: LeadChange[]): Promise<LeadState> {
  const valid = changes.every(
    (c) => isId(c.groupId) && ["lead", "sweep"].includes(c.role) && [c.from, c.to].every((v) => v === "" || isId(v)),
  );
  if (!valid) return { status: "error", message: "Something went wrong. Reload the page and try again." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return { status: "error", message: "You've been signed out. Sign in again, then try once more." };

  // All of them or none, so two people can swap spots.
  const { error } = await supabase.rpc("save_leads", {
    changes: changes.map((c) => ({ group_id: c.groupId, role: c.role, was: c.from || null, now: c.to || null })),
  });
  if (error) {
    if (error.code === "P0001") return { status: "error", message: error.message };
    console.error("Saving leads and sweeps failed", error.code, error.message);
    return { status: "error", message: "Something went wrong saving. Try again in a minute." };
  }
  refresh();
  return { status: "saved" };
}
