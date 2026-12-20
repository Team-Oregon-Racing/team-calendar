import type { ReactNode } from "react";
import { cn } from "./cn";
import { ErrorIcon, InfoIcon, SuccessIcon, WarningIcon } from "./icons";
import type { Tone } from "./Badge";

const tones: Record<Tone, { box: string; bar: string; icon: string; Icon: typeof InfoIcon }> = {
  neutral: { box: "bg-fill-weak border-stroke-weak", bar: "bg-stroke-strong", icon: "text-icon", Icon: InfoIcon },
  brand: { box: "bg-fill-brand-weak border-stroke-brand", bar: "bg-stroke-brand-strong", icon: "text-icon-brand", Icon: InfoIcon },
  success: { box: "bg-fill-success-weak border-stroke-success", bar: "bg-stroke-success-strong", icon: "text-icon-success", Icon: SuccessIcon },
  warning: { box: "bg-fill-warning-weak border-stroke-warning", bar: "bg-stroke-warning-strong", icon: "text-icon-warning", Icon: WarningIcon },
  error: { box: "bg-fill-error-weak border-stroke-error", bar: "bg-stroke-error-strong", icon: "text-icon-error", Icon: ErrorIcon },
  info: { box: "bg-fill-info-weak border-stroke-info", bar: "bg-stroke-info-strong", icon: "text-icon-info", Icon: InfoIcon },
};

/** Message box for confirmations, warnings and errors, as in the kit. */
export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: Tone;
  title: string;
  children?: ReactNode;
}) {
  const t = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex overflow-hidden rounded-sm border", t.box)}
    >
      <div aria-hidden className={cn("w-1 shrink-0", t.bar)} />
      <div className="flex flex-1 items-start gap-3 p-4">
        <t.Icon className={cn("size-6 shrink-0", t.icon)} />
        <div className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5 text-tiny">
          <p className="font-semibold text-strong">{title}</p>
          {children && <div className="text-weak">{children}</div>}
        </div>
      </div>
    </div>
  );
}
