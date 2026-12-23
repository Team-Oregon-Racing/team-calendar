"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { BookmarkIcon, CalendarIcon, ListIcon, PersonIcon, ShieldIcon, cn } from "@/components/ui";

type Item = { href: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> };

const items: Item[] = [
  { href: "/", label: "Upcoming", icon: ListIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarIcon },
  { href: "/me", label: "My events", icon: BookmarkIcon },
  { href: "/profile", label: "Profile", icon: PersonIcon },
];
const adminItem: Item = { href: "/admin", label: "Admin", icon: ShieldIcon };

/** The main navigation, with the current page marked. */
export function SiteNav({ admin }: { admin: boolean }) {
  return <SiteNavLinks admin={admin} path={usePathname()} />;
}

/**
 * Tabs in the header on wider screens, and a bar at the bottom of the
 * screen on phones, within reach of a thumb. `path` is null until the page
 * address is known, and then no tab is marked.
 */
export function SiteNavLinks({ admin, path }: { admin: boolean; path: string | null }) {
  const all = admin ? [...items, adminItem] : items;
  const isCurrent = (href: string) => path !== null && (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <>
      <nav aria-label="Main" className="-mx-2 hidden md:block">
        <ul className="flex items-center gap-2">
          {all.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={isCurrent(href) ? "page" : undefined}
                className={cn(
                  "state-layer flex h-10 items-center gap-2 rounded-sm px-2 text-small whitespace-nowrap",
                  isCurrent(href) ? "bg-fill-brand-weak font-semibold text-brand" : "text-strong",
                )}
              >
                <Icon className="size-5 shrink-0" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 bg-nav pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="flex">
          {all.map(({ href, label, icon: Icon }) => (
            <li key={href} className="min-w-0 flex-1">
              <Link
                href={href}
                aria-current={isCurrent(href) ? "page" : undefined}
                className={cn(
                  "state-layer flex h-16 flex-col items-center justify-center gap-1 text-tiny whitespace-nowrap text-on-nav",
                  isCurrent(href) && "font-semibold",
                )}
              >
                <span className={cn("rounded-full px-3 py-0.5", isCurrent(href) && "bg-on-nav text-nav")}>
                  <Icon className="size-6" />
                </span>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
