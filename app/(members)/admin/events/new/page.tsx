import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventForm } from "@/components/admin/EventForm";
import { Heading, TextLink } from "@/components/ui";
import { getFormChoices } from "@/lib/admin-events";
import { emptyEventForm } from "@/lib/event-form";

export const metadata: Metadata = {
  title: "New event · Team Oregon Calendar",
};

/** Admins only: add an event. */
export default function NewEventPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
      <TextLink as={Link} href="/admin" className="self-start text-small">
        ← Admin
      </TextLink>
      <Heading level={1}>New event</Heading>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <NewEvent />
      </Suspense>
    </main>
  );
}

async function NewEvent() {
  const choices = await getFormChoices();
  // Members who aren't admins get the same "not found" as a missing page.
  if (!choices) notFound();
  return <EventForm initial={emptyEventForm()} choices={choices} cancelHref="/admin" />;
}
