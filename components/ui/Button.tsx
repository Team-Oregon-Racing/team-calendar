import type { ButtonHTMLAttributes } from "react";
import { cn } from "./cn";

type Variant = "primary" | "secondary" | "tertiary" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-fill-brand text-on-fill shadow-raised hover:opacity-90 active:opacity-80",
  secondary:
    "bg-raised text-strong border border-stroke-strong shadow-raised hover:bg-fill-hover active:bg-fill-press",
  tertiary: "text-strong hover:bg-fill-hover active:bg-fill-press",
  danger: "bg-fill-error text-on-fill shadow-raised hover:opacity-90 active:opacity-80",
};

const sizes: Record<Size, string> = {
  sm: "h-10 px-4 text-small rounded-sm",
  md: "h-12 px-5 text-small rounded-md",
  lg: "h-14 px-6 text-h4 rounded-md",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
};

/** Practical UI button. Use one primary button per screen area. */
export function Button({
  variant = "primary",
  size = "md",
  fullWidth,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap transition",
        "disabled:pointer-events-none disabled:bg-fill-disabled disabled:text-disabled disabled:shadow-none disabled:border-transparent",
        variants[variant],
        sizes[size],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    />
  );
}
