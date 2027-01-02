"use client";

import { useState } from "react";
import { saveSuggestion } from "@/app/(members)/suggestions/actions";
import { EventForm } from "@/components/admin/EventForm";
import { Card, TextArea } from "@/components/ui";
import type { EventForm as Form, FormChoices } from "@/lib/event-form";

/** The event form for members: it goes to the admins instead of the calendar. */
export function SuggestForm({
  initial,
  choices,
  suggestion,
  cancelHref = "/me/suggestions",
}: {
  initial: Form;
  choices: FormChoices;
  /** Set when changing one that's still waiting. */
  suggestion?: { id: string; note: string };
  /** Where discarding it goes. */
  cancelHref?: string;
}) {
  return (
    <EventForm
      initial={initial}
      choices={choices}
      action={saveSuggestion}
      suggesting
      cancelHref={cancelHref}
      submitLabel={suggestion ? "Save changes" : "Send to admins"}
      cancelLabel={suggestion ? "Discard changes" : "Discard suggestion"}
    >
      <Card>
        {suggestion && <input type="hidden" name="suggestion" value={suggestion.id} />}
        <NoteField initial={suggestion?.note ?? ""} />
      </Card>
    </EventForm>
  );
}

/** Keeps its own text, so that it's cleared along with the rest of the form. */
function NoteField({ initial }: { initial: string }) {
  const [note, setNote] = useState(initial);
  return (
    <TextArea
      label="Note for the admins"
      optional
      hint="Only admins see this. It isn't part of the event."
      name="note"
      rows={3}
      maxLength={2000}
      value={note}
      onChange={(e) => setNote(e.target.value)}
    />
  );
}
