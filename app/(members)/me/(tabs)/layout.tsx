import { Heading, TabLinks } from "@/components/ui";

const tabs = [
  { href: "/me", label: "Upcoming" },
  { href: "/me/past", label: "Past" },
];

/** My events: the ones to come, and the ones that are over. */
export default function MyEventsLayout({ children }: LayoutProps<"/me">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <Heading level={1}>My events</Heading>
      <TabLinks label="My events" tabs={tabs} />
      {children}
    </main>
  );
}
