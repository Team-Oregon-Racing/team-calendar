"use client";

import { useState, useTransition, type FormEvent } from "react";
import { deleteOrganizer, saveOrganizer, type OrganizerState } from "@/app/(members)/admin/organizers/actions";
import { OrganizerLogos } from "@/components/admin/OrganizerLogos";
import { Alert, Button, Card, Drawer, PartnerLogo, TextInput } from "@/components/ui";
import type { Organizer } from "@/lib/organizers";

const countEvents = (n: number) => (n === 0 ? "No events" : n === 1 ? "1 event" : `${n} events`);

/** The list of organizers, each with a drawer to change or delete it. */
export function OrganizerList({ organizers }: { organizers: Organizer[] }) {
  // By id, so the drawer shows a new logo as soon as it's saved.
  const [editingId, setEditing] = useState<string | null>(null);
  const editing = organizers.find((o) => o.id === editingId) ?? null;
  const [done, setDone] = useState<string | null>(null);
  const open = (id: string) => {
    setDone(null);
    setEditing(id);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-small text-weak">Who an event can be organized by. A new name shows on all of their events.</p>
        <Button size="sm" onClick={() => open("new")}>
          Add organizer
        </Button>
      </div>
      <div role="status" className="empty:hidden">
        {done && <Alert tone="success" title={done} />}
      </div>
      <Card size="sm">
        <ul className="flex flex-col divide-y divide-stroke-weak">
          {organizers.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
              <div className="flex min-w-0 flex-col gap-1">
                {o.logo && <PartnerLogo {...o.logo} />}
                <p className="font-semibold break-words text-strong">{o.name}</p>
                <p className="text-small break-words text-weak">
                  {[countEvents(o.events), o.website].filter(Boolean).join(" · ")}
                </p>
              </div>
              <Button variant="secondary" size="sm" aria-label={`Edit ${o.name}`} onClick={() => open(o.id)}>
                Edit
              </Button>
            </li>
          ))}
        </ul>
      </Card>
      <Drawer
        open={editingId !== null}
        onClose={() => setEditing(null)}
        title={editingId === "new" ? "Add organizer" : "Edit organizer"}
      >
        <OrganizerForm
          organizer={editing}
          onClose={() => setEditing(null)}
          onDone={(message) => {
            setDone(message);
            setEditing(null);
          }}
        />
      </Drawer>
    </>
  );
}

function OrganizerForm({
  organizer,
  onClose,
  onDone,
}: {
  organizer: Organizer | null;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [error, setError] = useState<Extract<OrganizerState, { status: "error" }> | null>(null);
  const errorOn = (field: string) => (error?.field === field ? error.message : undefined);
  const [confirming, setConfirming] = useState(false);
  const [busy, start] = useTransition();

  const run = (action: () => Promise<OrganizerState>, message: string) => {
    setError(null);
    start(async () => {
      const result = await action();
      if (result.status === "error") setError(result);
      else onDone(message);
    });
  };

  // Not a form action: React would clear the fields after an error.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    run(
      () => saveOrganizer(organizer?.id ?? null, name, String(data.get("website") ?? ""), String(data.get("clubUrl") ?? "")),
      organizer ? `${name} is saved.` : `${name} is on the list.`,
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <TextInput
        label="Name"
        name="name"
        missing="Please enter a name"
        error={errorOn("name")}
        defaultValue={organizer?.name}
        maxLength={120}
      />
      <TextInput
        label="Website"
        name="website"
        error={errorOn("website")}
        optional
        inputMode="url"
        placeholder="example.com"
        hint="Races from OBRA with this website get this organizer."
        defaultValue={organizer?.website}
      />
      <TextInput
        label="Ride with GPS club page"
        name="clubUrl"
        error={errorOn("clubUrl")}
        optional
        type="url"
        inputMode="url"
        placeholder="https://ridewithgps.com/clubs/…"
        hint="Linked from all of their events."
        defaultValue={organizer?.clubUrl}
      />
      {error && !error.field && <Alert tone="error" title={error.message} />}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : organizer ? "Save" : "Add organizer"}
        </Button>
        <Button variant="tertiary" onClick={onClose}>
          Close without saving
        </Button>
      </div>

      {organizer && !organizer.isTeam && (
        <div className="border-t border-stroke-weak pt-6">
          <OrganizerLogos organizer={organizer} />
        </div>
      )}

      {organizer && (
        <div className="flex flex-col items-start gap-4 border-t border-stroke-weak pt-6">
          {organizer.isTeam ? (
            <p className="text-small text-weak">This is our own team, so it can&apos;t be deleted.</p>
          ) : organizer.events > 0 ? (
            <p className="text-small text-weak">
              Can&apos;t be deleted while it has {countEvents(organizer.events)}. Give those another organizer first.
            </p>
          ) : confirming ? (
            <>
              <p className="font-semibold text-strong">Delete {organizer.name} from the list?</p>
              <div className="flex flex-wrap items-center gap-4">
                <Button
                  tone="destructive"
                  size="sm"
                  disabled={busy}
                  onClick={() => run(() => deleteOrganizer(organizer.id), `${organizer.name} is deleted.`)}
                >
                  Yes, delete
                </Button>
                <Button variant="tertiary" size="sm" onClick={() => setConfirming(false)}>
                  Keep it
                </Button>
              </div>
            </>
          ) : (
            <Button variant="tertiary" tone="destructive" size="sm" onClick={() => setConfirming(true)}>
              Delete organizer
            </Button>
          )}
        </div>
      )}
    </form>
  );
}
