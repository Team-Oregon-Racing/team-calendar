import { io } from "next/cache";
import { eventTypeLabels, type EventType } from "@/lib/event-types";
import { getFilterChoices } from "@/lib/events";
import { addMonths, dayKey, formatMonth, formatShortDay, percent } from "@/lib/format";
import { staffOf, type Staff } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

/**
 * Participation reports, for admins. The database decides who took part in what
 * (see the participation_report migration); this adds it up.
 */

export const RANGES = { month: "This month", quarter: "Last 3 months", year: "This year", lastyear: "Last year", custom: "Choose dates" };
export type Range = keyof typeof RANGES;

export const SCOPES = { all: "All events", team: "Team Oregon events", wtfnb: "WTFNB+ only events" };
export type Scope = keyof typeof SCOPES;

export type ReportChoices = { range: Range; from: string; to: string; scope: Scope; kind: EventType | ""; discipline: string };

/** A real day, such as "2026-02-28", within reason. */
const isDay = (v: string) => /^(19|20)\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);

export type SearchParams = Record<string, string | string[] | undefined>;

/** Reads the choices from the address, putting right anything that makes no sense. */
export function readChoices(params: SearchParams, today: string): ReportChoices {
  const text = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : "");
  const range = text("range") in RANGES ? (text("range") as Range) : "year";
  const year = Number(today.slice(0, 4));
  let [from, to] = {
    month: [`${today.slice(0, 7)}-01`, today],
    quarter: [`${addMonths(today.slice(0, 7), -2)}-01`, today],
    year: [`${year}-01-01`, today],
    lastyear: [`${year - 1}-01-01`, `${year - 1}-12-31`],
    custom: [isDay(text("from")) ? text("from") : `${year}-01-01`, isDay(text("to")) ? text("to") : today],
  }[range];
  if (from > to) [from, to] = [to, from];
  return {
    range,
    from,
    to,
    scope: text("scope") in SCOPES ? (text("scope") as Scope) : "all",
    kind: text("kind") in eventTypeLabels ? (text("kind") as EventType) : "",
    discipline: text("discipline"),
  };
}

type Person = {
  id: string;
  /** They said so themselves, or an admin added them. If not, they'd only said they were going. */
  confirmed: boolean;
  racing: boolean;
  volunteering: boolean;
  spectating: boolean;
  led: number;
  swept: number;
  podiums: number;
};

type Row = {
  id: string;
  title: string;
  day: string;
  type: EventType;
  wtfnbOnly: boolean;
  discipline: string | null;
  organizer: string | null;
  team: boolean;
  people: Person[];
};

type Data = { events: Row[]; members: { id: string; name: string; wtfnb: boolean }[]; teamSize: number; wtfnbSize: number };

export type Bar = { label: string; value: number };

export type Report = {
  choices: ReportChoices;
  /** The main disciplines, to choose from. */
  disciplines: string[];
  /** "Jan 1 – Dec 27, 2026" */
  dates: string;
  /** What's counted, even when that's everything: "All events · Any kind · Any discipline". */
  covers: string;
  events: (Omit<Row, "people"> & { kind: string; attendance: number; confirmed: number; racing: number; volunteering: number; spectating: number })[];
  /** Everyone at every event, added up. */
  attendance: number;
  confirmed: number;
  /** How many of the events someone went to. */
  attended: number;
  /** People at an event, on average, leaving out the ones nobody went to: "2.6". */
  average: string;
  /** How many different people came, out of teamSize. */
  people: number;
  teamSize: number;
  /** The rest of the numbers, without the ones that are zero. */
  more: (Bar & { /** Shown as a percentage of this many, such as 3 "WTFNB+ members". */ of?: number; who?: string })[];
  /** How many different members did each thing. */
  byMember: Bar[];
  byMonth: Bar[];
  byKind: Bar[];
  byDiscipline: Bar[];
  members: { id: string; name: string; staff: Staff | null; events: number; confirmed: number; races: number; volunteered: number; led: number; swept: number }[];
};

/** The words for a kind of event, without the emoji. */
const kindName = (type: EventType) => eventTypeLabels[type].replace(/^[^A-Za-z]+/, "");

