import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SuggestionCard } from "@/components/SuggestionCard";
import { ArrowLink, ButtonLink, CheckIcon, EmptyState, Heading, TextLink } from "@/components/ui";
import { isAdmin } from "@/lib/admin-events";
import { getAllSuggestions } from "@/lib/suggestions";

export const metadata: Metadata = {
  title: "Suggested events · Team Oregon Calendar",
};

/** Admins only: events members have suggested. */
export default function AdminSuggestionsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <ArrowLink as={Link} href="/admin">
        Admin
      </ArrowLink>
      <Heading level={1}>Suggested events</Heading>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Suggestions />
      </Suspense>
    </main>
  );
}

async function Suggestions() {
  if (!(await isAdmin())) notFound();
  const { waiting, decided } = await getAllSuggestions();
  return (
    <>
      {waiting.length === 0 ? (
        <EmptyState icon={CheckIcon} title="Nothing to review">
          When a member suggests an event, it shows up here.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {waiting.map((s) => (
            <li key={s.id}>
              <SuggestionCard suggestion={s} showWho>
                <ButtonLink as={Link} href={`/admin/suggestions/${s.id}`} size="sm">
                  Review
                </ButtonLink>
              </SuggestionCard>
            </li>
          ))}
        </ul>
      )}
      {decided.length > 0 && (
        <section className="flex flex-col gap-4 pt-4">
          <Heading level={2} size={3}>
            Recently decided
          </Heading>
          <ul className="flex flex-col gap-3">
            {decided.map((s) => (
              <li key={s.id}>
                <SuggestionCard suggestion={s} showWho>
                  {s.eventId && (
                    <TextLink as={Link} href={`/events/${s.eventId}`} className="text-small">
                      See the event
                    </TextLink>
                  )}
                </SuggestionCard>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
