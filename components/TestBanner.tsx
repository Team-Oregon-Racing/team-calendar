import Link from "next/link";
import { io } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { findPersona, testLoginEnabled } from "@/lib/test-login";

/**
 * Coloured strip at the top of every members' page while testing as a
 * sample person, so it is always clear who you are. Shows nothing otherwise.
 */
export async function TestBanner() {
  if (!testLoginEnabled()) return null;
  await io();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const persona = findPersona(data?.claims?.email as string | undefined);
  if (!persona) return null;

  return (
    <div role="status" className="print:hidden border-b border-stroke-warning bg-fill-warning-weak">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 text-small sm:px-8">
        <p className="text-strong">
          Testing as <strong>{persona.name}</strong> <span className="text-weak">· {persona.role}</span>
        </p>
        <p className="flex gap-4">
          <Link href="/highlights" className="font-semibold text-strong underline underline-offset-2 hover:decoration-2">
            About this prototype
          </Link>
          <Link href="/test-as" className="font-semibold text-strong underline underline-offset-2 hover:decoration-2">
            Switch person
          </Link>
        </p>
      </div>
    </div>
  );
}
