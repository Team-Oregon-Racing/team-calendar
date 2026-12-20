import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, Eyebrow, Heading } from "@/components/ui";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Sign in · Team Oregon Calendar",
};

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-4 py-10">
      <header className="flex flex-col gap-2">
        <Eyebrow>Team Oregon members</Eyebrow>
        <Heading level={1}>Sign in</Heading>
        <p className="text-weak">Rides, races and events for Team Oregon members.</p>
      </header>
      <Card>
        {/* The form reads the page address (for an expired-link message). */}
        <Suspense>
          <LoginForm />
        </Suspense>
      </Card>
    </main>
  );
}
