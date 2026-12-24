import { LogoMark, cn } from "@/components/ui";
import { audienceLabels, type Audience } from "@/lib/event-types";

/**
 * When an event is, and beside it "Team Oregon only" with the logo's O when it's
 * just for the team. That wraps under the date when there's no room. Open to the
 * community goes without saying.
 */
export function EventWhen({
  when,
  audience,
  size = "sm",
}: {
  when: string;
  audience: Audience | null;
  size?: "sm" | "md";
}) {
  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1", size === "sm" ? "text-tiny" : "text-small")}>
      <p className="font-semibold text-weak">{when}</p>
      {audience === "team" && (
        <p className="flex items-center gap-1 whitespace-nowrap text-strong">
          <LogoMark className="h-2.5" />
          {audienceLabels.team}
        </p>
      )}
    </div>
  );
}
