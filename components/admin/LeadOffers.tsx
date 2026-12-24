"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { answerOffer, type OfferState } from "@/app/(members)/events/[id]/offer-actions";
import { LeadsDrawer } from "@/components/admin/LeadsDrawer";
import { Alert, Button, Card, Drawer, Heading, TextArea, TextLink } from "@/components/ui";
import { formatShortDate } from "@/lib/format";
import type { LeadPerson } from "@/lib/leads";
import type { Offer } from "@/lib/offers";

/** Members who volunteered to lead or sweep: say yes, say no, or choose someone else. */
export function LeadOffers({ offers, people }: { offers: Offer[]; people: Record<string, LeadPerson[]> }) {
  const [declining, setDeclining] = useState<Offer | null>(null);
  const [choosing, setChoosing] = useState<Offer | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function send(action: () => Promise<OfferState>, message: string) {
    setError(null);
    setDone(null);
    start(async () => {
      const result = await action();
      if (result.status === "error") return setError(result.message);
      setDeclining(null);
      setDone(message);
    });
  }

  function decline(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!declining) return;
    const { id, who } = declining;
    const message = String(new FormData(e.currentTarget).get("message") ?? "");
    send(() => answerOffer(id, false, message), `${who} will see that it's a no this time.`);
  }

  return (
    <>
      <div role="status" className="empty:hidden">
        {done && <Alert tone="success" title={done} />}
      </div>
      {error && !declining && <Alert tone="error" title={error} />}
      {offers.length > 0 && (
        <Card size="sm" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Heading level={2} size={4}>
              Volunteers to lead or sweep
            </Heading>
            <p className="text-small text-weak">Saying yes gives them the spot and signs them up as going.</p>
          </div>
          <ul className="flex flex-col gap-4">
            {offers.map((o) => {
              const about = `${o.who}, ${o.role}, ${o.title} on ${formatShortDate(o.startsAt)}`;
              return (
                <li key={o.id} className="flex flex-col gap-3 border-t border-stroke-weak pt-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="font-semibold text-strong">
                      {o.who} would like to {o.role}
                    </p>
                    <p className="text-small text-weak">
                      <TextLink as={Link} href={`/events/${o.eventId}`}>
                        {o.title}
                      </TextLink>{" "}
                      · {formatShortDate(o.startsAt)}
                      {o.group && ` · ${o.group}`}
                    </p>
                    {o.note && <p className="text-small whitespace-pre-line text-strong">&ldquo;{o.note}&rdquo;</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <Button
                      size="sm"
                      disabled={busy}
                      aria-label={`Say yes to ${about}`}
                      onClick={() => send(() => answerOffer(o.id, true), `${o.who} has the spot: ${o.role} for ${o.title}.`)}
                    >
                      Say yes
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      aria-label={`Say no to ${about}`}
                      onClick={() => {
                        setError(null);
                        setDone(null);
                        setDeclining(o);
                      }}
                    >
                      Say no
                    </Button>
                    <Button
                      variant="tertiary"
                      size="sm"
                      disabled={busy}
                      aria-label={`Choose someone else instead of ${about}`}
                      onClick={() => {
                        setError(null);
                        setDone(null);
                        setChoosing(o);
                      }}
                    >
                      Choose someone else
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Drawer open={declining !== null} onClose={() => setDeclining(null)} title="Say no this time">
        <form onSubmit={decline} className="flex flex-col gap-6">
          <p className="text-weak">
            {declining?.who} offered to {declining?.role} {declining?.title}. The spot stays open.
          </p>
          <TextArea
            label={`Message to ${declining?.who}`}
            name="message"
            optional
            maxLength={500}
            rows={3}
            hint="They see this on the event and in My events."
          />
          {error && <Alert tone="error" title={error} />}
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" disabled={busy}>
              {busy ? "Sending…" : "Say no"}
            </Button>
            <Button variant="tertiary" onClick={() => setDeclining(null)}>
              Close without answering
            </Button>
          </div>
        </form>
      </Drawer>
      <LeadsDrawer
        open={choosing !== null}
        onClose={() => setChoosing(null)}
        onSaved={() => choosing && setDone(`${choosing.title} has a ${choosing.role}.`)}
        title={`Choose a ${choosing?.role ?? "lead"}`}
        event={choosing ? `${choosing.title} · ${formatShortDate(choosing.startsAt)}` : ""}
        spots={choosing ? [{ groupId: choosing.groupId, group: choosing.group ?? "Lead and sweep", role: choosing.role, current: "" }] : []}
        people={choosing ? (people[choosing.eventId] ?? []) : []}
      />
    </>
  );
}
