"use client";

import { useActionState, useState } from "react";
import { keepObraVersion, linkDuplicate, notDuplicate, type ObraState } from "@/app/(members)/admin/obra/actions";
import { HereLink } from "@/components/HereLink";
import { Alert, Button, Card, cn, TextLink } from "@/components/ui";
import type { ComparedEvent, DuplicatePair } from "@/lib/obra";

const idle: ObraState = { status: "idle" };

/** Two events that may be the same race, side by side, and the choice between them. */
export function DuplicateReview({ pair: { obra, manual } }: { pair: DuplicatePair }) {
  const [confirming, setConfirming] = useState(false);
  const [mine, keepMine, savingMine] = useActionState(() => linkDuplicate(obra.id, manual.id), idle);
  const [theirs, keepTheirs, savingTheirs] = useActionState(() => keepObraVersion(obra.id, manual.id), idle);
  const [both, keepBoth, savingBoth] = useActionState(() => notDuplicate(obra.id, manual.id), idle);
  const busy = savingMine || savingTheirs || savingBoth;
  const error = [mine, theirs, both].find((s) => s.status === "error");

  return (
    <Card size="sm" className="flex flex-col gap-5">
      <div className="grid gap-6 sm:grid-cols-2">
        <Version label="Entered by hand" event={manual} other={obra} />
        <Version label="From OBRA" event={obra} other={manual} />
      </div>

      {error && <Alert tone="error" title={error.message ?? "Something went wrong."} />}

      {confirming ? (
        <div className="flex flex-col gap-4">
          <Alert tone="warning" title={`Delete “${manual.title}”?`}>
            The event you entered is deleted for good, with its description, categories, pace groups and links. Replies
            move to the OBRA race, without the category or pace group people picked.
          </Alert>
          <form action={keepTheirs} className="flex flex-wrap gap-3">
            <Button type="submit" tone="destructive" size="sm" disabled={busy}>
              {savingTheirs ? "Working…" : "Delete mine, keep OBRA's"}
            </Button>
            <Button variant="secondary" tone="neutral" size="sm" disabled={busy} onClick={() => setConfirming(false)}>
              Go back
            </Button>
          </form>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <form action={keepMine}>
            <Button type="submit" size="sm" disabled={busy}>
              {savingMine ? "Working…" : "Keep mine"}
            </Button>
          </form>
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => setConfirming(true)}>
            Keep OBRA&apos;s…
          </Button>
          <form action={keepBoth}>
            <Button type="submit" variant="secondary" size="sm" disabled={busy}>
              {savingBoth ? "Working…" : "Keep both"}
            </Button>
          </form>
        </div>
      )}
    </Card>
  );
}

function Version({ label, event, other }: { label: string; event: ComparedEvent; other: ComparedEvent }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-1">
        <p className="text-tiny font-semibold text-weak">{label}</p>
        <TextLink as={HereLink} href={`/events/${event.id}`} className="self-start">
          {event.title}
        </TextLink>
      </div>
      <dl className="flex flex-col gap-2 text-small">
        {event.facts.map(({ name, value }, i) => (
          <div key={name} className="flex gap-2">
            <dt className="w-24 shrink-0 text-weak">{name}</dt>
            <dd
              className={cn(
                "min-w-0 break-words",
                !value ? "text-weak" : value === other.facts[i].value ? "text-strong" : "font-semibold text-strong",
              )}
            >
              {value || "None"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
