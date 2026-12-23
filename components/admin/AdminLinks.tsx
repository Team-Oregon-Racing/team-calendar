import Link from "next/link";
import { ButtonLink } from "@/components/ui";

/** Shown to admins above the upcoming list and the calendar. */
export function AdminLinks() {
  return (
    <div className="flex flex-wrap gap-3">
      <ButtonLink as={Link} href="/admin/events/new" size="sm">
        New event
      </ButtonLink>
      <ButtonLink as={Link} href="/admin/obra" size="sm">
        OBRA races
      </ButtonLink>
    </div>
  );
}
