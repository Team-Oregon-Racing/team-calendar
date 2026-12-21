"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/components/ui";

const links = [
  { href: "/", label: "Upcoming" },
  { href: "/calendar", label: "Calendar" },
  { href: "/me", label: "My events" },
];

/**
 * Page links in the header; the current page is bold and not underlined.
 * The page address is only known on a real visit, so until then the links
 * show with none marked current.
 */
export function SiteNav() {
  return (
    <Suspense fallback={<Links path={null} />}>
      <CurrentLinks />
    </Suspense>
  );
}

function CurrentLinks() {
  return <Links path={usePathname()} />;
}

function Links({ path }: { path: string | null }) {
  return (
    <nav aria-label="Pages">
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {links.map(({ href, label }) => {
          const current = path !== null && (href === "/" ? path === "/" : path.startsWith(href));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "text-small whitespace-nowrap",
                  current ? "font-semibold text-strong" : "text-brand underline underline-offset-2 hover:decoration-2",
                )}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
