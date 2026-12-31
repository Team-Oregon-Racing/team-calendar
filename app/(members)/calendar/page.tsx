import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { MonthCalendar } from "@/components/MonthCalendar";
import { ButtonLink, Heading } from "@/components/ui";
import { canAddEvents } from "@/lib/admin-events";
import { getFilterChoices, getMonthEvents, getNewMonths, pickMonth, searchEvents } from "@/lib/events";
import { dayKey } from "@/lib/format";
import { cleanSearch } from "@/lib/search";

export const metadata: Metadata = {
  title: "Calendar · Team Oregon Calendar",
};

/** Month calendar: /calendar shows this month, /calendar?month=2027-01 any other, and /calendar?q=coffee searches. */
export default function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Heading level={1}>Calendar</Heading>
        <Suspense>
          <AddEvent searchParams={searchParams} />
        </Suspense>
      </div>
      <Suspense fallback={<p className="text-weak">Loading calendar…</p>}>
        <Month searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** For admins and event managers. Going back from the form opens the month they were on. */
async function AddEvent({ searchParams }: Pick<PageProps<"/calendar">, "searchParams">) {
  if (!(await canAddEvents())) return null;
  const { month } = await searchParams;
  return (
    <ButtonLink as={Link} href={`/admin/events/new?from=${pickMonth(month, dayKey(new Date()))}`} size="sm">
      Add event
    </ButtonLink>
  );
}

// Loads fresh for every visit, since RSVPs change all the time.
async function Month({ searchParams }: { searchParams: PageProps<"/calendar">["searchParams"] }) {
  // Wait for a real visit before reading the clock or the database.
  await io();
  const { month: askedMonth, day, q: askedSearch } = await searchParams;
  const q = cleanSearch(askedSearch);
  const [{ month, events, todayKey }, filterChoices, results, newMonths] = await Promise.all([
    getMonthEvents(askedMonth),
    getFilterChoices(),
    q ? searchEvents(q, true) : null,
    getNewMonths(),
  ]);
  return (
      <MonthCalendar
        month={month}
        events={events}
        todayKey={todayKey}
        filterChoices={filterChoices}
        newMonths={newMonths}
        q={q}
        results={results}
        initialDay={typeof day === "string" && day.startsWith(`${month}-`) ? day : undefined}
      />
  );
}
