"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { saveLeads, type LeadChange } from "@/app/(members)/admin/leads/actions";
import { Alert, Button, Drawer, Select, TextLink } from "@/components/ui";
import type { LeadPerson, LeadSpot } from "@/lib/leads";

/** Names one spot among all of them. */
export const spotName = (s: LeadSpot) => `${s.groupId} ${s.role}`;

/** Chooses leads and sweeps in a drawer, without opening the whole event form. */
export function LeadsDrawer({
  open,
  onClose,
  onSaved,
  title,
  event,
  spots,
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
  people: LeadPerson[];
  /** For a recurring event: where to choose for all of its dates. */
  seriesHref?: string;
  /** The event is over, so this says who really led and swept. */
  past?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const groups = [...new Set(spots.map((s) => s.groupId))].map((id) => spots.filter((s) => s.groupId === id));

  // Opened to fill one empty spot, so someone has to be chosen.
  const filling = spots.length === 1 && !spots[0].current;

  function close() {
    setError(null);
    onClose();
  }

  // Not a form action: React would clear the choices after an error.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const changes: LeadChange[] = spots
      .map((s) => ({ groupId: s.groupId, role: s.role, from: s.current, to: String(form.get(spotName(s)) ?? "") }))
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

  return (
    <Drawer open={open} onClose={close} title={title}>
      <form onSubmit={submit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <p className="font-semibold text-strong">{event}</p>
          <p className="text-small text-weak">{past ? "Say who really led and swept. They're listed under who was there." : "Anyone you choose is signed up as going."}</p>
          {seriesHref && (
            <TextLink as={Link} href={seriesHref} className="self-start text-small">
              Choose for every date instead
            </TextLink>
          )}
        </div>
        {groups.map((group) => (
          <fieldset key={group[0].groupId} className="flex flex-col gap-4">
            <legend className="mb-3 font-semibold text-strong">{group[0].group}</legend>
            {group.map((s) => (
              <Select
                key={s.role}
                label={s.role === "lead" ? "Lead" : "Sweep"}
                optional={!filling}
                missing={`Please select a ${s.role} from the list`}
                name={spotName(s)}
                defaultValue={s.current}
              >
                <option value="">{filling ? "Choose a member" : "Not assigned"}</option>
                <PeopleOptions people={people} />
              </Select>
            ))}
          </fieldset>
        ))}
        {error && <Alert tone="error" title={error} />}
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
          <Button variant="tertiary" onClick={close}>
            Close without saving
          </Button>
        </div>
      </form>
    </Drawer>
  );
}

/** Everyone who could do it, starting with those already coming. */
export function PeopleOptions({ people }: { people: LeadPerson[] }) {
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
          <option key={p.id} value={p.id}>
            {p.name}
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
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Leads and sweeps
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
