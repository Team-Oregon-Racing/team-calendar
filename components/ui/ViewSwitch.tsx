import Link from "next/link";
import type { ComponentType } from "react";
import { cn } from "./cn";
import type { IconProps } from "./icons";

/** Two or so ways to look at the same things, side by side, as icons. Each is an address of its own. */
export function ViewSwitch({
  label,
  views,
}: {
  label: string;
  views: { href: string; label: string; icon: ComponentType<IconProps>; current: boolean }[];
}) {
  return (
    <nav aria-label={label} className="flex w-fit gap-1 rounded-md border border-stroke-weak bg-sunken p-1">
      {views.map(({ href, label, icon: Icon, current }) => (
        <Link
          key={href}
          href={href}
          scroll={false}
          aria-label={label}
          title={label}
          aria-current={current ? "true" : undefined}
          className={cn(
            "state-layer grid size-10 place-items-center rounded-sm border",
            current ? "border-stroke-weak bg-raised text-brand shadow-raised" : "border-transparent text-weak",
          )}
        >
          <Icon className="size-5" />
        </Link>
      ))}
    </nav>
  );
}
