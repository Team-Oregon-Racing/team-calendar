"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { answerOffer, type OfferState } from "@/app/(members)/events/[id]/offer-actions";
import { LeadsDrawer } from "@/components/admin/LeadsDrawer";
import { Alert, Button, Card, Drawer, Heading, TextArea, TextLink } from "@/components/ui";
import { formatShortDate } from "@/lib/format";
import type { EventNeeds, NeededSpot, Volunteer } from "@/lib/lead-needs";
import type { LeadPerson } from "@/lib/leads";

/** How many events show at first, soonest first, so a busy list doesn't fill the page. */
const AT_FIRST = 4;

/** A spot, and the event it's on. */
type Chosen = { event: EventNeeds; spot: NeededSpot };

/**
 * Lead and sweep spots that need an admin, by event. Each shows who stepped
 * down and who volunteered: approve, dismiss, or choose anyone else.
 */
export function LeadNeeds({ events, people }: { events: EventNeeds[]; people: Record<string, LeadPerson[]> }) {
  const [declining, setDeclining] = useState<(Chosen & { volunteer: Volunteer }) | null>(null);
  const [choosing, setChoosing] = useState<Chosen | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [busy, start] = useTransition();
  // Hiding a single event wouldn't save any room.
  const shown = all || events.length <= AT_FIRST + 1 ? events : events.slice(0, AT_FIRST);

  function clear() {
    setError(null);
    setDone(null);
  }

  function send(action: () => Promise<OfferState>, message: string) {
    clear();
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
    const { id, who } = declining.volunteer;
    const message = String(new FormData(e.currentTarget).get("message") ?? "");
    send(() => answerOffer(id, false, message), `Offer dismissed. ${who} will see that on the event and in My events.`);
  }

  return (
    <>
      <div role="status" className="empty:hidden">
        {done && <Alert tone="success" title={done} />}
      </div>
      {error && !declining && <Alert tone="error" title={error} />}
      {events.length > 0 && (
        <Card size="sm" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Heading level={2} size={4}>
              Leads and sweeps
            </Heading>
            <p className="text-small text-weak">Approving a volunteer gives them the spot and signs them up as going.</p>
          </div>
          <ul className="flex flex-col gap-4">
            {shown.map((event) => (
              <li key={event.eventId} className="flex flex-col gap-3 border-t border-stroke-weak pt-4">
                <p className="text-small text-weak">
                  <TextLink as={Link} href={`/events/${event.eventId}`} className="font-semibold">
                    {event.title}
                  </TextLink>{" "}
                  · {formatShortDate(event.startsAt)}
                </p>
                <ul className="flex flex-col gap-2">
                  {event.spots.map((spot) => (
                    <Spot
                      key={spot.key}
                      event={event}
                      spot={spot}
                      busy={busy}
                      onYes={(v) =>
                        send(() => answerOffer(v.id, true), `${v.who} has the spot: ${spot.role} for ${event.title}.`)
                      }
                      onNo={(volunteer) => {
                        clear();
                        setDeclining({ event, spot, volunteer });
                      }}
                      onChoose={() => {
                        clear();
                        setChoosing({ event, spot });
                      }}
                    />
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {shown.length < events.length && (
            <Button variant="secondary" size="sm" className="self-start" onClick={() => setAll(true)}>
              Show {events.length - shown.length} more events
            </Button>
          )}
        </Card>
      )}

      <Drawer open={declining !== null} onClose={() => setDeclining(null)} title="Dismiss this offer">
        <form onSubmit={decline} className="flex flex-col gap-6">
          <p className="text-weak">
            {declining?.volunteer.who} offered to {declining?.spot.role} {declining?.event.title}. The spot stays open.
          </p>
          <TextArea
            label={`Message to ${declining?.volunteer.who}`}
            name="message"
            optional
            maxLength={500}
            rows={3}
            hint="They see this on the event and in My events."
          />
          {error && <Alert tone="error" title={error} />}
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" disabled={busy}>
              {busy ? "Dismissing…" : "Dismiss"}
            </Button>
            <Button variant="tertiary" onClick={() => setDeclining(null)}>
              Close without dismissing
            </Button>
          </div>
        </form>
      </Drawer>
      {/* Outside the list, which loses the spot once it's filled. */}
      <LeadsDrawer
        open={choosing !== null}
        onClose={() => setChoosing(null)}
        onSaved={() => choosing && setDone(`${choosing.event.title} has a new ${choosing.spot.role}.`)}
        title={`Choose a ${choosing?.spot.role ?? "lead"}`}
        event={choosing ? `${choosing.event.title} · ${formatShortDate(choosing.event.startsAt)}` : ""}
        spots={
          choosing
            ? [
                {
                  groupId: choosing.spot.groupId,
                  group: choosing.spot.group ?? "Lead and sweep",
                  role: choosing.spot.role,
                  current: "",
                },
              ]
            : []
        }
        people={choosing ? (people[choosing.event.eventId] ?? []) : []}
      />
    </>
  );
}

function Spot({
  event,
  spot,
  busy,
  onYes,
  onNo,
  onChoose,
}: {
  event: EventNeeds;
  spot: NeededSpot;
  busy: boolean;
  onYes: (v: Volunteer) => void;
  onNo: (v: Volunteer) => void;
  onChoose: () => void;
}) {
  const role = spot.role === "lead" ? "Lead" : "Sweep";
  const about = `${spot.group ? `${spot.group}, ` : ""}${event.title} on ${formatShortDate(event.startsAt)}`;
  return (
    <li className="flex flex-col gap-3 rounded-md bg-sunken p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-small font-semibold text-strong">
            {role}
            {spot.group && ` · ${spot.group}`}
          </p>
          {spot.was && <p className="text-tiny text-weak">{spot.was} can&apos;t make it any more</p>}
        </div>
        <Button
          variant="tertiary"
          size="sm"
          disabled={busy}
          className="shrink-0"
          aria-label={`Choose a ${spot.role} for ${about}`}
          onClick={onChoose}
        >
          Choose a {spot.role}
        </Button>
      </div>
      {spot.volunteers.length > 0 && (
        <ul className="flex flex-col gap-3">
          {spot.volunteers.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-stroke-weak pt-3">
              <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-small">
                <p className="text-strong">{v.who} volunteered</p>
                {v.note && <p className="whitespace-pre-line text-weak">&ldquo;{v.note}&rdquo;</p>}
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" disabled={busy} aria-label={`Approve ${v.who}, ${spot.role}, ${about}`} onClick={() => onYes(v)}>
                  Approve
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  aria-label={`Dismiss ${v.who}, ${spot.role}, ${about}`}
                  onClick={() => onNo(v)}
                >
                  Dismiss
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