/** Null for anyone who isn't an admin. */
export async function getReport(params: SearchParams): Promise<Report | null> {
  await io();
  const choices = readChoices(params, dayKey(new Date()));
  const supabase = await createClient();
  const [{ data, error }, { disciplines }, staff] = await Promise.all([
    supabase.rpc("participation", { from_day: choices.from, to_day: choices.to }),
    getFilterChoices(),
    supabase.from("members").select("id, role").neq("role", "member").returns<{ id: string; role: string }[]>(),
  ]);
  if (error?.code === "42501") return null;
  if (error) throw new Error(`Could not load the report: ${error.message}`);
  if (staff.error) throw new Error(`Could not load who is an admin: ${staff.error.message}`);
  return addUp(data as Data, choices, disciplines, new Map(staff.data.map((m) => [m.id, staffOf(m.role)])));
}

const sum = <T>(list: T[], of: (item: T) => number) => list.reduce((n, item) => n + of(item), 0);

function addUp(data: Data, choices: ReportChoices, disciplines: string[], staff: Map<string, Staff | null>): Report {
  const rows = data.events.filter(
    (e) =>
      (choices.scope === "all" || (choices.scope === "team" ? e.team : e.wtfnbOnly)) &&
      (!choices.kind || e.type === choices.kind) &&
      (!choices.discipline || e.discipline === choices.discipline),
  );
  const people = rows.flatMap((e) => e.people);
  const count = (is: (p: Person) => boolean) => people.filter(is).length;
  const members = (is: (p: Person) => boolean, from = people) => new Set(from.filter(is).map((p) => p.id)).size;
  const wtfnb = new Set(data.members.filter((m) => m.wtfnb).map((m) => m.id));
  const attended = rows.filter((e) => e.people.length > 0).length;
  const wtfnbOnly = rows.filter((e) => e.wtfnbOnly);

  // `always` are listed even at 0, so it's clear what nobody came to.
  const by = (label: (e: Row) => string | null, always: string[] = []) => {
    const totals = new Map<string, number>(always.map((l) => [l, 0]));
    for (const e of rows) {
      const l = label(e);
      if (l) totals.set(l, (totals.get(l) ?? 0) + e.people.length);
    }
    return [...totals].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  };

  return {
    choices,
    disciplines,
    dates: formatDates(choices.from, choices.to),
    covers: [SCOPES[choices.scope], choices.kind ? kindName(choices.kind) : "Any kind", choices.discipline || "Any discipline"].join(" · "),
    events: rows.map(({ people: here, ...e }) => ({
      ...e,
      kind: kindName(e.type),
      attendance: here.length,
      confirmed: here.filter((p) => p.confirmed).length,
      racing: here.filter((p) => p.racing).length,
      volunteering: here.filter((p) => p.volunteering).length,
      spectating: here.filter((p) => p.spectating).length,
    })),
    attendance: people.length,
    attended,
    average: attended === 0 ? "0" : String(Math.round((people.length / attended) * 10) / 10),
    confirmed: count((p) => p.confirmed),
    people: new Set(people.map((p) => p.id)).size,
    teamSize: data.teamSize,
    more: [
      { label: "Total attendance", value: people.length },
      { label: "Race starts", value: count((p) => p.racing) },
      { label: "Podium finishes", value: sum(people, (p) => p.podiums) },
      { label: "Volunteering", value: count((p) => p.volunteering) },
      { label: "Spectating", value: count((p) => p.spectating) },
      { label: "WTFNB+ only events", value: wtfnbOnly.length },
      { label: "Went to WTFNB+ only events", value: sum(wtfnbOnly, (e) => e.people.length) },
      { label: "WTFNB+ turnout", value: members((p) => wtfnb.has(p.id)), of: data.wtfnbSize, who: "WTFNB+ members" },
    ].filter((n) => n.value > 0),
    // Races are split into what people did there.
    byMember: [
      ...[...new Set(rows.map((e) => e.type))]
        .filter((type) => type !== "race")
        .map((type) => ({ label: kindName(type), value: members(() => true, rows.filter((e) => e.type === type).flatMap((e) => e.people)) })),
      { label: "Raced", value: members((p) => p.racing) },
      { label: "Volunteered", value: members((p) => p.volunteering) },
      { label: "Spectated", value: members((p) => p.spectating) },
      { label: "Led or swept", value: members((p) => p.led + p.swept > 0) },
    ]
      .filter((b) => b.value > 0)
      .sort((a, b) => b.value - a.value),
    byMonth: months(rows, choices),
    byKind: by((e) => kindName(e.type), choices.kind ? [] : (Object.keys(eventTypeLabels) as EventType[]).map(kindName)),
    // Runs and off-bike events have no discipline, so a report of only those has nothing to list.
    byDiscipline: by((e) => e.discipline, choices.discipline || !rows.some((e) => e.discipline) ? [] : disciplines),
    members: data.members
      .map((m) => {
        const theirs = people.filter((p) => p.id === m.id);
        return {
          id: m.id,
          name: m.name,
          staff: staff.get(m.id) ?? null,
          events: theirs.length,
          confirmed: theirs.filter((p) => p.confirmed).length,
          races: theirs.filter((p) => p.racing).length,
          volunteered: theirs.filter((p) => p.volunteering).length,
          led: sum(theirs, (p) => p.led),
          swept: sum(theirs, (p) => p.swept),
        };
      })
      .filter((m) => m.events > 0)
      .sort((a, b) => b.events - a.events || a.name.localeCompare(b.name)),
  };
}

