import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrganizerList } from "@/components/admin/OrganizerList";
import { getOrganizers } from "@/lib/organizers";

export const metadata: Metadata = {
  title: "Organizers · Team Oregon Calendar",
};

/** Admins only: the clubs and shops to choose from as an event's organizer. */
export default function OrganizersPage() {
  return (
    <Suspense fallback={<p className="text-weak">Loading…</p>}>
      <Organizers />
    </Suspense>
  );
}

async function Organizers() {
  const organizers = await getOrganizers();
  // Members who aren't admins get the same "not found" as a missing page.
  if (!organizers) notFound();
  return <OrganizerList organizers={organizers} />;
}
