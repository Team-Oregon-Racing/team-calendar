import { cn } from "./cn";

/** Round initials avatar. The app shows no member photos. */
export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border border-stroke-weak bg-fill-brand-weak font-semibold text-brand",
        size === "sm" ? "size-8 text-tiny" : "size-12 text-small",
      )}
    >
      {initials}
    </span>
  );
}
