"use client";

import Link from "next/link";
import { useState } from "react";
import { LeadsDrawer } from "@/components/admin/LeadsDrawer";
import { Alert, Button, ButtonLink, Card, Heading } from "@/components/ui";
import type { OpenSpot } from "@/lib/admin-events";
import { formatShortDate } from "@/lib/format";
import type { LeadPerson } from "@/lib/leads";

/** Leads and sweeps who said they can't come after all, each with a drawer to choose someone else. */
export function OpenSpots({ spots, people }: { spots: OpenSpot[]; people: Record<string, LeadPerson[]> }) {
  const [choosing, setChoosing] = useState<OpenSpot | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  return (
    <>
      <div role="status" className="empty:hidden">
        {saved && <Alert tone="success" title={saved} />}
      </div>
      {spots.length > 0 && (
        <Card size="sm" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Heading level={2} size={4}>
              Needs a lead or sweep
            </Heading>
            <p className="text-small text-weak">These people can&apos;t make it any more.</p>
          </div>
          <ul className="flex flex-col gap-4">
            {spots.map((s) => {
              const event = `${s.title} on ${formatShortDate(s.startsAt)}`;
              return (
                <li key={s.key} className="flex flex-wrap items-center justify-between gap-3 border-t border-stroke-weak pt-4">
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="font-semibold text-strong">{s.title}</p>
                    <p className="text-small text-weak">
                      {formatShortDate(s.startsAt)} · {s.group} needs a {s.role} (was {s.who})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={`Choose a ${s.role} for ${s.group}, ${event}`}
                      onClick={() => {
                        setSaved(null);
                        setChoosing(s);
                      }}
                    >
                      Choose a {s.role}
                    </Button>
                    <ButtonLink
                      as={Link}
                      href={`/admin/events/${s.eventId}/edit`}
                      variant="tertiary"
                      size="sm"
                      aria-label={`Edit event: ${event}`}
                    >
                      Edit event
                    </ButtonLink>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {/* Outside the list, which loses the spot once it's filled. */}
      <LeadsDrawer
        open={choosing !== null}
        onClose={() => setChoosing(null)}
        onSaved={() => choosing && setSaved(`${choosing.title}: ${choosing.group} has a new ${choosing.role}.`)}
        title={`Choose a ${choosing?.role ?? "lead"}`}
        event={choosing ? `${choosing.title} · ${formatShortDate(choosing.startsAt)}` : ""}
        spots={choosing ? [{ groupId: choosing.groupId, group: choosing.group, role: choosing.role, current: "" }] : []}
        people={choosing ? (people[choosing.eventId] ?? []) : []}
      />
    </>
  );
}
