"use client";

import { useState, useTransition } from "react";
import { hideEvent, showWsba, unhideEvent, type HideState } from "@/app/(members)/events/[id]/hide-actions";
import { HereLink } from "@/components/HereLink";
import { Alert, Button, Drawer, TextLink } from "@/components/ui";
import type { Camp, Hidden } from "@/lib/event-types";

const idle: HideState = { status: "idle" };

/** For an event the member isn't interested in. A recurring one asks which dates. */
export function HideEvent({ id, repeats, camp }: { id: string; repeats: boolean; camp: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState(idle);
  const [busy, start] = useTransition();
  const hide = (wholeSeries: boolean) =>
    start(async () => {
      const result = await hideEvent(id, wholeSeries);
      setState(result);
      // The note that says it's hidden, with the way back, is at the top.
      if (result.status !== "error") window.scrollTo({ top: 0 });
    });
  const failed = state.status === "error" && <Alert tone="error" title={state.message} />;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-2 text-small text-weak">
        Not interested?
        <Button variant="tertiary" size="sm" disabled={busy} onClick={() => (repeats ? setOpen(true) : hide(false))}>
          {repeats ? "Hide this event…" : camp ? "Hide this camp" : "Hide this event"}
        </Button>
      </div>
      {!open && failed}
      <Drawer open={open} onClose={() => setOpen(false)} title="Hide this event">
        <p className="text-weak">
          It leaves your Upcoming list, your calendar and any calendar app you&apos;ve connected. Only you know, and you
          can show it again.
        </p>
        {failed}
        <div className="flex flex-col gap-3">
          <Button disabled={busy} onClick={() => hide(true)}>
            Hide every date
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => hide(false)}>
            Hide only this date
          </Button>
        </div>
      </Drawer>
    </div>
  );
}

/** Says the event is hidden, and brings it back. */
export function HiddenNotice({ id, how, camp }: { id: string; how: Hidden; camp: Camp | null }) {
  const [state, setState] = useState(idle);
  const [busy, start] = useTransition();

  if (how === "camp" && camp) {
    return (
      <Alert tone="neutral" title="You've hidden the camp this is part of">
        To see it in your lists again, show{" "}
        <TextLink as={HereLink} href={`/events/${camp.id}`}>
          {camp.title}
        </TextLink>{" "}
        again.
      </Alert>
    );
  }
  if (how === "wsba") {
    return (
      <Alert tone="neutral" title="Washington (WSBA) races are off for you">
        <div className="flex flex-col items-start gap-3">
          <p>This one isn&apos;t in your lists. If you reply as going, it shows.</p>
          {state.status === "error" && <p className="text-error">{state.message}</p>}
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => start(async () => setState(await showWsba(true)))}>
            Show WSBA races
          </Button>
        </div>
      </Alert>
    );
  }
  return (
    <Alert tone="neutral" title={how === "series" ? "You've hidden every date of this event" : "You've hidden this event"}>
      <div className="flex flex-col items-start gap-3">
        <p>Only you know. {how === "series" ? "Any date you reply to as going still shows." : "If you reply as going, it shows again."}</p>
        {state.status === "error" && <p className="text-error">{state.message}</p>}
        <Button variant="secondary" size="sm" disabled={busy} onClick={() => start(async () => setState(await unhideEvent(id)))}>
          Show it again
        </Button>
      </div>
    </Alert>
  );
}
