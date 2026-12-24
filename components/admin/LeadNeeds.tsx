"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { answerOffer, type OfferState } from "@/app/(members)/events/[id]/offer-actions";
import { LeadsDrawer } from "@/components/admin/LeadsDrawer";
import { Alert, Button, Card, Drawer, Heading, NavBadge, TextArea, TextLink, cn } from "@/components/ui";
import { formatShortDate } from "@/lib/format";
import type { EventNeeds, NeededSpot, Volunteer } from "@/lib/lead-needs";
import type { LeadPerson } from "@/lib/leads";

/** How many events each list shows at first, soonest first, so a busy one doesn't fill the page. */
const AT_FIRST = 4;

/** The same events with only the spots that pass, leaving out events with none. */
const withSpots = (events: EventNeeds[], test: (s: NeededSpot) => boolean) =>
  events.map((e) => ({ ...e, spots: e.spots.filter(test) })).filter((e) => e.spots.length > 0);

/** A spot, and the event it's on. */
type Chosen = { event: EventNeeds; spot: NeededSpot };

/**
 * Lead and sweep spots that need an admin, in two lists so neither hides the
 * other: spots nobody has offered to take, then spots with volunteers to
 * approve or decline. The first list only has spots someone stepped down from
 * (see getOpenSpots), not rides that never had a lead.
 */
export function LeadNeeds({ events, people }: { events: EventNeeds[]; people: Record<string, LeadPerson[]> }) {
  const [declining, setDeclining] = useState<(Chosen & { volunteer: Volunteer }) | null>(null);
  const [choosing, setChoosing] = useState<Chosen | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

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
    send(() => answerOffer(id, false, message), `Offer declined. ${who} will see that on the event and in My events.`);
  }

  const actions: SpotActions = {
    busy,
    onYes: ({ event, spot }, v) =>
      send(() => answerOffer(v.id, true), `${v.who} has the spot: ${spot.role} for ${event.title}.`),
    onNo: (chosen, volunteer) => {
      clear();
      setDeclining({ ...chosen, volunteer });
    },
    onChoose: (chosen) => {
      clear();
      setChoosing(chosen);
    },
  };

  return (
    <>
      <div role="status" className="empty:hidden">
        {done && <Alert tone="success" title={done} />}
      </div>
      {error && !declining && <Alert tone="error" title={error} />}
      <SpotList
        title="Needs a lead or sweep"
        note="No one has volunteered for these yet."
        events={withSpots(events, (spot) => spot.volunteers.length === 0)}
        {...actions}
      />
      <SpotList
        title="Volunteers to approve"
        note="Approving a volunteer gives them the spot and signs them up as going."
        events={withSpots(events, (spot) => spot.volunteers.length > 0)}
        {...actions}
      />

      <Drawer open={declining !== null} onClose={() => setDeclining(null)} title="Decline this offer">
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
              {busy ? "Declining…" : "Decline"}
            </Button>
            <Button variant="tertiary" onClick={() => setDeclining(null)}>
              Close without declining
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

type SpotActions = {
  busy: boolean;
  onYes: (chosen: Chosen, v: Volunteer) => void;
  onNo: (chosen: Chosen, v: Volunteer) => void;
  onChoose: (chosen: Chosen) => void;
};

/** One of the two lists. It isn't there when it has nothing in it. */
function SpotList({ title, note, events, ...actions }: { title: string; note: string; events: EventNeeds[] } & SpotActions) {
  const [all, setAll] = useState(false);
  if (events.length === 0) return null;
  // Hiding a single event wouldn't save any room.
  const shown = all || events.length <= AT_FIRST + 1 ? events : events.slice(0, AT_FIRST);
  const count = events.reduce((n, e) => n + e.spots.length, 0);
  return (
    <Card size="sm" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Heading level={2} size={4}>
            {title}
          </Heading>
          <NavBadge tone="neutral">{count}</NavBadge>
        </div>
        <p className="text-small text-weak">{note}</p>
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
            <ul className="flex flex-col gap-3">
              {event.spots.map((spot) => (
                <Spot key={spot.key} event={event} spot={spot} {...actions} />
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {shown.length < events.length && (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          aria-label={`Show ${events.length - shown.length} more events: ${title}`}
          onClick={() => setAll(true)}
        >
          Show {events.length - shown.length} more events
        </Button>
      )}
    </Card>
  );
}

function Spot({ event, spot, busy, onYes, onNo, onChoose }: Chosen & SpotActions) {
  const hasVolunteers = spot.volunteers.length > 0;
  const role = spot.role === "lead" ? "Lead" : "Sweep";
  const about = `${spot.group ? `${spot.group}, ` : ""}${event.title} on ${formatShortDate(event.startsAt)}`;
  return (
    <li className={cn("flex flex-col gap-3", hasVolunteers && "rounded-md bg-sunken p-4")}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-small font-semibold text-strong">
            {role}
            {spot.group && ` · ${spot.group}`}
          </p>
          {spot.was && <p className="text-tiny text-weak">{spot.was} can&apos;t make it any more</p>}
        </div>
        <Button
          variant={hasVolunteers ? "tertiary" : "secondary"}
          size="sm"
          disabled={busy}
          className="shrink-0"
          aria-label={`Choose a ${spot.role} for ${about}`}
          onClick={() => onChoose({ event, spot })}
        >
          Choose a {spot.role}
        </Button>
      </div>
      {hasVolunteers && (
        <ul className="flex flex-col gap-3">
          {spot.volunteers.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-stroke-weak pt-3">
              <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-small">
                <p className="text-strong">{v.who} volunteered</p>
                {v.note && <p className="whitespace-pre-line text-weak">&ldquo;{v.note}&rdquo;</p>}
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" disabled={busy} aria-label={`Approve ${v.who}, ${spot.role}, ${about}`} onClick={() => onYes({ event, spot }, v)}>
                  Approve
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  aria-label={`Decline ${v.who}, ${spot.role}, ${about}`}
                  onClick={() => onNo({ event, spot }, v)}
                >
                  Decline
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
