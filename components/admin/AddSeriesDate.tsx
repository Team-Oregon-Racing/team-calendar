"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { addSeriesDate, type SaveState } from "@/app/(members)/admin/events/actions";
import { Alert, Button, Card, Heading, TextInput } from "@/components/ui";

const idle: SaveState = { status: "idle" };

/** Adds one more date to a recurring event, as a copy of the one being edited. */
export function AddSeriesDate({ id }: { id: string }) {
  const from = useSearchParams().get("from");
  const [state, add, adding] = useActionState(addSeriesDate.bind(null, id), idle);
  return (
    <section className="flex flex-col gap-4">
      <Heading level={2} size={3}>
        Add another date
      </Heading>
      <Card className="flex flex-col gap-6">
        <p className="text-small text-weak">
          Copies this event as it was last saved to a new date, without its leads and sweeps.
        </p>
        {state.status === "error" && <Alert tone="error" title={state.message} />}
        <form action={add}>
          {from && <input type="hidden" name="from" value={from} />}
          <TextInput
            label="Date"
            type="date"
            name="date"
            missing="Please choose a date"
            action={
              <Button type="submit" variant="secondary" disabled={adding}>
                {adding ? "Adding…" : "Add date"}
              </Button>
            }
          />
        </form>
      </Card>
    </section>
  );
}
