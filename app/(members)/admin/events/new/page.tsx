import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventForm } from "@/components/admin/EventForm";
import { Heading, ArrowLink } from "@/components/ui";
import { formAllowed, getEventForm, getFormChoices } from "@/lib/admin-events";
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

  // Starting from an event that's already there.
  const original = typeof copy === "string" ? await getEventForm(copy, choices.units) : null;
  if (original && !formAllowed(choices, original.form)) notFound();
  if (original) {
    const isCamp = original.form.type === "camp";
    return (
      <>
        <ArrowLink as={Link} href={`/events/${copy}`}>
          Back to the event
        </ArrowLink>
        <div className="flex flex-col gap-3">
          <Heading level={1}>Duplicate {original.title}</Heading>
          <p className="text-weak">
            Everything is copied except the date, replies, and leads and sweeps{isCamp && ", and the camp's schedule"}.
            Pick a new date, change what you like, then add it.
          </p>
        </div>
        <EventForm initial={duplicateForm(original.form)} choices={choices} cancelHref={`/events/${copy}`} />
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
        <ArrowLink as={Link} href={`/events/${id}`}>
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
          cancelHref={`/events/${id}`}
        />
      </>
    );
  }

  // Back to wherever the admin came from: Upcoming, a month of the calendar such as "2027-01", a day of it such as "2027-01-09", or Admin.
  const day = typeof from === "string" && isDay(from) ? from : null;
  const back =
    from === "upcoming"
      ? { href: "/", label: "Upcoming" }
      : day
        ? { href: `/calendar?month=${day.slice(0, 7)}&day=${day}`, label: "Calendar" }
        : typeof from === "string" && /^\d{4}-\d{2}$/.test(from)
          ? { href: `/calendar?month=${from}`, label: "Calendar" }
          : { href: "/admin", label: choices.admin ? "Admin" : "Manage" };
  return (
    <>
      <ArrowLink as={Link} href={back.href}>
        {back.label}
      </ArrowLink>
      <Heading level={1}>New event</Heading>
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
