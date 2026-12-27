import type { Metadata } from "next";
import { Suspense } from "react";
import { UpcomingList } from "@/components/UpcomingList";
import { Heading } from "@/components/ui";
import { getFilterChoices, getUpcomingEvents, searchEvents } from "@/lib/events";
import { cleanSearch } from "@/lib/search";

export const metadata: Metadata = {
  title: "Upcoming events · Team Oregon Calendar",
};

/** Home page: what's coming up in the next two months, or more with /?show=2, by day. /?q=coffee searches further ahead. */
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
  const { show, q: askedSearch } = await searchParams;
  const q = cleanSearch(askedSearch);
  const [upcoming, filterChoices, results] = await Promise.all([
    getUpcomingEvents(show),
    getFilterChoices(),
    q ? searchEvents(q, false) : null,
  ]);
  return <UpcomingList {...upcoming} filterChoices={filterChoices} q={q} results={results} />;
}
