import type { Metadata } from "next";
import { Suspense } from "react";
import { UpcomingList } from "@/components/UpcomingList";
import { NewEventLink } from "@/components/admin/NewEventLink";
import { Heading } from "@/components/ui";
import { isAdmin } from "@/lib/admin-events";
import { getUpcomingEvents } from "@/lib/events";

export const metadata: Metadata = {
  title: "Upcoming · Team Oregon Calendar",
};

/** Home page: what's coming up in the next two months, by day. */
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <Heading level={1}>Upcoming</Heading>
      <Suspense fallback={<p className="text-weak">Loading events…</p>}>
        <Upcoming />
      </Suspense>
    </main>
  );
}

// Loads fresh for every visit, since RSVPs change all the time.
async function Upcoming() {
  const [{ events, todayKey }, admin] = await Promise.all([getUpcomingEvents(), isAdmin()]);
  return (
    <>
      {admin && <NewEventLink />}
      <UpcomingList events={events} todayKey={todayKey} />
    </>
  );
}
