import { DisciplineIcon } from "@/components/DisciplineIcon";
import { Badge, ShieldLockIcon, Tag } from "@/components/ui";
import { MyStatusBadge } from "@/components/MyStatusBadge";
import {
  SOCIAL,
  audienceLabels,
  disciplineLabel,
  eventTypeLabels,
  rideTypeLabels,
  type EventSummary,
  type MyStatus,
} from "@/lib/event-types";

type Tagged = Pick<
  EventSummary,
  | "type"
  | "wtfnbOnly"
  | "audience"
  | "rideType"
  | "social"
>;

/**
 * An event's tags, for its card and its page, so they always come in the same
 * order: what it is, what it's like, then who it's for if that's limited. The
 * rest is small print (see EventMeta).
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
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status && <MyStatusBadge status={status} size={size} />}

      <Tag size={size}>{eventTypeLabels[event.type]}</Tag>
      {inCamp && <Tag size={size}>{eventTypeLabels.camp}</Tag>}
      {discipline && (
        <Tag size={size}>
          <DisciplineIcon name={discipline} />
          {disciplineLabel(discipline, subdiscipline)}
        </Tag>
      )}

      {event.rideType && <Tag size={size}>{rideTypeLabels[event.rideType]}</Tag>}
      {event.social && <Tag size={size}>{SOCIAL}</Tag>}

      {/* The shield and lock tell admins it's private. */}
      {event.audience === "admins" && (
        <Tag size={size}>
          <ShieldLockIcon className="size-4 shrink-0" />
          {audienceLabels.admins}
        </Tag>
      )}
      {event.wtfnbOnly && (
        <Badge size={size} tone="brand">
          WTFNB+ only
        </Badge>
      )}
    </div>
  );
}
