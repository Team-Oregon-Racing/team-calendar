import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { postRoundupNow } from "@/app/(members)/admin/slack-actions";
import { LeadNeeds } from "@/components/admin/LeadNeeds";
import { ObraButton } from "@/components/admin/ObraButton";
import { ButtonLink, Card, CheckIcon, EmptyState, Heading } from "@/components/ui";
import { getLeadNeeds } from "@/lib/lead-needs";
import { getLeadPeople } from "@/lib/leads";
import { getObraOverview, obraToReview } from "@/lib/obra";
import { slackIsOn } from "@/lib/slack";
import { countWaiting } from "@/lib/suggestions";
import { getWsbaOverview, wsbaToReview } from "@/lib/wsba";

export const metadata: Metadata = {
  title: "Admin · Team Oregon Calendar",
};

/** Admins only: everything waiting for an admin. The badge in the navigation counts the same things. */
export default function AdminPage() {
  return (
    <Suspense fallback={<p className="text-weak">Loading…</p>}>
      <ToDo />
    </Suspense>
  );
}

async function ToDo() {
  // Null for anyone who isn't an admin.
  const [obra, wsba] = await Promise.all([getObraOverview(), getWsbaOverview()]);
  if (!obra || !wsba) notFound();
  const [waiting, needs] = await Promise.all([countWaiting(), getLeadNeeds()]);
  const leadPeople = await getLeadPeople(needs.map((e) => e.eventId));
  const toReview = obraToReview(obra);
  const fromWsba = wsbaToReview(wsba);
  return (
    <>
      {waiting > 0 && (
        <Task
          title={waiting === 1 ? "1 suggested event" : `${waiting} suggested events`}
          note="Members are waiting for an answer."
          href="/admin/suggestions"
        />
      )}
      {toReview > 0 && (
        <Task
          title={toReview === 1 ? "1 thing to check from OBRA" : `${toReview} things to check from OBRA`}
          note="Races that repeat, possible duplicates, or races that need a decision."
          href="/admin/obra"
        />
      )}
      {fromWsba > 0 && (
        <Task
          title={fromWsba === 1 ? "1 thing to check from WSBA" : `${fromWsba} things to check from WSBA`}
          note="Possible duplicates, or races that need a decision."
          href="/admin/obra?tab=wsba"
        />
      )}
      <LeadNeeds events={needs} people={leadPeople} />
      {needs.length + waiting + toReview + fromWsba === 0 && (
        <EmptyState icon={CheckIcon} title="Nothing needs you right now">
          Volunteers, suggested events, open lead and sweep spots, and imported races to check show up here.
        </EmptyState>
      )}
      {slackIsOn() && (
        <Card size="sm" className="flex flex-col items-start gap-4">
          <div className="flex flex-col gap-1">
            <Heading level={2} size={4}>
              Slack
            </Heading>
            <p className="text-small text-weak">
              New events, cancellations, and changes to the time or place are posted by themselves. The roundup lists the next
              seven days (on a Sunday, Monday to Sunday) and rides that need a lead or sweep. {process.env.VERCEL_ENV === "production" && "It goes out on Sundays around 5 AM."}
            </p>
          </div>
          <ObraButton action={postRoundupNow} busyLabel="Posting…" variant="secondary" size="sm">
            Post roundup now
          </ObraButton>
        </Card>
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
