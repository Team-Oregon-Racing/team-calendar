import type { Metadata } from "next";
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
import { postRoundupNow } from "@/app/(members)/admin/slack-actions";
import { HereLink } from "@/components/HereLink";
import { DuplicateReview } from "@/components/admin/DuplicateReview";
import { ObraButton } from "@/components/admin/ObraButton";
import { RoundupSettings } from "@/components/admin/RoundupSettings";
import { Accordion, Alert, Card, TextLink } from "@/components/ui";
import { formatShortDate, formatShortDay, formatTime } from "@/lib/format";
import {
  getObraOverview,
  obraToReview,
  type ObraEvent,
  type ObraOverview,
  type RecurringRaces,
  type Repeating,
  type SyncRun,
} from "@/lib/obra";
import { getRoundupTime, type RoundupTime } from "@/lib/roundup-time";
import { slackIsOn } from "@/lib/slack";
import { createClient } from "@/lib/supabase/server";
import { getWsbaOverview, wsbaToReview, type WsbaOverview } from "@/lib/wsba";

export const metadata: Metadata = {
  title: "Integrations · Team Oregon Calendar",
};

/**
 * Admins only: the race imports and Slack, each in a section that opens, with
 * anything that needs a decision. ?open=wsba opens one, for links to it.
 */
export default function IntegrationsPage({ searchParams }: PageProps<"/admin/obra">) {
  return (
    <Suspense fallback={<p className="text-weak">Loading…</p>}>
      <Integrations searchParams={searchParams} />
    </Suspense>
  );
}

async function Integrations({ searchParams }: Pick<PageProps<"/admin/obra">, "searchParams">) {
  const [obra, wsba, { open }] = await Promise.all([getObraOverview(), getWsbaOverview(), searchParams]);
  if (!obra || !wsba) notFound();
  const roundup = slackIsOn() ? await getRoundupTime(await createClient()) : null;
  return (
    <div className="flex flex-col gap-6">
      <Accordion title="OBRA" count={obraToReview(obra) || undefined} startOpen={open === "obra"}>
        <Obra data={obra} />
      </Accordion>
      <Accordion title="WSBA" count={wsbaToReview(wsba) || undefined} startOpen={open === "wsba"}>
        <Wsba data={wsba} />
      </Accordion>
      {slackIsOn() && (
        <Accordion title="Slack">
          <Slack roundup={roundup} />
        </Accordion>
      )}
    </div>
  );
}

/** What gets posted, when the weekly roundup goes out, and a button to post it now. */
function Slack({ roundup }: { roundup: RoundupTime | null }) {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-small text-weak">
        New events, cancellations, and changes to the time or place are posted by themselves.
      </p>
      <Section title="Weekly roundup" note="It lists the next seven days and rides that need a lead or sweep.">
        {roundup && <RoundupSettings saved={roundup} />}
        <ObraButton action={postRoundupNow} busyLabel="Posting…" variant="secondary" size="sm">
          Post roundup now
        </ObraButton>
        {process.env.VERCEL_ENV !== "production" && (
          <Alert tone="info" title="Scheduled posts only go out on the live site" />
        )}
      </Section>
    </div>
  );
}

