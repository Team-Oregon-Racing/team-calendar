import type { Metadata } from "next";
import { Suspense } from "react";
import { UpcomingList } from "@/components/UpcomingList";
import { Heading } from "@/components/ui";
import { getFilterChoices, getUpcomingEvents } from "@/lib/events";

export const metadata: Metadata = {
  title: "Upcoming events · Team Oregon Calendar",
};

/** Home page: what's coming up in the next two months, or more with /?show=2, by day. */
export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <Heading level={1}>Upcoming events</Heading>
      <Suspense fallback={<p className="text-weak">Loading events…</p>}>
        <Upcoming searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// Loads fresh for every visit, since RSVPs change all the time.
async function Upcoming({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const { show } = await searchParams;
  const [upcoming, filterChoices] = await Promise.all([getUpcomingEvents(show), getFilterChoices()]);
  return <UpcomingList {...upcoming} filterChoices={filterChoices} />;
}
