import Link from "next/link";
import { HighlightBadge } from "@/components/HighlightBadge";
import { Card, Heading } from "@/components/ui";
import type { EventSummary, Highlight } from "@/lib/event-types";
import { dayKey, formatShortDate } from "@/lib/format";

const MOST = 3;

/**
 * Up to three events worth noticing, soonest first: one of each kind when it
 * can, then more. Leaves out what the member hid or already replied to.
 */
export function pickHighlights(events: EventSummary[]): EventSummary[] {
  const open = events.filter((e) => e.highlights.length > 0 && !e.hidden && e.my === null);
  const picked = new Set<EventSummary>();
  for (const kind of ["featured", "needs_lead", "popular"] satisfies Highlight[]) {
    const first = open.find((e) => e.highlights[0] === kind);
    if (first) picked.add(first);
  }
  for (const kind of ["featured", "popular"] satisfies Highlight[]) {
    for (const e of open) if (picked.size < MOST && e.highlights[0] === kind) picked.add(e);
  }
  return open.filter((e) => picked.has(e));
}

/** The highlights at the top of Upcoming. */
export function Highlights({ events }: { events: EventSummary[] }) {
  if (events.length === 0) return null;
  return (
    <section aria-label="Highlights" className="flex flex-col gap-3">
      <Heading level={2} size={4}>
        Highlights
      </Heading>
      <Card size="sm" className="py-1 sm:py-2">
        <ul className="divide-y divide-stroke-weak">
          {events.map((e) => (
            <li key={e.id}>
              <Link href={`/events/${e.id}`} className="group flex items-center justify-between gap-4 py-3">
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold group-hover:underline">{e.title}</span>
                  <span className="text-tiny text-weak">
                    {formatShortDate(e.startsAt)}
                    {e.endsAt && dayKey(e.endsAt) !== dayKey(e.startsAt) && ` – ${formatShortDate(e.endsAt)}`}
                  </span>
                </span>
                <HighlightBadge kind={e.highlights[0]} />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