/** Washington's races. Fewer decisions than OBRA's: most weekly ones come grouped, and clear copies are left out. */
function Wsba({ data }: { data: WsbaOverview }) {
  const { runs, upcoming, dropped, unsure, leftOut, linkedByWsba } = data;
  return (
    <div className="flex flex-col gap-6">
      <p className="text-small text-weak">
        Road, cyclocross, XC and gravel races in Washington, updated once a day. Members see them only if they switch on
        &ldquo;Show WSBA races&rdquo; beside Filter, or have RSVP&apos;d to one.
      </p>
      <LastSync last={runs[0]} from="WSBA" upcoming={upcoming} action={syncWsbaNow} />

      <Repeats races={data} from="WSBA" locked={linkedByWsba} />

      {unsure.length > 0 && (
        <Section
          title={`Possible duplicates (${unsure.length})`}
          note="If it's the same race, WSBA's copy goes and any replies move to the other one."
        >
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

      {dropped.length > 0 && <Dropped races={dropped} from="WSBA" />}

      {leftOut.length > 0 && (
        <Accordion title="Left out" count={leftOut.length}>
          <p className="text-small text-weak">
            Already here from OBRA or entered by hand, or deleted by an admin. One you bring back returns at the next
            sync.
          </p>
          <Rows>
            {leftOut.map((s) => (
              <LeftOut
                key={s.wsba_key}
                title={s.title}
                date={s.start_date}
                action={bringBackWsba.bind(null, s.wsba_key)}
              />
            ))}
          </Rows>
        </Accordion>
      )}
    </div>
  );
}

/** How the latest sync went, and a button for another. */
function LastSync({
  last,
  from,
  upcoming,
  action,
}: {
  last?: SyncRun;
  from: string;
  upcoming: number;
  action: typeof syncNow;
}) {
  return (
    <Section title="Last sync">
      {!last ? (
        <p className="text-small text-weak">No sync yet. Press Sync now to bring in {from}&apos;s races.</p>
      ) : last.ok ? (
        <p className="text-small text-weak">
          <span className="text-strong">{runTime(last)}</span> · {runCounts(last)}. {upcoming} upcoming races from{" "}
          {from} are on the calendar.
        </p>
      ) : (
        <Alert tone="error" title={`The sync on ${runTime(last)} didn't work`}>
          {last.error} The races already on the calendar are unchanged.
        </Alert>
      )}
      <ObraButton action={action} busyLabel="Syncing…" size="sm">
        Sync now
      </ObraButton>
    </Section>
  );
}

/** Races the source no longer lists. */
function Dropped({ races, from }: { races: ObraEvent[]; from: string }) {
  return (
    <Section title={`No longer on ${from}'s calendar`} note="Cancel the race, or keep it if it's still happening.">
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
    </Section>
  );
}

/** Races that seem to repeat, for an admin to group, and the ones already decided on. */
function Repeats({
  races: { recurring, grouped, notGrouped },
  from,
  locked = [],
}: {
  races: Repeating;
  from: "OBRA" | "WSBA";
  /** Series that can't be ungrouped. */
  locked?: string[];
}) {
  if (recurring.length + grouped.length + notGrouped.length === 0) return null;
  return (
    <Section
      title={recurring.length > 0 ? `Races that repeat (${recurring.length})` : "Races that repeat"}
      note={
        recurring.length > 0
          ? from === "OBRA"
            ? "OBRA lists every date by itself. Group the ones that belong together, and members see “Every Monday” and the next dates, and can hide them all at once. Replies stay separate for each date."
            : "WSBA lists some races one date at a time. Group the ones that belong together, and members see the next dates on each one, and can hide them all at once. Replies stay separate for each date."
          : undefined
      }
    >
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
                {!locked.includes(r.seriesId) && (
                  <ObraButton action={ungroupRaces.bind(null, r.seriesId)} variant="secondary" size="sm">
                    Ungroup
                  </ObraButton>
                )}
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
                  action={setNotASeries.bind(
                    null,
                    r.races.map((race) => race.id),
                    false,
                  )}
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
  );
}

function Obra({ data }: { data: ObraOverview }) {
  const { runs, upcoming, dropped, noDiscipline, duplicates, keptBoth, recurring, grouped, notGrouped, skipped } = data;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-small text-weak">
        Races on OBRA&apos;s public schedule are added here and kept up to date once a day. Anything you edit on a race
        stays the way you left it.
      </p>
      <LastSync last={runs[0]} from="OBRA" upcoming={upcoming} action={syncNow} />

      <Repeats races={{ recurring, grouped, notGrouped }} from="OBRA" />

      {duplicates.length > 0 && (
        <Section title={`Possible duplicates (${duplicates.length})`}>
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
        </Section>
      )}

      {keptBoth.length > 0 && (
        <Section title="Kept both" note="You decided these are different events.">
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
        </Section>
      )}

      {dropped.length > 0 && <Dropped races={dropped} from="OBRA" />}

      {noDiscipline.length > 0 && (
        <Section title="No discipline" note="Pick one so the race shows up under the calendar's filters.">
          {noDiscipline.map((e) => (
            <Item
              key={e.id}
              event={e}
              note={e.obraDiscipline ? `OBRA calls it “${e.obraDiscipline}”` : "OBRA doesn't give one"}
            >
              <TextLink as={HereLink} href={`/admin/events/${e.id}/edit`} className="text-small">
                Edit event
              </TextLink>
            </Item>
          ))}
        </Section>
      )}

      {skipped.length > 0 && (
        <Accordion title="Deleted races" count={skipped.length}>
          <p className="text-small text-weak">
            You deleted these, so the sync leaves them out. A race you bring back returns at the next sync.
          </p>
          <Rows>
            {skipped.map((s) => (
              <LeftOut key={s.obra_id} title={s.title} date={s.start_date} action={bringBack.bind(null, s.obra_id)} />
            ))}
          </Rows>
        </Accordion>
      )}

      {runs.length > 1 && (
        <Accordion title="Earlier syncs">
          <ul className="flex flex-col gap-2 text-small">
            {runs.slice(1).map((r) => (
              <li key={r.id} className="text-weak">
                <span className="text-strong">{runTime(r)}</span> · {r.ok ? runCounts(r) : `Didn't work: ${r.error}`}
              </li>
            ))}
          </ul>
        </Accordion>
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
            <TextLink as={HereLink} href={`/events/${r.id}`} className="text-small">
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

/** A part of an integration, under a line. */
function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col items-stretch gap-4 border-t border-stroke-weak pt-6">
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold text-strong">{title}</h3>
        {note && <p className="text-small text-weak">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** A race the sync leaves out, with a way to bring it back. */
function LeftOut({ title, date, action }: { title: string; date: string; action: typeof syncNow }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div className="flex flex-col">
        <span className="font-semibold text-strong">{title}</span>
        <span className="text-tiny text-weak">{formatShortDay(date)}</span>
      </div>
      <ObraButton action={action} variant="secondary" size="sm">
        Bring back
      </ObraButton>
    </li>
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
      <TextLink as={HereLink} href={`/events/${event.id}`} className="self-start">
        {event.title}
      </TextLink>
      <p className="text-tiny text-weak">
        {[formatShortDate(event.startsAt), event.locationName, note].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}
