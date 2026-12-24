import Link from "next/link";
import { Suspense } from "react";
import { SiteNav, SiteNavLinks } from "@/components/SiteNav";
import { getAttention } from "@/lib/attention";

/** Top bar on every members' page: the app name and the main navigation. */
export function SiteHeader() {
  return (
    <header className="border-b border-stroke-weak bg-base">
      <div className="mx-auto flex min-h-16 w-full max-w-3xl flex-col items-start justify-center gap-2 px-4 py-2 sm:px-8 md:pt-4">
        {/* The Team Oregon logo goes here once the club has the file. */}
        <Link href="/" className="text-h4 font-semibold whitespace-nowrap text-strong">
          Team Oregon Calendar
        </Link>
        <Suspense fallback={<SiteNavLinks admin={false} attention={0} path={null} />}>
          <Nav />
        </Suspense>
      </div>
    </header>
  );
}

async function Nav() {
  return <SiteNav attention={await getAttention()} />;
}
