import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SuggestForm } from "@/components/SuggestForm";
import { ArrowLink, Heading } from "@/components/ui";
import { getFormChoices } from "@/lib/admin-events";
import { getSuggestion } from "@/lib/suggestions";

export const metadata: Metadata = {
  title: "Change your suggestion · Team Oregon Calendar",
};

/** Change your own suggestion while it's waiting. */
export default function ChangeSuggestionPage({ params }: PageProps<"/suggestions/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
      <ArrowLink as={Link} href="/me/suggestions">
        Your suggestions
      </ArrowLink>
      <Heading level={1}>Change your suggestion</Heading>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Change params={params} />
      </Suspense>
    </main>
  );
}

async function Change({ params }: { params: PageProps<"/suggestions/[id]">["params"] }) {
  const { id } = await params;
  const [suggestion, choices] = await Promise.all([getSuggestion(id), getFormChoices(true)]);
  if (!choices || !suggestion?.mine || suggestion.status !== "waiting") notFound();
  return <SuggestForm initial={suggestion.form} choices={choices} suggestion={{ id, note: suggestion.note }} />;
}
