import type { ReactNode } from "react";
import { cn } from "./cn";

export type Tone = "neutral" | "brand" | "success" | "warning" | "error" | "info";

const tones: Record<Tone, string> = {
  neutral: "bg-fill-weak border-stroke-weak text-strong",
  brand: "bg-fill-brand-weak border-stroke-brand text-brand",
  success: "bg-fill-success-weak border-stroke-success text-success",
  warning: "bg-fill-warning-weak border-stroke-warning text-warning",
  error: "bg-fill-error-weak border-stroke-error text-error",
  info: "bg-fill-info-weak border-stroke-info text-info",
};

/** Status label, such as "Canceled" or "WTFNB+ only". */
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex h-8 items-center rounded-lg border px-3 text-small whitespace-nowrap", tones[tone])}>
      {children}
    </span>
  );
}

/** Small grey label for categories, such as "Gravel" or "No-drop". */
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center rounded-lg border border-stroke-weak bg-fill-weak px-3 text-tiny whitespace-nowrap text-strong">
      {children}
    </span>
  );
}
