"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TextLink } from "@/components/ui";
import type { Person } from "@/lib/event-detail";

/** A member's name, leading to their profile, which leads back to the event this is on. */
export function MemberLink({ person }: { person: Pick<Person, "id" | "name" | "former"> }) {
  const event = usePathname().match(/^\/events\/([0-9a-f-]{36})$/i)?.[1];
  if (person.former) return person.name;
  return (
    <TextLink as={Link} href={`/members/${person.id}${event ? `?event=${event}` : ""}`}>
      {person.name}
    </TextLink>
  );
}
