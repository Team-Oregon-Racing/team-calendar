"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setAttendance } from "@/app/(members)/events/[id]/after-actions";
import { Alert, Button } from "@/components/ui";
import { formatShortDate } from "@/lib/format";

/**
 * On a past event's card: whether the member was there, answered right from the list.
 * Yes is saved straight away, then leads to the form about how it went, as on the
 * event's own page. The buttons sit above the link that covers the card.
 */
export function DidYouMakeIt({ eventId, title, reportHref, added, closesAt }: { eventId: string; title: string; reportHref: string; /** By an admin. */ added: boolean; closesAt: Date }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function answer(attended: boolean) {
    setError(null);
    start(async () => {
      const result = await setAttendance(eventId, attended);
      if (result.status === "error") return setError(result.message);
      if (attended) router.push(reportHref);
    });
  }

  return (
    <div role="group" aria-label={title} className="flex flex-col gap-3 border-t border-stroke-weak pt-4">
      <p className="font-semibold text-strong">{added ? "An admin added you. Were you there?" : "Did you make it?"}</p>
      <div className="relative z-10 flex flex-wrap items-center gap-4 self-start">
        <Button size="sm" disabled={busy} onClick={() => answer(true)}>
          Yes, I was there
        </Button>
        <Button variant="secondary" size="sm" disabled={busy} onClick={() => answer(false)}>
          I couldn&apos;t make it
        </Button>
      </div>
      <p className="text-tiny text-weak">Confirm by {formatShortDate(closesAt)} for it to count toward your badges.</p>
      {error && <Alert tone="error" title={error} />}
    </div>
  );
}
