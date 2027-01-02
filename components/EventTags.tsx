import { DisciplineIcon } from "@/components/DisciplineIcon";
import { EventTypeIcon } from "@/components/EventTypeIcon";
import { Badge, ShieldLockIcon, Tag } from "@/components/ui";
import { CoffeeIcon } from "@/components/ui/icons";
import { MyStatusBadge } from "@/components/MyStatusBadge";
import {
  CAFE_STOP,
  NO_DROP,
  audienceLabels,
  disciplineLabel,
  eventTypeLabels,
  kindLabel,
  vibeLabels,
  type EventSummary,
  type MyStatus,
} from "@/lib/event-types";

type Tagged = Pick<
  EventSummary,
  | "type"
  | "runType"
  | "runWorkout"
  | "wtfnbOnly"
  | "audience"
  | "vibe"
  | "noDrop"
  | "cafeStop"
  | "importedFrom"
>;

/**
 * An event's tags, for its card and its page, so they always come in the same
 * order: what it is, what it's like, who it's for if that's limited, then
 * whether it's OBRA's. The rest is small print (see EventMeta).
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

      <Tag size={size}>
        <EventTypeIcon type={event.type} />
        {kindLabel(event.type, event.runType, event.runWorkout)}
      </Tag>
      {inCamp && (
        <Tag size={size}>
          <EventTypeIcon type="camp" />
          {eventTypeLabels.camp}
        </Tag>
      )}
      {discipline && (
        <Tag size={size}>
          <DisciplineIcon name={discipline} />
          {disciplineLabel(discipline, subdiscipline)}
        </Tag>
      )}

      {event.vibe && <Tag size={size}>{vibeLabels[event.vibe]}</Tag>}
      {event.noDrop && <Tag size={size}>{NO_DROP}</Tag>}
      {event.cafeStop && (
        <Tag size={size}>
          <CoffeeIcon className="size-4 shrink-0" />
          {CAFE_STOP}
        </Tag>
      )}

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
      {event.importedFrom && <Tag size={size}>{event.importedFrom}</Tag>}
    </div>
  );
}
