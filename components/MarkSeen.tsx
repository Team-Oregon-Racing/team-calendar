"use client";

import { useEffect } from "react";
import { markAnswersSeen, markEventOpened } from "@/lib/seen-actions";

/**
 * Notes that the member really opened something, which ends its "New". Put it on
 * the page only while there is something to note. It runs in the browser, so a
 * page fetched ahead of time doesn't count.
 */
export function MarkSeen({ event }: { event?: string }) {
  useEffect(() => {
    // Not worth an error message: it just stays "New" until next time.
    (event ? markEventOpened(event) : markAnswersSeen()).catch(() => {});
  }, [event]);
  return null;
}
