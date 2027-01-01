import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventForm } from "@/components/admin/EventForm";
import { ArrowLink, ButtonLink, Heading } from "@/components/ui";
import { formAllowed, getEventForm, getFormChoices } from "@/lib/admin-events";
import { eventIn, readFrom, withFrom } from "@/lib/back";
import { emptyEventForm } from "@/lib/event-form";
import { duplicateForm } from "@/lib/series";

export const metadata: Metadata = {
  title: "New event · Team Oregon Calendar",
};

/** Admins only: add an event. */
export default function NewEventPage({ searchParams }: PageProps<"/admin/events/new">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <NewEvent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function NewEvent({ searchParams }: Pick<PageProps<"/admin/events/new">, "searchParams">) {
  const [choices, { from, camp: campId, copy }] = await Promise.all([getFormChoices(), searchParams]);
  // Members who aren't admins get the same "not found" as a missing page.
  if (!choices) notFound();

  // From an event's own page, which keeps where the admin came from before it.
  const before = eventIn(from) && new URLSearchParams(String(from).split("?")[1]).get("from");

  // Starting from an event that's already there.
  const original = typeof copy === "string" ? await getEventForm(copy, choices.units) : null;
  if (original && !formAllowed(choices, original.form)) notFound();
  if (original) {
    const isCamp = original.form.type === "camp";
    return (
      <>
        <ArrowLink as={Link} href={withFrom(`/events/${copy}`, before)}>
          Back to the event
        </ArrowLink>
        <div className="flex flex-col gap-3">
          <Heading level={1}>Duplicate {original.title}</Heading>
          <p className="text-weak">
            Everything is copied except the date, replies, and leads and sweeps{isCamp && ", and the camp's schedule"}.
            Pick a new date, change what you like, then add it.
          </p>
        </div>
        <EventForm initial={duplicateForm(original.form)} choices={choices} cancelHref={withFrom(`/events/${copy}`, before)} />
      </>
    );
  }

  // Adding to a team camp's schedule: starts with the camp's first day and place.
  const camp = typeof campId === "string" ? await getEventForm(campId, choices.units) : null;
  if (camp && !formAllowed(choices, camp.form)) notFound();
  if (camp?.form.type === "camp") {
    const { id = "", startDate, locationName, address, mapUrl, organizerId } = camp.form;
    return (
      <>
        <ArrowLink as={Link} href={withFrom(`/events/${id}`, before)}>
          {camp.title}
        </ArrowLink>
        <Heading level={1}>Add to {camp.title}</Heading>
        <EventForm
          // Camps are for the team, and so is what's on their schedule.
          initial={{
            ...emptyEventForm(),
            audience: "team",
            campId: id,
            startDate,
            locationName,
            address,
            mapUrl,
            organizerId,
          }}
          choices={choices}
          cancelHref={withFrom(`/events/${id}`, before)}
        />
      </>
    );
  }

  // Added from a day of the calendar, such as "2027-01-09": that's the date.
  const day = typeof from === "string" && isDay(from) ? from : null;
  const back = readFrom(from) ?? { href: "/admin", label: choices.admin ? "Admin" : "Manage" };
  return (
    <>
      <ArrowLink as={Link} href={back.href}>
        {back.label}
      </ArrowLink>
      <div className="flex flex-col gap-4">
        <Heading level={1}>New event</Heading>
        {!choices.admin && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-md bg-fill-brand-weak p-4">
            <p className="text-strong">This is for Team Oregon&apos;s events. Is it another org&apos;s?</p>
            <ButtonLink
              as={Link}
              href={withFrom("/suggestions/new", typeof from === "string" ? from : null)}
              variant="secondary"
              size="sm"
            >
              Suggest it instead
            </ButtonLink>
          </div>
        )}
      </div>
      <EventForm
        initial={day ? { ...emptyEventForm(), startDate: day } : emptyEventForm()}
        choices={choices}
        cancelHref={back.href}
      />
    </>
  );
}

/** A real date, such as "2027-01-09", and not "2027-02-31". */
function isDay(text: string) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text) ? new Date(`${text}T00:00:00Z`) : null;
  return !!date && !isNaN(date.getTime()) && date.toISOString().startsWith(text);
}
