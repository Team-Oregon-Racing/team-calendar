"use client";

import { NoMatches } from "@/components/EventFilters";
import { CalendarIcon, EmptyState } from "@/components/ui";

/** The "nothing here" messages, as members see them. The button does nothing on this page. */
export function EmptyStateExample() {
  return (
    <div className="flex flex-col gap-6">
      <NoMatches title="No upcoming events match" chosen={["Race", "No-drop"]} onClear={() => {}} />
      <EmptyState icon={CalendarIcon} title="No events on this day" />
    </div>
  );
}
