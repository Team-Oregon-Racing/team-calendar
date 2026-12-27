import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Card, Eyebrow, Heading, Logo, TextLink } from "@/components/ui";
import { openToTesters, testLoginEnabled } from "@/lib/test-login";
import { LoginForm } from "./LoginForm";
import { Highlights } from "@/app/highlights/Highlights";

export const metadata: Metadata = {
  title: "Sign in · Team Oregon Calendar",
};

export default function LoginPage() {
  if (openToTesters()) return <Highlights />;
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-4 py-10">
      <header className="flex flex-col gap-2">
        <div className="mb-8 flex flex-col items-center gap-4">
          <Logo layout="stacked" className="h-20 sm:h-24" />
          <Eyebrow>Team calendar</Eyebrow>
        </div>
        <Heading level={1}>Sign in</Heading>
        <p className="text-weak">Rides, runs, races and events for Team Oregon members.</p>
      </header>
      <Card>
        {/* The form reads the page address (for an expired-link message). */}
        <Suspense>
          <LoginForm />
        </Suspense>
      </Card>
      {testLoginEnabled() && (
        <p className="text-small text-weak">
          Testing? <TextLink as={Link} href="/test-as">Sign in as a sample member</TextLink> instead.
        </p>
      )}
    </main>
  );
}
