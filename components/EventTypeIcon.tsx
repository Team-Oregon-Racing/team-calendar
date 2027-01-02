import { CapIcon, ChatIcon, GroupIcon, RaceFlagIcon, ShoeIcon } from "@/components/ui";
import type { EventType } from "@/lib/event-types";

const icons: Record<Exclude<EventType, "camp">, typeof GroupIcon> = {
  ride: GroupIcon,
  race: RaceFlagIcon,
  community: CapIcon,
  off_bike: ChatIcon,
  run: ShoeIcon,
};

/** A small picture for a kind of event, before its label: our own drawing, or a tent for a camp. */
export function EventTypeIcon({ type }: { type: EventType }) {
  // As wide as the drawings, so the labels line up in a list.
  if (type === "camp") {
    return (
      <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center text-tiny leading-none">
        ⛺
      </span>
    );
  }
  const Icon = icons[type];
  return <Icon className="h-5 w-auto shrink-0" />;
}
