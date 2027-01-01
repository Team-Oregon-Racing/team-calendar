"use client";

import { useState, useTransition } from "react";
import { saveLeads } from "@/app/(members)/admin/leads/actions";
import { PeopleOptions, spotName } from "@/components/admin/LeadsDrawer";
import { Alert, Button, Card, Heading, Select } from "@/components/ui";
import { takenSpots } from "@/lib/event-form";
import { formatShortDate } from "@/lib/format";
import type { LeadDate, LeadPerson } from "@/lib/leads";

/** The leads and sweeps of every coming date of a recurring event, saved together. */
export function SeriesLeads({ dates, people }: { dates: LeadDate[]; people: Record<string, LeadPerson[]> }) {
  /** Only what's been changed here, by spot. */
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ tone: "error" | "success"; title: string } | null>(null);
  const [busy, start] = useTransition();

  const spots = dates.flatMap((d) => d.spots);
  const valueOf = (s: LeadDate["spots"][number]) => chosen[spotName(s)] ?? s.current;
  const changes = spots
    .map((s) => ({ groupId: s.groupId, role: s.role, from: s.current, to: valueOf(s) }))
    .filter((c) => c.from !== c.to);

  const choose = (patch: Record<string, string>) => {
    setResult(null);
    setChosen((now) => ({ ...now, ...patch }));
  };

  /** Puts the first date's people on all the others, matching pace groups by name. */
  function copyFirst() {
    const patch: Record<string, string> = {};
    for (const date of dates.slice(1)) {
      for (const spot of date.spots) {
        const same = dates[0].spots.find((s) => s.role === spot.role && s.group === spot.group);
        const who = same && valueOf(same);
        if (who && people[date.id]?.some((p) => p.id === who)) patch[spotName(spot)] = who;
      }
    }
    choose(patch);
  }

  function save() {
    setResult(null);
    start(async () => {
      const saved = await saveLeads(changes);
      if (saved.status === "error") return setResult({ tone: "error", title: saved.message });
      setChosen({});
      setResult({ tone: "success", title: "Leads and sweeps are saved." });
    });
  }

  if (spots.length === 0) return <p className="text-weak">There are no coming dates to choose leads for.</p>;

  return (
    <div className="flex flex-col gap-6">
      <ul className="flex flex-col gap-4">
        {dates.map((date, i) => (
          <li key={date.id}>
            <Card size="sm" className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Heading level={2} size={4}>
                  {formatShortDate(date.startsAt)}
                </Heading>
                {i === 0 && dates.length > 1 && date.spots.some((s) => valueOf(s)) && (
                  <Button variant="secondary" size="sm" onClick={copyFirst}>
                    Use these for every date
                  </Button>
                )}
              </div>
              {[...new Set(date.spots.map((s) => s.groupId))].map((groupId) => {
                const group = date.spots.filter((s) => s.groupId === groupId);
                return (
                  <fieldset key={groupId} className="flex flex-col">
                    <legend className="mb-2 text-small font-semibold text-strong">{group[0].group}</legend>
                    <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
                      {group.map((s) => (
                        <Select
                          key={s.role}
                          label={s.role === "lead" ? "Lead" : "Sweep"}
                          optional
                          value={valueOf(s)}
                          onChange={(e) => choose({ [spotName(s)]: e.target.value })}
                        >
                          <option value="">Not assigned</option>
                          <PeopleOptions
                            people={people[date.id] ?? []}
                            taken={takenSpots(date.spots.map((o) => ({ ...o, who: valueOf(o) })), s)}
                          />
                        </Select>
                      ))}
                    </div>
                  </fieldset>
                );
              })}
            </Card>
          </li>
        ))}
      </ul>
      <div role="status" className="empty:hidden">
        {result && <Alert tone={result.tone} title={result.title} />}
      </div>
      <div>
        <Button onClick={save} disabled={busy || changes.length === 0}>
          {busy ? "Saving…" : "Save leads and sweeps"}
        </Button>
      </div>
    </div>
  );
}
