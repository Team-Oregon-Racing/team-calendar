import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { NEXT_PATH_COOKIE, safeNextPath } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Link types this page accepts: sign-in links now, invite links later.
const allowedTypes: EmailOtpType[] = ["email", "magiclink", "invite"];

/**
 * The page the sign-in email links to. It checks the one-time code in the
 * link, signs the member in, and sends them on to the page they wanted.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  if (tokenHash && type && allowedTypes.includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      const next = safeNextPath(request.cookies.get(NEXT_PATH_COOKIE)?.value);
      const response = NextResponse.redirect(new URL(next, request.url));
      response.cookies.delete(NEXT_PATH_COOKIE);
      return response;
    }
  }

  // Expired, already used or broken link: back to login to get a new one.
  return NextResponse.redirect(new URL("/login?error=link", request.url));
}
