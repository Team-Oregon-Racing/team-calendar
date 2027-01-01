"use client";

import { HereLink } from "@/components/HereLink";
import { RolePlate, StaffName, TextLink } from "@/components/ui";
import type { Person } from "@/lib/event-detail";

/** A member's name, leading to their profile, which leads back to the page this is on. */
export function MemberLink({ person }: { person: Pick<Person, "id" | "name" | "staff" | "former"> }) {
  if (person.former) return person.name;
  return (
    <StaffName staff={person.staff}>
      <TextLink as={HereLink} href={`/members/${person.id}`}>
        {person.name}
      </TextLink>
    </StaffName>
  );
}

/** The name plate of a ride's lead or sweep, with any title they've earned, leading to their profile. */
export function LeadSweepPlate({ role, person, title }: { role: "lead" | "sweep"; person: Person; title?: string | null }) {
  const plate = { role, name: person.name, photo: person.photo, staff: person.staff, isMe: person.isMe, title: person.former ? null : title };
  return person.former ? <RolePlate {...plate} /> : <RolePlate as={HereLink} href={`/members/${person.id}`} {...plate} />;
}
