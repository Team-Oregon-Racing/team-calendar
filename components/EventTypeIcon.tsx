import { GroupIcon } from "@/components/ui";
import type { EventType } from "@/lib/event-types";

/** Our own small drawing for a kind of event, before its label. The others have an emoji in the label, or nothing. */
export function EventTypeIcon({ type }: { type: EventType }) {
  return type === "ride" ? <GroupIcon className="h-5 w-auto shrink-0" /> : null;
}
