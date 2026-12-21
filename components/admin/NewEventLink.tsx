import Link from "next/link";
import { ButtonLink } from "@/components/ui";

/** Shown to admins above the upcoming list and the calendar. */
export function NewEventLink() {
  return (
    <ButtonLink as={Link} href="/admin/events/new" size="sm" className="self-start">
      New event
    </ButtonLink>
  );
}
