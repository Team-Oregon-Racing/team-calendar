import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import {
  bringBack,
  bringBackWsba,
  cancelDropped,
  dropWsbaCopy,
  groupRaces,
  keepDropped,
  notDuplicate,
  reviewAgain,
  setNotASeries,
  syncNow,
  syncWsbaNow,
  ungroupRaces,
} from "@/app/(members)/admin/obra/actions";
import { DuplicateReview } from "@/components/admin/DuplicateReview";
import { ObraButton } from "@/components/admin/ObraButton";
import { Accordion, Alert, Card, Heading, Tabs, TextLink } from "@/components/ui";
import { formatShortDate, formatShortDay, formatTime } from "@/lib/format";
import { getObraOverview, obraToReview, type ObraEvent, type ObraOverview, type RecurringRaces, type SyncRun } from "@/lib/obra";
import { getWsbaOverview, wsbaToReview, type WsbaOverview } from "@/lib/wsba";

export const metadata: Metadata = {
  title: "Integrations · Team Oregon Calendar",
};

/** Admins only: how the race imports are doing, and anything that needs a decision. */
export default function ObraPage() {
  return (
    <Suspense fallback={<p className="text-weak">Loading…</p>}>
      <Imports />
    </Suspense>
  );
}

async function Imports() {
  const [obra, wsba] = await Promise.all([getObraOverview(), getWsbaOverview()]);
  if (!obra || !wsba) notFound();
  const label = (name: string, count: number) => (count > 0 ? `${name} (${count})` : name);
  return (
    <Tabs
      label="Integrations"
      tabs={[
        { id: "obra", label: label("OBRA", obraToReview(obra)), content: <Overview data={obra} /> },
        { id: "wsba", label: label("WSBA", wsbaToReview(wsba)), content: <Wsba data={wsba} /> },
      ]}
    />
  );
}

/** Washington's races. Fewer decisions than OBRA's: weekly ones come grouped, and clear copies are left out. */
function Wsba({ data: { runs, upcoming, dropped, unsure, leftOut } }: { data: WsbaOverview }) {
  return (
    <div className="flex flex-col gap-8">
      <p className="text-small text-weak">
        Road, cyclocross, XC and gravel races in Washington, updated once a day. Members see them only if they switch on
        &ldquo;Show WSBA races&rdquo; beside Filter, or are part of one.
      </p>
      <LastSync last={runs[0]} from="WSBA" upcoming={upcoming} action={syncWsbaNow} />

      {unsure.length > 0 && (
        <Section title={`Possible duplicates (${unsure.length})`}>
          <p className="text-small text-weak">
            If it&apos;s the same race, WSBA&apos;s copy goes and any replies move to the other one.
          </p>
          {unsure.map(({ race, other }) => (
            <Card key={race.id + other.id} size="sm" className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <EventSummary event={race} note="From WSBA" />
                <EventSummary event={other} note={other.fromObra ? "From OBRA" : "Entered by hand"} />
              </div>
              <div className="flex flex-wrap items-start gap-3">
                <ObraButton action={dropWsbaCopy.bind(null, race.id, other.id)} size="sm">
                  Same race
                </ObraButton>
                <ObraButton action={notDuplicate.bind(null, race.id, other.id)} variant="secondary" size="sm">
                  Different races
                </ObraButton>
              </div>
            </Card>
          ))}
        </Section>
      )}

      {dropped.length > 0 && (
        <Section title="Needs a look">
          <Dropped races={dropped} from="WSBA" />
        </Section>
      )}

      {leftOut.length > 0 && (
        <Accordion title="Left out" count={leftOut.length}>
          <p className="text-small text-weak">
            Already here from OBRA or entered by hand, or deleted by an admin. One you bring back returns at the next sync.
          </p>
          <Rows>
            {leftOut.map((s) => (
              <li key={s.wsba_key} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="flex flex-col">
                  <span className="font-semibold text-strong">{s.title}</span>
                  <span className="text-tiny text-weak">{formatShortDay(s.start_date)}</span>
                </div>
                <ObraButton action={bringBackWsba.bind(null, s.wsba_key)} variant="secondary" size="sm">
                  Bring back
                </ObraButton>
              </li>
            ))}
          </Rows>
        </Accordion>
      )}
    </div>
  );
}

/** How the latest sync went, and a button for another. */
function LastSync({ last, from, upcoming, action }: { last?: SyncRun; from: string; upcoming: number; action: typeof syncNow }) {
  return (
    <Section title="Last sync">
      <Card className="flex flex-col gap-5">
        {!last ? (
          <p className="text-weak">No sync yet. Press Sync now to bring in {from}&apos;s races.</p>
        ) : last.ok ? (
          <div className="flex flex-col gap-1">
            <p className="font-semibold text-strong">{runTime(last)}</p>
            <p className="text-small text-weak">
              {runCounts(last)}. {upcoming} upcoming races from {from} are on the calendar.
            </p>
          </div>
        ) : (
          <Alert tone="error" title={`The sync on ${runTime(last)} didn't work`}>
            {last.error} The races already on the calendar are unchanged.
          </Alert>
        )}
        <ObraButton action={action} busyLabel="Syncing…">
          Sync now
        </ObraButton>
      </Card>
    </Section>
  );
}

