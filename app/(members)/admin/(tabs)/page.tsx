import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LeadOffers } from "@/components/admin/LeadOffers";
import { OpenSpots } from "@/components/admin/OpenSpots";
import { ButtonLink, Card, CheckIcon, EmptyState, Heading } from "@/components/ui";
import { getOpenSpots } from "@/lib/admin-events";
import { getLeadPeople } from "@/lib/leads";
import { getObraOverview, obraToReview } from "@/lib/obra";
import { getWaitingOffers } from "@/lib/offers";
import { countWaiting } from "@/lib/suggestions";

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
  const obra = await getObraOverview();
  if (!obra) notFound();
  const [waiting, openSpots, offers] = await Promise.all([countWaiting(), getOpenSpots(), getWaitingOffers()]);
  const leadPeople = await getLeadPeople([...new Set([...openSpots, ...offers].map((s) => s.eventId))]);
  const toReview = obraToReview(obra);
  return (
    <>
      <LeadOffers offers={offers} people={leadPeople} />
      <OpenSpots spots={openSpots} people={leadPeople} />
      {waiting > 0 && (
        <Task
          title={waiting === 1 ? "1 suggested event" : `${waiting} suggested events`}
          note="Members are waiting for an answer."
          href="/admin/suggestions"
        />
      )}
      {toReview > 0 && (
        <Task
          title={toReview === 1 ? "1 OBRA race to check" : `${toReview} OBRA races to check`}
          note="Possible duplicates, or races that need a decision."
          href="/admin/obra"
        />
      )}
      {offers.length + openSpots.length + waiting + toReview === 0 && (
        <EmptyState icon={CheckIcon} title="Nothing needs you right now">
          Volunteers, suggested events, open lead and sweep spots, and OBRA races to check show up here.
        </EmptyState>
      )}
      <p className="text-small text-weak">To change or duplicate an event, open it and use the buttons at the top.</p>
    </>
  );
}

function Task({ title, note, href }: { title: string; note: string; href: string }) {
  return (
    <Card size="sm" className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <Heading level={2} size={4}>
          {title}
        </Heading>
        <p className="text-small text-weak">{note}</p>
      </div>
      <ButtonLink as={Link} href={href} variant="secondary" size="sm" aria-label={`Review ${title}`}>
        Review
      </ButtonLink>
    </Card>
  );
}
