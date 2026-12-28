import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { fromReport } from "@/components/BackLink";
import { PrintButton } from "@/components/admin/PrintButton";
import { ReportFilters } from "@/components/admin/ReportFilters";
import { Accordion, BarList, ButtonLink, Card, DownloadIcon, EmptyState, Heading, Logo, SearchIcon, TextLink } from "@/components/ui";
import { eventTypeLabels } from "@/lib/event-types";
import { formatMonthDay, percent } from "@/lib/format";
import { getReport, RANGES, reportQuery, SCOPES, type Report, type SearchParams } from "@/lib/reports";

export const metadata: Metadata = {
  title: "Reports · Team Oregon Calendar",
};

/** Admins only: who's been coming to what, to print or download for sponsors. */
export default function ReportsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<p className="text-weak">Loading…</p>}>
      <Reports searchParams={searchParams} />
    </Suspense>
  );
}

const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

async function Reports({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const report = await getReport(params);
  // Members who aren't admins get the same "not found" as a missing page.
  if (!report) notFound();
  const { range, from, to, scope, kind, discipline } = report.choices;
  return (
    <>
      <ReportFilters
        values={{ range, from, to, scope, kind, discipline }}
        ranges={options(RANGES)}
        scopes={options(SCOPES)}
        kinds={options(eventTypeLabels)}
        disciplines={report.disciplines.map((d) => ({ value: d, label: d }))}
        beside={
          report.events.length > 0 && (
            <>
              <PrintButton />
              <ButtonLink href={`/admin/reports/export?${reportQuery(report.choices)}`} size="sm">
                <DownloadIcon className="size-4" />
                Export .csv
              </ButtonLink>
            </>
          )
        }
      />
      <div className="hidden flex-col gap-4 print:flex">
        <Logo className="h-8 self-start" />
        <Heading level={1}>Participation report</Heading>
      </div>
      <Heading level={2}>
        {report.dates}
        <span className="block text-small font-normal text-weak">{report.covers}</span>
      </Heading>
      {report.events.length === 0 ? (
        <EmptyState icon={SearchIcon} title="No events to count">
          Try other dates, or fewer filters. Events count once they&apos;re over.
        </EmptyState>
      ) : (
        <Numbers report={report} open={params.open} />
      )}
    </>
  );
}

/** `open` is the list to show open, when coming back from something in it. */
function Numbers({ report, open }: { report: Report; open: SearchParams[string] }) {
  const query = reportQuery(report.choices);
  return (
    <>
      <Card>
        <dl className="grid grid-cols-3 gap-4">
          <Big label="Events" value={report.attended} note="attended" />
          <Big label="Turnout" value={percent(report.people, report.teamSize)} note={`${report.people} of ${report.teamSize} members`} />
          <Big label="Average" value={report.average} note={report.average === "1" ? "person per event" : "people per event"} />
        </dl>
      </Card>
      {report.more.length > 0 && (
        <Section title="Highlights">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 print:grid-cols-3">
            {report.more.map((n) => (
              // The number shows first, so a label that wraps doesn't push it out of line.
              <div key={n.label} className="flex flex-col">
                <dt className="order-2 text-small text-weak">{n.label}</dt>
                <dd className="text-h3 font-semibold text-strong">{n.of ? percent(n.value, n.of) : n.value}</dd>
                {n.of && (
                  <dd className="order-3 text-tiny text-weak">
                    {n.value} of {n.of} {n.who}
                  </dd>
                )}
              </div>
            ))}
          </dl>
        </Section>
      )}
      {report.byMember.length > 0 && (
        <Section title="How members took part">
          <BarList label="How many members did each thing" bars={report.byMember} total={report.teamSize} scale="total" />
        </Section>
      )}
      {/* One bar has nothing to be compared with. */}
      {report.byMonth.length > 1 && (
        <Section title={report.byMonth[0].label.includes(" ") ? "Attendance by month" : "Attendance by year"}>
          <BarList label="Attendance over time" bars={report.byMonth} />
        </Section>
      )}
      {report.byKind.length > 1 && (
        <Section title="Attendance by kind of event">
          <BarList label="Attendance by kind of event" bars={report.byKind} total={report.attendance} />
        </Section>
      )}
      {report.byDiscipline.length > 1 && (
        <Section title="Attendance by discipline">
          <BarList label="Attendance by discipline" bars={report.byDiscipline} total={report.attendance} />
        </Section>
      )}
      {/* The keys: Next.js keeps a page's state between visits, so without them a list would stay as it was last time. */}
      <div className="print:hidden">
        <Accordion key={`events ${open}`} id="events" startOpen={open === "events"} size="md" title="Events" count={report.events.length}>
          <EventList report={report} events={report.events} from={fromReport(query, "events")} />
        </Accordion>
      </div>
      {/* A closed section can't be printed, so paper gets its own. It leaves out events nobody went to. */}
      <div className="hidden print:block">
        <Section title="Events attended" breaks>
          <EventList report={report} events={report.events.filter((e) => e.attendance > 0)} from={fromReport(query, "events")} />
        </Section>
      </div>
      {report.members.length > 0 && (
        <div className="print:hidden">
          <Accordion key={`members ${open}`} id="members" startOpen={open === "members"} size="md" title="Members" count={report.members.length}>
            <div className="flex flex-col items-start gap-4">
              <p className="text-small text-weak">For admins only. Names are never in the PDF or the other export.</p>
              <ul className="flex w-full flex-col divide-y divide-stroke-weak">
                {report.members.map((m) => (
                  <Row
                    key={m.id}
                    href={`/members/${m.id}?from=${encodeURIComponent(fromReport(query, "members"))}`}
                    title={m.name}
                    note={[m.races > 0 && `Raced ${m.races}`, m.volunteered > 0 && `Volunteered ${m.volunteered}`, m.led > 0 && `Led ${m.led}`, m.swept > 0 && `Swept ${m.swept}`]}
                    value={m.events}
                    unit={m.events === 1 ? "event" : "events"}
                  />
                ))}
              </ul>
              <ButtonLink href={`/admin/reports/export?${reportQuery(report.choices, { list: "members" })}`} size="sm">
                <DownloadIcon className="size-4" />
                Export .csv with names
              </ButtonLink>
            </div>
          </Accordion>
        </div>
      )}
      <p className="text-tiny text-weak">
        Turnout is how many of the team&apos;s {report.teamSize} members came to at least one event. Attendance counts everyone once at
        each event they went to. {report.confirmed} of {report.attendance} are confirmed; the rest said they
        were going and haven&apos;t said if they made it. The average leaves out events nobody went to. Canceled events aren&apos;t
        counted.
      </p>
    </>
  );
}

function Big({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-small text-weak">{label}</dt>
      <dd className="text-h2 sm:text-h1 print:text-h1 font-semibold text-strong">{value}</dd>
      {note && <dd className="text-tiny text-weak">{note}</dd>}
    </div>
  );
}

function Section({ title, breaks, children }: { title: string; breaks?: boolean; children: ReactNode }) {
  return (
    <Card className={breaks ? "flex flex-col gap-4" : "flex break-inside-avoid flex-col gap-4"}>
      <Heading level={2} size={4}>
        {title}
      </Heading>
      {children}
    </Card>
  );
}

/** Every event on a line of its own, since a year has hundreds: Team Oregon's first, then everyone else's. */
function EventList({ report, events, from }: { report: Report; events: Report["events"]; from: string }) {
  const oneYear = report.choices.from.slice(0, 4) === report.choices.to.slice(0, 4);
  const groups = [
    { title: "Organized by Team Oregon", events: events.filter((e) => e.team) },
    { title: "Organized by others", events: events.filter((e) => !e.team) },
  ].filter((g) => g.events.length > 0);
  return (
    <div className="flex flex-col gap-6">
      {groups.map((g) => (
        <section key={g.title} className="flex flex-col gap-1 text-tiny">
          <div className="flex items-baseline justify-between gap-4 border-b border-stroke-weak pb-1">
            <h3 className="text-small font-semibold text-strong">{g.title}</h3>
            <span className="shrink-0 text-weak">Attended</span>
          </div>
          <ul>
            {g.events.map((e) => (
              <li key={e.id} className="flex break-inside-avoid items-baseline gap-3 py-0.5">
                <span className={oneYear ? "w-12 shrink-0 text-weak" : "w-24 shrink-0 text-weak"}>
                  {formatMonthDay(e.day)}
                  {!oneYear && `, ${e.day.slice(0, 4)}`}
                </span>
                <span className="min-w-0 flex-1 truncate">
                  <TextLink as={Link} href={`/events/${e.id}?from=${encodeURIComponent(from)}`}>
                    {e.title}
                  </TextLink>
                </span>
                <span className="hidden shrink-0 text-weak sm:inline print:inline">{[e.kind, e.discipline].filter(Boolean).join(" · ")}</span>
                <span className={e.attendance > 0 ? "w-8 shrink-0 text-right font-semibold text-strong tabular-nums" : "w-8 shrink-0 text-right text-weak tabular-nums"}>
                  {e.attendance}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Row({ href, title, note, value, unit }: { href: string; title: string; note: (string | false | null)[]; value: number; unit: string }) {
  const notes = note.filter(Boolean).join(" · ");
  return (
    <li className="flex break-inside-avoid items-center justify-between gap-4 py-2 text-small">
      <span className="flex min-w-0 flex-col">
        <TextLink as={Link} href={href} className="self-start">
          {title}
        </TextLink>
        {notes && <span className="text-tiny text-weak">{notes}</span>}
      </span>
      <span className="shrink-0 text-weak">
        <strong className="font-semibold text-strong tabular-nums">{value}</strong> {unit}
      </span>
    </li>
  );
}
