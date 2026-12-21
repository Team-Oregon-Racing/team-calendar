import Link from "next/link";
import { SignOutButton } from "@/components/SignOutButton";
import { SiteNav } from "@/components/SiteNav";

/** Top bar on every members' page: the app name, page links and sign out. */
export function SiteHeader() {
  return (
    <header className="border-b border-stroke-weak bg-base">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-8">
        <Link href="/" className="text-h4 font-semibold text-strong">
          Team Oregon Calendar
        </Link>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <SiteNav />
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}
