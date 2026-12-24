import Link from "next/link";
import { Badge, Card, Heading, ScreenIcon, ShieldLockIcon, Tag } from "@/components/ui";
import {
  CAFE_STOP,
  SOCIAL,
  audienceLabel,
  eventTypeLabels,
  rideTypeLabels,
  type Audience,
  type EventSummary,
  type EventType,
  type MyStatus,
} from "@/lib/event-types";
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
      ? "Virtual"
      : event.rideArea && event.locationName
        ? `${event.rideArea} · Meet at ${event.locationName}`
        : (event.rideArea ?? event.locationName);

  return (
    <Link href={`/events/${event.id}${from ? `?from=${from}` : ""}`} className="block rounded-lg">
      <Card size="sm" interactive className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-tiny font-semibold text-weak">{when}</p>
          <Heading level={3} size={4}>
            {event.canceled ? <span className="text-weak line-through">{event.title}</span> : event.title}
          </Heading>
          {where && <p className="text-tiny text-weak">{where}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {event.canceled && (
            <Badge size="sm" tone="error">
              Canceled
            </Badge>
          )}
          {event.dateChanged && !event.canceled && (
            <Badge size="sm" tone="warning">
              Date changed
            </Badge>
          )}
          {event.wtfnbOnly && (
            <Badge size="sm" tone="brand">
              WTFNB+ only
            </Badge>
          )}
          {event.fromObra && (
            <Badge size="sm" tone="info">
              OBRA
            </Badge>
          )}
          <Tag size="sm">{eventTypeLabels[event.type]}</Tag>
          {/* Goes without saying on the camp's own schedule. */}
          {event.camp && event.camp.id !== from && <Tag size="sm">{eventTypeLabels.camp}</Tag>}
          <AudienceTag event={event} size="sm" />
          {event.discipline && (
            <Tag size="sm">
              {event.subdiscipline ? `${event.discipline.name} · ${event.subdiscipline}` : event.discipline.name}
            </Tag>
          )}
          {event.rideType && <Tag size="sm">{rideTypeLabels[event.rideType]}</Tag>}
          {event.social && <Tag size="sm">{SOCIAL}</Tag>}
          {event.cafeStop && <Tag size="sm">{CAFE_STOP}</Tag>}
          {event.locationType === "virtual" && <PlatformTag name={event.virtualPlatform} size="sm" />}
        </div>

        {/* The status stays in the right corner; the count wraps beside it. */}
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex-1 basis-24 text-tiny text-weak">{countText(event)}</p>
          <span className="ml-auto">
            <MyStatusBadge status={event.my} />
          </span>
        </div>
      </Card>
    </Link>
  );
}

function countText({ counts }: EventSummary) {
  if (counts.going === 0 && counts.maybe === 0) return "No one has replied yet";
  const going = `${counts.going} going`;
  return counts.maybe > 0 ? `${going} · ${counts.maybe} maybe` : going;
}

/** Who it's open to, unless that's the community, which goes without saying. "Admins only" has a shield and lock, so admins notice it's private. */
export function AudienceTag({
  event,
  size,
}: {
  event: { type: EventType; audience: Audience | null };
  size?: "sm" | "md";
}) {
  const label = audienceLabel(event);
  if (!label || event.audience === "community") return null;
  return (
    <Tag size={size}>
      {event.audience === "admins" && <ShieldLockIcon className="size-4 shrink-0" />}
      {label}
    </Tag>
  );
}

/** Where a virtual event happens, such as "Zwift". */
export function PlatformTag({ name, size }: { name: string | null; size?: "sm" | "md" }) {
  return (
    <Tag size={size}>
      <ScreenIcon className="size-4 shrink-0" />
      {name || "Virtual"}
    </Tag>
  );
}

export function MyStatusBadge({ status, size = "sm" }: { status: MyStatus; size?: "sm" | "md" }) {
  if (!status) return null;
  if (status.kind === "lead") return <Badge size={size} tone="success">You&apos;re leading</Badge>;
  if (status.kind === "sweep") return <Badge size={size} tone="success">You&apos;re sweeping</Badge>;

  const roles = [status.racing && "racing", status.volunteering && "volunteering", status.spectating && "spectating"]
    .filter(Boolean)
    .join(", ");
  switch (status.response) {
    case "going":
      // Easy to forget, so it takes the place of the usual "Going".
      if (status.racing) return <Badge size={size} tone="warning">Going · not registered yet</Badge>;
      return <Badge size={size} tone="success">{roles ? `Going · ${roles}` : "You're going"}</Badge>;
    case "registered":
      return <Badge size={size} tone="success">Registered</Badge>;
    case "maybe":
      return <Badge size={size} tone="warning">{roles ? `Maybe · ${roles}` : "Maybe"}</Badge>;
    case "considering":
      return <Badge size={size} tone="warning">Considering</Badge>;
    case "not_going":
      return <Badge size={size}>Not going</Badge>;
  }
}
