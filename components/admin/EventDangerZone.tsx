"use client";

import { useActionState, useState } from "react";
import { cancelEvent, deleteEvent, restoreEvent, type SaveState } from "@/app/(members)/admin/events/actions";
import { Alert, Button, Card, Heading } from "@/components/ui";

const idle: SaveState = { status: "idle" };

/** Cancel (or restore) and delete, each behind a confirm step. */
export function EventDangerZone({ id, canceled, fromObra }: { id: string; canceled: boolean; fromObra?: boolean }) {
  const [confirm, setConfirm] = useState<"cancel" | "delete" | null>(null);
  const [cancelState, cancel, canceling] = useActionState(() => cancelEvent(id), idle);
  const [restoreState, restore, restoring] = useActionState(() => restoreEvent(id), idle);
  const [deleteState, remove, deleting] = useActionState(() => deleteEvent(id), idle);
  const error = [cancelState, restoreState, deleteState].find((s) => s.status === "error");
  const busy = canceling || restoring || deleting;

  return (
    <section className="flex flex-col gap-4">
      <Heading level={2} size={3}>
        Cancel or delete
      </Heading>
      <Card className="flex flex-col gap-6">
        {error?.status === "error" && <Alert tone="error" title={error.message} />}

        {canceled ? (
          <div className="flex flex-col gap-3">
            <p className="text-small text-weak">This event is canceled. Restore it if it&apos;s happening after all.</p>
            <form action={restore}>
              <Button type="submit" variant="secondary" disabled={busy}>
                Restore event
              </Button>
            </form>
          </div>
        ) : confirm === "cancel" ? (
          <div className="flex flex-col gap-4">
            <Alert tone="warning" title="Cancel this event?">
              It stays on the calendar marked Canceled, so everyone who replied sees the change. No one can reply
              any more. You can restore it later. (Emails to attendees come in a later version.)
            </Alert>
            <form action={cancel} className="flex flex-wrap gap-3">
              <Button type="submit" tone="destructive" disabled={busy}>
                Cancel event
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
                Cancel event…
              </Button>
            </div>
          </div>
        )}

        {confirm === "delete" ? (
          <div className="flex flex-col gap-4">
            <Alert tone="error" title="Delete this event for good?">
              The event and everyone&apos;s replies are removed and can&apos;t be brought back. To keep a record,
              cancel it instead.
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
              {fromObra && " The OBRA sync won't add it again unless you bring it back on the OBRA races page."}
            </p>
            <div>
              <Button variant="tertiary" tone="destructive" disabled={busy} onClick={() => setConfirm("delete")} className="px-0">
                Delete event…
              </Button>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}
