import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, Card, Eyebrow, Heading, TextLink } from "@/components/ui";
import { PERSONAS, testLoginEnabled, testLoginNeedsSignIn } from "@/lib/test-login";
import { PersonaButtons } from "./PersonaButtons";

export const metadata: Metadata = {
  title: "Test as · Team Oregon Calendar",
};

/** Local and staging only: switch between the sample people. Production says "not found". */
export default function TestAsPage() {
  if (!testLoginEnabled()) notFound();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-col gap-2">
        <Eyebrow>Testing only</Eyebrow>
        <Heading level={1}>Test as</Heading>
        <p className="text-weak">
          Sign in as a made-up member in one tap, to see the app the way they would. Each switch is a real sign-in, so
          you see exactly what that person is allowed to see.
        </p>
      </header>

      {testLoginNeedsSignIn() && (
        <Alert tone="info" title="Sign in with your own email first">
          On staging, only people who are signed in can switch. <TextLink as={Link} href="/login">Sign in</TextLink>,
          then come back to this page.
        </Alert>
      )}

      <Card size="sm">
        <PersonaButtons personas={PERSONAS} />
      </Card>

      <section className="flex flex-col gap-4">
        <Heading level={2} size={4}>
          Without a sample person
        </Heading>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-small text-strong">
          <li>
            <strong>Uninvited email:</strong> sign out, then try <code>stranger@example.com</code> on the sign-in page.
            It should be turned away.
          </li>
          <li>
            <strong>Signed out:</strong> sign out, then open any page. It should take you to the sign-in page.
          </li>
        </ul>
      </section>
    </main>
  );
}
