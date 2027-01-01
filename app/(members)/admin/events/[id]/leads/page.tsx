import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SeriesLeads } from "@/components/admin/SeriesLeads";
import { ArrowLink, Heading } from "@/components/ui";
import { canAddEvents } from "@/lib/admin-events";
import { withFrom } from "@/lib/back";
import { getLeadDates, getLeadPeople } from "@/lib/leads";

export const metadata: Metadata = {
  title: "Leads and sweeps · Team Oregon Calendar",
};

/** Admins only: who leads and sweeps each date of a recurring event. */
export default function SeriesLeadsPage({ params, searchParams }: PageProps<"/admin/events/[id]/leads">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Leads params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Leads({ params, searchParams }: Pick<PageProps<"/admin/events/[id]/leads">, "params" | "searchParams">) {
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  // Leads are only on Team Oregon's events, which event managers look after too.
  if (!(await canAddEvents())) notFound();
  const event = await getLeadDates(id);
  if (!event) notFound();
  const people = await getLeadPeople(event.dates.map((d) => d.id));
  return (
    <>
      <ArrowLink as={Link} href={withFrom(`/events/${id}`, from)}>
        Back to the event
      </ArrowLink>
      <div className="flex flex-col gap-3">
        <Heading level={1}>Leads and sweeps</Heading>
        <p className="text-weak">
          {event.title}, date by date. Anyone you choose is signed up as going. You can leave spots empty and come back.
        </p>
      </div>
      <SeriesLeads dates={event.dates} people={people} />
    </>
  );
}
