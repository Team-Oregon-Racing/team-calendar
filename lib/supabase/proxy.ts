import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPublicPath, NEXT_PATH_COOKIE } from "@/lib/auth";

/**
 * Runs before every page (called from the root proxy.ts):
 * 1. refreshes the member's sign-in session and writes the updated cookies,
 * 2. sends signed-out visitors to /login, remembering where they were going,
 * 3. sends signed-in members away from /login to the home page.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers ?? {})) {
            response.headers.set(key, value);
          }
        },
      },
    },
  );

  // Do not run other code between creating the client and this call:
  // it refreshes an expired session before any page renders.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const { pathname, search } = request.nextUrl;

  if (!signedIn && !isPublicPath(pathname)) {
    const redirect = redirectTo(request, "/login", response);
    // Only remember pages someone opened. Background requests, such as the check
    // Vercel's toolbar sends to the home page, would replace the page they wanted.
    if (request.method === "GET" && !pathname.startsWith("/api/")) {
      redirect.cookies.set(NEXT_PATH_COOKIE, pathname + search, {
        httpOnly: true,
        sameSite: "lax",
        secure: request.nextUrl.protocol === "https:",
        path: "/",
        maxAge: 60 * 60, // the sign-in link also lasts an hour
      });
    }
    return redirect;
  }

  if (signedIn && pathname === "/login") {
    return redirectTo(request, "/", response);
  }

  return response;
}

/** Redirect that keeps any refreshed session cookies. */
function redirectTo(request: NextRequest, path: string, from: NextResponse) {
  const redirect = NextResponse.redirect(new URL(path, request.url));
  for (const cookie of from.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}
