import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EventDayGroups } from "@/components/EventDayGroups";
import { BookmarkIcon, EmptyState, TextLink } from "@/components/ui";
import { getMyPastEvents } from "@/lib/events";

export const metadata: Metadata = {
  title: "Past events · Team Oregon Calendar",
};

/** The member's own past events, to rate them and keep private notes. */
export default function PastPage() {
  return (
    <>
      <p className="text-small text-weak">
        Went to something that already happened that you don&apos;t see here?{" "}
        <TextLink as={Link} href="/calendar">
          Find it in the calendar
        </TextLink>
        .
      </p>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Past />
      </Suspense>
    </>
  );
}

async function Past() {
  const { events, info, todayKey } = await getMyPastEvents();
  if (events.length === 0) {
    return (
      <EmptyState icon={BookmarkIcon} title="Nothing here yet">
        Events you&apos;ve been to show up here, with your ratings and private notes.
      </EmptyState>
    );
  }
  return <EventDayGroups events={events} todayKey={todayKey} from="past" past={info} />;
}
