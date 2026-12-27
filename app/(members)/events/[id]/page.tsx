import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventDetail } from "@/components/EventDetail";
import { MarkSeen } from "@/components/MarkSeen";
import { AddPeople } from "@/components/admin/AddPeople";
import { AdminBar } from "@/components/admin/AdminBar";
import { EditPastEvent } from "@/components/admin/EditPastEvent";
import { FeatureButton } from "@/components/admin/FeatureButton";
import { LeadsButton, type ManageLeads } from "@/components/admin/LeadsDrawer";
import { Alert, ButtonLink, ArrowLink } from "@/components/ui";
import { getAfterEvent } from "@/lib/after-event";
import { isAdmin } from "@/lib/admin-events";
import { getCalendarEvent } from "@/lib/event-calendar";
import { getEditor } from "@/lib/editing";
import { getEventDetail, type EventDetail as Detail } from "@/lib/event-detail";
import { getCampSchedule } from "@/lib/events";
import { formatDistance, formatMonth, formatShortDate, isDistanceName } from "@/lib/format";
import { googleEventUrl } from "@/lib/ical";
import { wholeName } from "@/lib/event-form";
import { getLeadPeople, type LeadSpot } from "@/lib/leads";
import { getWaitingOffers } from "@/lib/offers";
import { getPeopleToAdd } from "@/lib/people-to-add";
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
    <ArrowLink as={Link} href={href}>
      {children}
    </ArrowLink>
  );
}

/** Back to where the member came from: their events, a calendar day, or the list. */
async function Back({ searchParams }: { searchParams: PageProps<"/events/[id]">["searchParams"] }) {
  const { from } = await searchParams;
  if (from === "past") return <BackLink href="/me/past">Past events</BackLink>;
  if (from === "me") return <BackLink href="/me">My events</BackLink>;
  // A day on the calendar in My events.
  if (typeof from === "string" && /^me-\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(from)) {
    return <BackLink href={`/me?view=calendar&month=${from.slice(3, 10)}&day=${from.slice(3)}`}>My events</BackLink>;
  }
  if (typeof from === "string" && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(from)) {
    const month = from.slice(0, 7);
    return <BackLink href={`/calendar?month=${month}&day=${from}`}>{`Calendar, ${formatMonth(month)}`}</BackLink>;
  }
  const search = typeof from === "string" && /^(calendar-)?search:(.+)$/.exec(from);
  if (search) return <BackLink href={`${search[1] ? "/calendar" : "/"}?q=${encodeURIComponent(search[2])}`}>Search results</BackLink>;
  // From the schedule of a team camp, by its id.
  if (typeof from === "string" && /^[0-9a-f-]{36}$/i.test(from)) return <BackLink href={`/events/${from}`}>Team camp</BackLink>;
  return <BackLink href="/">Upcoming</BackLink>;
}

/** The lead and sweep of the whole ride or of every pace group, with the distance in the name when there are several. */
function leadSpots(event: Detail): LeadSpot[] {
  const many = event.options.length > 1;
  const groups = [
    ...event.options.flatMap((o) => {
      const distance = isDistanceName(o.name, o.distanceKm) ? formatDistance(o.distanceKm!, event.myUnits) : o.name;
      return o.paceGroups.map((g) => ({ ...g, name: many ? `${distance} · ${g.name}` : g.name }));
    }),
    ...event.paceGroups,
    ...(event.wholeRide ? [{ ...event.wholeRide, name: wholeName(event.type) }] : []),
  ];
  return groups.flatMap((g) =>
    (["lead", "sweep"] as const).map((role) => ({ groupId: g.id, group: g.name, role, current: g[role]?.id ?? "" })),
  );
}

/** For admins: every lead and sweep spot, who volunteered for it, and who could take it. */
async function manageLeads(event: Detail): Promise<ManageLeads> {
  const [offers, people] = await Promise.all([event.ended ? [] : getWaitingOffers(event.id), getLeadPeople([event.id])]);
  return {
    event: `${event.title} · ${formatShortDate(event.startsAt)}`,
    spots: leadSpots(event).map((s) => ({
      ...s,
      volunteers: offers
        .filter((o) => o.groupId === s.groupId && o.role === s.role)
        .map((o) => ({ id: o.id, who: o.who, note: o.note })),
    })),
    people: (people[event.id] ?? []).filter((p) => !event.absent.includes(p.id)),
  };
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
  const schedule = event.type === "camp" ? await getCampSchedule(id) : undefined;
  const after = event.ended && !event.canceled ? await getAfterEvent(event) : undefined;
  const editor = admin ? await getEditor(id) : null;
  // Changing leads while someone has the form open would clash with it.
  const canManage = admin && event.ledByTeam && !event.canceled && !editor;
  const manage = canManage ? await manageLeads(event) : undefined;
  const peopleToAdd = admin && after ? await getPeopleToAdd(id) : null;
  const calendar = calendarEvent && {
    google: googleEventUrl(calendarEvent.event, calendarEvent.units, origin),
    download: `/events/${id}/event.ics`,
  };
  return (
    <>
      {admin && (
        <AdminBar>
          {event.type === "camp" && !event.canceled && !event.ended && (
            <ButtonLink as={Link} href={`/admin/events/new?camp=${id}`} size="sm">
              Add to the schedule
            </ButtonLink>
          )}
          {manage && manage.spots.length > 0 && (
            <LeadsButton
              {...manage}
              past={event.ended}
              seriesHref={event.series && !event.ended ? `/admin/events/${id}/leads` : undefined}
            />
          )}
          {peopleToAdd && (
            <AddPeople eventId={id} event={`${event.title} · ${formatShortDate(event.startsAt)}`} people={peopleToAdd} />
          )}
          {!event.canceled && !event.ended && <FeatureButton id={id} featured={event.featured} />}
          <ButtonLink as={Link} href={`/admin/events/new?copy=${id}`} variant="secondary" size="sm">
            Duplicate
          </ButtonLink>
          {event.locked ? (
            <EditPastEvent editor={editor} event={{ id, updatedAt: event.updatedAt, title: event.title, description: event.description, links: event.links }} />
          ) : (
            <ButtonLink as={Link} href={`/admin/events/${id}/edit`} size="sm">
              Edit event
            </ButtonLink>
          )}
        </AdminBar>
      )}
      {editor && (
        <Alert tone="warning" title={`${editor} is editing this event`}>
          Other admins can edit it when they&apos;re done.
        </Alert>
      )}
      <MarkSeen event={id} />
      <EventDetail event={event} calendar={calendar ?? undefined} schedule={schedule} after={after} manage={event.ended ? undefined : manage} />
    </>
  );
}
