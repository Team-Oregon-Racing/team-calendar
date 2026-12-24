"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type SVGProps } from "react";
import { BookmarkIcon, CalendarIcon, CountBadge, ListIcon, PersonIcon, ShieldIcon, cn } from "@/components/ui";
import type { Attention } from "@/lib/attention";

type Item = { href: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> };

const items: Item[] = [
  { href: "/", label: "Upcoming", icon: ListIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarIcon },
  { href: "/me", label: "My events", icon: BookmarkIcon },
  { href: "/profile", label: "Profile", icon: PersonIcon },
];
const adminItem: Item = { href: "/admin", label: "Admin", icon: ShieldIcon };

/**
 * The main navigation, with the current page marked. `attention` is how many
 * things need an admin, or null for members who aren't one.
 */
export function SiteNav({ attention }: { attention: Attention | null }) {
  const path = usePathname();
  return <SiteNavLinks admin={attention !== null} attention={useLatest(attention, path)} path={path} />;
}

/**
 * The navigation stays in place from page to page, so its count would go out
 * of date. Admins' browsers ask again on every new page and on coming back to
 * the tab; saving something on a page sends a new count by itself.
 */
function useLatest(sent: Attention | null, path: string) {
  const [asked, setAsked] = useState<Attention | null>(null);
  const lastPath = useRef(path);
  const admin = sent !== null;

  useEffect(() => {
    if (!admin) return;
    async function ask() {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/attention");
        const answer: Attention | null = await response.json();
        // Answers can arrive out of order: keep the newest.
        if (answer) setAsked((before) => (before && before.asOf > answer.asOf ? before : answer));
      } catch {
        // Offline or signed out: keep the count we have.
      }
    }
    if (lastPath.current !== path) {
      lastPath.current = path;
      ask();
    }
    document.addEventListener("visibilitychange", ask);
    return () => document.removeEventListener("visibilitychange", ask);
  }, [admin, path]);

  if (!sent) return 0;
  return asked && asked.asOf > sent.asOf ? asked.count : sent.count;
}

/**
 * Tabs in the header on wider screens, and a bar at the bottom of the
 * screen on phones, within reach of a thumb. `path` is null until the page
 * address is known, and then no tab is marked.
 */
export function SiteNavLinks({ admin, attention, path }: { admin: boolean; attention: number; path: string | null }) {
  const all = admin ? [...items, adminItem] : items;
  const isCurrent = (href: string) => path !== null && (path === href || (href !== "/" && path.startsWith(`${href}/`)));
  const countFor = (href: string) => (href === adminItem.href ? attention : 0);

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
                {countFor(href) > 0 && <CountBadge count={countFor(href)} />}
                <CountWords count={countFor(href)} />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 bg-nav pb-(--nav-gap) md:hidden"
      >
        <ul className="flex">
          {all.map(({ href, label, icon: Icon }) => (
            <li key={href} className="min-w-0 flex-1">
              <Link
                href={href}
                aria-current={isCurrent(href) ? "page" : undefined}
                className={cn(
                  "state-layer flex h-18 flex-col items-center gap-1 pt-3 text-tiny whitespace-nowrap text-on-nav",
                  isCurrent(href) && "font-semibold",
                )}
              >
                <span className={cn("relative rounded-full px-3 py-0.5", isCurrent(href) && "bg-on-nav text-nav")}>
                  <Icon className="size-6" />
                  {countFor(href) > 0 && (
                    <span className="absolute -top-1 left-7">
                      <CountBadge count={countFor(href)} />
                    </span>
                  )}
                </span>
                {label}
                <CountWords count={countFor(href)} />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

/** What the badge means, for screen readers. */
function CountWords({ count }: { count: number }) {
  if (count === 0) return null;
  return <span className="sr-only">{count === 1 ? ", 1 thing needs" : `, ${count} things need`} your attention</span>;
}
