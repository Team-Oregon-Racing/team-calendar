import type { EventForm } from "@/lib/event-form";

/** A new event that's only partly filled in, and how far the form had opened. */
export type EventDraft = {
  form: EventForm;
  kindChosen: boolean;
  step: number;
  extras: string[];
  inCamp: boolean;
  nameDistance: boolean;
};

/** After this it's more of a surprise than a help. */
const KEEP_MS = 60 * 60 * 1000;
const storageKey = (page: string) => `event-draft ${page}`;

// Kept in this browser tab only, and gone when it closes. Without storage, such
// as in some private windows, the form works as usual but has no draft.

export function saveDraft(page: string, draft: EventDraft) {
  try {
    sessionStorage.setItem(storageKey(page), JSON.stringify({ at: Date.now(), draft }));
  } catch {}
}

export function readDraft(page: string): EventDraft | null {
  try {
    const { at, draft } = JSON.parse(sessionStorage.getItem(storageKey(page)) ?? "null") ?? {};
    return draft && Date.now() - at < KEEP_MS ? draft : null;
  } catch {
    return null;
  }
}

export function clearDraft(page: string) {
  try {
    sessionStorage.removeItem(storageKey(page));
  } catch {}
}
