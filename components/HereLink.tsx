"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ComponentProps } from "react";
import { eventIn, withFrom } from "@/lib/back";

/** The page the member is on, for the `from` of a link, with where they came from before it. */
export function useHere() {
  const path = usePathname();
  const params = useSearchParams();
  return params.size > 0 ? `${path}?${params}` : path;
}

/**
 * A link to a page that offers the way back here. Use it with the design
 * system's links: <TextLink as={HereLink} href="/events/…">. Going back to
 * the event the member just came from doesn't add another step.
 */
export function HereLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const here = useHere();
  const from = useSearchParams().get("from");
  const returning = from && eventIn(from) !== null && href === `/events/${eventIn(from)}`;
  // A message about the event whose page this is leads nowhere new.
  const already = usePathname() === href;
  return <Link href={already ? here : returning ? from : withFrom(href, here)} {...props} />;
}

/** A link that keeps where the member came from as it is, such as to another date of the same event or its edit page. */
export function KeepFromLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  return <Link href={withFrom(href, useSearchParams().get("from"))} {...props} />;
}
