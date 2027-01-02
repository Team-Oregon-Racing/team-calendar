import { Suspense } from "react";
import { Heading, TabLinks } from "@/components/ui";
import { getMyRole } from "@/lib/admin-events";
import { getMySuggestions, hasNewAnswer } from "@/lib/suggestions";

const tabs = (suggestions: boolean, newAnswer = false) => [
  { href: "/me", label: "Upcoming" },
  { href: "/me/past", label: "Past" },
  ...(suggestions ? [{ href: "/me/suggestions", label: "Suggestions", isNew: newAnswer }] : []),
];

/** My events: the ones to come, the ones that are over, and the ones the member suggested. */
export default function MyEventsLayout({ children }: LayoutProps<"/me">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <Heading level={1}>My events</Heading>
      <Suspense fallback={<TabLinks label="My events" tabs={tabs(false)} />}>
        <MyTabs />
      </Suspense>
      {children}
    </main>
  );
}

/**
 * The tabs, with "New" on Suggestions when an admin has answered one. Admins and
 * event managers add events themselves, so they only get Suggestions if they have some.
 */
async function MyTabs() {
  const [role, mine, newAnswer] = await Promise.all([getMyRole(), getMySuggestions(), hasNewAnswer()]);
  return <TabLinks label="My events" tabs={tabs(role === "member" || mine.length > 0, newAnswer)} />;
}
