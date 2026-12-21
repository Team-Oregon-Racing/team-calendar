import { createClient } from "@supabase/supabase-js";

/**
 * Supabase client with no sign-in, for visitors who have no session, such
 * as calendar apps fetching a private feed. It can only do what row-level
 * security allows signed-out visitors: here, call calendar_feed() with a token.
 */
export function createPublicClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
