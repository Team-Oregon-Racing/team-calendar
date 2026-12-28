"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Button, ButtonLink } from "@/components/ui";
import { formatShortDay } from "@/lib/format";

/** Adds an event to a day of the calendar. For a day that's over, it checks that's what the admin meant. */
export function AddToDay({ day, todayKey }: { day: string; todayKey: string }) {
  const [asking, setAsking] = useState(false);
  const href = `/admin/events/new?from=${day}`;

  if (day >= todayKey) {
    return (
      <ButtonLink as={Link} href={href} variant="secondary">
        Add event
      </ButtonLink>
    );
  }
  if (!asking) {
    return (
      <Button variant="secondary" onClick={() => setAsking(true)}>
        Add event
      </Button>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <Alert tone="warning" title="This date is in the past">
        {formatShortDay(day)} is already over. Do you still want to add an event to it?
      </Alert>
      <div className="flex flex-wrap gap-3">
        <ButtonLink as={Link} href={href}>
          Yes, add event
        </ButtonLink>
        <Button variant="secondary" tone="neutral" onClick={() => setAsking(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
