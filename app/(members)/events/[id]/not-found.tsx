import Link from "next/link";
import { Heading, TextLink } from "@/components/ui";

/** Shown for a link to an event that was deleted or never existed. */
export default function EventNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 px-4 py-8 sm:px-8">
      <Heading level={1}>Event not found</Heading>
      <p className="text-weak">This event may have been deleted, or the link is missing part of its address.</p>
      <TextLink as={Link} href="/">
        See upcoming events
      </TextLink>
    </main>
  );
}
