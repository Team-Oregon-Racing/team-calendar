import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventDetail } from "@/components/EventDetail";
import { TextLink } from "@/components/ui";
import { getEventDetail } from "@/lib/event-detail";

export async function generateMetadata({ params }: PageProps<"/events/[id]">): Promise<Metadata> {
  const event = await getEventDetail((await params).id);
  return { title: `${event?.title ?? "Event"} · Team Oregon Calendar` };
}

/** One event: details, distances or categories, pace groups and who's going. */
export default function EventPage({ params }: PageProps<"/events/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <TextLink as={Link} href="/" className="self-start text-small">
        ← Upcoming
      </TextLink>
      <Suspense fallback={<p className="text-weak">Loading event…</p>}>
        <Event params={params} />
      </Suspense>
    </main>
  );
}

// Loads fresh for every visit, since RSVPs change all the time.
async function Event({ params }: { params: PageProps<"/events/[id]">["params"] }) {
  const event = await getEventDetail((await params).id);
  if (!event) notFound();
  return <EventDetail event={event} />;
}
