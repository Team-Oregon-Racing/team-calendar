import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MarkSeen } from "@/components/MarkSeen";
import { SuggestionCard } from "@/components/SuggestionCard";
import { WithdrawSuggestion } from "@/components/WithdrawSuggestion";
import { ArrowLink, ButtonLink, CalendarIcon, EmptyState, Heading } from "@/components/ui";
import { ANSWERED_DAYS, getMySuggestions } from "@/lib/suggestions";

export const metadata: Metadata = {
  title: "Your suggestions · Team Oregon Calendar",
};

/** Events this member has suggested, and what the admins decided. */
export default function SuggestionsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <ArrowLink as={Link} href="/me">
        My events
      </ArrowLink>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Heading level={1}>Your suggestions</Heading>
        <ButtonLink as={Link} href="/suggestions/new" size="sm">
          Suggest an event
        </ButtonLink>
      </div>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Suggestions />
      </Suspense>
    </main>
  );
}

async function Suggestions() {
  const suggestions = await getMySuggestions();
  if (suggestions.length === 0) {
    return (
      <EmptyState icon={CalendarIcon} title="You haven't suggested any events yet">
        Know a good ride, race or get-together? Suggest it, and an admin can add it to the calendar.
      </EmptyState>
    );
  }
  return (
    <>
      {suggestions.some((s) => s.unseen) && <MarkSeen />}
      <p className="text-weak">
        An admin looks at each one before it goes on the calendar. Answered ones stay here for {ANSWERED_DAYS} days.
      </p>
      <ul className="flex flex-col gap-3">
        {suggestions.map((s) => (
          <li key={s.id}>
            <SuggestionCard suggestion={s}>
              {s.status === "waiting" ? (
                <>
                  <ButtonLink as={Link} href={`/suggestions/${s.id}`} variant="secondary" size="sm">
                    Edit
                  </ButtonLink>
                  <WithdrawSuggestion id={s.id} />
                </>
              ) : (
                s.eventId && (
                  <ButtonLink as={Link} href={`/events/${s.eventId}`} variant="tertiary" size="sm">
                    See the event
                  </ButtonLink>
                )
              )}
            </SuggestionCard>
          </li>
        ))}
      </ul>
    </>
  );
}
