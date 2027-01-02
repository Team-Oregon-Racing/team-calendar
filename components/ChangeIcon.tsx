import { CalendarIcon, PinIcon, RouteIcon } from "@/components/ui/icons";
import type { Change } from "@/lib/event-types";

const icons = { date: CalendarIcon, place: PinIcon, route: RouteIcon };

/** The icon for what changed about an event. */
export function ChangeIcon({ kind }: { kind: Change["kind"] }) {
  const Icon = icons[kind];
  return <Icon className="size-4 shrink-0" />;
}
