import { PersonAddIcon, StarIcon, TrendingIcon } from "@/components/ui";
import type { Highlight } from "@/lib/event-types";

const icons = { featured: StarIcon, needs_lead: PersonAddIcon, popular: TrendingIcon };

/** The picture beside "Featured", "Needs a lead" or "Popular", on cards and filters. */
export function HighlightIcon({ kind }: { kind: Highlight }) {
  const Icon = icons[kind];
  return <Icon className="size-4 shrink-0" />;
}
