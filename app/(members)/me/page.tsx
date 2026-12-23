import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EventDayGroups } from "@/components/EventDayGroups";
import { Heading, TextLink } from "@/components/ui";
import { getMyEvents } from "@/lib/events";

export const metadata: Metadata = {
  title: "My events · Team Oregon Calendar",
};

/** The member's own upcoming events. */
export default function MePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <Heading level={1}>My events</Heading>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Me />
      </Suspense>
    </main>
  );
}

async function Me() {
  const { events, todayKey } = await getMyEvents();

  return (
    <>
      <section aria-label="Coming up" className="flex flex-col gap-6">
        {events.length === 0 ? (
          <div className="flex flex-col items-start gap-2 rounded-lg border border-stroke-weak bg-sunken p-6">
            <p className="text-strong">You haven&apos;t replied to any upcoming events yet.</p>
            <p className="text-small text-weak">
              Find one on the <TextLink as={Link} href="/">upcoming list</TextLink> or the{" "}
              <TextLink as={Link} href="/calendar">calendar</TextLink>, and reply from its page.
            </p>
          </div>
        ) : (
          <EventDayGroups events={events} todayKey={todayKey} from="me" />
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
