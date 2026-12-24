import { LogoMark } from "@/components/ui";
import { audienceLabels, type Audience } from "@/lib/event-types";

/**
 * "· Team Oregon only" with the logo's O, to follow the count of replies on the
 * same line. Shows nothing for other events: open to the community goes without
 * saying. The words stay together if the line has to wrap.
 */
export function TeamOnly({ audience }: { audience: Audience | null }) {
  if (audience !== "team") return null;
  return (
    <>
      {" · "}
      <span className="whitespace-nowrap text-strong">
        <LogoMark className="mr-1 inline h-2.5 align-baseline" />
        {audienceLabels.team}
      </span>
    </>
  );
}
