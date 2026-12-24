import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EventDayGroups } from "@/components/EventDayGroups";
import { Badge, BookmarkIcon, Card, EmptyState, Heading, TextLink } from "@/components/ui";
import { isAdmin } from "@/lib/admin-events";
import { getMyEvents } from "@/lib/events";
import { getMySuggestions, type Suggestion } from "@/lib/suggestions";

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
  const [{ events, todayKey }, admin, suggestions] = await Promise.all([getMyEvents(), isAdmin(), getMySuggestions()]);

  return (
    <>
      {suggestions.length > 0 && <SuggestionsLink suggestions={suggestions} />}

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
      {!admin && suggestions.length === 0 && (
        <p className="text-small text-weak">
          Know a good ride or race? <TextLink as={Link} href="/suggestions/new">Suggest an event</TextLink>.
        </p>
      )}
    </>
  );
}

/** The way to the member's suggestions, with where they stand. */
function SuggestionsLink({ suggestions }: { suggestions: Suggestion[] }) {
  const count = (status: Suggestion["status"]) => suggestions.filter((s) => s.status === status).length;
  const parts = [
    [count("waiting"), "waiting for an admin"],
    [count("approved"), "added to the calendar"],
    [count("declined"), "not added"],
  ].flatMap(([n, words]) => (n ? [`${n} ${words}`] : []));
  return (
    <Link href="/suggestions" className="block rounded-lg">
      <Card size="sm" interactive className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={4}>
            Your suggestions
          </Heading>
          <p className="text-tiny text-weak">{parts.join(" · ")}</p>
        </div>
        {suggestions.some((s) => s.unseen) && (
          <Badge size="sm" tone="brand">
            New answer
          </Badge>
        )}
      </Card>
    </Link>
  );
}
