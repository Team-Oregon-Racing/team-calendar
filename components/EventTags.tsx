import { Badge, ScreenIcon, ShieldLockIcon, Tag } from "@/components/ui";
import { MyStatusBadge } from "@/components/MyStatusBadge";
import {
  CAFE_STOP,
  SOCIAL,
  audienceLabel,
  disciplineLabel,
  eventTypeLabels,
  rideTypeLabels,
  type EventSummary,
  type MyStatus,
} from "@/lib/event-types";

type Tagged = Pick<
  EventSummary,
  | "type"
  | "canceled"
  | "dateChanged"
  | "wtfnbOnly"
  | "fromObra"
  | "audience"
  | "rideType"
  | "social"
  | "cafeStop"
  | "locationType"
  | "virtualPlatform"
>;

/**
 * An event's tags, for its card and its page, so they always come in the same
 * order: what changed, what it is, what it's like, then who it's for.
 */
export function EventTags({
  event,
  discipline,
  subdiscipline,
  inCamp,
  status,
  size,
}: {
  event: Tagged;
  discipline: string | null | undefined;
  subdiscipline: string | null;
  /** Whether to say it's part of a team camp. */
  inCamp: boolean;
  /** The member's own status, when it belongs among the tags. */
  status?: MyStatus;
  size?: "sm" | "md";
}) {
  const audience = audienceLabel(event);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {event.canceled && (
        <Badge size={size} tone="error">
          Canceled
        </Badge>
      )}
      {event.dateChanged && !event.canceled && (
        <Badge size={size} tone="warning">
          Date changed
        </Badge>
      )}
      {status && <MyStatusBadge status={status} size={size} />}

      <Tag size={size}>{eventTypeLabels[event.type]}</Tag>
      {inCamp && <Tag size={size}>{eventTypeLabels.camp}</Tag>}
      {discipline && <Tag size={size}>{disciplineLabel(discipline, subdiscipline)}</Tag>}

      {event.rideType && <Tag size={size}>{rideTypeLabels[event.rideType]}</Tag>}
      {event.social && <Tag size={size}>{SOCIAL}</Tag>}
      {event.cafeStop && <Tag size={size}>{CAFE_STOP}</Tag>}
      {event.locationType === "virtual" && (
        <Tag size={size}>
          <ScreenIcon className="size-4 shrink-0" />
          {event.virtualPlatform || "Virtual"}
        </Tag>
      )}

      {/* Open to the community goes without saying. The shield and lock tell admins it's private. */}
      {audience && event.audience !== "community" && (
        <Tag size={size}>
          {event.audience === "admins" && <ShieldLockIcon className="size-4 shrink-0" />}
          {audience}
        </Tag>
      )}
      {event.wtfnbOnly && (
        <Badge size={size} tone="brand">
          WTFNB+ only
        </Badge>
      )}
      {event.fromObra && (
        <Badge size={size} tone="info">
          OBRA
        </Badge>
      )}
    </div>
  );
}
