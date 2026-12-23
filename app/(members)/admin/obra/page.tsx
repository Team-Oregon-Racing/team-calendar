import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { bringBack, cancelDropped, keepDropped, linkDuplicate, notDuplicate, syncNow } from "./actions";
import { ObraButton } from "@/components/admin/ObraButton";
import { Alert, Card, Heading, TextLink } from "@/components/ui";
import { formatShortDate, formatShortDay, formatTime } from "@/lib/format";
import { getObraOverview, type ObraEvent, type SyncRun } from "@/lib/obra";

export const metadata: Metadata = {
  title: "OBRA races · Team Oregon Calendar",
};

/** Admins only: how the OBRA import is doing, and anything that needs a decision. */
export default function ObraPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
      <div className="flex flex-col gap-3">
        <Heading level={1}>OBRA races</Heading>
        <p className="text-weak">
          Races on OBRA&apos;s public schedule are added here and kept up to date once a day. Anything you edit on a
          race stays the way you left it.
        </p>
      </div>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Overview />
      </Suspense>
    </main>
  );
}

async function Overview() {
  const data = await getObraOverview();
  if (!data) notFound();
  const { runs, upcoming, dropped, noDiscipline, duplicates, skipped } = data;
  const last = runs[0];
  const nothingToDo = dropped.length + noDiscipline.length + duplicates.length === 0;

  return (
    <>
      <Section title="Last sync">
        <Card className="flex flex-col gap-5">
          {!last ? (
            <p className="text-weak">No sync yet. Press Sync now to bring in OBRA&apos;s races.</p>
          ) : last.ok ? (
            <div className="flex flex-col gap-1">
              <p className="font-semibold text-strong">{runTime(last)}</p>
              <p className="text-small text-weak">
                {runCounts(last)}. {upcoming} upcoming races from OBRA are on the calendar.
              </p>
            </div>
          ) : (
            <Alert tone="error" title={`The sync on ${runTime(last)} didn't work`}>
              {last.error} The races already on the calendar are unchanged.
            </Alert>
          )}
          <ObraButton action={syncNow} busyLabel="Syncing…">
            Sync now
          </ObraButton>
        </Card>
      </Section>

      <Section title="Needs a look">
        {nothingToDo && <p className="text-weak">Nothing right now.</p>}

        {dropped.length > 0 && (
          <Group title="No longer on OBRA's calendar" note="Cancel the race, or keep it if it's still happening.">
            {dropped.map((e) => (
              <Item key={e.id} event={e}>
                <ObraButton action={cancelDropped.bind(null, e.id)} variant="secondary" tone="destructive" size="sm">
                  Cancel race
                </ObraButton>
                <ObraButton action={keepDropped.bind(null, e.id)} variant="secondary" size="sm">
                  Keep it
                </ObraButton>
              </Item>
            ))}
          </Group>
        )}

        {duplicates.length > 0 && (
          <Group
            title="Possible duplicates"
            note="Linking keeps the event you entered, with its details and replies, and removes the imported copy."
          >
            {duplicates.map(({ obra, manual }) => (
              <Card key={obra.id + manual.id} size="sm" className="flex flex-col gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <EventSummary label="Entered by hand" event={manual} />
                  <EventSummary label="From OBRA" event={obra} />
                </div>
                <div className="flex flex-wrap gap-3">
                  <ObraButton action={linkDuplicate.bind(null, obra.id, manual.id)} size="sm">
                    Same race, link them
                  </ObraButton>
                  <ObraButton action={notDuplicate.bind(null, obra.id, manual.id)} variant="secondary" size="sm">
                    Different races
                  </ObraButton>
                </div>
              </Card>
            ))}
          </Group>
        )}

        {noDiscipline.length > 0 && (
          <Group title="No discipline" note="Pick one so the race shows up under the calendar's filters.">
            {noDiscipline.map((e) => (
              <Item
                key={e.id}
                event={e}
                note={e.obraDiscipline ? `OBRA calls it “${e.obraDiscipline}”` : "OBRA doesn't give one"}
              >
                <TextLink as={Link} href={`/admin/events/${e.id}/edit`} className="text-small">
                  Edit event
                </TextLink>
              </Item>
            ))}
          </Group>
        )}
      </Section>

      {skipped.length > 0 && (
        <Section title="Deleted races">
          <p className="text-small text-weak">
            You deleted these, so the sync leaves them out. A race you bring back returns at the next sync.
          </p>
          {skipped.map((s) => (
            <Card key={s.obra_id} size="sm" className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col">
                <span className="font-semibold text-strong">{s.title}</span>
                <span className="text-tiny text-weak">{formatShortDay(s.start_date)}</span>
              </div>
              <ObraButton action={bringBack.bind(null, s.obra_id)} variant="secondary" size="sm">
                Bring back
              </ObraButton>
            </Card>
          ))}
        </Section>
      )}

      {runs.length > 1 && (
        <Section title="Earlier syncs">
          <ul className="flex flex-col gap-2 text-small">
            {runs.slice(1).map((r) => (
              <li key={r.id} className="text-weak">
                <span className="text-strong">{runTime(r)}</span> · {r.ok ? runCounts(r) : `Didn't work: ${r.error}`}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

function runTime(run: SyncRun) {
  const at = new Date(run.ran_at);
  return `${formatShortDate(at)}, ${formatTime(at)}`;
}

function runCounts(run: SyncRun) {
  return `${run.added} added, ${run.updated} updated, ${run.flagged} flagged`;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <Heading level={2} size={3}>
        {title}
      </Heading>
      {children}
    </section>
  );
}

function Group({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Heading level={3} size={4}>
          {title}
        </Heading>
        <p className="text-small text-weak">{note}</p>
      </div>
      {children}
    </div>
  );
}

function Item({ event, note, children }: { event: ObraEvent; note?: string; children: ReactNode }) {
  return (
    <Card size="sm" className="flex flex-col gap-4">
      <EventSummary event={event} note={note} />
      <div className="flex flex-wrap items-start gap-3">{children}</div>
    </Card>
  );
}

function EventSummary({ event, label, note }: { event: ObraEvent; label?: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1">
      {label && <p className="text-tiny font-semibold text-weak">{label}</p>}
      <TextLink as={Link} href={`/events/${event.id}`} className="self-start">
        {event.title}
      </TextLink>
      <p className="text-tiny text-weak">
        {[formatShortDate(event.startsAt), event.locationName, note].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}
