import { EventCard } from "@/components/EventCard";
import { Heading } from "@/components/ui";
import type { EventSummary } from "@/lib/event-types";
import type { PastInfo } from "@/lib/events";
import { formatDayHeading } from "@/lib/format";

/** Event cards under day headings ("Today", "Saturday, January 9"). */
export function EventDayGroups({
  events,
  todayKey,
  level = 2,
  from,
  past,
}: {
  events: EventSummary[];
  todayKey: string;
  /** Heading level for the days: 3 when they sit under a section heading. */
  level?: 2 | 3;
  /** Where the list is, for the event page's way back. */
  from?: string;
  /** For past events: what the member said about each, by event. */
  past?: Record<string, PastInfo>;
}) {
  const days = new Map<string, EventSummary[]>();
  for (const e of events) days.set(e.listDay, [...(days.get(e.listDay) ?? []), e]);

  return [...days].map(([day, dayEvents]) => (
    <section key={day} className="flex flex-col gap-3" aria-label={formatDayHeading(day, todayKey)}>
      <Heading level={level} size={4}>
        {formatDayHeading(day, todayKey)}
      </Heading>
      <ul className="flex flex-col gap-3">
        {dayEvents.map((e) => (
          <li key={e.id}>
            <EventCard event={e} from={from} past={past?.[e.id]} />
          </li>
        ))}
      </ul>
    </section>
  ));
}
