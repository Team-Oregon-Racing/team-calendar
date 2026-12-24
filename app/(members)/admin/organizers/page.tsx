import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrganizerList } from "@/components/admin/OrganizerList";
import { ArrowLink, Heading } from "@/components/ui";
import { getOrganizers } from "@/lib/organizers";

export const metadata: Metadata = {
  title: "Organizers · Team Oregon Calendar",
};

/** Admins only: the clubs and shops to choose from as an event's organizer. */
export default function OrganizersPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <ArrowLink as={Link} href="/admin">
        Admin
      </ArrowLink>
      <Heading level={1}>Organizers</Heading>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Organizers />
      </Suspense>
    </main>
  );
}

async function Organizers() {
  const organizers = await getOrganizers();
  // Members who aren't admins get the same "not found" as a missing page.
  if (!organizers) notFound();
  return <OrganizerList organizers={organizers} />;
}
