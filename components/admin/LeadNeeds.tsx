"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { answerOffer, type OfferState } from "@/app/(members)/events/[id]/offer-actions";
import { HereLink } from "@/components/HereLink";
import { LeadsDrawer } from "@/components/admin/LeadsDrawer";
import { Volunteers } from "@/components/admin/Volunteers";
import { Accordion, Alert, Button, Drawer, StaffName, TextArea, TextLink, cn } from "@/components/ui";
import { formatShortDate } from "@/lib/format";
import type { EventNeeds, NeededSpot, Volunteer } from "@/lib/lead-needs";
import type { LeadPerson } from "@/lib/leads";

/** The same events with only the spots that pass, leaving out events with none. */
const withSpots = (events: EventNeeds[], test: (s: NeededSpot) => boolean) =>
  events.map((e) => ({ ...e, spots: e.spots.filter(test) })).filter((e) => e.spots.length > 0);

/** A spot, and the event it's on. */
type Chosen = { event: EventNeeds; spot: NeededSpot };

/**
 * Lead and sweep spots that need an admin, in two lists so neither hides the
 * other: spots nobody has offered to take, then spots with volunteers to
 * approve or decline. A spot moves when that changes. See getOpenSpots for
 * which empty spots count.
 */
export function LeadNeeds({ events, people }: { events: EventNeeds[]; people: Record<string, LeadPerson[]> }) {
  const [declining, setDeclining] = useState<(Chosen & { volunteer: Volunteer }) | null>(null);
  const [choosing, setChoosing] = useState<Chosen | null>(null);
  const [done, setDone] = useState<ReactNode>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function clear() {
    setError(null);
    setDone(null);
  }

  function send(action: () => Promise<OfferState>, message: ReactNode) {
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
    const { id, who, staff } = declining.volunteer;
    const message = String(new FormData(e.currentTarget).get("message") ?? "");
    send(() => answerOffer(id, false, message), <>Offer declined. <StaffName staff={staff}>{who}</StaffName> will see that on the event and in My events.</>);
  }

  const open = withSpots(events, (spot) => spot.volunteers.length === 0);
  const offered = withSpots(events, (spot) => spot.volunteers.length > 0);
  const actions: SpotActions = {
    busy,
    onYes: ({ event, spot }, v) =>
      send(() => answerOffer(v.id, true), <><StaffName staff={v.staff}>{v.who}</StaffName> has the spot: {spot.role} for {event.title}.</>),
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
        note="These have no volunteers waiting."
        events={open}
        {...actions}
      />
      <SpotList
        title="Volunteers to approve"
        note="Approving a volunteer gives them the spot and signs them up as going. To choose someone else, decline the volunteers first."
        events={offered}
        {...actions}
      />

      <Drawer open={declining !== null} onClose={() => setDeclining(null)} title="Decline this offer">
        <form onSubmit={decline} className="flex flex-col gap-6">
          <p className="text-weak">
            <StaffName staff={declining?.volunteer.staff}>{declining?.volunteer.who}</StaffName> offered to {declining?.spot.role} {declining?.event.title}. The spot stays open.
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

/** One of the two lists, to open and close. It isn't there when it has nothing in it. */
function SpotList({ title, note, events, ...actions }: { title: string; note: string; events: EventNeeds[] } & SpotActions) {
  if (events.length === 0) return null;
  return (
    <Accordion title={title} count={events.reduce((n, e) => n + e.spots.length, 0)}>
      <p className="pb-4 text-small text-weak">{note}</p>
      <ul className="flex flex-col gap-4">
        {events.map((event) => (
          <li key={event.eventId} className="flex flex-col gap-3 border-t border-stroke-weak pt-4">
            <p className="text-small text-weak">
              <TextLink as={HereLink} href={`/events/${event.eventId}`} className="font-semibold">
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
    </Accordion>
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
          {spot.was ? (
            <p className="text-tiny text-weak"><StaffName staff={spot.was.staff}>{spot.was.name}</StaffName> can&apos;t make it any more</p>
          ) : (
            !hasVolunteers && <p className="text-tiny text-weak">No {spot.role} yet</p>
          )}
        </div>
        {/* Volunteers get an answer first, so nobody is passed over without one. */}
        {!hasVolunteers && (
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            className="shrink-0"
            aria-label={`Choose a ${spot.role} for ${about}`}
            onClick={() => onChoose({ event, spot })}
          >
            Choose a {spot.role}
          </Button>
        )}
      </div>
      {hasVolunteers && (
        <Volunteers
          volunteers={spot.volunteers}
          about={`${spot.role}, ${about}`}
          busy={busy}
          onYes={(v) => onYes({ event, spot }, v)}
          onNo={(v) => onNo({ event, spot }, v)}
        />
      )}
    </li>
  );
}
