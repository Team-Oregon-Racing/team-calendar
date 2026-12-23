import type { ButtonHTMLAttributes, ComponentPropsWithoutRef, ElementType } from "react";
import { cn } from "./cn";

type Variant = "primary" | "secondary" | "tertiary";
type Tone = "brand" | "neutral" | "destructive";
type Size = "sm" | "md" | "lg";

// Colours for each kind of button, as in the kit.
const styles: Record<Variant, Record<Tone, string>> = {
  primary: {
    brand: "bg-fill-brand text-on-fill shadow-raised disabled:bg-fill-disabled",
    neutral: "bg-fill-strong text-on-inverse shadow-raised disabled:bg-fill-disabled",
    destructive: "bg-fill-error text-on-fill shadow-raised disabled:bg-fill-disabled",
  },
  secondary: {
    brand: "border border-stroke-brand-strong text-brand shadow-raised",
    neutral: "border border-stroke-strong text-weak shadow-raised",
    destructive: "border border-stroke-error-strong text-error shadow-raised",
  },
  tertiary: {
    brand: "text-brand underline underline-offset-2",
    neutral: "text-weak underline underline-offset-2",
    destructive: "text-error underline underline-offset-2",
  },
};

// Kit sizes: small 32px, medium 48px, large 56px tall.
const sizes: Record<Size, string> = {
  sm: "h-8 gap-1 text-tiny rounded-sm",
  md: "h-12 gap-1 text-small rounded-sm",
  lg: "h-14 gap-1 text-h4 rounded-md",
};

// Tertiary buttons look like links, so they have no side padding: they line
// up with the text and buttons around them.
const sidePadding: Record<Size, string> = { sm: "px-4", md: "px-5", lg: "px-7" };

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** primary = main action, secondary = other actions, tertiary = least important. */
  variant?: Variant;
  /** destructive = deletes or cancels something. */
  tone?: Tone;
  size?: Size;
  fullWidth?: boolean;
};

/** Practical UI button. Use one primary button per screen area. */
export function Button({
  variant = "primary",
  tone = "brand",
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
        "state-layer inline-flex cursor-pointer items-center justify-center font-semibold whitespace-nowrap",
        "disabled:cursor-not-allowed disabled:border-stroke-disabled disabled:text-disabled disabled:no-underline disabled:shadow-none",
        styles[variant][tone],
        sizes[size],
        variant !== "tertiary" && sidePadding[size],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    />
  );
}

/**
 * A link that looks like a button, for actions that open another page
 * (such as "New event"). Pass `as={Link}` for links within the site.
 */
export function ButtonLink<T extends ElementType = "a">({
  as,
  variant = "secondary",
  tone = "brand",
  size = "md",
  className,
  ...props
}: { as?: T; variant?: Variant; tone?: Tone; size?: Size; className?: string } & Omit<
  ComponentPropsWithoutRef<T>,
  "as" | "className"
>) {
  const Tag = as ?? "a";
  return (
    <Tag
      className={cn(
        "state-layer inline-flex cursor-pointer items-center justify-center font-semibold whitespace-nowrap",
        styles[variant][tone],
        sizes[size],
        variant !== "tertiary" && sidePadding[size],
        className,
      )}
      {...props}
    />
  );
}
