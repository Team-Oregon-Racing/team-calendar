import { cn } from "./cn";

// xs is only for the lead and sweep name plates.
const sizes = { xs: "size-6 text-[0.625rem]", sm: "size-8 text-tiny", md: "size-12 text-small", lg: "size-20 text-h3" };

/** Round member photo, or their initials when there's no photo (or it can't load). */
export function Avatar({
  name,
  src,
  size = "md",
}: {
  name: string;
  /** From avatarUrl(). */
  src?: string | null;
  size?: keyof typeof sizes;
}) {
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
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-stroke-weak bg-fill-brand-weak font-semibold text-brand",
        sizes[size],
      )}
    >
      {initials}
      {src && (
        // Photos are private and already small, so Next's image resizing doesn't apply.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="absolute inset-0 size-full object-cover" />
      )}
    </span>
  );
}
