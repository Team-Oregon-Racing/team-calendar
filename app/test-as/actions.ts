"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NEXT_PATH_COOKIE, safeNextPath } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { findPersona, testLoginEnabled, testLoginNeedsSignIn } from "@/lib/test-login";

export type SwitchState = { message: string } | null;

/** Signs in as one of the sample people, then opens the page they came for, such as an event from Slack, or the home page. */
export async function switchPersona(_prev: SwitchState, form: FormData): Promise<SwitchState> {
  if (!testLoginEnabled()) return { message: "Test as is switched off here." };
  const persona = findPersona(String(form.get("email") ?? ""));
  if (!persona) return { message: "Pick one of the sample people." };

  const supabase = await createClient();
  if (testLoginNeedsSignIn()) {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) return { message: "On staging, sign in with your own email first, then come back here." };
  }

  // Make a one-time sign-in token without sending an email, then use it.
  const admin = createAdminClient();
  let link = await admin.auth.admin.generateLink({ type: "magiclink", email: persona.email });
  if (link.error?.code === "user_not_found") {
    // Invited but never signed in (Nia New): create the account, as the
    // invite email will in a later step. The database turns the invite
    // into a member.
    const created = await admin.auth.admin.createUser({ email: persona.email, email_confirm: true });
    if (created.error) return failed(created.error);
    link = await admin.auth.admin.generateLink({ type: "magiclink", email: persona.email });
  }
  if (link.error) return failed(link.error);

  const { error } = await supabase.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: "email" });
  if (error) return failed(error);

  const jar = await cookies();
  const next = safeNextPath(jar.get(NEXT_PATH_COOKIE)?.value);
  jar.delete(NEXT_PATH_COOKIE);
  redirect(next);
}

function failed(error: { code?: string; message: string }): SwitchState {
  console.error("Test as failed", error.code, error.message);
  return { message: "Couldn't switch. Check that the sample data is loaded (npx supabase db reset), then try again." };
}
