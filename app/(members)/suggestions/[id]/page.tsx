import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/BackLink";
import { EventDetail } from "@/components/EventDetail";
import { SuggestForm } from "@/components/SuggestForm";
import { Alert, Card, Heading } from "@/components/ui";
import { getFormChoices } from "@/lib/admin-events";
import { readFrom } from "@/lib/back";
import type { FormChoices } from "@/lib/event-form";
import { formatShortDate } from "@/lib/format";
import { previewSuggestion } from "@/lib/suggestion-preview";
import { getSuggestion, type Suggestion } from "@/lib/suggestions";

export const metadata: Metadata = {
  title: "Your suggestion · Team Oregon Calendar",
};

/** Your own suggestion: change it while it's waiting, or look back at it once it's answered. */
export default function SuggestionPage({ params, searchParams }: PageProps<"/suggestions/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
      <Suspense fallback={<BackLink href="/me/suggestions">Your suggestions</BackLink>}>
        <Back searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Mine params={params} />
      </Suspense>
    </main>
  );
}

async function Back({ searchParams }: Pick<PageProps<"/suggestions/[id]">, "searchParams">) {
  const back = readFrom((await searchParams).from) ?? { href: "/me/suggestions", label: "Your suggestions" };
  return <BackLink href={back.href}>{back.label}</BackLink>;
}

async function Mine({ params }: { params: PageProps<"/suggestions/[id]">["params"] }) {
  const { id } = await params;
  const [suggestion, choices] = await Promise.all([getSuggestion(id), getFormChoices(true)]);
  if (!choices || !suggestion?.mine) notFound();
  if (suggestion.status !== "waiting") return <Answered suggestion={suggestion} choices={choices} />;
  return (
    <>
      <Heading level={1}>Change your suggestion</Heading>
      <SuggestForm initial={suggestion.form} choices={choices} suggestion={{ id, note: suggestion.note }} />
    </>
  );
}

/** What they suggested, as the event it would have been, with the answer. */
async function Answered({ suggestion: s, choices }: { suggestion: Suggestion; choices: FormChoices }) {
  const event = await previewSuggestion(s.id, s.form, choices);
  const added = s.status === "approved";
  return (
    <>
      <div className="flex flex-col gap-3">
        <Heading level={1}>Your suggestion</Heading>
        <p className="text-weak">Suggested on {formatShortDate(s.createdAt)}.</p>
      </div>
      <Alert tone="info" title={added ? "This was added to the calendar" : "This wasn't added to the calendar"}>
        {added && !s.eventId && <p>The event has been deleted since.</p>}
        {s.reply && <p className="whitespace-pre-line">From the admins: {s.reply}</p>}
      </Alert>
      {s.note && (
        <Card size="sm" className="flex flex-col gap-1">
          <p className="text-tiny font-semibold text-weak">Your note to the admins</p>
          <p className="whitespace-pre-line text-strong">{s.note}</p>
        </Card>
      )}
      <div className="border-t border-stroke-weak pt-8">
        {event ? <EventDetail event={event} preview /> : <Heading level={2}>{s.form.title}</Heading>}
      </div>
    </>
  );
}
