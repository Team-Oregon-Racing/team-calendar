"use client";

import { useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Alert, Button, TextInput } from "@/components/ui";
import { sendSignInLink, type SignInState } from "./actions";

/** Email field that sends a sign-in link, then says to check email. */
export function LoginForm() {
  const [state, formAction, pending] = useActionState<SignInState, FormData>(sendSignInLink, { status: "idle" });
  // Lets the member go back from "check your email" to type another address.
  const [editing, setEditing] = useState(false);
  const linkFailed = useSearchParams().get("error") === "link";

  if (state.status === "sent" && !editing) {
    return (
      <div className="flex flex-col gap-6">
        <Alert tone="success" title="Check your email">
          We sent a sign-in link to {state.email}. Tap the link in that email to sign in. It works once and expires
          in an hour.
        </Alert>
        <p className="text-weak">
          No email after a few minutes? Check your spam folder, or send a new link.
        </p>
        <Button variant="secondary" onClick={() => setEditing(true)}>
          Send a new link
        </Button>
      </div>
    );
  }

  const fieldError = state.status === "error" && state.field ? state.message : undefined;
  const otherError = state.status === "error" && !state.field ? state.message : undefined;

  return (
    <form action={(data) => { setEditing(false); formAction(data); }} className="flex flex-col gap-6" noValidate>
      {linkFailed && state.status === "idle" && (
        <Alert tone="warning" title="That sign-in link didn't work">
          Links work once and expire after an hour. Enter your email to get a new one.
        </Alert>
      )}
      {otherError && <Alert tone="error" title={otherError} />}
      <TextInput
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        defaultValue={state.status === "idle" ? "" : state.email}
        hint="Use the email the club invited. We'll send you a link to sign in, no password needed."
        error={fieldError}
      />
      <Button type="submit" disabled={pending} fullWidth>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </Button>
    </form>
  );
}
