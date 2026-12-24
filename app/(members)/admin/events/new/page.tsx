import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventForm } from "@/components/admin/EventForm";
import { Heading, ArrowLink } from "@/components/ui";
import { getFormChoices } from "@/lib/admin-events";
import { emptyEventForm } from "@/lib/event-form";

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
  const [choices, { from }] = await Promise.all([getFormChoices(), searchParams]);
  // Members who aren't admins get the same "not found" as a missing page.
  if (!choices) notFound();
  // Back to wherever the admin came from.
  const back = from === "upcoming" ? { href: "/", label: "Upcoming" } : { href: "/admin", label: "Admin" };
  return (
    <>
      <ArrowLink as={Link} href={back.href}>
        {back.label}
      </ArrowLink>
      <Heading level={1}>New event</Heading>
      <EventForm initial={emptyEventForm()} choices={choices} cancelHref={back.href} />
    </>
  );
}
