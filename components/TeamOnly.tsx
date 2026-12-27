import { LogoMark } from "@/components/ui";
import { audienceLabels, type Audience } from "@/lib/event-types";

/**
 * "· Team Oregon only" with the logo's O, to follow the count of replies on the
 * same line. Shows nothing for other events: open to the community goes without
 * saying. The words stay together if the line has to wrap. `alone` leaves out
 * the dot, for when there's no count before it.
 */
export function TeamOnly({ audience, alone = false }: { audience: Audience | null; alone?: boolean }) {
  if (audience !== "team") return null;
  return (
    <>
      {!alone && " · "}
      <span className="whitespace-nowrap text-strong">
        <LogoMark className="mr-1 inline h-2.5 align-baseline" />
        {audienceLabels.team}
      </span>
    </>
  );
}
