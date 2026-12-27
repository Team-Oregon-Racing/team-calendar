"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveEvent, type SaveState } from "@/app/(members)/admin/events/actions";
import { declineSuggestion } from "@/app/(members)/admin/suggestions/actions";
import { Alert, Button, ButtonLink, Card, TextArea } from "@/components/ui";
import type { EventForm } from "@/lib/event-form";

const idle: SaveState = { status: "idle" };

/** Adds a suggestion to the calendar as it is, opens it for editing, or turns it down. */
export function DecideSuggestion({
  id,
  name,
  form,
  missing,
}: {
  id: string;
  /** Who suggested it. */
  name: string;
  form: EventForm;
  /** Why it can't be added yet, or null when it's ready. */
  missing: string | null;
}) {
  const [added, add, adding] = useActionState(saveEvent, idle);
  const [declined, decline, declining] = useActionState(declineSuggestion.bind(null, id), idle);
  const [saying, setSaying] = useState(false);
  const [message, setMessage] = useState("");

  if (saying) {
    return (
      <Card>
        <form action={decline} className="flex flex-col gap-6">
          <TextArea
            label={`Message to ${name}`}
            optional
            hint="They see it with their suggestion."
            name="message"
            rows={3}
            maxLength={2000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          {declined.status === "error" && <Alert tone="error" title={declined.message} />}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" tone="destructive" disabled={declining}>
              Decline suggestion
            </Button>
            <Button variant="secondary" tone="neutral" onClick={() => setSaying(false)}>
              Go back
            </Button>
          </div>
        </form>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {missing && (
        <Alert tone="warning" title="Not ready to add yet">
          {missing}
        </Alert>
      )}
      {added.status === "error" && <Alert tone="error" title={added.message} />}
      <div className="flex flex-wrap items-center gap-3">
        {!missing && (
          <form action={add}>
            <input type="hidden" name="form" value={JSON.stringify(form)} />
            <input type="hidden" name="suggestion" value={id} />
            <Button type="submit" disabled={adding}>
              {adding ? "Adding…" : "Add to calendar"}
            </Button>
          </form>
        )}
        <ButtonLink as={Link} href={`/admin/suggestions/${id}?edit=1`} variant={missing ? "primary" : "secondary"}>
          Edit/Add more details
        </ButtonLink>
        <Button variant="tertiary" tone="destructive" onClick={() => setSaying(true)}>
          Decline…
        </Button>
      </div>
    </div>
  );
}
