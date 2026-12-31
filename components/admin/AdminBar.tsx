import type { ReactNode } from "react";
import { Eyebrow } from "@/components/ui";

/** Sets admin and event manager buttons apart from what every member sees. */
export function AdminBar({ label = "Admin", children }: { label?: string; children: ReactNode }) {
  return (
    <section
      aria-label={`${label} tools`}
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stroke-brand bg-fill-brand-weak px-4 py-3"
    >
      <Eyebrow>{label}</Eyebrow>
      <div className="flex flex-wrap gap-3">{children}</div>
    </section>
  );
}
