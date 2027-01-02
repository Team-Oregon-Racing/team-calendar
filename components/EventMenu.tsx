"use client";

import { useState } from "react";
import { CheckIcon, ErrorIcon, Menu, ShareIcon } from "@/components/ui";

const looks = {
  idle: { label: "Share event", icon: <ShareIcon /> },
  copied: { label: "Link copied", icon: <CheckIcon /> },
  blocked: { label: "Couldn't copy the link", icon: <ErrorIcon /> },
};

/** Extra actions beside an event's title. */
export function EventMenu({ id, title }: { id: string; title: string }) {
  const [state, setState] = useState<keyof typeof looks>("idle");

  /** The device's own share sheet where there is one, for a text message, mail and so on. Otherwise it copies the link. */
  async function share(close: () => void) {
    // Without where this member came from, which is only for their own way back.
    const url = `${window.location.origin}/events/${id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return close();
      } catch (e) {
        // They closed the share sheet.
        if (e instanceof DOMException && e.name === "AbortError") return close();
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("blocked");
    }
  }

  return (
    <>
      <Menu label="More options" items={[{ ...looks[state], onSelect: share }]} onClose={() => setState("idle")} />
      <span role="status" className="sr-only">
        {state !== "idle" && looks[state].label}
      </span>
    </>
  );
}
