import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { MonthCalendar } from "@/components/MonthCalendar";
import { Heading } from "@/components/ui";
import { addMonths, getFilterChoices, getMonthEvents, searchEvents } from "@/lib/events";
import { cleanSearch } from "@/lib/search";

export const metadata: Metadata = {
  title: "Calendar · Team Oregon Calendar",
};

/** Month calendar: /calendar shows this month, /calendar?month=2027-01 any other, and /calendar?q=coffee searches. */
export default function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <Heading level={1}>Calendar</Heading>
      <Suspense fallback={<p className="text-weak">Loading calendar…</p>}>
        <Month searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// Loads fresh for every visit, since RSVPs change all the time.
async function Month({ searchParams }: { searchParams: PageProps<"/calendar">["searchParams"] }) {
  // Wait for a real visit before reading the clock or the database.
  await io();
  const { month: askedMonth, day, q: askedSearch } = await searchParams;
  const q = cleanSearch(askedSearch);
  const [{ month, events, todayKey }, filterChoices, results] = await Promise.all([
    getMonthEvents(askedMonth),
    getFilterChoices(),
    q ? searchEvents(q, true) : null,
  ]);
  return (
      <MonthCalendar
        month={month}
        prevMonth={addMonths(month, -1)}
        nextMonth={addMonths(month, 1)}
        events={events}
        todayKey={todayKey}
        filterChoices={filterChoices}
        q={q}
        results={results}
        initialDay={typeof day === "string" && day.startsWith(`${month}-`) ? day : undefined}
      />
  );
}
