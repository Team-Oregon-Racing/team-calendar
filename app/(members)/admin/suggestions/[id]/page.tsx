import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventDetail } from "@/components/EventDetail";
import { DecideSuggestion } from "@/components/admin/DecideSuggestion";
import { EventForm } from "@/components/admin/EventForm";
import { SameDay } from "@/components/admin/SameDay";
import { Alert, ArrowLink, Card, Heading, StaffName } from "@/components/ui";
import { getFormChoices } from "@/lib/admin-events";
import type { EventForm as Form } from "@/lib/event-form";
import { datesOf, toPayload } from "@/lib/event-payload";
import { formatShortDate } from "@/lib/format";
import { daysOf } from "@/lib/recurrence";
import { previewSuggestion } from "@/lib/suggestion-preview";
import { getSuggestion } from "@/lib/suggestions";

export const metadata: Metadata = {
  title: "Review a suggestion · Team Oregon Calendar",
};

/** Admins only: see a suggestion as the event it would be, then add, edit or decline it. */
export default function ReviewSuggestionPage({ params, searchParams }: PageProps<"/admin/suggestions/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Review params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** What still has to be filled in before it can go on the calendar. */
function whatsMissing(form: Form): string | null {
  const checked = toPayload(form, form.units ?? "mph");
  if ("error" in checked) return checked.error;
  const repeat = form.repeat ? datesOf(form) : null;
  return repeat && "error" in repeat ? repeat.error : null;
}

async function Review({ params, searchParams }: Pick<PageProps<"/admin/suggestions/[id]">, "params" | "searchParams">) {
  const [{ id }, { edit }] = await Promise.all([params, searchParams]);
  const choices = await getFormChoices();
  if (!choices) notFound();
  const suggestion = await getSuggestion(id);
  if (!suggestion) notFound();
  const { form, by, byStaff, note, status } = suggestion;
  const waiting = status === "waiting";

  const top = (title: string) => (
    <>
      <div className="flex flex-col gap-3">
        <Heading level={1}>{title}</Heading>
        <p className="text-weak">
          Suggested by <StaffName staff={byStaff}>{by}</StaffName> on {formatShortDate(suggestion.createdAt)}.
          {waiting && " It isn't on the calendar yet."}
        </p>
      </div>
      {note && (
        <Card size="sm" className="flex flex-col gap-1">
          <p className="text-tiny font-semibold text-weak">Note from <StaffName staff={byStaff}>{by}</StaffName></p>
          <p className="whitespace-pre-line text-strong">{note}</p>
        </Card>
      )}
    </>
  );

  if (waiting && edit) {
    return (
      <>
        <ArrowLink as={Link} href={`/admin/suggestions/${id}`}>
          Back to the suggestion
        </ArrowLink>
        {top("Edit suggested event")}
        <EventForm
          initial={form}
          choices={choices}
          cancelHref={`/admin/suggestions/${id}`}
          submitLabel="Add to calendar"
          cancelLabel="Discard changes"
        >
          <input type="hidden" name="suggestion" value={id} />
        </EventForm>
      </>
    );
  }

  const event = await previewSuggestion(id, form, choices);
  return (
    <>
      <ArrowLink as={Link} href={`/admin?suggestion=${waiting ? id : ""}`}>
        Back to To do
      </ArrowLink>
      {top(waiting ? "Review suggested event" : "Suggested event")}
      {!waiting && <Alert tone="info" title={status === "approved" ? "This was already added" : "This was declined"} />}
      <div className="border-t border-stroke-weak pt-8">
        {event ? <EventDetail event={event} preview /> : <Heading level={2}>{form.title}</Heading>}
      </div>
      {waiting && <SameDay days={daysOf(form)} />}
      {waiting && <DecideSuggestion id={id} name={by} form={form} missing={whatsMissing(form)} />}
    </>
  );
}
