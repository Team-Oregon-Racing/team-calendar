"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { RolePlate, TextLink } from "@/components/ui";
import type { Person } from "@/lib/event-detail";

/** Their profile, which leads back to the event this is on, and from there to wherever the member came from. */
function useProfileHref(id: string) {
  const event = usePathname().match(/^\/events\/([0-9a-f-]{36})$/i)?.[1];
  const from = useSearchParams().get("from");
  if (!event) return `/members/${id}`;
  return `/members/${id}?${new URLSearchParams({ event, ...(from && { from }) })}`;
}

/** A member's name, leading to their profile, which leads back to the event this is on. */
export function MemberLink({ person }: { person: Pick<Person, "id" | "name" | "former"> }) {
  const href = useProfileHref(person.id);
  if (person.former) return person.name;
  return (
    <TextLink as={Link} href={href}>
      {person.name}
    </TextLink>
  );
}

/** The name plate of a ride's lead or sweep, with any title they've earned, leading to their profile. */
export function LeadSweepPlate({ role, person, title }: { role: "lead" | "sweep"; person: Person; title?: string | null }) {
  const href = useProfileHref(person.id);
  const plate = { role, name: person.name, photo: person.photo, isMe: person.isMe, title: person.former ? null : title };
  return person.former ? <RolePlate {...plate} /> : <RolePlate as={Link} href={href} {...plate} />;
}
