import Link from "next/link";
import { SignOutButton } from "@/components/SignOutButton";

/** Top bar on every members' page: the app name and sign out. */
export function SiteHeader() {
  return (
    <header className="border-b border-stroke-weak bg-base">
      <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-4 px-4 sm:px-8">
        <Link href="/" className="text-h4 font-semibold text-strong">
          Team Oregon Calendar
        </Link>
        <SignOutButton />
      </div>
    </header>
  );
}
