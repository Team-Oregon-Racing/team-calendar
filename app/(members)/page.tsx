import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { UpcomingList } from "@/components/UpcomingList";
import { ButtonLink, Heading } from "@/components/ui";
import { isAdmin } from "@/lib/admin-events";
import { getFilterChoices, getUpcomingEvents } from "@/lib/events";

export const metadata: Metadata = {
  title: "Upcoming · Team Oregon Calendar",
};

/** Home page: what's coming up in the next two months, by day. */
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Heading level={1}>Upcoming</Heading>
        <Suspense fallback={null}>
          <AddButton />
        </Suspense>
      </div>
      <Suspense fallback={<p className="text-weak">Loading events…</p>}>
        <Upcoming />
      </Suspense>
    </main>
  );
}

/** Admins add events themselves; everyone else suggests them. */
async function AddButton() {
  const admin = await isAdmin();
  return (
    <ButtonLink as={Link} href={admin ? "/admin/events/new?from=upcoming" : "/suggestions/new"} size="sm">
      {admin ? "Add event" : "Suggest an event"}
    </ButtonLink>
  );
}

// Loads fresh for every visit, since RSVPs change all the time.
async function Upcoming() {
  const [{ events, todayKey }, filterChoices] = await Promise.all([getUpcomingEvents(), getFilterChoices()]);
  return <UpcomingList events={events} todayKey={todayKey} filterChoices={filterChoices} />;
}
