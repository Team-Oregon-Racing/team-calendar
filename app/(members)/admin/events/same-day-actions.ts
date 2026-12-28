"use server";

import { getBusyDays, type BusyDay } from "@/lib/same-day";

/** What's already on the calendar on these days. Empty for anyone but admins. */
export async function checkDays(days: string[], self: { id: string; campId: string }): Promise<BusyDay[]> {
  if (!Array.isArray(days) || !days.every((d) => typeof d === "string")) return [];
  return getBusyDays(days, { id: String(self?.id ?? ""), campId: String(self?.campId ?? "") });
}
