"use client";

import { useEffect, useState } from "react";
import { checkDays } from "@/app/(members)/admin/events/same-day-actions";
import { Alert, TextLink } from "@/components/ui";
import { formatShortDay } from "@/lib/format";
import type { BusyDay } from "@/lib/same-day";

/** A long recurring event can clash many times. The first few show the pattern. */
const MOST_SHOWN = 5;

/** Tells an admin what's already on the calendar on the days they picked. It never stops them. */
export function SameDay({ days, eventId = "", campId = "" }: { days: string[]; eventId?: string; campId?: string }) {
  const asked = days.join(",");
  const [found, setFound] = useState<{ asked: string; busy: BusyDay[] } | null>(null);

  useEffect(() => {
    if (!asked) return;
    let gone = false;
    // Waits for a moment without changes, so typing a date asks once.
    const timer = setTimeout(async () => {
      const busy = await checkDays(asked.split(","), { id: eventId, campId }).catch(() => []);
      if (!gone) setFound({ asked, busy });
    }, 400);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [asked, eventId, campId]);

  if (!asked || found?.asked !== asked || found.busy.length === 0) return null;
  const { busy } = found;
  const oneDay = days.length === 1;
  const count = busy[0].events.length;
  const title = oneDay
    ? `${count === 1 ? "1 event is" : `${count} events are`} already on this day`
    : `${busy.length} of these ${days.length} dates already ${busy.length === 1 ? "has" : "have"} something on`;
  const more = busy.length - MOST_SHOWN;

  return (
    <Alert tone="warning" title={title}>
      <div className="flex flex-col gap-2">
        {busy.slice(0, MOST_SHOWN).map(({ day, events }) => (
          <div key={day}>
            {!oneDay && <p className="font-semibold">{formatShortDay(day)}</p>}
            <ul>
              {events.map((e) => (
                <li key={e.id}>
                  {/* In a new tab, so the form stays as it is. */}
                  <TextLink href={`/events/${e.id}`} target="_blank">
                    {e.title}
                  </TextLink>{" "}
                  · {e.time}
                </li>
              ))}
            </ul>
          </div>
        ))}
        {more > 0 && <p>And {more === 1 ? "1 more date" : `${more} more dates`}.</p>}
        <p>You can still use {oneDay ? "this date" : "these dates"}.</p>
      </div>
    </Alert>
  );
}
