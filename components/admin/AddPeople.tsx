"use client";

import { useState, useTransition, type FormEvent } from "react";
import { addPeople } from "@/app/(members)/events/[id]/after-actions";
import { ActionRow, Alert, Button, Checkbox, ChoiceGroup, Drawer, PersonAddIcon, StaffName, TextInput } from "@/components/ui";
import type { PersonToAdd } from "@/lib/people-to-add";

/** The "Add attendees" button on a past event's page, for those who came but aren't listed. */
export function AddPeople({ eventId, event, people }: { eventId: string; event: string; people: PersonToAdd[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionRow icon={PersonAddIcon} onClick={() => setOpen(true)}>
        Add attendees
      </ActionRow>
      <Drawer open={open} onClose={() => setOpen(false)} title="Add attendees">
        {open && <PeopleForm eventId={eventId} event={event} people={people} onClose={() => setOpen(false)} />}
      </Drawer>
    </>
  );
}

function PeopleForm({ eventId, event, people, onClose }: { eventId: string; event: string; people: PersonToAdd[]; onClose: () => void }) {
  const [chosen, setChosen] = useState(() => new Set(people.filter((p) => p.added).map((p) => p.id)));
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const found = people.filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()));

  function toggle(id: string) {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const add = people.filter((p) => !p.added && chosen.has(p.id)).map((p) => p.id);
    const remove = people.filter((p) => p.added && !chosen.has(p.id)).map((p) => p.id);
    if (add.length + remove.length === 0) return onClose();
    setError(null);
    start(async () => {
      const result = await addPeople(eventId, add, remove);
      if (result.status === "error") return setError(result.message);
      onClose();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-strong">{event}</p>
        <p className="text-small text-weak">
          Only members who aren&apos;t on the list yet are here. Anyone who said they couldn&apos;t make it is left out.
        </p>
      </div>
      {people.length === 0 ? (
        <p className="text-strong">There&apos;s no one left to add.</p>
      ) : (
        <>
          <TextInput label="Find a member" type="search" optional value={search} onChange={(e) => setSearch(e.target.value)} />
          <ChoiceGroup marker={false} legend="Who was there?" hint="Untick someone to take them off again.">
            {found.map((p) => (
              <Checkbox key={p.id} label={<StaffName staff={p.staff}>{p.name}</StaffName>} checked={chosen.has(p.id)} onChange={() => toggle(p.id)} />
            ))}
          </ChoiceGroup>
          {found.length === 0 && <p className="text-small text-weak">No one by that name is left to add.</p>}
        </>
      )}
      {error && <Alert tone="error" title={error} />}
      <div className="flex flex-wrap items-center gap-4">
        {people.length > 0 && (
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        )}
        <Button variant="tertiary" onClick={onClose}>
          {people.length > 0 ? "Close without saving" : "Close"}
        </Button>
      </div>
    </form>
  );
}