/** More months than this, and it's by year instead. */
const MOST_MONTHS = 24;

/** Every month from the first with an event, quiet ones included. */
function months(rows: Row[], { to }: ReportChoices): Bar[] {
  if (rows.length === 0) return [];
  const total = (start: string) => sum(rows.filter((e) => e.day.startsWith(start)), (e) => e.people.length);
  const keys: string[] = [];
  for (let m = rows[0].day.slice(0, 7); m <= to.slice(0, 7) && keys.length <= MOST_MONTHS; m = addMonths(m, 1)) keys.push(m);
  if (keys.length <= MOST_MONTHS) return keys.map((m) => ({ label: formatMonth(m), value: total(m) }));
  const years: Bar[] = [];
  for (let y = Number(rows[0].day.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) years.push({ label: String(y), value: total(String(y)) });
  return years;
}

function formatDates(from: string, to: string) {
  const short = (day: string) => formatShortDay(day).replace(/^\w+, /, "");
  const [a, b] = [from.slice(0, 4), to.slice(0, 4)];
  if (from === to) return `${short(from)}, ${a}`;
  return a === b ? `${short(from)} – ${short(to)}, ${b}` : `${short(from)}, ${a} – ${short(to)}, ${b}`;
}

/** The address of a report, or of its spreadsheet. */
export function reportQuery(c: ReportChoices, extra: Record<string, string> = {}) {
  const custom = c.range === "custom" ? { from: c.from, to: c.to } : {};
  const all = { range: c.range, ...custom, scope: c.scope === "all" ? "" : c.scope, kind: c.kind, discipline: c.discipline, ...extra };
  return new URLSearchParams(Object.entries(all).filter(([, v]) => v !== "")).toString();
}

/** For sharing: the numbers and the events, with nobody's name. */
export function eventsCsv(r: Report) {
  return csv([
    ["Team Oregon participation", r.dates],
    ["Showing", r.covers],
    ["Events attended", r.attended, `of ${r.events.length} events`],
    ["Turnout", percent(r.people, r.teamSize), `${r.people} of ${r.teamSize} members`],
    ["Average attendance", Number(r.average)],
    ["Attendance confirmed", r.confirmed, percent(r.confirmed, r.attendance)],
    ...r.more.map((n) => (n.of ? [n.label, percent(n.value, n.of), `${n.value} of ${n.of} ${n.who}`] : [n.label, n.value])),
    [],
    ["How members took part", "Members", "Of all members"],
    ...r.byMember.map((b) => [b.label, b.value, percent(b.value, r.teamSize)]),
    [],
    ["Date", "Event", "Kind", "Discipline", "Organizer", "WTFNB+ only", "Attendance", "Confirmed", "Racing", "Volunteering", "Spectating"],
    ...r.events.map((e) => [e.day, e.title, e.kind, e.discipline ?? "", e.organizer ?? "", e.wtfnbOnly ? "Yes" : "", e.attendance, e.confirmed, e.racing, e.volunteering, e.spectating]),
  ]);
}

/** For the club only: everyone who took part, by name. */
export function membersCsv(r: Report) {
  return csv([
    ["Member", "Events", "Confirmed", "Races", "Volunteered", "Led", "Swept"],
    ...r.members.map((m) => [m.name, m.events, m.confirmed, m.races, m.volunteered, m.led, m.swept]),
  ]);
}

function csv(rows: (string | number)[][]) {
  const cell = (value: string | number) => {
    if (typeof value === "number") return String(value);
    // A spreadsheet would run a title starting with one of these as a formula.
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  // The mark at the start tells Excel it's UTF-8, for emoji and accents.
  return `\uFEFF${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}
