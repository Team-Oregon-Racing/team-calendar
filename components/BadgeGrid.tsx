import type { ComponentProps } from "react";
import { LabeledMedal } from "@/components/ui";
import { cn } from "@/components/ui/cn";

type Props = {
  badges: (ComponentProps<typeof LabeledMedal> & { key: string })[];
  /** Under one another on wider screens, for a narrow space beside something else. */
  stacked?: boolean;
};

/** Achievement badges side by side: earned ones first, then any others in gray. */
export function BadgeGrid({ badges, stacked = false }: Props) {
  if (badges.length === 0) return null;
  return (
    <ul className={cn("grid grid-cols-2 gap-x-4 gap-y-6", stacked ? "sm:grid-cols-1" : "sm:grid-cols-3")}>
      {[...badges.filter((b) => b.earned), ...badges.filter((b) => !b.earned)].map(({ key, ...badge }) => (
        <li key={key}>
          <LabeledMedal {...badge} />
        </li>
      ))}
    </ul>
  );
}
