"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useState } from "react";
import { cancelEvent, restoreEvent, type SaveState, type Scope } from "@/app/(members)/admin/events/actions";
import { ActionRow, Alert, Button, CalendarIcon, CanceledIcon, ChoiceGroup, Drawer, Radio } from "@/components/ui";

const idle: SaveState = { status: "idle" };

/** For a recurring event: this date, or the later ones too. */
export function WhichDates({
  laterDates,
  scope,
  onChange,
}: {
  laterDates: number;
  scope: Scope;
  onChange: (scope: Scope) => void;
}) {
  return (
    <ChoiceGroup legend="Which dates">
      <Radio name="danger-scope" value="this" label="Only this date" checked={scope === "this"} onChange={() => onChange("this")} />
      <Radio
        name="danger-scope"
        value="future"
        label={`This and the ${laterDates === 1 ? "later date" : `${laterDates} later dates`}`}
        checked={scope === "future"}
        onChange={() => onChange("future")}
      />
    </ChoiceGroup>
  );
}

/** What canceling does, with the button that does it. `dates` is how many it's for. */
export function ConfirmCancel({
  dates,
  isCamp,
  busy,
  action,
  onKeep,
}: {
  dates: number;
  isCamp?: boolean;
  busy: boolean;
  action: () => void;
  onKeep: () => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Alert tone="warning" title={dates > 1 ? `Cancel ${dates} dates?` : "Cancel this event?"}>
        It stays on the calendar marked Canceled, so everyone who replied sees the change. No one can reply
        any more. {isCamp && "Everything on the camp's schedule is canceled too. "}You can restore it later. (Emails to attendees come in a later version.)
      </Alert>
      <form action={action} className="flex flex-wrap gap-3">
        <Button type="submit" tone="destructive" disabled={busy}>
          {dates > 1 ? `Cancel ${dates} dates` : "Cancel event"}
        </Button>
        <Button variant="secondary" tone="neutral" onClick={onKeep}>
          Keep it
        </Button>
      </form>
    </div>
  );
}

/** Brings a canceled event back. */
export function Restore({ dates, busy, action }: { dates: number; busy: boolean; action: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-small text-weak">This event is canceled. Restore it if it&apos;s happening after all.</p>
      <form action={action}>
        <Button type="submit" variant="secondary" disabled={busy}>
          {dates > 1 ? `Restore ${dates} dates` : "Restore event"}
        </Button>
      </form>
    </div>
  );
}

/** Cancels (or restores) an event from its own page, with the same choices as the edit form. */
export function CancelButton({
  id,
  event,
  canceled,
  isCamp,
  laterDates,
}: {
  id: string;
  /** The event's name and date, shown at the top. */
  event: string;
  canceled: boolean;
  isCamp: boolean;
  laterDates: number;
}) {
  const from = useSearchParams().get("from");
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<Scope>("this");
  const [cancelState, cancel, canceling] = useActionState(() => cancelEvent(id, scope, from), idle);
  const [restoreState, restore, restoring] = useActionState(() => restoreEvent(id, scope, from), idle);
  const error = [cancelState, restoreState].find((s) => s.status === "error");
  const dates = scope === "future" ? laterDates + 1 : 1;
  const title = canceled ? "Restore event" : "Cancel event";

  function close() {
    setOpen(false);
    setScope("this");
  }

  return (
    <>
      <ActionRow icon={canceled ? CalendarIcon : CanceledIcon} tone={canceled ? "neutral" : "destructive"} onClick={() => setOpen(true)}>
        {title}
      </ActionRow>
      <Drawer open={open} onClose={close} title={title}>
        <div className="flex flex-col gap-6">
          <p className="font-semibold text-strong">{event}</p>
          {error?.status === "error" && <Alert tone="error" title={error.message} />}
          {laterDates > 0 && <WhichDates laterDates={laterDates} scope={scope} onChange={setScope} />}
          {canceled ? (
            <Restore dates={dates} busy={restoring} action={restore} />
          ) : (
            <ConfirmCancel dates={dates} isCamp={isCamp} busy={canceling} action={cancel} onKeep={close} />
          )}
        </div>
      </Drawer>
    </>
  );
}
