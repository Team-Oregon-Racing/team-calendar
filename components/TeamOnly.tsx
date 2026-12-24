import { LogoMark, cn } from "@/components/ui";
import { audienceLabels, type Audience } from "@/lib/event-types";

/**
 * "Team Oregon only" with the logo's O, for events that are just for the team.
 * Shows nothing otherwise: open to the community goes without saying.
 */
export function TeamOnly({ audience, size = "sm" }: { audience: Audience | null; size?: "sm" | "md" }) {
  if (audience !== "team") return null;
  return (
    <p className={cn("flex items-center gap-1 text-strong", size === "sm" ? "text-tiny" : "text-small")}>
      <LogoMark className="h-2.5" />
      {audienceLabels.team}
    </p>
  );
}
