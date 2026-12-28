import Link from "next/link";
import { Suspense } from "react";
import { SiteNav, SiteNavLinks } from "@/components/SiteNav";
import { Logo } from "@/components/ui";
import { getNavBadges } from "@/lib/nav-badges";

/** Top bar on every members' page: the logo and the main navigation. */
export function SiteHeader() {
  return (
    <header className="print:hidden border-b border-stroke-weak bg-base">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-start justify-center gap-2 px-4 py-2 sm:px-8 md:pt-3">
        <Link href="/" aria-label="Team Oregon Calendar" className="max-w-full">
          <Logo className="h-8 max-w-full md:h-10" />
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
