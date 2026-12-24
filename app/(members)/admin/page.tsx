import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OpenSpots } from "@/components/admin/OpenSpots";
import { Badge, Card, Heading } from "@/components/ui";
import { getOpenSpots } from "@/lib/admin-events";
import { getLeadPeople } from "@/lib/leads";
import { getObraOverview, obraToReview } from "@/lib/obra";
import { countWaiting } from "@/lib/suggestions";

export const metadata: Metadata = {
  title: "Admin · Team Oregon Calendar",
};

/** Admins only: the way in to everything admins can do. */
export default function AdminPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <Heading level={1}>Admin</Heading>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Tools />
      </Suspense>
    </main>
  );
}

async function Tools() {
  // Null for anyone who isn't an admin: they get the same "not found" as a missing page.
  const obra = await getObraOverview();
  if (!obra) notFound();
  const [waiting, openSpots] = await Promise.all([countWaiting(), getOpenSpots()]);
  const leadPeople = await getLeadPeople([...new Set(openSpots.map((s) => s.eventId))]);
  const toReview = obraToReview(obra);
  return (
    <>
      <OpenSpots spots={openSpots} people={leadPeople} />
      <ul className="grid gap-4 sm:grid-cols-2">
        <Tool href="/admin/events/new" title="New event" note="Add a ride, race, clinic or get-together." />
        <Tool
          href="/admin/suggestions"
          title="Suggested events"
          note="Review events members have suggested, then add or decline them."
          badge={waiting > 0 ? `${waiting} to review` : undefined}
        />
        <Tool
          href="/admin/obra"
          title="OBRA races"
          note="Sync races from OBRA and review possible duplicates."
          badge={toReview > 0 ? `${toReview} to review` : undefined}
        />
        <Tool href="/admin/organizers" title="Organizers" note="Add, rename or delete the clubs and shops that organize events." />
      </ul>
      <p className="text-small text-weak">To change an event, open it and choose Edit event.</p>
    </>
  );
}

function Tool({ href, title, note, badge }: { href: string; title: string; note: string; badge?: string }) {
  return (
    <li>
      <Link href={href} className="block h-full rounded-lg">
        <Card size="sm" interactive className="flex h-full flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Heading level={2} size={4}>
              {title}
            </Heading>
            {badge && (
              <Badge size="sm" tone="warning">
                {badge}
              </Badge>
            )}
          </div>
          <p className="text-small text-weak">{note}</p>
        </Card>
      </Link>
    </li>
  );
}
