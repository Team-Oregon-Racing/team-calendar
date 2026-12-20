import { SignOutButton } from "@/components/SignOutButton";
import { Eyebrow, Heading } from "@/components/ui";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 py-10 sm:px-8">
      <Eyebrow>Coming soon</Eyebrow>
      <Heading level={1}>Team Oregon Calendar</Heading>
      <p className="text-weak">Rides, races and events for Team Oregon members.</p>
      {/* Moves into the site header when the home page is built (step 9). */}
      <div className="mt-6">
        <SignOutButton />
      </div>
    </main>
  );
}
