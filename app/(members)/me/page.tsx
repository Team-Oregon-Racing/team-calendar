import type { Metadata } from "next";
import { Suspense } from "react";
import { AppearanceChoice } from "@/components/AppearanceChoice";
import { CalendarLinks } from "@/components/CalendarLinks";
import { EventDayGroups } from "@/components/EventDayGroups";
import { MyDetailsForm } from "@/components/MyDetailsForm";
import { Card, Heading, TextLink } from "@/components/ui";
import { getMyEvents } from "@/lib/events";
import { getMyProfile } from "@/lib/me";

export const metadata: Metadata = {
  title: "My events · Team Oregon Calendar",
};

/** The member's own events, private calendar links and settings. */
export default function MePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-8 sm:px-8">
      <Heading level={1}>My events</Heading>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Me />
      </Suspense>
    </main>
  );
}

async function Me() {
  const [{ events, todayKey }, profile] = await Promise.all([getMyEvents(), getMyProfile()]);

  return (
    <>
      <section aria-label="Coming up" className="flex flex-col gap-6">
        {events.length === 0 ? (
          <div className="flex flex-col items-start gap-2 rounded-lg border border-stroke-weak bg-sunken p-6">
            <p className="text-strong">You haven&apos;t replied to any upcoming events yet.</p>
            <p className="text-small text-weak">
              Find one on the <TextLink href="/">upcoming list</TextLink> or the{" "}
              <TextLink href="/calendar">calendar</TextLink>, and reply from its page.
            </p>
          </div>
        ) : (
          <EventDayGroups events={events} todayKey={todayKey} from="me" />
        )}
      </section>

      <section aria-labelledby="calendar-links" className="flex flex-col gap-4">
        <Heading level={2} size={3}>
          <span id="calendar-links">Calendar links</span>
        </Heading>
        <p className="text-small text-weak">
          Add one of these to Google Calendar, Apple Calendar or Outlook, and club events appear there and stay up
          to date. Each link is private to you: anyone who has it can see the calendar, so don&apos;t share it.
        </p>
        <p className="text-small text-weak">
          Google Calendar checks for changes on its own schedule, often only every 12 to 24 hours, so a new or
          changed event can take a day to appear there. This page and the event pages are always up to date.
        </p>
        <Card>
          <CalendarLinks feeds={profile.feeds} />
        </Card>
      </section>

      <section aria-labelledby="your-details" className="flex flex-col gap-4">
        <Heading level={2} size={3}>
          <span id="your-details">Your details</span>
        </Heading>
        {profile.email && <p className="text-small text-weak">Signed in as {profile.email}</p>}
        <Card>
          <MyDetailsForm profile={{ name: profile.name, units: profile.units, wtfnb: profile.wtfnb }} />
        </Card>
        <Card>
          <AppearanceChoice />
        </Card>
      </section>
    </>
  );
}
