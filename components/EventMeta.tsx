import type { ReactNode } from "react";
import { LogoMark, RepeatIcon, ScreenIcon, cn } from "@/components/ui";
import { CAFE_STOP, audienceLabels, type EventSummary } from "@/lib/event-types";

type Described = Pick<EventSummary, "locationType" | "virtualPlatform" | "cafeStop" | "audience" | "fromObra"> & {
  /** How it repeats, such as "Every Tuesday". */
  repeats: string | null;
};

/** The quieter facts about an event, in small print with the date and place rather than as tags. */
export function EventMeta({ event, size = "sm" }: { event: Described; size?: "sm" | "md" }) {
  const virtual = event.virtualPlatform ? `Virtual · ${event.virtualPlatform}` : "Virtual";
  const facts: [string, ReactNode][] = [];
  if (event.locationType === "virtual") facts.push([virtual, <ScreenIcon key="i" className="size-4 shrink-0" />]);
  if (event.repeats) facts.push([event.repeats, <RepeatIcon key="i" className="size-4 shrink-0" />]);
  if (event.cafeStop) facts.push([CAFE_STOP, null]);
  // Open to the community goes without saying.
  if (event.fromObra) facts.push(["From OBRA", null]);
  // Set apart by the logo's O and darker words, but still small and quiet.
  const teamOnly = event.audience === "team";
  if (facts.length === 0 && !teamOnly) return null;
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-weak", size === "sm" ? "text-tiny" : "text-small")}>
      {teamOnly && (
        <li className="flex items-center gap-1 text-strong">
          <LogoMark className="h-2.5" />
          {audienceLabels.team}
        </li>
      )}
      {facts.map(([words, icon]) => (
        <li key={words} className="flex items-center gap-1">
          {icon}
          {words}
        </li>
      ))}
    </ul>
  );
}
