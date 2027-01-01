"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { cancelEvent, deleteEvent, restoreEvent, type SaveState, type Scope } from "@/app/(members)/admin/events/actions";
import { Alert, Button, Card, ChoiceGroup, Heading, Radio } from "@/components/ui";

const idle: SaveState = { status: "idle" };

/** Cancel (or restore) and delete, each behind a confirm step. */
export function EventDangerZone({
  id,
  canceled,
  fromObra,
  isCamp,
  laterDates = 0,
}: {
  id: string;
  canceled: boolean;
  fromObra?: boolean;
  /** A team camp, which has other events on its schedule. */
  isCamp?: boolean;
  /** How many later dates a recurring event has. */
  laterDates?: number;
}) {
  const from = useSearchParams().get("from");
  const [scope, setScope] = useState<Scope>("this");
  const [confirm, setConfirm] = useState<"cancel" | "delete" | null>(null);
  const [cancelState, cancel, canceling] = useActionState(() => cancelEvent(id, scope, from), idle);
  const [restoreState, restore, restoring] = useActionState(() => restoreEvent(id, scope, from), idle);
  const [deleteState, remove, deleting] = useActionState(() => deleteEvent(id, scope, from), idle);
  const error = [cancelState, restoreState, deleteState].find((s) => s.status === "error");
  const busy = canceling || restoring || deleting;
  const many = scope === "future";
  const total = laterDates + 1;

  return (
    <section className="flex flex-col gap-4">
      <Heading level={2} size={3}>
        Cancel or delete
      </Heading>
      <Card className="flex flex-col gap-6">
        {error?.status === "error" && <Alert tone="error" title={error.message} />}

        {laterDates > 0 && (
          <ChoiceGroup legend="Which dates">
            <Radio
              name="danger-scope"
              value="this"
              label="Only this date"
              checked={!many}
              onChange={() => {
                setScope("this");
                setConfirm(null);
              }}
            />
            <Radio
              name="danger-scope"
              value="future"
              label={`This and the ${laterDates === 1 ? "later date" : `${laterDates} later dates`}`}
              checked={many}
              onChange={() => {
                setScope("future");
                setConfirm(null);
              }}
            />
          </ChoiceGroup>
        )}

        {canceled ? (
          <div className="flex flex-col gap-3">
            <p className="text-small text-weak">This event is canceled. Restore it if it&apos;s happening after all.</p>
            <form action={restore}>
              <Button type="submit" variant="secondary" disabled={busy}>
                {many ? `Restore ${total} dates` : "Restore event"}
              </Button>
            </form>
          </div>
        ) : confirm === "cancel" ? (
          <div className="flex flex-col gap-4">
            <Alert tone="warning" title={many ? `Cancel ${total} dates?` : "Cancel this event?"}>
              It stays on the calendar marked Canceled, so everyone who replied sees the change. No one can reply
              any more. {isCamp && "Everything on the camp's schedule is canceled too. "}You can restore it later. (Emails to attendees come in a later version.)
            </Alert>
            <form action={cancel} className="flex flex-wrap gap-3">
              <Button type="submit" tone="destructive" disabled={busy}>
                {many ? `Cancel ${total} dates` : "Cancel event"}
              </Button>
              <Button variant="secondary" tone="neutral" onClick={() => setConfirm(null)}>
                Keep it
              </Button>
            </form>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-small text-weak">
              Canceling keeps the event on the calendar, marked Canceled. Best when people have replied.
            </p>
            <div>
              <Button variant="secondary" tone="destructive" disabled={busy} onClick={() => setConfirm("cancel")}>
                {many ? `Cancel ${total} dates…` : "Cancel event…"}
              </Button>
            </div>
          </div>
        )}

        {confirm === "delete" ? (
          <div className="flex flex-col gap-4">
            <Alert tone="error" title={many ? `Delete ${total} dates for good?` : "Delete this event for good?"}>
              The event and everyone&apos;s replies are removed and can&apos;t be brought back. To keep a record,
              cancel it instead.
              {isCamp && " What's on the camp's schedule stays on the calendar as separate events."}
            </Alert>
            <form action={remove} className="flex flex-wrap gap-3">
              <Button type="submit" tone="destructive" disabled={busy}>
                Delete for good
              </Button>
              <Button variant="secondary" tone="neutral" onClick={() => setConfirm(null)}>
                Keep it
              </Button>
            </form>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-small text-weak">
              Deleting removes the event and all replies. Use it for mistakes.
              {fromObra && " The daily sync won't add it again unless you bring it back on the Integrations tab of the Admin page."}
            </p>
            <div>
              <Button variant="tertiary" tone="destructive" disabled={busy} onClick={() => setConfirm("delete")}>
                {many ? `Delete ${total} dates…` : "Delete event…"}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}
