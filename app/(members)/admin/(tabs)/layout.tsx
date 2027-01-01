import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { HereLink } from "@/components/HereLink";
import { ButtonLink, Heading, TabLinks } from "@/components/ui";
import { getMyRole } from "@/lib/admin-events";
import { countSpots, getLeadNeeds } from "@/lib/lead-needs";
import { getObraOverview, obraToReview } from "@/lib/obra";
import { countWaiting } from "@/lib/suggestions";
import { getWsbaOverview, wsbaToReview } from "@/lib/wsba";

/** Admins: the Admin pages, as tabs. Event managers: the To do page only, called Manage. */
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
  const role = await getMyRole();
  // Other members get the same "not found" as a missing page.
  if (role === "event_manager") return <ManagerHeader>{children}</ManagerHeader>;
  if (role !== "admin") notFound();
  // Each thing counts on one tab only, so together they make the number on Admin in the navigation.
  const [needs, waiting, obra, wsba] = await Promise.all([getLeadNeeds(), countWaiting(), getObraOverview(), getWsbaOverview()]);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Heading level={1}>Admin</Heading>
        <ButtonLink as={HereLink} href="/admin/events/new" size="sm">
          Add event
        </ButtonLink>
      </div>
      <TabLinks
        label="Admin"
        tabs={[
          { href: "/admin", label: "To do", count: countSpots(needs) + waiting },
          { href: "/admin/obra", label: "Integrations", count: (obra ? obraToReview(obra) : 0) + (wsba ? wsbaToReview(wsba) : 0) },
          { href: "/admin/reports", label: "Reports" },
          { href: "/admin/organizers", label: "Organizers" },
        ]}
      />
      {children}
    </>
  );
}

/** Event managers look after Team Oregon's events, so there are no other tabs. Those pages say "not found" to them. */
function ManagerHeader({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex flex-col gap-1">
          <Heading level={1}>Manage</Heading>
          <p className="text-weak">As an event manager, you look after Team Oregon&apos;s events.</p>
        </div>
        <ButtonLink as={HereLink} href="/admin/events/new" size="sm">
          Add event
        </ButtonLink>
      </div>
      {children}
    </>
  );
}
