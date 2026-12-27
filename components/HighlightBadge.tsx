import { Badge, StarIcon, type Tone } from "@/components/ui";
import { highlightLabels, type Highlight } from "@/lib/event-types";

const tones: Record<Highlight, Tone> = { featured: "brand", needs_lead: "warning", popular: "info" };

/** Why an event is worth noticing: "Featured", "Needs a lead" or "Popular". */
export function HighlightBadge({ kind }: { kind: Highlight }) {
  return (
    <Badge size="sm" tone={tones[kind]}>
      {kind === "featured" && <StarIcon className="size-4 shrink-0" />}
      {highlightLabels[kind]}
    </Badge>
  );
}
