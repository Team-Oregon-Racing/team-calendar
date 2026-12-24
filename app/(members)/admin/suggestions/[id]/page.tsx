import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeclineSuggestion } from "@/components/admin/DeclineSuggestion";
import { EventForm } from "@/components/admin/EventForm";
import { Alert, ArrowLink, Card, Heading } from "@/components/ui";
import { getFormChoices } from "@/lib/admin-events";
import { formatShortDate } from "@/lib/format";
import { getSuggestion } from "@/lib/suggestions";

export const metadata: Metadata = {
  title: "Review a suggestion · Team Oregon Calendar",
};

/** Admins only: check a suggestion, change what's needed, then add or decline it. */
export default function ReviewSuggestionPage({ params }: PageProps<"/admin/suggestions/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
      <ArrowLink as={Link} href="/admin/suggestions">
        Suggested events
      </ArrowLink>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Review params={params} />
      </Suspense>
    </main>
  );
}

async function Review({ params }: { params: PageProps<"/admin/suggestions/[id]">["params"] }) {
  const { id } = await params;
  const choices = await getFormChoices();
  if (!choices) notFound();
  const suggestion = await getSuggestion(id);
  if (!suggestion) notFound();

  return (
    <>
      <div className="flex flex-col gap-3">
        <Heading level={1}>Review {suggestion.form.title}</Heading>
        <p className="text-weak">
          Suggested by {suggestion.by} on {formatShortDate(suggestion.createdAt)}.
          {suggestion.status === "waiting" && " Change anything you need to before adding it."}
        </p>
      </div>
      {suggestion.note && (
        <Card size="sm" className="flex flex-col gap-1">
          <p className="text-tiny font-semibold text-weak">Note from {suggestion.by}</p>
          <p className="whitespace-pre-line text-strong">{suggestion.note}</p>
        </Card>
      )}
      {suggestion.status !== "waiting" ? (
        <Alert tone="info" title={suggestion.status === "approved" ? "This was already added" : "This was declined"} />
      ) : (
        <>
          <EventForm
            initial={suggestion.form}
            choices={choices}
            cancelHref="/admin/suggestions"
            submitLabel="Add to calendar"
            cancelLabel="Decide later"
          >
            <input type="hidden" name="suggestion" value={id} />
          </EventForm>
          <DeclineSuggestion id={id} name={suggestion.by} />
        </>
      )}
    </>
  );
}
