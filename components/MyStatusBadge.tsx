import { Badge } from "@/components/ui";
import type { MyStatus } from "@/lib/event-types";

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

/** What the member is doing at an event, such as "You're going". */
export function MyStatusBadge({ status, size = "sm" }: { status: MyStatus; size?: "sm" | "md" }) {
  if (!status) return null;
  if (status.kind === "lead") return <Badge size={size} tone="success">You&apos;re leading</Badge>;
  if (status.kind === "sweep") return <Badge size={size} tone="success">You&apos;re sweeping</Badge>;

  const roles = [status.racing && "racing", status.volunteering && "volunteering", status.spectating && "spectating"]
    .filter(Boolean)
    .join(", ");
  switch (status.response) {
    case "going":
      // Easy to forget, so it takes the place of the usual "Going".
      if (status.racing) return <Badge size={size} tone="warning">Racing · not registered yet</Badge>;
      return <Badge size={size} tone="success">{roles ? `Going · ${roles}` : "You're going"}</Badge>;
    case "registered":
      return <Badge size={size} tone="success">{roles ? `${capitalize(roles)} · registered` : "Registered"}</Badge>;
    case "maybe":
      return <Badge size={size} tone="warning">{roles ? `Maybe · ${roles}` : "Maybe"}</Badge>;
    case "considering":
      return <Badge size={size} tone="warning">Considering</Badge>;
    case "not_going":
      return <Badge size={size}>Not going</Badge>;
  }
}
