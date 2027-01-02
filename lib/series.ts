// Working with several dates of a recurring event as forms: copying one to a
// new date, and carrying an edit over to later dates. No database access here.

import type { EventForm } from "@/lib/event-form";
import { addDays } from "@/lib/format";
import { daysFrom } from "@/lib/recurrence";

/** The same event on another date, as a new event with its own distances, pace groups and links. */
export function copyToDate(form: EventForm, date: string): EventForm {
  const shift = (d: string) => (d ? addDays(d, daysFrom(form.startDate, date)) : "");
  const fresh = <T extends { id?: string }>(row: T): T => ({ ...row, id: undefined });
  return {
    ...form,
    id: undefined,
    startDate: date,
    campId: "",
    endDate: shift(form.endDate),
    options: form.options.map((o) => ({ ...fresh(o), eventDay: shift(o.eventDay) })),
    paceGroups: form.paceGroups.map(fresh),
    links: form.links.map(fresh),
  };
}

/** The same without anyone leading or sweeping. */
export function withoutLeads(form: EventForm): EventForm {
  return { ...form, paceGroups: form.paceGroups.map((g) => ({ ...g, leadId: "", sweepId: "" })) };
}

/** A new event just like this one, except for its date, its leads and sweeps, and whether it repeats. */
export function duplicateForm(form: EventForm): EventForm {
  const { campId } = form;
  const copy = withoutLeads(copyToDate(form, form.startDate));
  const options = copy.options.map((o) => ({ ...o, eventDay: "" }));
  return { ...copy, campId, startDate: "", endDate: "", options, fromObra: false };
}

/** Everything that's one value per event. Dates and lists are handled below. */
const FIELDS = [
  "type",
  "audience",
  "title",
  "description",
  "timing",
  "startTime",
  "endTime",
  "rolloutTime",
  "locationType",
  "rideArea",
  "locationName",
  "address",
  "mapUrl",
  "endName",
  "endAddress",
  "virtualPlatform",
  "joinUrl",
  "organizerId",
  "newOrganizer",
  "disciplineId",
  "subdisciplineId",
  "runType",
  "runWorkout",
  "vibe",
  "noDrop",
  "noLeads",
  "registrationUrl",
  "websiteUrl",
  "wtfnbOnly",
] as const satisfies (keyof EventForm)[];

/**
 * Applies one date's edit to a later date. Only what the admin changed
 * (`before` to `after`) carries over, so anything that's different about the
 * later date, such as who leads it, stays as it is.
 */
export function carryOver(before: EventForm, after: EventForm, later: EventForm): EventForm {
  const next: EventForm = { ...later };
  for (const field of FIELDS) {
    if (after[field] !== before[field]) Object.assign(next, { [field]: after[field] });
  }

  // The parts of a café stop belong together, so a change to any brings the rest.
  const cafe = ["cafeStop", "cafeTbd", "cafeName", "cafeAddress"] as const;
  if (cafe.some((f) => after[f] !== before[f])) for (const f of cafe) Object.assign(next, { [f]: after[f] });

  // The vibe and subtype can rule each other out, so they go together too.
  const kind = ["vibe", "disciplineId", "subdisciplineId"] as const;
  if (kind.some((f) => after[f] !== before[f])) for (const f of kind) Object.assign(next, { [f]: after[f] });

  // An organizer is required, and an older date may not have one yet.
  if (!next.organizerId) Object.assign(next, { organizerId: after.organizerId, newOrganizer: after.newOrganizer });

  // The same goes for the vibe and discipline.
  if (!next.vibe) next.vibe = after.vibe;
  if (!next.disciplineId) {
    const { disciplineId, subdisciplineId } = after;
    Object.assign(next, { disciplineId, subdisciplineId });
  }

  // Moving Tuesday to Wednesday moves the later ones by a day too.
  next.startDate = addDays(later.startDate, daysFrom(before.startDate, after.startDate));
  const length = (f: EventForm) => (f.endDate ? daysFrom(f.startDate, f.endDate) : 0);
  const days = length(after) !== length(before) ? length(after) : length(later);
  next.endDate = days > 0 ? addDays(next.startDate, days) : "";

  const shift = daysFrom(after.startDate, next.startDate);
  const moveDay = (d: string) => (d ? addDays(d, shift) : "");

  const options = carryRows({
    before: before.options.map((o) => ({ ...o, eventDay: moveDay(o.eventDay) })),
    after: after.options.map((o) => ({ ...o, eventDay: moveDay(o.eventDay) })),
    later: later.options,
    same: (a, b) => a.name === b.name && a.distance === b.distance,
  });
  next.options = options.rows;

  // Pace groups and links say which distance they're under by its key, which differs per date.
  const underLater = <T extends { optionKey: string }>(rows: T[]) =>
    rows.flatMap((r) => {
      const optionKey = r.optionKey === "" ? "" : options.keys.get(r.optionKey);
      return optionKey === undefined ? [] : [{ ...r, optionKey }];
    });
  next.paceGroups = carryRows({
    before: underLater(before.paceGroups),
    after: underLater(after.paceGroups),
    later: later.paceGroups,
    same: (a, b) => a.name === b.name && a.optionKey === b.optionKey,
  }).rows;
  next.links = carryRows({
    before: underLater(before.links),
    after: underLater(after.links),
    later: later.links,
    same: (a, b) => a.url === b.url && a.optionKey === b.optionKey,
  }).rows;

  return next;
}

/** Carries added, changed and removed rows over to a later date's list. */
function carryRows<T extends { key: string; id?: string }>({
  before,
  after,
  later,
  same,
}: {
  before: T[];
  after: T[];
  later: T[];
  same: (a: T, b: T) => boolean;
}) {
  // Which row on the later date each original row is.
  const match = new Map<string, T>();
  const used = new Set<T>();
  for (const b of before) {
    const found = later.find((l) => !used.has(l) && same(b, l));
    if (found) {
      match.set(b.key, found);
      used.add(found);
    }
  }

  const keys = new Map([...match].map(([key, row]) => [key, row.key]));
  const rows: T[] = [];
  for (const a of after) {
    const was = before.find((b) => b.key === a.key);
    if (!was) {
      rows.push({ ...a, id: undefined });
      keys.set(a.key, a.key);
      continue;
    }
    // Not on the later date: someone removed it there, so it stays removed.
    const row = match.get(a.key);
    if (!row) continue;
    const changed = Object.entries(a).filter(([k, v]) => k !== "key" && k !== "id" && v !== was[k as keyof T]);
    rows.push({ ...row, ...Object.fromEntries(changed) });
  }
  // Rows only the later date has.
  rows.push(...later.filter((l) => !used.has(l)));
  return { rows, keys };
}
