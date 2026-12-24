import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge, ButtonLink, Card, Heading } from "@/components/ui";
import { getOpenSpots, type OpenSpot } from "@/lib/admin-events";
import { formatShortDate } from "@/lib/format";
import { getObraOverview } from "@/lib/obra";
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
  const toReview = obra.duplicates.length + obra.dropped.length + obra.noDiscipline.length;
  return (
    <>
      {openSpots.length > 0 && <OpenSpots spots={openSpots} />}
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
      </ul>
      <p className="text-small text-weak">To change an event, open it and choose Edit event.</p>
    </>
  );
}

/** Leads and sweeps who said they can't come after all. */
function OpenSpots({ spots }: { spots: OpenSpot[] }) {
  return (
    <Card size="sm" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Heading level={2} size={4}>
          Needs a lead or sweep
        </Heading>
        <p className="text-small text-weak">These people can&apos;t make it any more. Pick someone else under Edit event.</p>
      </div>
      <ul className="flex flex-col gap-4">
        {spots.map((s) => (
          <li key={s.key} className="flex flex-wrap items-center justify-between gap-3 border-t border-stroke-weak pt-4">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold text-strong">{s.title}</p>
              <p className="text-small text-weak">
                {formatShortDate(s.startsAt)} · {s.group} needs a {s.role} (was {s.who})
              </p>
            </div>
            <ButtonLink
              as={Link}
              href={`/admin/events/${s.eventId}/edit`}
              size="sm"
              aria-label={`Edit ${s.title} on ${formatShortDate(s.startsAt)}`}
            >
              Edit event
            </ButtonLink>
          </li>
        ))}
      </ul>
    </Card>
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
