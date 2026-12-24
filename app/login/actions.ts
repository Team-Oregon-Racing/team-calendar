"use server";

import { createClient } from "@/lib/supabase/server";

export type SignInState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; email: string; message: string; field?: boolean };

/**
 * Emails a sign-in link. Only people who already have an account (members
 * an admin has invited) get one: shouldCreateUser is off, and public
 * sign-ups are off in Supabase too.
 */
export async function sendSignInLink(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: "error", email, field: true, message: "Please enter an email address like name@example.com" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false },
  });

  if (!error) return { status: "sent", email };

  // Supabase refuses emails with no account, because sign-ups are off.
  if (error.code === "otp_disabled" || error.code === "signup_disabled" || error.code === "user_not_found") {
    return {
      status: "error",
      email,
      field: true,
      message: "This email isn't on the Team Oregon member list. Check it for typos, or ask a club admin to invite you.",
    };
  }
  if (error.status === 429) {
    return {
      status: "error",
      email,
      message: "We've just sent a link to this email. Wait a minute, then try again.",
    };
  }
  console.error("Sign-in link failed", error.code, error.message);
  return { status: "error", email, message: "Something went wrong sending your link. Try again in a minute." };
}
