import type { ReactNode } from "react";
import type { Staff } from "@/lib/staff";
import { ShieldIcon } from "./icons";

/** "either" is for when it's one of the two, but not known which, such as whoever is editing an event. */
type Shown = Staff | "either";

const labels: Record<Shown, string> = { admin: "Admin", event_manager: "Event manager", either: "Admin or event manager" };

/** The small shield after the name of an admin or event manager. Nothing for anyone else. */
export function StaffShield({ staff }: { staff?: Shown | null }) {
  if (!staff) return null;
  return (
    <span title={labels[staff]} className="inline-flex shrink-0 text-icon">
      {/* Bigger beside a heading. */}
      <ShieldIcon className="size-[max(1rem,0.7em)]" />
      <span className="sr-only"> ({labels[staff]})</span>
    </span>
  );
}

/** A member's name, or a link with it, and the shield if they're an admin or event manager. Use it wherever a name shows. */
export function StaffName({ staff, children }: { staff?: Shown | null; children: ReactNode }) {
  if (!staff) return children;
  return (
    // No gap: the icon has a little room of its own, and it should sit closer to the name than to what follows.
    <span className="inline-flex max-w-full items-center">
      <span className="min-w-0">{children}</span>
      <StaffShield staff={staff} />
    </span>
  );
}
