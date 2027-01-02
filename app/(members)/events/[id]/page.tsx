import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/BackLink";
import { EventDetail } from "@/components/EventDetail";
import { HereLink, KeepFromLink } from "@/components/HereLink";
import { MarkSeen } from "@/components/MarkSeen";
import { AddPeople } from "@/components/admin/AddPeople";
import { AdminBar } from "@/components/admin/AdminBar";
import { CancelButton } from "@/components/admin/CancelEvent";
import { EditPastEvent } from "@/components/admin/EditPastEvent";
import { FeatureButton } from "@/components/admin/FeatureButton";
import { LeadsButton, type ManageLeads } from "@/components/admin/LeadsDrawer";
import { ActionRow, Alert, CalendarIcon, CopyIcon, PencilIcon, StaffName } from "@/components/ui";
import { eventIn, readFrom } from "@/lib/back";
import { getAfterEvent } from "@/lib/after-event";
import { canManage, countLaterDates, getMyRole } from "@/lib/admin-events";
import { getCalendarEvent } from "@/lib/event-calendar";
import { getEditor } from "@/lib/editing";
import { getEventDetail, type EventDetail as Detail } from "@/lib/event-detail";
import { getCampSchedule, getEventTitle } from "@/lib/events";
import { formatDistance, formatShortDate, isDistanceName } from "@/lib/format";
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

/** Back to where the member came from, or the list. Another event, such as the team camp this is on, goes by its name. */
async function Back({ searchParams }: { searchParams: PageProps<"/events/[id]">["searchParams"] }) {
  const { from } = await searchParams;
  const back = readFrom(from) ?? { href: "/", label: "Upcoming" };
  const event = eventIn(from);
  const title = event && (await getEventTitle(event));
  return <BackLink href={back.href}>{title || back.label}</BackLink>;
}

/** The lead and sweep of the whole ride or of every pace group, with the distance in the name when there are several. */
function leadSpots(event: Detail): LeadSpot[] {
  const many = event.options.length > 1;
  const groups = [
    ...event.options.flatMap((o) => {
      const distance = isDistanceName(o.name, o.distanceKm) ? formatDistance(o.distanceKm!, event.myUnits) : o.name;
      return o.paceGroups.map((g) => ({ ...g, name: many ? [distance, g.name].filter(Boolean).join(" · ") : g.name }));
    }),
    ...event.paceGroups,
    ...(event.wholeRide ? [{ ...event.wholeRide, name: wholeName(event.type) }] : []),
  ];
  return groups.flatMap((g) =>
    (["lead", "sweep"] as const).map((role) => ({ groupId: g.id, group: g.name ?? wholeName(event.type), role, current: g[role]?.id ?? "" })),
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
        .map((o) => ({ id: o.id, who: o.who, staff: o.staff, note: o.note })),
    })),
    people: (people[event.id] ?? []).filter((p) => !event.absent.includes(p.id)),
  };
}

// Loads fresh for every visit, since RSVPs change all the time.
async function Event({ params }: { params: PageProps<"/events/[id]">["params"] }) {
  const { id } = await params;
  // A real visit only: the loads below read the clock and the member's data.
  await io();
  const [event, calendarEvent, origin, role] = await Promise.all([
    getEventDetail(id),
    getCalendarEvent(id),
    siteOrigin(),
    getMyRole(),
  ]);
  if (!event) notFound();
  // Admins look after every event; event managers Team Oregon's own and others they added.
  const manager = canManage(role, event);
  const schedule = event.type === "camp" ? await getCampSchedule(id) : undefined;
  const after = event.ended && !event.canceled ? await getAfterEvent(event) : undefined;
  const editor = manager ? await getEditor(id) : null;
  // Changing leads while someone has the form open would clash with it.
  const leadsOpen = manager && event.hasLeads && !event.canceled && !editor;
  const manage = leadsOpen ? await manageLeads(event) : undefined;
  const peopleToAdd = manager && after ? await getPeopleToAdd(id) : null;
  // Not while someone has the form open, and there's nothing to call off once it's over.
  const canCancel = manager && !editor && !event.ended;
  const laterDates = canCancel && event.series?.id ? await countLaterDates(event.series.id, event.startsAt) : 0;
  const calendar = calendarEvent && {
    google: googleEventUrl(calendarEvent.event, calendarEvent.units, origin),
    download: `/events/${id}/event.ics`,
  };
  return (
    <>
      {manager && (
        <AdminBar
          label={role === "admin" ? "Admin" : "Event manager"}
          waiting={manage?.spots.filter((s) => s.volunteers?.length).length}
        >
          {event.type === "camp" && !event.canceled && !event.ended && (
            <ActionRow as={HereLink} icon={CalendarIcon} href={`/admin/events/new?camp=${id}`}>
              Add to the schedule
            </ActionRow>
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
          {role === "admin" && !event.canceled && !event.ended && <FeatureButton id={id} featured={event.featured} />}
          <ActionRow as={HereLink} icon={CopyIcon} href={`/admin/events/new?copy=${id}`}>
            Duplicate
          </ActionRow>
          {event.locked ? (
            <EditPastEvent editor={editor} event={{ id, updatedAt: event.updatedAt, title: event.title, description: event.description, links: event.links }} />
          ) : (
            <ActionRow as={KeepFromLink} icon={PencilIcon} href={`/admin/events/${id}/edit`}>
              Edit event
            </ActionRow>
          )}
          {canCancel && (
            <CancelButton
              // Starts over, closed, once the event is canceled or restored.
              key={String(event.canceled)}
              id={id}
              event={`${event.title} · ${formatShortDate(event.startsAt)}`}
              canceled={event.canceled}
              isCamp={event.type === "camp"}
              laterDates={laterDates}
            />
          )}
        </AdminBar>
      )}
      {editor && (
        <Alert tone="warning" title={
            <>
              <StaffName staff="either">{editor}</StaffName> is editing this event
            </>
          }>
          Others can edit it when they&apos;re done.
        </Alert>
      )}
      <MarkSeen event={id} />
      <EventDetail event={event} calendar={calendar ?? undefined} schedule={schedule} after={after} manage={event.ended ? undefined : manage} />
    </>
  );
}
