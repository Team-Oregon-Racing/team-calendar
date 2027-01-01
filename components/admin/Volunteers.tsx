import type { ReactNode } from "react";
import { Button, StaffName } from "@/components/ui";
import type { Volunteer } from "@/lib/lead-needs";

/** Everyone who volunteered for one spot, each with Approve and Decline. */
export function Volunteers({
  volunteers,
  about,
  busy,
  onYes,
  onNo,
  answering,
}: {
  volunteers: Volunteer[];
  /** The spot, for screen readers, such as "lead, B group". */
  about: string;
  busy: boolean;
  onYes: (v: Volunteer) => void;
  onNo: (v: Volunteer) => void;
  /** Takes the place of one volunteer's buttons, such as while declining them. */
  answering?: { id: string; content: ReactNode };
}) {
  return (
    <ul className="flex flex-col gap-3">
      {volunteers.map((v) => (
        <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-stroke-weak pt-3">
          <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-small">
            <p className="text-strong">
              <StaffName staff={v.staff}>{v.who}</StaffName> volunteered
            </p>
            {v.note && <p className="whitespace-pre-line text-weak">&ldquo;{v.note}&rdquo;</p>}
          </div>
          {answering?.id === v.id ? (
            <div className="w-full">{answering.content}</div>
          ) : (
            <div className="flex items-center gap-2">
              <Button size="sm" disabled={busy} aria-label={`Approve ${v.who}, ${about}`} onClick={() => onYes(v)}>
                Approve
              </Button>
              <Button variant="secondary" size="sm" disabled={busy} aria-label={`Decline ${v.who}, ${about}`} onClick={() => onNo(v)}>
                Decline
              </Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
