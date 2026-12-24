import { cn } from "./cn";

/**
 * Another club's or shop's logo, beside its name. In dark mode it switches to
 * its `dark` version, or sits on white when there isn't one, so dark lettering
 * still shows.
 */
export function PartnerLogo({ light, dark }: { light: string; dark: string | null }) {
  // Logos are private and already small, so Next's image resizing doesn't apply.
  // Lazy ones that are hidden aren't downloaded.
  const image = (src: string, className?: string) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" className={cn("h-8 w-auto max-w-40 object-contain object-left", className)} />
  );
  return (
    <span className="inline-flex shrink-0">
      {image(light, "only-light")}
      <span className={cn("only-dark", !dark && "rounded-sm bg-logo-tile p-1")}>{image(dark ?? light)}</span>
    </span>
  );
}
