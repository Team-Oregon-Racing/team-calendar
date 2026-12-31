import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LeadNeeds } from "@/components/admin/LeadNeeds";
import { DecidedSuggestions, SuggestionAnswered, SuggestionsToReview } from "@/components/admin/SuggestionsToReview";
import { ButtonLink, Card, CheckIcon, EmptyState, Heading } from "@/components/ui";
import { getMyRole } from "@/lib/admin-events";
import { getLeadNeeds } from "@/lib/lead-needs";
import { getLeadPeople } from "@/lib/leads";
import { getObraOverview, obraToReview } from "@/lib/obra";
import { getAllSuggestions, getSuggestion } from "@/lib/suggestions";
import { getWsbaOverview, wsbaToReview } from "@/lib/wsba";

export const metadata: Metadata = {
  title: "Admin · Team Oregon Calendar",
};

/** Admins only: everything waiting for an admin. The badge in the navigation counts the same things. */
export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<p className="text-weak">Loading…</p>}>
      <ToDo searchParams={searchParams} />
    </Suspense>
  );
}

/** /admin?suggestion=… is where reviewing a suggestion ends: it says how that went, with the rest open. */
async function ToDo({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  if ((await getMyRole()) === "event_manager") return <ManagerToDo />;
  // Null for anyone who isn't an admin.
  const [obra, wsba] = await Promise.all([getObraOverview(), getWsbaOverview()]);
  if (!obra || !wsba) notFound();
  const { suggestion } = await searchParams;
  const back = typeof suggestion === "string" ? suggestion : null;
  const [{ waiting, decided }, needs, reviewed] = await Promise.all([
    getAllSuggestions(),
    getLeadNeeds(),
    back ? getSuggestion(back) : null,
  ]);
  const leadPeople = await getLeadPeople(needs.map((e) => e.eventId));
  const toReview = obraToReview(obra);
  const fromWsba = wsbaToReview(wsba);
  return (
    <>
      <SuggestionAnswered suggestion={reviewed} />
      {/* The key opens it again each time an admin comes back from a suggestion. */}
      <SuggestionsToReview key={back} suggestions={waiting} open={back !== null} />
      {toReview > 0 && (
        <Task
          title={toReview === 1 ? "1 thing to check from OBRA" : `${toReview} things to check from OBRA`}
          note="Races that repeat, possible duplicates, or races that need a decision."
          href="/admin/obra?open=obra"
        />
      )}
      {fromWsba > 0 && (
        <Task
          title={fromWsba === 1 ? "1 thing to check from WSBA" : `${fromWsba} things to check from WSBA`}
          note="Possible duplicates, or races that need a decision."
          href="/admin/obra?open=wsba"
        />
      )}
      <LeadNeeds events={needs} people={leadPeople} />
      {needs.length + waiting.length + toReview + fromWsba === 0 && (
        <EmptyState icon={CheckIcon} title="Nothing needs you right now">
          Volunteers, suggested events, open lead and sweep spots, and imported races to check show up here.
        </EmptyState>
      )}
      <DecidedSuggestions suggestions={decided} />
      <p className="text-small text-weak">To change or duplicate an event, open it and use the buttons at the top.</p>
    </>
  );
}

/** Event managers: the lead and sweep spots on Team Oregon's events. Suggestions and imports stay with admins. */
async function ManagerToDo() {
  const needs = await getLeadNeeds();
  const leadPeople = await getLeadPeople(needs.map((e) => e.eventId));
  return (
    <>
      <LeadNeeds events={needs} people={leadPeople} />
      {needs.length === 0 && (
        <EmptyState icon={CheckIcon} title="Nothing needs you right now">
          Volunteers and open lead and sweep spots show up here.
        </EmptyState>
      )}
      <p className="text-small text-weak">To change or duplicate an event, open it and use the buttons at the top.</p>
    </>
  );
}

function Task({ title, note, href }: { title: string; note: string; href: string }) {
  return (
    <Card size="sm" className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <Heading level={2} size={4}>
          {title}
        </Heading>
        <p className="text-small text-weak">{note}</p>
      </div>
      <ButtonLink as={Link} href={href} variant="secondary" size="sm" className="shrink-0" aria-label={`Review ${title}`}>
        Review
      </ButtonLink>
    </Card>
  );
}
