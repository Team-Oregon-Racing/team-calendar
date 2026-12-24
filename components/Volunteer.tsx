"use client";

import { useState, useTransition, type FormEvent } from "react";
import { offerToLead, withdrawOffer, type OfferState } from "@/app/(members)/events/[id]/offer-actions";
import { Alert, Button, ChoiceGroup, Drawer, Radio, TextArea } from "@/components/ui";
import type { MyOffer } from "@/lib/event-detail";
import type { LeadRole } from "@/lib/offers";

/**
 * Beneath a lead and sweep with an open spot: the way to volunteer for it,
 * or where the member's own offer stands.
 */
export function Volunteer({
  group,
  event,
  open,
  offers,
}: {
  /** `name` is null for the entire ride. */
  group: { id: string; name: string | null };
  /** The event's name and date. */
  event: string;
  /** The spots nobody has yet. */
  open: LeadRole[];
  /** The member's own offers for this group. */
  offers: MyOffer[];
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const about = offers.filter((o) => open.includes(o.role) && (o.status === "waiting" || o.status === "declined"));
  const left = open.filter((role) => !about.some((o) => o.role === role));

  function send(action: () => Promise<OfferState>) {
    setError(null);
    start(async () => {
      const result = await action();
      if (result.status === "error") return setError(result.message);
      setAsking(false);
    });
  }

  // Not a form action: React would clear the note after an error.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    send(() => offerToLead(group.id, String(form.get("role") ?? left[0]), String(form.get("note") ?? "")));
  }

  const words = left.length === 2 ? "lead or sweep" : left[0];
  return (
    <div className="flex flex-col items-start gap-2 pt-1">
      {about.map((o) =>
        o.status === "waiting" ? (
          <div key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className="text-small text-weak">You offered to {o.role}. An admin will answer.</p>
            <Button
              variant="tertiary"
              size="sm"
              disabled={busy}
              onClick={() => send(() => withdrawOffer(o.id))}
              aria-label={`Take back your offer to ${o.role}${group.name ? ` ${group.name}` : ""}`}
            >
              Take it back
            </Button>
          </div>
        ) : (
          <p key={o.id} className="text-small text-weak">
            An admin said no to your offer to {o.role} this time.{o.reply && ` “${o.reply}”`}
          </p>
        ),
      )}
      {left.length > 0 && (
        <Button
          variant="tertiary"
          size="sm"
          onClick={() => {
            setError(null);
            setAsking(true);
          }}
          aria-label={`Volunteer to ${words}${group.name ? ` ${group.name}` : ""}`}
        >
          Volunteer to {words}
        </Button>
      )}
      {error && !asking && <Alert tone="error" title={error} />}

      <Drawer open={asking} onClose={() => setAsking(false)} title={`Volunteer to ${words}`}>
        <form onSubmit={submit} className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <p className="font-semibold text-strong">{event}</p>
            {group.name && <p className="text-small text-weak">{group.name}</p>}
          </div>
          {left.length === 2 && (
            <ChoiceGroup legend="What would you like to do?" missing="Please choose lead or sweep">
              <Radio name="role" value="lead" required label="Lead" hint="Ride or run at the front, and know the way." />
              <Radio name="role" value="sweep" required label="Sweep" hint="Stay at the back, so nobody gets left behind." />
            </ChoiceGroup>
          )}
          <TextArea label="Note for the admins" name="note" optional maxLength={500} rows={3} />
          <p className="text-small text-weak">If an admin says yes, you&apos;re signed up as going.</p>
          {error && <Alert tone="error" title={error} />}
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send offer"}
            </Button>
            <Button variant="tertiary" onClick={() => setAsking(false)}>
              Close without sending
            </Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
