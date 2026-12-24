import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EventDayGroups } from "@/components/EventDayGroups";
import { Badge, BookmarkIcon, Card, EmptyState, Heading, TextLink } from "@/components/ui";
import { isAdmin } from "@/lib/admin-events";
import { getMyEvents } from "@/lib/events";
import { formatShortDate } from "@/lib/format";
import { getMyOffers, type Offer } from "@/lib/offers";
import { getMySuggestions, type Suggestion } from "@/lib/suggestions";

export const metadata: Metadata = {
  title: "My events · Team Oregon Calendar",
};

/** The member's own upcoming events. */
export default function MePage() {
  return (
    <Suspense fallback={<p className="text-weak">Loading…</p>}>
      <Me />
    </Suspense>
  );
}

async function Me() {
  const [{ events, todayKey }, admin, suggestions, offers] = await Promise.all([
    getMyEvents(),
    isAdmin(),
    getMySuggestions(),
    getMyOffers(),
  ]);

  return (
    <>
      {suggestions.length > 0 && <SuggestionsLink suggestions={suggestions} />}

      {offers.length > 0 && <MyOffers offers={offers} />}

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

/** Where the member's offers to lead or sweep stand. */
function MyOffers({ offers }: { offers: Offer[] }) {
  const words = { waiting: "Waiting for an admin", accepted: "It's yours", declined: "Not this time", filled: "Someone else has it covered" };
  return (
    <Card size="sm" className="flex flex-col gap-3">
      <Heading level={2} size={4}>
        You volunteered
      </Heading>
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
    </Card>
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
