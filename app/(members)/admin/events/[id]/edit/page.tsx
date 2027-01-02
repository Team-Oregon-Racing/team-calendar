import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AddSeriesDate } from "@/components/admin/AddSeriesDate";
import { EditGate } from "@/components/admin/EditGate";
import { EventDangerZone } from "@/components/admin/EventDangerZone";
import { EventForm } from "@/components/admin/EventForm";
import { ObraPanel } from "@/components/admin/ObraPanel";
import { Heading, ArrowLink } from "@/components/ui";
import { formAllowed, getEventForm, getFormChoices } from "@/lib/admin-events";
import { withFrom } from "@/lib/back";
import { getEditor } from "@/lib/editing";

export const metadata: Metadata = {
  title: "Edit event · Team Oregon Calendar",
};

/** Admins and event managers: change, cancel or delete an event. */
export default function EditEventPage({ params, searchParams }: PageProps<"/admin/events/[id]/edit">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <EditEvent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function EditEvent({ params, searchParams }: Pick<PageProps<"/admin/events/[id]/edit">, "params" | "searchParams">) {
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  // The event keeps its own way back.
  const back = withFrom(`/events/${id}`, from);
  const choices = await getFormChoices();
  if (!choices) notFound();
  const event = await getEventForm(id, choices.units);
  // Event managers only reach Team Oregon's own events, and others they added.
  if (!event || !formAllowed(choices, event)) notFound();
  // Once it's over, the few things that can still change are on its own page.
  if (event.locked) redirect(back);
  const editor = await getEditor(id);

  return (
    <>
      <div className="flex flex-col gap-3">
        <ArrowLink as={Link} href={back}>
          Back to the event
        </ArrowLink>
        <Heading level={1}>Edit {event.title}</Heading>
      </div>
      <EditGate eventId={id} editor={editor}>
        {event.obra && <ObraPanel id={id} obra={event.obra} />}
        {/* The key starts the form afresh when a reset changes the event under it. */}
        <EventForm
          key={event.version}
          initial={event.form}
          updatedAt={event.updatedAt}
          choices={choices}
          // Only admins can give a Team Oregon event someone else added to another organizer.
          teamOnly={!choices.admin && !event.addedByMe}
          cancelHref={back}
          series={event.series}
          canRepeat={event.obra === null}
        />
        {event.series && <AddSeriesDate id={id} />}
        <EventDangerZone
          id={id}
          canceled={event.canceled}
          fromObra={event.obra !== null}
          isCamp={event.form.type === "camp"}
          laterDates={event.series?.laterDates ?? 0}
        />
      </EditGate>
    </>
  );
}
