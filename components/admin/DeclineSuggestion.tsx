"use client";

import { useActionState, useState } from "react";
import type { SaveState } from "@/app/(members)/admin/events/actions";
import { declineSuggestion } from "@/app/(members)/admin/suggestions/actions";
import { Alert, Button, Card, Heading, TextArea } from "@/components/ui";

const idle: SaveState = { status: "idle" };

/** Turns a suggestion down, with a message the member sees. */
export function DeclineSuggestion({ id, name }: { id: string; name: string }) {
  const [state, decline, busy] = useActionState(declineSuggestion.bind(null, id), idle);
  const [message, setMessage] = useState("");
  return (
    <section className="flex flex-col gap-4">
      <Heading level={2} size={3}>
        Not adding it?
      </Heading>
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
          {state.status === "error" && <Alert tone="error" title={state.message} />}
          <div>
            <Button type="submit" variant="secondary" tone="destructive" disabled={busy}>
              Decline suggestion
            </Button>
          </div>
        </form>
      </Card>
    </section>
  );
}
