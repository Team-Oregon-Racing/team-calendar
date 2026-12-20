import { createClient } from "@supabase/supabase-js";

/**
 * Supabase client with full access, bypassing row-level security.
 * SERVER ONLY: it uses the secret key, which must never reach the browser.
 * (Next.js only sends settings named NEXT_PUBLIC_… to the browser, and this
 * one isn't.) Used only by the "Test as" switcher for now.
 */
export function createAdminClient() {
  if (typeof window !== "undefined") throw new Error("The admin client is for server code only.");
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set. See .env.example.");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
