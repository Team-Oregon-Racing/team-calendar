import Link from "next/link";
import { AdminBar } from "@/components/admin/AdminBar";
import { ButtonLink } from "@/components/ui";

/** Shown to admins above the upcoming list and the calendar. */
export function AdminLinks() {
  return (
    <AdminBar>
      <ButtonLink as={Link} href="/admin/obra" size="sm">
        OBRA races
      </ButtonLink>
      <ButtonLink as={Link} href="/admin/events/new" size="sm" variant="primary">
        New event
      </ButtonLink>
    </AdminBar>
  );
}
