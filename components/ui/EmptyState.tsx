import type { ComponentType, ReactNode, SVGProps } from "react";

/** Shown in place of a list with nothing in it: what's missing, why, and what to do next. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  children?: ReactNode;
  /** A button, when there's one clear thing to do. */
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-stroke-weak bg-sunken px-6 py-10 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-fill-brand-weak text-brand">
        <Icon className="size-8" />
      </span>
      <div className="flex max-w-md flex-col gap-2">
        <p className="text-h4 font-semibold text-strong">{title}</p>
        {children && <div className="text-small text-weak">{children}</div>}
      </div>
      {action}
    </div>
  );
}
