"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type SVGProps } from "react";
import { BookmarkIcon, CalendarIcon, ListIcon, NavBadge, PersonIcon, ShieldIcon, cn } from "@/components/ui";
import type { NavBadges } from "@/lib/nav-badges";

type Item = { href: string; label: string; icon: ComponentType<SVGProps<SVGSVGElement>> };

const items: Item[] = [
  { href: "/", label: "Upcoming", icon: ListIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarIcon },
  { href: "/me", label: "My events", icon: BookmarkIcon },
  { href: "/profile", label: "Profile", icon: PersonIcon },
];
const adminItem: Item = { href: "/admin", label: "Admin", icon: ShieldIcon };

/** The pages that list events, which clear the "New" marker when opened. */
const eventPages: Record<string, "upcoming" | "calendar"> = { "/": "upcoming", "/calendar": "calendar" };

/** The main navigation, with the current page marked. */
export function SiteNav({ badges }: { badges: NavBadges }) {
  const path = usePathname();
  return <SiteNavLinks badges={useLatest(badges, path)} path={path} />;
}

/**
 * The navigation stays in place from page to page, so its badges would go out
 * of date. The browser asks again on every new page and on coming back to the
 * tab; saving something on a page sends new ones by itself.
 */
function useLatest(sent: NavBadges, path: string): NavBadges {
  const [asked, setAsked] = useState<NavBadges | null>(null);
  const lastPath = useRef(path);
  const router = useRouter();

  useEffect(() => {
    const page = eventPages[path];

    async function ask(seen?: string): Promise<NavBadges | null> {
      try {
        const response = await fetch(`/api/nav-badges${seen ? `?page=${seen}` : ""}`, { method: seen ? "POST" : "GET" });
        const answer: NavBadges = await response.json();
        // Answers can arrive out of order: keep the newest.
        setAsked((before) => (before && before.asOf > answer.asOf ? before : answer));
        return answer;
      } catch {
        // Offline or signed out: keep what we have.
        return null;
      }
    }

    async function comeBack() {
      if (document.visibilityState !== "visible") return;
      const answer = await ask();
      // The list on screen is from before: bring in the new events, then they're seen.
      if (page && answer?.[page]) {
        router.refresh();
        ask(page);
      }
    }

    if (page) ask(page);
    else if (lastPath.current !== path) ask();
    lastPath.current = path;
    document.addEventListener("visibilitychange", comeBack);
    return () => document.removeEventListener("visibilitychange", comeBack);
  }, [path, router]);

  return asked && asked.asOf > sent.asOf ? asked : sent;
}

/**
 * Tabs in the header on wider screens, and a bar at the bottom of the
 * screen on phones, within reach of a thumb. `path` is null until the page
 * address is known, and then no tab is marked.
 */
export function SiteNavLinks({ badges, path }: { badges: NavBadges | null; path: string | null }) {
  const all = badges && badges.admin !== null ? [...items, badges.manager ? { ...adminItem, label: "Manage" } : adminItem] : items;
  const isCurrent = (href: string) => path !== null && (path === href || (href !== "/" && path.startsWith(`${href}/`)));
  // A number for things to do, a plain "New" for events, or nothing.
  const badgeFor = (href: string): number | "New" | null => {
    if (href === adminItem.href) return badges?.admin || null;
    // An answer to a suggestion, which is reached from My events.
    if (href === "/me") return badges?.me ? "New" : null;
    // The page that's open is already showing its new events.
    const page = eventPages[href];
    return page && badges?.[page] && !isCurrent(href) ? "New" : null;
  };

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
                {badgeFor(href) && (
                  <NavBadge tone={badgeFor(href) === "New" ? "brand" : "red"}>{badgeFor(href)!}</NavBadge>
                )}
                <BadgeWords badge={badgeFor(href)} news={newsWords(href)} />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 bg-nav md:hidden print:hidden"
      >
        {/* In from the edges, clear of rounded screen corners. Each item is as wide as its words need. */}
        <ul className="flex px-3">
          {all.map(({ href, label, icon: Icon }) => (
            <li key={href} className="flex-auto">
              <Link
                href={href}
                aria-current={isCurrent(href) ? "page" : undefined}
                className={cn(
                  // The gap under the labels belongs to the link, so hover fills the bar to the bottom.
                  "flex h-[calc(72px+var(--nav-gap))] flex-col items-center gap-1 pt-3 text-tiny whitespace-nowrap text-on-nav hover:bg-nav-hover active:bg-nav-press",
                  isCurrent(href) && "font-semibold",
                )}
              >
                <span className={cn("relative rounded-full px-3 py-0.5", isCurrent(href) && "bg-on-nav text-nav")}>
                  <Icon className="size-6" />
                  {badgeFor(href) && (
                    <span className="absolute -top-1 left-7">
                      <NavBadge tone={badgeFor(href) === "New" ? "onNav" : "red"}>{badgeFor(href)!}</NavBadge>
                    </span>
                  )}
                </span>
                {label}
                <BadgeWords badge={badgeFor(href)} news={newsWords(href)} />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

const newsWords = (href: string) => (href === "/me" ? "a suggestion was answered" : "new events");

/** What the badge means, for screen readers. */
function BadgeWords({ badge, news }: { badge: number | "New" | null; news: string }) {
  if (!badge) return null;
  const words = badge === "New" ? news : badge === 1 ? "1 thing needs your attention" : `${badge} things need your attention`;
  return <span className="sr-only">, {words}</span>;
}
