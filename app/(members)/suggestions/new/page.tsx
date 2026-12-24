import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SuggestForm } from "@/components/SuggestForm";
import { ArrowLink, Heading } from "@/components/ui";
import { getFormChoices } from "@/lib/admin-events";
import { emptyEventForm } from "@/lib/event-form";

export const metadata: Metadata = {
  title: "Suggest an event · Team Oregon Calendar",
};

/** Any member: suggest an event for an admin to add. */
export default function SuggestPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
      <ArrowLink as={Link} href="/">
        Upcoming
      </ArrowLink>
      <div className="flex flex-col gap-3">
        <Heading level={1}>Suggest an event</Heading>
        <p className="text-weak">
          Fill in what you know. Anything with a * is needed, and you can choose Unknown for the organizer or TBD for
          the time. An admin looks at it before it goes on the calendar.
        </p>
      </div>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Suggest />
      </Suspense>
    </main>
  );
}

async function Suggest() {
  const choices = await getFormChoices(true);
  if (!choices) notFound();
  return <SuggestForm initial={emptyEventForm()} choices={choices} />;
}
