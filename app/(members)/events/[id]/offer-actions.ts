"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type OfferState = { status: "saved" } | { status: "error"; message: string };

/** Offers to lead or sweep. The database checks the rules; its messages are written for members. */
export async function offerToLead(groupId: string, role: string, note: string): Promise<OfferState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("offer_to_lead", {
    pace_group: groupId,
    as_role: role,
    message: note.trim().slice(0, 500),
  });
  if (error) return failed(error);
  refresh();
  return { status: "saved" };
}

/** Takes back an offer that's still waiting. */
export async function withdrawOffer(id: string): Promise<OfferState> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("lead_offers").delete().eq("id", id).select("id");
  if (error) return failed(error);
  refresh();
  if (!data.length) return { status: "error", message: "An admin has already answered this offer." };
  return { status: "saved" };
}

/** An admin's answer. Saying yes assigns the member and signs them up as going. */
export async function answerOffer(id: string, accept: boolean, message = ""): Promise<OfferState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_answer_offer", {
    offer: id,
    accept,
    message: message.trim().slice(0, 500),
  });
  if (error) return failed(error);
  refresh();
  return { status: "saved" };
}

function failed(error: { code?: string; message: string }): OfferState {
  if (error.code === "P0001") return { status: "error", message: error.message };
  console.error("Offer to lead failed", error.code, error.message);
  return { status: "error", message: "Something went wrong. Try again in a minute." };
}
