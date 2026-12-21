import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventDetail } from "@/components/EventDetail";
import { ButtonLink, TextLink } from "@/components/ui";
import { isAdmin } from "@/lib/admin-events";
import { getCalendarEvent } from "@/lib/event-calendar";
import { getEventDetail } from "@/lib/event-detail";
import { googleEventUrl } from "@/lib/ical";
import { siteOrigin } from "@/lib/site";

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
  const { id } = await params;
  // A real visit only: the loads below read the clock and the member's data.
  await io();
  const [event, calendarEvent, origin, admin] = await Promise.all([
    getEventDetail(id),
    getCalendarEvent(id),
    siteOrigin(),
    isAdmin(),
  ]);
  if (!event) notFound();
  const calendar = calendarEvent && {
    google: googleEventUrl(calendarEvent.event, calendarEvent.units, origin),
    download: `/events/${id}/event.ics`,
  };
  return (
    <>
      {admin && (
        <ButtonLink as={Link} href={`/admin/events/${id}/edit`} size="sm" className="self-start">
          Edit event
        </ButtonLink>
      )}
      <EventDetail event={event} calendar={calendar ?? undefined} />
    </>
  );
}
