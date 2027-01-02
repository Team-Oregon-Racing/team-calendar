import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/BackLink";
import { SuggestForm } from "@/components/SuggestForm";
import { Heading } from "@/components/ui";
import { getFormChoices } from "@/lib/admin-events";
import { dayIn, readFrom } from "@/lib/back";
import { emptyEventForm } from "@/lib/event-form";

export const metadata: Metadata = {
  title: "Suggest an event · Team Oregon Calendar",
};

/** Any member: suggest an event for an admin to add. */
export default function SuggestPage({ searchParams }: PageProps<"/suggestions/new">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
      <Suspense fallback={<BackLink href="/">Upcoming</BackLink>}>
        <Back searchParams={searchParams} />
      </Suspense>
      <div className="flex flex-col gap-3">
        <Heading level={1}>Suggest an event</Heading>
        <p className="text-weak">
          Fill in what you know. Anything with a * is needed, and you can choose Unknown for the organizer or TBD for
          the time. An admin looks at it before it goes on the calendar.
        </p>
      </div>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Suggest searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

type Asked = Pick<PageProps<"/suggestions/new">, "searchParams">;

const backTo = async ({ searchParams }: Asked) => readFrom((await searchParams).from) ?? { href: "/", label: "Upcoming" };

async function Back(asked: Asked) {
  const back = await backTo(asked);
  return <BackLink href={back.href}>{back.label}</BackLink>;
}

async function Suggest(asked: Asked) {
  const [choices, back, { from }] = await Promise.all([getFormChoices(true), backTo(asked), asked.searchParams]);
  if (!choices) notFound();
  // Suggested from a day of the calendar: that's the date.
  const day = dayIn(from);
  const initial = day ? { ...emptyEventForm(), startDate: day } : emptyEventForm();
  return <SuggestForm initial={initial} choices={choices} cancelHref={back.href} />;
}
