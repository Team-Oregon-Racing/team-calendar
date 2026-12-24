import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EventDayGroups } from "@/components/EventDayGroups";
import { BookmarkIcon, EmptyState, Heading, TextLink } from "@/components/ui";
import { isAdmin } from "@/lib/admin-events";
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
  const [{ events, todayKey }, admin] = await Promise.all([getMyEvents(), isAdmin()]);

  return (
    <>
      <section aria-label="Coming up" className="flex flex-col gap-6">
        {events.length === 0 ? (
          <EmptyState icon={BookmarkIcon} title="You haven't replied to any upcoming events yet">
            Find one on the <TextLink as={Link} href="/">upcoming list</TextLink> or the{" "}
            <TextLink as={Link} href="/calendar">calendar</TextLink>, and reply from its page.
          </EmptyState>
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
      {!admin && (
        <p className="text-small text-weak">
          Suggested an event? See <TextLink as={Link} href="/suggestions">your suggestions</TextLink>.
        </p>
      )}
    </>
  );
}