/** Races the source no longer lists. */
function Dropped({ races, from }: { races: ObraEvent[]; from: string }) {
  return (
    <Group title={`No longer on ${from}'s calendar`} note="Cancel the race, or keep it if it's still happening.">
      {races.map((e) => (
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
  );
}

function Overview({ data }: { data: ObraOverview }) {
  const { runs, upcoming, dropped, noDiscipline, duplicates, keptBoth, recurring, grouped, notGrouped, skipped } = data;
  const nothingToDo = dropped.length + noDiscipline.length === 0;

  return (
    <div className="flex flex-col gap-8">
      <p className="text-small text-weak">
        Races on OBRA&apos;s public schedule are added here and kept up to date once a day. Anything you edit on a race
        stays the way you left it.
      </p>
      <LastSync last={runs[0]} from="OBRA" upcoming={upcoming} action={syncNow} />

      <Section title={recurring.length > 0 ? `Races that repeat (${recurring.length})` : "Races that repeat"}>
        <p className="text-small text-weak">
          {recurring.length === 0
            ? "None to review. OBRA lists every date by itself, so races with the same name on a regular schedule show up here."
            : "OBRA lists every date by itself. Group the ones that belong together, and members see “Every Monday” and the next dates, and can hide them all at once. Replies stay separate for each date."}
        </p>
        {recurring.map((r) => {
          const ids = r.races.map((race) => race.id);
          return (
            <Card key={ids[0]} size="sm" className="flex flex-col gap-4">
              <Races of={r} isNew={r.seriesId !== null} />
              <div className="flex flex-wrap items-start gap-3">
                <ObraButton action={groupRaces.bind(null, ids)} size="sm">
                  {r.seriesId ? "Add to series" : "Group them"}
                </ObraButton>
                <ObraButton action={setNotASeries.bind(null, ids, true)} variant="secondary" size="sm">
                  Keep separate
                </ObraButton>
              </div>
            </Card>
          );
        })}
        {grouped.length > 0 && (
          <Accordion title="Grouped" count={grouped.length}>
            <Rows>
              {grouped.map((r) => (
                <Row key={r.seriesId} races={r}>
                  <ObraButton action={ungroupRaces.bind(null, r.seriesId)} variant="secondary" size="sm">
                    Ungroup
                  </ObraButton>
                </Row>
              ))}
            </Rows>
          </Accordion>
        )}
        {notGrouped.length > 0 && (
          <Accordion title="Kept separate" count={notGrouped.length}>
            <Rows>
              {notGrouped.map((r) => (
                <Row key={r.title} races={r}>
                  <ObraButton
                    action={setNotASeries.bind(null, r.races.map((race) => race.id), false)}
                    variant="secondary"
                    size="sm"
                  >
                    Review again
                  </ObraButton>
                </Row>
              ))}
            </Rows>
          </Accordion>
        )}
      </Section>

      <Section title={duplicates.length > 0 ? `Possible duplicates (${duplicates.length})` : "Possible duplicates"}>
        {duplicates.length === 0 ? (
          <p className="text-weak">None to review. Events on the same day with similar names show up here.</p>
        ) : (
          <>
            <div className="flex flex-col gap-2 text-small text-weak">
              <p>These may be the same race, once entered by hand and once from OBRA. Differences are in bold.</p>
              <ul className="flex list-disc flex-col gap-1 pl-5">
                <li>
                  <strong className="text-strong">Keep mine:</strong> your event stays, with its details and replies, and
                  OBRA fills in what&apos;s missing. The imported copy goes.
                </li>
                <li>
                  <strong className="text-strong">Keep OBRA&apos;s:</strong> the imported race stays and yours is deleted.
                </li>
                <li>
                  <strong className="text-strong">Keep both:</strong> they&apos;re different events, so nothing changes.
                </li>
              </ul>
            </div>
            {duplicates.map((pair) => (
              <DuplicateReview key={pair.obra.id + pair.manual.id} pair={pair} />
            ))}
          </>
        )}
        {keptBoth.length > 0 && (
          <Group title="Kept both" note="You decided these are different events.">
            {keptBoth.map(({ obra, manual }) => (
              <Card key={obra.id + manual.id} size="sm" className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col">
                  <span className="font-semibold text-strong">{manual.title}</span>
                  <span className="text-tiny text-weak">OBRA: {obra.title}</span>
                </div>
                <ObraButton action={reviewAgain.bind(null, obra.id, manual.id)} variant="secondary" size="sm">
                  Review again
                </ObraButton>
              </Card>
            ))}
          </Group>
        )}
      </Section>

      <Section title="Needs a look">
        {nothingToDo && <p className="text-weak">Nothing right now.</p>}

        {dropped.length > 0 && (
          <Dropped races={dropped} from="OBRA" />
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
    </div>
  );
}

/** A race that repeats: its name, pattern, place and dates. */
function Races({ of: { title, repeats, races }, isNew = false }: { of: RecurringRaces; isNew?: boolean }) {
  // Only when it's the same everywhere: some series move around.
  const places = new Set(races.map((r) => r.locationName));
  const count = `${races.length} ${isNew ? "new " : ""}${races.length === 1 ? "date" : "dates"}`;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="font-semibold text-strong">{title}</p>
      <p className="text-small text-weak">
        {[repeats, count, places.size === 1 && races[0].locationName].filter(Boolean).join(" · ")}
      </p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {races.map((r) => (
          <li key={r.id}>
            <TextLink as={Link} href={`/events/${r.id}`} className="text-small">
              {formatShortDate(r.startsAt)}
            </TextLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

const Rows = ({ children }: { children: ReactNode }) => (
  <ul className="flex flex-col divide-y divide-stroke-weak">{children}</ul>
);

function Row({ races, children }: { races: RecurringRaces; children: ReactNode }) {
  return (
    <li className="flex flex-col items-start justify-between gap-3 py-4 sm:flex-row">
      <Races of={races} />
      <div className="shrink-0">{children}</div>
    </li>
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

function EventSummary({ event, note }: { event: ObraEvent; note?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <TextLink as={Link} href={`/events/${event.id}`} className="self-start">
        {event.title}
      </TextLink>
      <p className="text-tiny text-weak">
        {[formatShortDate(event.startsAt), event.locationName, note].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}
