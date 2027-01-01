"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect, useState, type ReactNode } from "react";
import { checkEditing, startEditing, stopEditing } from "@/app/(members)/admin/events/editing-actions";
import { Alert, Button, StaffName } from "@/components/ui";

/** How often activity keeps the lock. It lets go after 5 minutes without any. */
const KEEP_EVERY = 60_000;
/** How often a locked-out admin's page checks whether it's free. */
const CHECK_EVERY = 15_000;

/**
 * Lets one admin at a time edit an event. Put it around anything that edits
 * one: it takes the lock when it appears and gives it back when it goes.
 * Others see who is editing instead. `editor` is who has it already.
 */
export function EditGate({ eventId, editor, children }: { eventId: string; editor: string | null; children: ReactNode }) {
  const router = useRouter();
  const [blockedBy, setBlockedBy] = useState(editor);
  // Someone took over while this admin was away, with the form still open.
  const [lostTo, setLostTo] = useState<string | null>(null);

  useEffect(() => {
    if (blockedBy) return;
    let last = Date.now();
    let first = true;
    let gone = false;
    const keep = async () => {
      const result = await startEditing(eventId);
      if (gone) return;
      if (result.status === "taken") (first ? setBlockedBy : setLostTo)(result.by);
      else if (result.status === "yours") setLostTo(null);
      first = false;
    };
    const active = () => {
      if (Date.now() - last < KEEP_EVERY) return;
      last = Date.now();
      void keep();
    };
    void keep();
    const events = ["pointerdown", "keydown", "input"] as const;
    events.forEach((e) => document.addEventListener(e, active));
    return () => {
      gone = true;
      events.forEach((e) => document.removeEventListener(e, active));
      void stopEditing(eventId);
    };
  }, [eventId, blockedBy]);

  if (blockedBy) {
    return (
      <BeingEdited
        eventId={eventId}
        by={blockedBy}
        onFree={() =>
          // Together, so the form opens with what they saved.
          startTransition(() => {
            router.refresh();
            setBlockedBy(null);
          })
        }
      />
    );
  }
  return (
    <>
      {lostTo && (
        <Alert tone="warning" title={<><StaffName staff="either">{lostTo}</StaffName> is editing this event now</>}>
          You were away for more than 5 minutes, so they could start. Your changes can&apos;t be saved. Copy
          anything you want to keep, then reload the page.
        </Alert>
      )}
      {children}
    </>
  );
}

/** Says who is editing, and offers a way in once they're done. */
function BeingEdited({ eventId, by, onFree }: { eventId: string; by: string; onFree: () => void }) {
  const [now, setNow] = useState<string | null>(by);

  useEffect(() => {
    const timer = setInterval(async () => {
      const result = await checkEditing(eventId);
      if (result.status !== "unknown") setNow(result.status === "taken" ? result.by : null);
    }, CHECK_EVERY);
    return () => clearInterval(timer);
  }, [eventId]);

  if (now === null) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Alert tone="success" title={<><StaffName staff="either">{by}</StaffName> is done editing</>}>
          You can edit this event now.
        </Alert>
        <Button onClick={onFree}>Edit event</Button>
      </div>
    );
  }
  return (
    <Alert tone="warning" title={<><StaffName staff="either">{now}</StaffName> is editing this event</>}>
      Only one person can edit an event at a time, so you don&apos;t undo each other&apos;s changes. This page tells
      you when they&apos;re done. If they leave it open, it frees up after 5 minutes without activity.
    </Alert>
  );
}
