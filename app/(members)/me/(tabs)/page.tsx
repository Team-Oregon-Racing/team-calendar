import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EventDayGroups } from "@/components/EventDayGroups";
import { MonthGrid } from "@/components/MonthGrid";
import { MonthNav } from "@/components/MonthNav";
import { Accordion, BookmarkIcon, CalendarIcon, EmptyState, ListIcon, TextLink, ViewSwitch, cn } from "@/components/ui";
import { canceledLabels } from "@/lib/event-types";
import { getMyEvents, type EventSummary } from "@/lib/events";
import { dayKey, formatShortDate } from "@/lib/format";
import { getMyOffers, type Offer } from "@/lib/offers";

export const metadata: Metadata = {
  title: "My events · Team Oregon Calendar",
};

type Search = PageProps<"/me">["searchParams"];

/** The member's own upcoming events, as a list or, at /me?view=calendar, a month at a time. */
export default function MePage({ searchParams }: PageProps<"/me">) {
  return (
    <Suspense fallback={<p className="text-weak">Loading…</p>}>
      <Me searchParams={searchParams} />
    </Suspense>
  );
}

async function Me({ searchParams }: { searchParams: Search }) {
  const { view, month, day } = await searchParams;
  const calendar = view === "calendar";
  const [{ events, todayKey }, offers] = await Promise.all([getMyEvents(), getMyOffers()]);
  // Listed by themselves at the top, so they aren't missed among the rest.
  const canceled = events.filter((e) => e.canceled);
  const on = events.filter((e) => !e.canceled);

  return (
    <>
      {canceled.length > 0 && <Canceled events={canceled} />}
      {offers.length > 0 && <MyOffers offers={offers} />}

      <section aria-label="Coming up" className={cn("flex flex-col", calendar ? "gap-4" : "gap-6")}>
        {events.length === 0 ? (
          <EmptyState icon={BookmarkIcon} title="You haven't replied to any upcoming events yet">
            Find one on the <TextLink as={Link} href="/">upcoming list</TextLink> or the{" "}
            <TextLink as={Link} href="/calendar">calendar</TextLink>, and reply from its page.
          </EmptyState>
        ) : (
          <>
            <ViewSwitch
              label="Show my events as"
              views={[
                { href: "/me", label: "List", icon: ListIcon, current: !calendar },
                { href: "/me?view=calendar", label: "Calendar", icon: CalendarIcon, current: calendar },
              ]}
            />
            {calendar ? (
              <MyMonth events={events} todayKey={todayKey} askedMonth={month} askedDay={day} />
            ) : on.length > 0 ? (
              <EventDayGroups events={on} todayKey={todayKey} from="me" />
            ) : (
              <EmptyState icon={BookmarkIcon} title="Nothing else coming up">
                Everything you replied to is canceled. Find something new on the{" "}
                <TextLink as={Link} href="/">upcoming list</TextLink>.
              </EmptyState>
            )}
          </>
        )}
      </section>

      <p className="text-small text-weak">
        Want these in your own calendar app? Your calendar links are in{" "}
        <TextLink as={Link} href="/profile?tab=calendar-links">
          your profile
        </TextLink>
        .
      </p>
    </>
  );
}

/** A month of the member's events, from this month to the last one with anything in it. */
function MyMonth({
  events,
  todayKey,
  askedMonth,
  askedDay,
}: {
  events: EventSummary[];
  todayKey: string;
  askedMonth: unknown;
  askedDay: unknown;
}) {
  const first = todayKey.slice(0, 7);
  const last = events.map((e) => dayKey(e.endsAt ?? e.startsAt).slice(0, 7)).reduce((a, b) => (b > a ? b : a), first);
  const month =
    typeof askedMonth === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(askedMonth) && askedMonth >= first && askedMonth <= last
      ? askedMonth
      : first;
  return (
    <>
      <MonthNav month={month} thisMonth={first} base="/me?view=calendar&month=" first={first} last={last} />
      <MonthGrid
        key={month}
        month={month}
        events={events}
        todayKey={todayKey}
        initialDay={typeof askedDay === "string" && askedDay.startsWith(`${month}-`) ? askedDay : undefined}
        mine
        empty={
          <EmptyState icon={CalendarIcon} title="Nothing coming up on this day">
            Events that are over are under <TextLink as={Link} href="/me/past">Past</TextLink>.
          </EmptyState>
        }
      />
    </>
  );
}

/** Events the member was part of that won't happen, or not on that date. */
function Canceled({ events }: { events: EventSummary[] }) {
  return (
    <Accordion title="Canceled" count={events.length}>
      <ul className="flex flex-col gap-3">
        {events.map((e) => (
          <li key={e.id} className="flex flex-col gap-1">
            <p className="text-small text-strong">
              <TextLink as={Link} href={`/events/${e.id}?from=me`}>
                {e.title}
              </TextLink>
            </p>
            <p className="text-tiny text-weak">
              {[formatShortDate(e.startsAt), e.canceledPart && canceledLabels[e.canceledPart]].filter(Boolean).join(" · ")}
            </p>
          </li>
        ))}
      </ul>
    </Accordion>
  );
}

/** Where the member's offers to lead or sweep stand. */
function MyOffers({ offers }: { offers: Offer[] }) {
  const words = { waiting: "Waiting for an admin", accepted: "It's yours", declined: "Not this time", filled: "Someone else has it covered" };
  return (
    <Accordion title="You volunteered" count={offers.length}>
      <ul className="flex flex-col gap-3">
        {offers.map((o) => (
          <li key={o.id} className="flex flex-col gap-1">
            <p className="text-small text-strong">
              To {o.role}{" "}
              <TextLink as={Link} href={`/events/${o.eventId}?from=me`}>
                {o.title}
              </TextLink>
            </p>
            <p className="text-tiny text-weak">
              {[formatShortDate(o.startsAt), o.group, words[o.status]].filter(Boolean).join(" · ")}
              {o.reply && `: “${o.reply}”`}
            </p>
          </li>
        ))}
      </ul>
    </Accordion>
  );
}
