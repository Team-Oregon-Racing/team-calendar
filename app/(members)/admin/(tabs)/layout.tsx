import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ButtonLink, Heading, TabLinks } from "@/components/ui";
import { isAdmin } from "@/lib/admin-events";
import { countSpots, getLeadNeeds } from "@/lib/lead-needs";
import { getObraOverview, obraToReview } from "@/lib/obra";
import { countWaiting } from "@/lib/suggestions";
import { getWsbaOverview, wsbaToReview } from "@/lib/wsba";

/** Admins only: the Admin pages, as tabs. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <AdminTabs>{children}</AdminTabs>
      </Suspense>
    </main>
  );
}

async function AdminTabs({ children }: { children: ReactNode }) {
  // Members who aren't admins get the same "not found" as a missing page.
  if (!(await isAdmin())) notFound();
  // Each thing counts on one tab only, so together they make the number on Admin in the navigation.
  const [needs, waiting, obra, wsba] = await Promise.all([getLeadNeeds(), countWaiting(), getObraOverview(), getWsbaOverview()]);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Heading level={1}>Admin</Heading>
        <ButtonLink as={Link} href="/admin/events/new" size="sm">
          Add event
        </ButtonLink>
      </div>
      <TabLinks
        label="Admin"
        tabs={[
          { href: "/admin", label: "To do", count: countSpots(needs) },
          { href: "/admin/suggestions", label: "Suggestions", count: waiting },
          { href: "/admin/obra", label: "Integrations", count: (obra ? obraToReview(obra) : 0) + (wsba ? wsbaToReview(wsba) : 0) },
          { href: "/admin/reports", label: "Reports" },
          { href: "/admin/organizers", label: "Organizers" },
        ]}
      />
      {children}
    </>
  );
}
