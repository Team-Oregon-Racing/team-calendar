"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { saveLeads, type LeadChange } from "@/app/(members)/admin/leads/actions";
import { answerOffer } from "@/app/(members)/events/[id]/offer-actions";
import { KeepFromLink } from "@/components/HereLink";
import { Volunteers } from "@/components/admin/Volunteers";
import { Alert, Button, Drawer, NavBadge, RolePlate, Select, StaffName, TextArea, TextLink } from "@/components/ui";
import { takenSpots } from "@/lib/event-form";
import type { Volunteer } from "@/lib/lead-needs";
import type { LeadPerson, LeadSpot } from "@/lib/leads";

/** Names one spot among all of them. */
export const spotName = (s: LeadSpot) => `${s.groupId} ${s.role}`;

/**
 * Chooses leads and sweeps in a drawer, without opening the whole event form.
 * A spot with volunteers shows them to approve or decline first, and the menu
 * once they've all been declined.
 */
export function LeadsDrawer({
  open,
  onClose,
  onSaved,
  title,
  event,
  spots,
  otherSpots = [],
  people,
  seriesHref,
  past,
}: {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
  title: string;
  /** The event's name and date, shown at the top. */
  event: string;
  spots: LeadSpot[];
  /** The event's spots that aren't chosen here, whose people can't take another. */
  otherSpots?: LeadSpot[];
  people: LeadPerson[];
  /** For a recurring event: where to choose for all of its dates. */
  seriesHref?: string;
  /** The event is over, so this says who really led and swept. */
  past?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ReactNode>(null);
  // The volunteer being declined, and the message to them.
  const [declining, setDeclining] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, start] = useTransition();
  /** Only what's been changed here, by spot. */
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const valueOf = (s: LeadSpot) => chosen[spotName(s)] ?? s.current;
  const held = [...spots, ...otherSpots].map((s) => ({ ...s, who: valueOf(s) }));
  const groups = [...new Set(spots.map((s) => s.groupId))].map((id) => spots.filter((s) => s.groupId === id));

  // Opened to fill one empty spot, so someone has to be chosen.
  const filling = spots.length === 1 && !spots[0].current;
  const canChoose = spots.some((s) => !s.volunteers?.length);

  function close() {
    setError(null);
    setDone(null);
    setDeclining(null);
    setChosen({});
    onClose();
  }

  // Straight away, not on Save. Choices made for other spots stay as they are.
  function answer(v: Volunteer, accept: boolean) {
    setError(null);
    setDone(null);
    start(async () => {
      const result = await answerOffer(v.id, accept, accept ? "" : message);
      if (result.status === "error") return setError(result.message);
      // Nothing else to do here, and the page now shows who has it.
      if (accept && spots.length === 1) return close();
      setDeclining(null);
      const who = <StaffName staff={v.staff}>{v.who}</StaffName>;
      setDone(accept ? <>{who} has the spot.</> : <>Offer declined. {who} will see that on the event and in My events.</>);
    });
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const changes: LeadChange[] = spots
      .filter((s) => !s.volunteers?.length)
      .map((s) => ({ groupId: s.groupId, role: s.role, from: s.current, to: valueOf(s) }))
      .filter((c) => c.from !== c.to);
    if (changes.length === 0) return close();
    setError(null);
    start(async () => {
      const result = await saveLeads(changes);
      if (result.status === "error") return setError(result.message);
      onSaved?.();
      close();
    });
  }

  // Inside the drawer's own form, so its buttons don't submit.
  const declineForm = (v?: Volunteer) =>
    v && (
      <div className="flex flex-col gap-4">
        <TextArea
          label={`Message to ${v.who}`}
          optional
          maxLength={500}
          rows={3}
          hint="They see this on the event and in My events."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={busy} onClick={() => answer(v, false)}>
            {busy ? "Declining…" : "Decline"}
          </Button>
          <Button variant="tertiary" size="sm" disabled={busy} onClick={() => setDeclining(null)}>
            Back
          </Button>
        </div>
      </div>
    );

  return (
    <Drawer open={open} onClose={close} title={title}>
      <form onSubmit={submit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <p className="font-semibold text-strong">{event}</p>
          <p className="text-small text-weak">{past ? "Say who really led and swept. They're listed under who was there." : "Anyone you choose is signed up as going."}</p>
          {seriesHref && (
            <TextLink as={KeepFromLink} href={seriesHref} className="self-start text-small">
              Choose for every date instead
            </TextLink>
          )}
        </div>
        <div role="status" className="empty:hidden">
          {done && <Alert tone="success" title={done} />}
        </div>
        {groups.map((group) => (
          <fieldset key={group[0].groupId} className="flex flex-col gap-4">
            <legend className="mb-3 font-semibold text-strong">{group[0].group}</legend>
            {group.map((s) => s.volunteers?.length ? (
              <div key={s.role} className="flex flex-col gap-3 rounded-md bg-sunken p-4">
                <p className="text-small font-semibold text-strong">{s.role === "lead" ? "Lead" : "Sweep"}</p>
                <Volunteers
                  volunteers={s.volunteers}
                  about={`${s.role}, ${s.group}`}
                  busy={busy}
                  onYes={(v) => answer(v, true)}
                  onNo={(v) => {
                    setMessage("");
                    setDeclining(v.id);
                  }}
                  answering={declining ? { id: declining, content: declineForm(s.volunteers.find((v) => v.id === declining)) } : undefined}
                />
              </div>
            ) : (
              <Select
                key={s.role}
                label={s.role === "lead" ? "Lead" : "Sweep"}
                optional={!filling}
                missing={`Please select a ${s.role} from the list`}
                name={spotName(s)}
                value={valueOf(s)}
                onChange={(e) => setChosen((now) => ({ ...now, [spotName(s)]: e.target.value }))}
              >
                <option value="">{filling ? "Choose a member" : "Not assigned"}</option>
                <PeopleOptions people={people} taken={takenSpots(held, s)} />
              </Select>
            ))}
          </fieldset>
        ))}
        {error && <Alert tone="error" title={error} />}
        <div className="flex flex-wrap items-center gap-4">
          {canChoose && (
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </Button>
          )}
          <Button variant={canChoose ? "tertiary" : "secondary"} onClick={close}>
            {canChoose ? "Close without saving" : "Close"}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}

/** Everyone who could do it, starting with those already coming. Anyone `taken` has another spot. */
export function PeopleOptions({ people, taken }: { people: LeadPerson[]; taken: Map<string, string> }) {
  const sections = [
    { label: "Going", people: people.filter((p) => p.reply === "going") },
    { label: "Maybe", people: people.filter((p) => p.reply === "maybe") },
    { label: "Haven't replied", people: people.filter((p) => p.reply === null) },
    { label: "Said not going", people: people.filter((p) => p.reply === "not_going") },
  ];
  return sections
    .filter((s) => s.people.length > 0)
    .map((s) => (
      <optgroup key={s.label} label={s.label}>
        {s.people.map((p) => (
          <option key={p.id} value={p.id} disabled={taken.has(p.id)}>
            {p.name}
            {taken.has(p.id) && ` (${taken.get(p.id)})`}
          </option>
        ))}
      </optgroup>
    ));
}

/** The "Leads and sweeps" button on an event's page, for all its pace groups. */
export function LeadsButton({
  event,
  spots,
  people,
  seriesHref,
  past,
}: {
  event: string;
  spots: LeadSpot[];
  people: LeadPerson[];
  seriesHref?: string;
  past?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // Spots, as on the Admin page: two people who want one spot are one thing to decide.
  const waiting = spots.filter((s) => s.volunteers?.length).length;
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Leads and sweeps
        {waiting > 0 && (
          <>
            <NavBadge tone="neutral">{waiting}</NavBadge>
            <span className="sr-only">, {waiting} with volunteers waiting</span>
          </>
        )}
      </Button>
      <LeadsDrawer
        open={open}
        onClose={() => setOpen(false)}
        title="Leads and sweeps"
        event={event}
        spots={spots}
        people={people}
        seriesHref={seriesHref}
        past={past}
      />
    </>
  );
}

/** What an admin needs to fill lead and sweep spots from an event's page. */
export type ManageLeads = { event: string; spots: LeadSpot[]; people: LeadPerson[] };

/**
 * An empty spot on an event's page that opens the drawer for just that spot.
 * Once it's filled it shows `children`, the plate of whoever has it.
 */
export function FillSpot({
  groupId,
  role,
  manage,
  children,
}: {
  groupId: string;
  role: LeadSpot["role"];
  manage: ManageLeads;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const spot = manage.spots.find((s) => s.groupId === groupId && s.role === role);
  if (!spot) return children;
  const waiting = Boolean(spot.volunteers?.length);
  return (
    <>
      {spot.current ? (
        children
      ) : (
        <RolePlate
          as="button"
          type="button"
          role={role}
          name={null}
          action={waiting ? "Review volunteers" : "Choose"}
          longAction={waiting}
          aria-label={
            waiting ? `Review volunteers to ${role}, ${spot.group}` : `Choose a ${role}, ${spot.group}`
          }
          onClick={() => setOpen(true)}
        />
      )}
      <LeadsDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={`Choose a ${role}`}
        event={manage.event}
        spots={[spot]}
        otherSpots={manage.spots.filter((s) => s !== spot)}
        people={manage.people}
      />
    </>
  );
}
