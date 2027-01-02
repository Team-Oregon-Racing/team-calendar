"use client";

import { useEffect, useState } from "react";
import { CheckIcon, ShareIcon } from "@/components/ui";

/** Beside an event's title. */
export function ShareEvent({ id, title }: { id: string; title: string }) {
  const [said, setSaid] = useState<string | null>(null);

  // What it says goes by itself.
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), 3000);
    return () => clearTimeout(timer);
  }, [said]);

  /** The device's own share sheet where there is one, for a text message, mail and so on. Otherwise it copies the link. */
  async function share() {
    // Without where this member came from, which is only for their own way back.
    const url = `${window.location.origin}/events/${id}`;
    if (navigator.share) {
      try {
        return await navigator.share({ title, url });
      } catch (e) {
        // They closed the share sheet.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setSaid("Link copied");
    } catch {
      setSaid("Couldn't copy the link");
    }
  }

  return (
    // The icon lines up with the right edge of the cards below.
    <div className="relative -mr-2 shrink-0">
      <button
        type="button"
        aria-label="Share event"
        title="Share event"
        onClick={share}
        className="state-layer grid size-10 cursor-pointer place-items-center rounded-sm text-strong"
      >
        {said === "Link copied" ? <CheckIcon className="size-6" /> : <ShareIcon className="size-6" />}
      </button>
      <span role="status" className="absolute top-full right-2 z-10 w-max">
        {said && (
          <span className="mt-1 block rounded-sm bg-inverse px-3 py-2 text-tiny text-on-inverse shadow-overlay">{said}</span>
        )}
      </span>
    </div>
  );
}
