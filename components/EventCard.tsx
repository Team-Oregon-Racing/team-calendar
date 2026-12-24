import Link from "next/link";
import { EventMeta } from "@/components/EventMeta";
import { EventTags } from "@/components/EventTags";
import { MyStatusBadge } from "@/components/MyStatusBadge";
import { TeamOnly } from "@/components/TeamOnly";
import { Badge, CalendarIcon, Card, ErrorIcon, Heading } from "@/components/ui";
import { rescheduledText, type EventSummary } from "@/lib/event-types";
import { dayKey, formatShortDate, formatTimeRange } from "@/lib/format";

/**
 * One event in a list. The whole card links to the event page. `from` says
 * where the member is, so the event page can offer the way back: "me", or a
 * calendar day such as "2027-03-13", or the id of the team camp whose schedule
 * this is in.
 */
export function EventCard({ event, from }: { event: EventSummary; from?: string }) {
  const multiDay = event.endsAt && dayKey(event.endsAt) !== dayKey(event.startsAt);
  const when = multiDay
    ? `${formatShortDate(event.startsAt)} – ${formatShortDate(event.endsAt!)}`
    : formatTimeRange(event.startsAt, event.endsAt, event.timesTbd);
  const where =
    event.locationType === "virtual"
      ? null
      : event.rideArea && event.locationName
        ? `${event.rideArea} · Meet at ${event.locationName}`
        : (event.rideArea ?? event.locationName);

  return (
    <Link href={`/events/${event.id}${from ? `?from=${from}` : ""}`} className="block rounded-lg">
      <Card size="sm" interactive strip={stripFor(event)} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          {/* The member's own status keeps the right corner; a long date wraps beside it. */}
          <div className="flex items-start justify-between gap-2">
            <p className="pt-0.5 text-tiny font-semibold text-weak">{when}</p>
            <div className="flex shrink-0 items-center gap-2">
              {event.isNew && (
                <Badge size="sm" tone="brand">
                  New
                </Badge>
              )}
              <MyStatusBadge status={event.my} />
            </div>
          </div>
          <Heading level={3} size={4}>
            {event.canceled ? <span className="text-weak line-through">{event.title}</span> : event.title}
          </Heading>
          {where && <p className="text-tiny text-weak">{where}</p>}
          <EventMeta event={event} />
        </div>

        <EventTags
          event={event}
          discipline={event.discipline?.name}
          subdiscipline={event.subdiscipline}
          // Goes without saying on the camp's own schedule.
          inCamp={!!event.camp && event.camp.id !== from}
          size="sm"
        />

        <div className="flex flex-col gap-1">
          <p className="text-tiny text-weak">{countText(event)}</p>
          <TeamOnly audience={event.audience} />
        </div>
      </Card>
    </Link>
  );
}

/** A canceled or rescheduled event says so across the top of its card. */
function stripFor(event: EventSummary) {
  if (event.canceled) {
    return { tone: "error" as const, content: <><ErrorIcon className="size-4 shrink-0" /> Canceled</> };
  }
  if (!event.dateChanged) return undefined;
  return {
    tone: "warning" as const,
    content: <><CalendarIcon className="size-4 shrink-0" /> {rescheduledText(event)}</>,
  };
}

function countText({ counts }: EventSummary) {
  if (counts.going === 0 && counts.maybe === 0) return "No one has replied yet";
  const going = `${counts.going} going`;
  return counts.maybe > 0 ? `${going} · ${counts.maybe} maybe` : going;
}
