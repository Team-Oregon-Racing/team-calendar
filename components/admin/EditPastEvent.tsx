"use client";

import { useState, useTransition, type FormEvent } from "react";
import { savePastEvent, type PastLink } from "@/app/(members)/events/[id]/past-actions";
import { EditGate } from "@/components/admin/EditGate";
import { ActionRow, Alert, Button, Drawer, Heading, PencilIcon, TextArea, TextInput } from "@/components/ui";

type Past = { id: string; updatedAt: string; title: string; description: string; links: PastLink[] };

/** "Edit event" once it's over: only the words and links, in a drawer. */
export function EditPastEvent({ event, editor }: { event: Past; editor: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionRow icon={PencilIcon} onClick={() => setOpen(true)}>
        Edit event
      </ActionRow>
      <Drawer open={open} onClose={() => setOpen(false)} title="Edit past event">
        <EditGate eventId={event.id} editor={editor}>
          <PastForm key={event.updatedAt} event={event} onClose={() => setOpen(false)} />
        </EditGate>
      </Drawer>
    </>
  );
}

function PastForm({ event, onClose }: { event: Past; onClose: () => void }) {
  const [title, setTitle] = useState(event.title);
  const [description, setDescription] = useState(event.description);
  // New links have no id yet, so each row gets its own key.
  const [links, setLinks] = useState(() => event.links.map((l) => ({ ...l, key: l.id })));
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const change = (key: string, patch: Partial<PastLink>) =>
    setLinks(links.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const result = await savePastEvent(event.id, {
        updatedAt: event.updatedAt,
        title,
        description,
        links: links.map(({ id, label, url }) => ({ id, label, url })),
      });
      if (result.status === "error") return setError(result.message);
      onClose();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <p className="text-small text-weak">
        This event is over, so its date, place and other details are locked. You can still change the title,
        description and links.
      </p>
      <TextInput label="Title" missing="Please enter a title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <TextArea label="Description" optional rows={5} value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Heading level={3} size={4}>
            Links
          </Heading>
          <p className="text-tiny text-weak">Such as results or photos.</p>
        </div>
        {links.map((l) => (
          <div key={l.key} className="flex flex-col gap-4 rounded-md border border-stroke-weak bg-sunken p-4">
            <TextInput
              label="Description"
              missing="Please enter a description for the link"
              placeholder="Photos"
              value={l.label}
              onChange={(e) => change(l.key, { label: e.target.value })}
            />
            <TextInput
              label="Web address"
              missing="Please enter the web address"
              type="url"
              inputMode="url"
              placeholder="https://…"
              value={l.url}
              onChange={(e) => change(l.key, { url: e.target.value })}
            />
            <Button
              variant="tertiary"
              tone="destructive"
              size="sm"
              className="self-start"
              onClick={() => setLinks(links.filter((x) => x.key !== l.key))}
            >
              Remove link
            </Button>
          </div>
        ))}
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() => setLinks([...links, { id: "", key: crypto.randomUUID(), label: "", url: "" }])}
        >
          Add link
        </Button>
      </div>
      {error && <Alert tone="error" title={error} />}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
        <Button variant="tertiary" onClick={onClose}>
          Close without saving
        </Button>
      </div>
    </form>
  );
}
