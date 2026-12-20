import type { ReactNode } from "react";
import { cn } from "./cn";
import type { Tone } from "./Badge";

const tones: Record<Exclude<Tone, "neutral" | "brand">, string> = {
  success: "bg-fill-success-weak border-stroke-success",
  warning: "bg-fill-warning-weak border-stroke-warning",
  error: "bg-fill-error-weak border-stroke-error",
  info: "bg-fill-info-weak border-stroke-info",
};

const titleTones = { success: "text-success", warning: "text-warning", error: "text-error", info: "text-info" };

/** Message box for confirmations, warnings and errors. */
export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: keyof typeof tones;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-md border p-4", tones[tone])}>
      <p className={cn("font-semibold", titleTones[tone])}>{title}</p>
      {children && <div className="mt-1 text-small text-strong">{children}</div>}
    </div>
  );
}
