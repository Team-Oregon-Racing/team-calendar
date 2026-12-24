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

  let saved = 0;
  // Shows what did get saved before something went wrong.
  const failed = (message: string): LeadState => {
    if (saved > 0) refresh();
    return { status: "error", message };
  };
  for (const { groupId, role, from, to } of changes) {
    const column = role === "lead" ? "lead_id" : "sweep_id";
    const update = supabase.from("pace_groups").update({ [column]: to || null }).eq("id", groupId);
    // Only if the spot is still as this admin saw it, so two admins don't undo each other.
    const { data, error } = await (from ? update.eq(column, from) : update.is(column, null)).select("lead_id, sweep_id");
    if (error) {
      if (error.code === "P0001") return failed(error.message);
      console.error("Saving a lead or sweep failed", error.code, error.message);
      return failed("Something went wrong saving. Try again in a minute.");
    }
    if (!data.length) {
      return failed("Someone changed this in the meantime. Reload the page to see who's assigned now.");
    }
    // The database leaves out leads and sweeps on other clubs' rides.
    if (to && data[0][column] !== to) {
      return failed("Only rides and runs organized by Team Oregon can have a lead and sweep.");
    }
    saved += 1;
  }
  refresh();
  return { status: "saved" };
}
