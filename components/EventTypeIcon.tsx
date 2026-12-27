import { CapIcon, GroupIcon, RaceFlagIcon, ShoeIcon } from "@/components/ui";
import type { EventType } from "@/lib/event-types";

const icons: Partial<Record<EventType, typeof GroupIcon>> = { ride: GroupIcon, run: ShoeIcon, race: RaceFlagIcon, community: CapIcon };

/** Our own small drawing for a kind of event, before its label. The others have an emoji in the label, or nothing. */
export function EventTypeIcon({ type }: { type: EventType }) {
  const Icon = icons[type];
  return Icon ? <Icon className="h-5 w-auto shrink-0" /> : null;
}
