import Link from "next/link";
import { Suspense } from "react";
import { SiteNav, SiteNavLinks } from "@/components/SiteNav";
import { Logo } from "@/components/ui";
import { getNavBadges } from "@/lib/nav-badges";

/** Top bar on every members' page: the logo and the main navigation. */
export function SiteHeader() {
  return (
    <header className="border-b border-stroke-weak bg-base">
      <div className="mx-auto flex min-h-16 w-full max-w-3xl flex-col items-start justify-center gap-2 px-4 py-2 sm:px-8 md:pt-4">
        <Link href="/" className="flex items-center gap-2 text-h4 font-semibold whitespace-nowrap text-strong">
          <Logo className="h-5 sm:h-6" />
          Calendar
        </Link>
        <Suspense fallback={<SiteNavLinks badges={null} path={null} />}>
          <Nav />
        </Suspense>
      </div>
    </header>
  );
}

async function Nav() {
  return <SiteNav badges={await getNavBadges()} />;
}
