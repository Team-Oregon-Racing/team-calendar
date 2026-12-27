import type { ComponentProps } from "react";
import { LabeledMedal } from "@/components/ui";

/** Achievement badges side by side: earned ones first, then any others in gray. */
export function BadgeGrid({ badges }: { badges: (ComponentProps<typeof LabeledMedal> & { key: string })[] }) {
  if (badges.length === 0) return null;
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
      {[...badges.filter((b) => b.earned), ...badges.filter((b) => !b.earned)].map(({ key, ...badge }) => (
        <li key={key}>
          <LabeledMedal {...badge} />
        </li>
      ))}
    </ul>
  );
}
