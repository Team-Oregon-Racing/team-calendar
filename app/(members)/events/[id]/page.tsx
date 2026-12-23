import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventDetail } from "@/components/EventDetail";
import { AdminBar } from "@/components/admin/AdminBar";
import { ButtonLink, TextLink } from "@/components/ui";
import { isAdmin } from "@/lib/admin-events";
import { getCalendarEvent } from "@/lib/event-calendar";
import { getEventDetail } from "@/lib/event-detail";
import { formatMonth } from "@/lib/format";
import { googleEventUrl } from "@/lib/ical";
import { siteOrigin } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/events/[id]">): Promise<Metadata> {
  const event = await getEventDetail((await params).id);
  return { title: `${event?.title ?? "Event"} · Team Oregon Calendar` };
}

/** One event: details, distances or categories, pace groups and who's going. */
export default function EventPage({ params, searchParams }: PageProps<"/events/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <Suspense fallback={<BackLink href="/">Upcoming</BackLink>}>
        <Back searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<p className="text-weak">Loading event…</p>}>
        <Event params={params} />
      </Suspense>
    </main>
  );
}

function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <TextLink as={Link} href={href} className="self-start text-small">
      ← {children}
    </TextLink>
  );
}

/** Back to where the member came from: their events, a calendar day, or the list. */
async function Back({ searchParams }: { searchParams: PageProps<"/events/[id]">["searchParams"] }) {
  const { from } = await searchParams;
  if (from === "me") return <BackLink href="/me">My events</BackLink>;
  if (typeof from === "string" && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(from)) {
    const month = from.slice(0, 7);
    return <BackLink href={`/calendar?month=${month}&day=${from}`}>{`Calendar, ${formatMonth(month)}`}</BackLink>;
  }
  return <BackLink href="/">Upcoming</BackLink>;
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
        <AdminBar>
          <ButtonLink as={Link} href={`/admin/events/${id}/edit`} size="sm">
            Edit event
          </ButtonLink>
        </AdminBar>
      )}
      <EventDetail event={event} calendar={calendar ?? undefined} />
    </>
  );
}
