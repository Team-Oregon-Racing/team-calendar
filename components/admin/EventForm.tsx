"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useActionState, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { RepeatFields } from "./RepeatFields";
import { SameDay } from "./SameDay";
import { saveEvent, type SaveState } from "@/app/(members)/admin/events/actions";
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  ChoiceGroup,
  ConfirmDialog,
  Heading,
  Hint,
  Radio,
  Select,
  Switch,
  TextArea,
  TextInput,
} from "@/components/ui";
import { CalendarIcon, CoffeeIcon, PinIcon, PlusIcon } from "@/components/ui/icons";
import { clearDraft, readDraft, saveDraft } from "@/lib/event-draft";
import {
  EVENT_PAGES,
  NEW_ORGANIZER,
  NO_SUBTYPE,
  WORKOUT,
  canBeRunWorkout,
  isLoneGroup,
  takenSpots,
  wholeName,
  VIRTUAL_PLATFORMS,
  type EventForm as Form,
  type FormChoices,
  type FormLink,
  type FormOption,
  type FormPaceGroup,
  type SeriesInfo,
} from "@/lib/event-form";
import { EventTypeIcon } from "@/components/EventTypeIcon";
import { NO_DROP, eventTypeLabels, hasAudience, isRideOrRun, runTypeLabels, vibeHints, vibeLabels, type EventType, type GroupVibe, type RunType, type Vibe } from "@/lib/event-types";
import { addDays, formatShortDay, fromKm, kphFromPace, paceFromKph, toKm, type Units } from "@/lib/format";
import { daysOf, noRepeat } from "@/lib/recurrence";
import { withoutLeads } from "@/lib/series";

const idle: SaveState = { status: "idle" };

const END_HINT = "If different than where you started.";

/** Fields few events need, each behind an "Add" button until it's wanted. */
type Extra = "map" | "endDate" | "end" | "strava" | "ridewithgps" | "website";

function filledExtras(f: Form): Extra[] {
  const page = (kind: string) => f.links.some((l) => l.optionKey === "" && l.kind === kind);
  const filled: Record<Extra, unknown> = {
    map: f.mapUrl,
    endDate: f.endDate,
    end: f.endName || f.endAddress,
    strava: page("strava"),
    ridewithgps: page("ridewithgps"),
    website: f.websiteUrl,
  };
  return (Object.keys(filled) as Extra[]).filter((extra) => filled[extra]);
}

/** What's still to come on a new event, so nobody misses the good parts. */
function nextUp(step: number, type: EventType) {
  if (step === 1) return "Next: Event details";
  if (step === 2) return "Next: Where and when it is";
  const rest = {
    ride: "pace groups, a lead and sweep, and route links",
    run: "pace groups, a lead and sweep, and route links",
    race: "registration, categories and links",
    camp: "links for lodging and sign-up",
    community: "a description and links",
    off_bike: "a description and links",
  };
  return `Next: Extras such as ${rest[type]}`;
}

/** Made-up keys for rows that aren't saved yet. */
let counter = 0;
const newKey = () => `new-${Date.now()}-${++counter}`;

const blankOption = (): FormOption => ({ key: newKey(), name: "", distance: "", womensSpecific: false, eventDay: "" });
const blankGroup = (optionKey: string): FormPaceGroup => ({
  key: newKey(),
  optionKey,
  name: "",
  speedMin: "",
  speedMax: "",
  description: "",
  leadId: "",
  sweepId: "",
  wholeRide: false,
  vibe: "",
});
const blankLink = (optionKey: string): FormLink => ({ key: newKey(), optionKey, kind: "other", label: "", url: "" });

type Props = {
  /** When the event was last saved, as this form shows it. */
  updatedAt?: string;
  initial: Form;
  choices: FormChoices;
  cancelHref: string;
  /** Set when this is one date of a recurring event. */
  series?: SeriesInfo | null;
  /** Races from OBRA can't repeat: OBRA lists each date itself. */
  canRepeat?: boolean;
  /** What saves it. */
  action?: (prev: SaveState, data: FormData) => Promise<SaveState>;
  /** For members suggesting an event: leaves out what only admins can choose. */
  suggesting?: boolean;
  /** Keeps the organizer as Team Oregon. */
  teamOnly?: boolean;
  submitLabel?: string;
  cancelLabel?: string;
  /** Extra fields before the save button. */
  children?: ReactNode;
};

/**
 * The form for a new event or an existing one, or for a member's suggestion.
 * Shows only the fields for the chosen type. A new event starts with one
 * question, and each part opens once the one before has what it needs. Fields
 * that few events use wait behind an "Add" button.
 */
export function EventForm(props: Props) {
  // Next.js keeps a page as it was when you leave it. That saves a half-written
  // event from a wrong tap, but a discarded or sent one mustn't come back.
  const [round, setRound] = useState(0);
  const finishedRef = useRef(false);
  useLayoutEffect(
    () => () => {
      if (!finishedRef.current) return;
      finishedRef.current = false;
      setRound((n) => n + 1);
    },
    [],
  );
  return <Fields key={round} {...props} finishedRef={finishedRef} />;
}

function Fields({
  updatedAt,
  initial,
  choices,
  cancelHref,
  series,
  canRepeat = true,
  action = saveEvent,
  suggesting = false,
  teamOnly = false,
  submitLabel,
  cancelLabel,
  children,
  finishedRef,
}: Props & {
  /** Set once it was discarded or sent, so it starts afresh next time. */
  finishedRef: RefObject<boolean>;
}) {
  /** Where they came from, for the event's way back once it's saved. */
  const search = useSearchParams();
  const from = search.get("from");
  const page = `${usePathname()}?${search}`;
  const [form, setForm] = useState<Form>({
    ...initial,
    units: initial.units ?? choices.units,
  });
  /** Anything filled in since it opened, which discarding would lose. */
  const [untouched] = useState(form);
  const [typed, setTyped] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  /** On when it came from a camp's "Add to the schedule", or is on one already. */
  const [inCamp, setInCamp] = useState(Boolean(initial.campId));
  const [state, save, saving] = useActionState(action, idle);
  // It wasn't saved after all, so what's filled in still matters.
  useEffect(() => {
    if (state.status === "error") finishedRef.current = false;
  }, [state, finishedRef]);
  /** Something already filled in, so there's nothing to open up step by step. */
  const started = Boolean(initial.id || initial.title);
  const [kindChosen, setKindChosen] = useState(started);
  /** How far a new event has got: 1 kind, 2 what, 3 when, 4 everything. It never goes back. */
  const [step, setStep] = useState(started ? 4 : 1);
  /** Optional fields on show, and the one just added, which gets the cursor. */
  const [extras, setExtras] = useState<Extra[]>(() => filledExtras(initial));
  const [added, setAdded] = useState<Extra | null>(null);
  // With only one distance there's nothing to tell apart, so a name is asked for once there are more.
  const [nameDistance, setNameDistance] = useState(() => initial.options.some((o) => o.name.trim() || o.womensSpecific));
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  // A new event is kept as a draft while it's filled in, so a reload or anything
  // else that starts the form over doesn't lose it. Discarding or saving clears it.
  const restoredRef = useRef(false);
  useEffect(() => {
    if (started || restoredRef.current) return;
    restoredRef.current = true;
    const draft = readDraft(page);
    if (!draft) return;
    // Only the browser has it, so the page appears as the server sent it first.
    queueMicrotask(() => {
      setForm((f) => ({ ...f, ...draft.form }));
      setKindChosen(draft.kindChosen);
      setStep(draft.step);
      setExtras(draft.extras as Extra[]);
      setInCamp(draft.inCamp);
      setNameDistance(draft.nameDistance);
      setTyped(true);
    });
  }, [started, page]);
  useEffect(() => {
    if (started || finishedRef.current || (form === untouched && !kindChosen)) return;
    saveDraft(page, { form, kindChosen, step, extras, inCamp, nameDistance });
    // `state` too: a save that failed puts back the draft it cleared.
  }, [started, page, form, untouched, kindChosen, step, extras, inCamp, nameDistance, state, finishedRef]);
  const finish = () => {
    finishedRef.current = true;
    clearDraft(page);
  };

  /** Until a kind is chosen, only what every event has is asked, as for an off-bike one. */
  const kind: EventType = kindChosen ? form.type : "off_bike";
  const isRun = kind === "run";
  const units = form.units ?? choices.units;
  const speedUnit = units === "mph" ? "mph" : "km/h";
  const paceUnit = units === "mph" ? "min per mile" : "min per km";
  const speedInput = isRun ? { placeholder: "8:30" } : ({ inputMode: "decimal" } as const);
  const distanceUnit = units === "mph" ? "miles" : "km";
  /** Switches miles and km, converting what's already filled in so it still means the same. */
  const switchUnits = (to: Units) => {
    if (to === units) return;
    const convert = (v: string) => {
      const n = Number(v);
      return v.trim() && Number.isFinite(n) ? String(Math.round(fromKm(toKm(n, units), to) * 10) / 10) : v;
    };
    const speed = (v: string) => {
      if (!isRun) return convert(v);
      const kph = kphFromPace(v, units);
      return kph ? paceFromKph(kph, to) : v;
    };
    set({
      units: to,
      options: form.options.map((o) => ({ ...o, distance: convert(o.distance) })),
      paceGroups: form.paceGroups.map((g) => ({ ...g, speedMin: speed(g.speedMin), speedMax: speed(g.speedMax) })),
    });
  };
  const unitChoice = (
    <ChoiceGroup legend={isRun ? "Enter distances and paces in" : "Enter distances and speeds in"} hint="Members see them in their own unit." marker={false}>
      <div className="flex flex-wrap gap-6">
        <Radio name="units" value="mph" label="Miles" checked={units === "mph"} onChange={() => switchUnits("mph")} />
        <Radio name="units" value="km" label="Kilometers" checked={units === "km"} onChange={() => switchUnits("km")} />
      </div>
    </ChoiceGroup>
  );
  const repeat = form.repeat ?? noRepeat;
  const recurring = repeat.pattern !== "none";
  /** Further dates chosen one by one. They're saved as a series too, just without a pattern. */
  const moreDates = repeat.pattern === "custom" ? repeat.extra : [];
  const setMoreDates = (extra: string[]) =>
    set({ repeat: extra.length > 0 ? { ...noRepeat, pattern: "custom", extra } : undefined });
  const addDate = () => {
    // It's either several dates or several days in a row.
    setExtras(extras.filter((e) => e !== "endDate"));
    setMoreDates([...moreDates, ""]);
  };
  /** Runs have all that rides do, except a discipline. */
  const isRide = isRideOrRun(kind);
  const noun = isRun ? "run" : "ride";
  const isRace = kind === "race";
  const isCamp = kind === "camp";
  const team = choices.organizers.find((o) => o.isTeam);
  /** Other clubs pick their own leads, so only Team Oregon's rides have them here. */
  const ledByTeam = team !== undefined && form.organizerId === team.id;
  /** On real roads and trails, they can meet in one place, go to another and end somewhere else. */
  const outside = isRide && form.locationType === "in_person";

  /** Members can't suggest a camp, and a camp can't be inside another. */
  const types = (Object.keys(eventTypeLabels) as EventType[]).filter(
    (type) => type !== "camp" || isCamp || (!suggesting && !initial.campId),
  );

  // Lists of rows
  const updateOption = (key: string, patch: Partial<FormOption>) =>
    set({ options: form.options.map((o) => (o.key === key ? { ...o, ...patch } : o)) });
  const removeOption = (key: string) =>
    set({
      options: form.options.filter((o) => o.key !== key),
      paceGroups: form.paceGroups.filter((g) => g.optionKey !== key),
      links: form.links.filter((l) => l.optionKey !== key),
    });
  /** Most rides have one distance, so its field is always there. It becomes a row once it's filled in. */
  const firstDistance = form.options[0];
  const withFirstDistance = (patch: Partial<FormOption>) => {
    const first = { ...blankOption(), ...patch };
    return {
      options: [first],
      paceGroups: form.paceGroups.map((g) => (g.wholeRide || g.optionKey ? g : { ...g, optionKey: first.key })),
    };
  };
  const updateFirstDistance = (patch: Partial<FormOption>) =>
    firstDistance ? updateOption(firstDistance.key, patch) : set(withFirstDistance(patch));
  const addDistance = () => {
    setNameDistance(true);
    if (firstDistance) return set({ options: [...form.options, blankOption()] });
    const { options, paceGroups } = withFirstDistance({});
    set({ options: [...options, blankOption()], paceGroups });
  };
  const updateGroup = (key: string, patch: Partial<FormPaceGroup>) =>
    set({ paceGroups: form.paceGroups.map((g) => (g.key === key ? { ...g, ...patch } : g)) });
  const updateLink = (key: string, patch: Partial<FormLink>) =>
    set({ links: form.links.map((l) => (l.key === key ? { ...l, ...patch } : l)) });

  const realGroups = form.paceGroups.filter((g) => !g.wholeRide);
  /** It needs no name until there's another to tell it from. */
  const isLone = (g: FormPaceGroup) => isLoneGroup(g.optionKey, realGroups.map((x) => x.optionKey), form.options.length);
  const groupsFor = (optionKey: string) => realGroups.filter((g) => g.optionKey === optionKey);
  /** The lead and sweep of a ride without pace groups. */
  const wholeRide = form.paceGroups.find((g) => g.wholeRide);
  const updateWholeRide = (patch: Partial<FormPaceGroup>) =>
    wholeRide
      ? updateGroup(wholeRide.key, patch)
      : set({ paceGroups: [...form.paceGroups, { ...blankGroup(""), name: wholeName(kind), wholeRide: true, ...patch }] });
  const mixed = isRide && form.vibe === "mixed";
  /** Each date gets its own later. An event that's already saved keeps the ones it has. */
  const leadsLater = recurring && form.leadsVary === true && !form.noLeads;
  const hideLeads = (leadsLater && !form.id) || (isRide && form.noLeads);
  /** The first pace group takes over the lead and sweep already chosen for the ride. */
  const addGroup = (optionKey: string) => {
    const from = realGroups.length === 0 ? wholeRide : undefined;
    const group = { ...blankGroup(optionKey), leadId: from?.leadId ?? "", sweepId: from?.sweepId ?? "" };
    set({ paceGroups: [...form.paceGroups, group] });
  };
  const linksFor = (optionKey: string) => form.links.filter((l) => l.optionKey === optionKey);

  // Menus
  const flag = isRide ? "forRides" : kind === "race" ? "forRaces" : "forCommunity";
  const disciplines = choices.disciplines.filter((d) => !d.parentId && d[flag]);
  const subtypes = choices.disciplines.filter(
    (d) => d.parentId === form.disciplineId && d[flag] && !(isRide && form.vibe === "social" && d.name === WORKOUT),
  );
  // Rides and races say what they are. OBRA's own races may not, and a clinic can be about anything.
  const needsDiscipline = (kind === "ride" || kind === "race") && !form.fromObra;
  const adminsOnly = hasAudience(kind) && form.audience === "admins";
  const people = choices.members.filter((m) => (!form.wtfnbOnly || m.wtfnb) && (!adminsOnly || m.admin));
  /** Only admins can lead or sweep, so anyone else is taken off. */
  const makeAdminsOnly = () => {
    const keep = (id: string) => (choices.members.some((m) => m.id === id && m.admin) ? id : "");
    set({
      audience: "admins",
      paceGroups: form.paceGroups.map((g) => ({ ...g, leadId: keep(g.leadId), sweepId: keep(g.sweepId) })),
    });
  };
  const raceDays =
    isRace && form.startDate && form.endDate > form.startDate ? daysBetween(form.startDate, form.endDate) : [];

  /** An event already on the calendar only gets the warning when its dates change. */
  const newDays =
    !form.id || recurring || form.startDate !== initial.startDate || form.endDate !== initial.endDate ? daysOf(form) : [];

  const canBeSeries = canRepeat && !series && !isCamp && !inCamp;
  const leadsEachDate = isRide && ledByTeam && !form.noLeads && (
    <ChoiceGroup legend="Leads and sweeps">
      <Radio
        name="leadsVary"
        value="same"
        label="The same every time"
        hint="Whoever you choose below is signed up for every date."
        checked={!form.leadsVary}
        onChange={() => set({ leadsVary: false })}
      />
      <Radio
        name="leadsVary"
        value="vary"
        label="Different for each date"
        hint={suggesting ? "An admin chooses them for each date." : "Choose them for each date right after saving."}
        checked={form.leadsVary === true}
        onChange={() => set({ leadsVary: true })}
      />
    </ChoiceGroup>
  );

  /** Under the date, or under the repeat pattern once there are several. */
  const sameDay = !suggesting && (
    <SameDay days={newDays} eventId={form.id} campId={isCamp ? form.id : form.campId} />
  );

  // Which part to open next
  const whatDone =
    form.title.trim() !== "" &&
    (form.organizerId !== "" || form.fromObra) &&
    (!isRide || form.vibe !== "") &&
    (!needsDiscipline || (form.disciplineId !== "" && (subtypes.length === 0 || form.subdisciplineId !== "")));
  const reached = step === 1 && !kindChosen ? 1 : !whatDone ? 2 : !form.startDate ? 3 : 4;
  if (reached > step) setStep(reached);

  // Optional fields
  const has = (extra: Extra) => extras.includes(extra);
  const focus = (extra: Extra) => added === extra;
  const addButtons = (offered: Partial<Record<Extra, string>>) => {
    const left = (Object.entries(offered) as [Extra, string][]).filter(([extra]) => !has(extra));
    if (left.length === 0) return null;
    return (
      <div className="flex flex-col items-start gap-1">
        {left.map(([extra, label]) => (
          <AddButton
            key={extra}
            onClick={() => {
              setExtras([...extras, extra]);
              setAdded(extra);
            }}
          >
            {label}
          </AddButton>
        ))}
      </div>
    );
  };

  // The event's own page on Strava or Ride with GPS is kept as one of its links.
  const pageLink = (kind: keyof typeof EVENT_PAGES) => form.links.find((l) => l.optionKey === "" && l.kind === kind);
  const setPageLink = (kind: keyof typeof EVENT_PAGES, url: string) => {
    const link = pageLink(kind);
    if (link) updateLink(link.key, { url });
    else set({ links: [{ ...blankLink(""), kind, label: EVENT_PAGES[kind], url }, ...form.links] });
  };
  const pageField = (kind: keyof typeof EVENT_PAGES) =>
    has(kind) && (
      <TextInput
        label={`${EVENT_PAGES[kind]} link`}
        optional
        type="url"
        inputMode="url"
        placeholder="https://…"
        autoFocus={focus(kind)}
        value={pageLink(kind)?.url ?? ""}
        onChange={(e) => setPageLink(kind, e.target.value)}
      />
    );

  /** The ride's own spot goes once there are pace groups, and so does whoever had it. */
  const spotGroups = realGroups.length > 0 ? realGroups : form.paceGroups;
  const taken = (g: FormPaceGroup | undefined, role: "lead" | "sweep") =>
    takenSpots(
      spotGroups.flatMap((spot) => {
        const { key, name, wholeRide: whole, leadId, sweepId } = spot;
        const group = whole || (isLone(spot) && realGroups.length === 1) ? "" : name || "another group";
        return [
          { groupId: key, group, role: "lead" as const, who: leadId },
          { groupId: key, group, role: "sweep" as const, who: sweepId },
        ];
      }),
      { groupId: g?.key ?? "", role },
    );

  const leadFields = (g: FormPaceGroup | undefined, update: (patch: Partial<FormPaceGroup>) => void) =>
    hideLeads ? null : ledByTeam ? (
      <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
        <PersonSelect label="Lead" value={g?.leadId ?? ""} people={people} taken={taken(g, "lead")} onChange={(leadId) => update({ leadId })} />
        <PersonSelect label="Sweep" value={g?.sweepId ?? ""} people={people} taken={taken(g, "sweep")} onChange={(sweepId) => update({ sweepId })} />
      </div>
    ) : (
      <p className="text-small text-weak">
        To choose a lead and sweep, you must set the organizer as {team?.name ?? "Team Oregon"}.
      </p>
    );

  const paceGroupFields = (g: FormPaceGroup) => (
    <Row key={g.key} title={isLone(g) ? "Pace group" : g.name || "New pace group"} onRemove={() => set({ paceGroups: form.paceGroups.filter((x) => x.key !== g.key) })}>
      {!isLone(g) && (
        <TextInput
          label="Name"
          missing="Please name this pace group, such as A group"
          placeholder="A group"
          value={g.name}
          onChange={(e) => updateGroup(g.key, { name: e.target.value })}
        />
      )}
      <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
        <TextInput
          label={isRun ? `Slowest pace (${paceUnit})` : `Slowest speed (${speedUnit})`}
          optional
          {...speedInput}
          value={g.speedMin}
          onChange={(e) => updateGroup(g.key, { speedMin: e.target.value })}
        />
        <TextInput
          label={isRun ? `Fastest pace (${paceUnit})` : `Fastest speed (${speedUnit})`}
          optional
          {...speedInput}
          value={g.speedMax}
          onChange={(e) => updateGroup(g.key, { speedMax: e.target.value })}
        />
      </div>
      <TextInput
        label="Description"
        optional
        placeholder="Steady and social"
        value={g.description}
        onChange={(e) => updateGroup(g.key, { description: e.target.value })}
      />
      {mixed && (
        <Select
          label="Vibe"
          missing="Please choose this group's vibe"
          value={g.vibe}
          onChange={(e) => updateGroup(g.key, { vibe: e.target.value as GroupVibe | "" })}
        >
          <option value="">Choose a vibe</option>
          {(["social", "spicy", "extra_spicy"] as const).map((v) => (
            <option key={v} value={v}>
              {vibeLabels[v]}
            </option>
          ))}
        </Select>
      )}
      {leadFields(g, (patch) => updateGroup(g.key, patch))}
    </Row>
  );

  const linkFields = (l: FormLink, labelHint: string) => (
    <Row key={l.key} title={l.label || "New link"} onRemove={() => set({ links: form.links.filter((x) => x.key !== l.key) })}>
      <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
        <TextInput
          label="Description"
          missing="Please enter a description for the link"
          placeholder={labelHint}
          value={l.label}
          onChange={(e) => updateLink(l.key, { label: e.target.value })}
        />
        <TextInput
          label="Web address"
          missing="Please enter the web address"
          type="url"
          inputMode="url"
          placeholder="https://…"
          value={l.url}
          onChange={(e) => updateLink(l.key, { url: e.target.value })}
        />
      </div>
    </Row>
  );

  const whatFields = (
    <>
        {!suggesting && !isCamp && choices.camps.length > 0 && (
          <>
            <Switch
              label="Part of a team camp?"
              checked={inCamp}
              onChange={(e) => {
                const on = e.target.checked;
                setInCamp(on);
                // With only one camp there's nothing to choose.
                const only = choices.camps.length === 1 ? choices.camps[0].id : "";
                // Camps are for the team; an "Admin only" choice stays.
                const audience = on && form.audience === "community" ? "team" : form.audience;
                set({ campId: on ? only : "", audience, ...(on ? { repeat: undefined } : {}) });
              }}
            />
            {inCamp && (
              <Select
                label="Team camp"
                missing="Please select a team camp from the list"
                hint="Puts it on that camp's schedule."
                value={form.campId}
                onChange={(e) => set({ campId: e.target.value })}
              >
                <option value="">Choose a camp</option>
                {choices.camps.map((c) => (
                  <option key={c.id} value={c.id}>
                    {`${c.title}, ${formatShortDay(c.startDate)}, ${c.startDate.slice(0, 4)}`}
                  </option>
                ))}
              </Select>
            )}
          </>
        )}
        <TextInput label="Title" missing="Please enter a title" value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} />
        {isRide && (
          <>
            <ChoiceGroup legend="Vibe" missing="Please choose a vibe">
              {(Object.keys(vibeLabels) as Vibe[]).map((v) => (
                <Radio
                  key={v}
                  name="vibe"
                  value={v}
                  label={vibeLabels[v]}
                  hint={vibeHints[v]}
                  required
                  checked={form.vibe === v}
                  onChange={() => {
                    const workout = subtypes.some((d) => d.id === form.subdisciplineId && d.name === WORKOUT);
                    set({ vibe: v, subdisciplineId: v === "social" && workout ? "" : form.subdisciplineId, ...(v === "social" ? { runWorkout: false } : {}) });
                  }}
                />
              ))}
            </ChoiceGroup>
            <Switch
              label={NO_DROP}
              hint="Nobody gets left behind."
              checked={form.noDrop}
              onChange={(e) => set({ noDrop: e.target.checked })}
            />
          </>
        )}
        {kind !== "off_bike" && !isCamp && !isRun && (
          <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
            <Select
              label="Discipline"
              optional={!needsDiscipline}
              missing="Please choose a discipline"
              value={form.disciplineId}
              onChange={(e) => set({ disciplineId: e.target.value, subdisciplineId: "" })}
            >
              <option value="">{needsDiscipline ? "Choose a discipline" : "None"}</option>
              {disciplines.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
            {subtypes.length > 0 && (
              <Select
                label="Subtype"
                optional={!needsDiscipline}
                missing="Please choose a subtype, or None of these"
                value={needsDiscipline || form.subdisciplineId !== NO_SUBTYPE ? form.subdisciplineId : ""}
                onChange={(e) => set({ subdisciplineId: e.target.value })}
              >
                <option value="">{needsDiscipline ? "Choose a subtype" : "None"}</option>
                {subtypes.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
                {needsDiscipline && <option value={NO_SUBTYPE}>None of these</option>}
              </Select>
            )}
          </div>
        )}
        {isRun && (
          <Select
            label="Subtype"
            optional
            value={form.runType}
            onChange={(e) => set({ runType: e.target.value as RunType | "", runWorkout: false })}
          >
            <option value="">None</option>
            {(Object.keys(runTypeLabels) as RunType[]).map((t) => (
              <option key={t} value={t}>
                {runTypeLabels[t]}
              </option>
            ))}
          </Select>
        )}
        {/* On a track only. Like a ride's "Workout" subtype, social ones don't have it. */}
        {isRun && canBeRunWorkout(form) && (
          <Checkbox
            label={WORKOUT}
            hint="Such as intervals. Put the plan in the description."
            checked={form.runWorkout}
            onChange={(e) => set({ runWorkout: e.target.checked })}
          />
        )}
        <Select
          label="Organizer"
          optional={form.fromObra}
          missing="Please select an organizer"
          value={form.organizerId}
          onChange={(e) => set({ organizerId: e.target.value })}
        >
          <option value="">{form.fromObra ? "Not set" : "Choose an organizer"}</option>
          {choices.organizers.filter((o) => !teamOnly || o.isTeam).map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
          {!teamOnly && <option value={NEW_ORGANIZER}>Add new…</option>}
        </Select>
        {form.organizerId === NEW_ORGANIZER && (
          <TextInput
            label="New organizer's name"
            missing="Please enter the new organizer's name"
            hint="Saved to the list for future events."
            value={form.newOrganizer}
            onChange={(e) => set({ newOrganizer: e.target.value })}
          />
        )}
        {hasAudience(kind) && !isCamp && (
          <ChoiceGroup legend="Who it's open to">
            <Radio
              name="audience"
              value="community"
              label="Open to the community"
              hint="Only invited Team Oregon members will be able to RSVP on this app."
              checked={form.audience === "community"}
              onChange={() => set({ audience: "community" })}
            />
            <Radio
              name="audience"
              value="team"
              label="Team Oregon only"
              checked={form.audience === "team"}
              onChange={() => set({ audience: "team" })}
            />
            {!suggesting && choices.admin && (
              <Radio
                name="audience"
                value="admins"
                label="Admin only"
                hint="Hidden from everyone else, such as for board meetings. Only admins can see it or reply."
                checked={form.audience === "admins"}
                onChange={makeAdminsOnly}
              />
            )}
          </ChoiceGroup>
        )}
        <ChoiceGroup legend="Who can reply" optional>
          <Checkbox
            label="WTFNB+ only"
            hint={`${adminsOnly ? "Admins" : "Everyone"} can see it; only members who identify as WTFNB+ can reply, lead or sweep.`}
            checked={form.wtfnbOnly}
            onChange={(e) => set({ wtfnbOnly: e.target.checked })}
          />
        </ChoiceGroup>
    </>
  );

  const discardLabel = cancelLabel ?? (form.id ? "Discard changes" : "Discard event");
  const discardLink = (variant: "primary" | "tertiary") => (
    <ButtonLink as={Link} href={cancelHref} onNavigate={finish} variant={variant} tone="destructive">
      {discardLabel}
    </ButtonLink>
  );

  return (
    <form action={save} onSubmit={finish} onChange={() => setTyped(true)} className="flex flex-col gap-8">
      {/* Without leads for another club's ride. The choices stay on screen in case the organizer is switched back. */}
      {updatedAt && <input type="hidden" name="updatedAt" value={updatedAt} />}
      {from && <input type="hidden" name="from" value={from} />}
      <input type="hidden" name="form" value={JSON.stringify(ledByTeam && !hideLeads ? form : withoutLeads(form))} />

      <Section title="What">
        <ChoiceGroup legend="Kind of event" missing="Please choose a kind of event">
          {types.map((type) => (
            <Radio
              key={type}
              name="kind"
              value={type}
              label={
                <span className="inline-flex items-center gap-1">
                  <EventTypeIcon type={type} />
                  {eventTypeLabels[type]}
                </span>
              }
              required
              checked={kindChosen && kind === type}
              hint={type === "camp" ? "Several days away, with its own schedule. Add its rides and meals after saving." : undefined}
              onChange={() => {
                setKindChosen(true);
                if (type === "camp") setInCamp(false);
                set({
                  type,
                  disciplineId: "",
                  subdisciplineId: "",
                  runType: "",
                  runWorkout: false,
                  // Speeds for rides and paces for runs don't mean the same.
                  ...((type === "run") !== isRun
                    ? { paceGroups: form.paceGroups.map((g) => ({ ...g, speedMin: "", speedMax: "" })) }
                    : {}),
                  ...(type === "camp"
                    ? { campId: "", audience: "team", repeat: undefined, organizerId: form.organizerId || (team?.id ?? "") }
                    : isCamp
                      ? { audience: "community" }
                      : {}),
                });
              }}
            />
          ))}
        </ChoiceGroup>
        {step >= 2 && whatFields}
      </Section>

      {/* Where comes first: times are different for a virtual event, as nobody meets and rolls out. */}
      {step >= 3 && (
        <>
          <Section title="Where" icon={PinIcon}>
            <ChoiceGroup legend="Location">
              <Radio
                name="locationType"
                value="in_person"
                label="In person"
                checked={form.locationType === "in_person"}
                onChange={() => set({ locationType: "in_person" })}
              />
              <Radio
                name="locationType"
                value="virtual"
                label="Virtual"
                checked={form.locationType === "virtual"}
                onChange={() => set({ locationType: "virtual" })}
              />
            </ChoiceGroup>
            {form.locationType === "in_person" ? (
              <>
                <TextInput
                  label={outside ? "Where you meet and roll out" : "Place"}
                  optional
                  placeholder="River City Bicycles on SE MLK"
                  value={form.locationName}
                  onChange={(e) => set({ locationName: e.target.value })}
                />
                {/* Close together: the link is only for when the address isn't enough. */}
                <div className="flex flex-col gap-2">
                  <TextInput label="Address" optional value={form.address} onChange={(e) => set({ address: e.target.value })} />
                  {addButtons({ map: "Add a map link" })}
                </div>
                {has("map") && (
                  <TextInput
                    label="Map link"
                    optional
                    autoFocus={focus("map")}
                    hint="Leave empty to use the address."
                    type="url"
                    inputMode="url"
                    placeholder="https://…"
                    value={form.mapUrl}
                    onChange={(e) => set({ mapUrl: e.target.value })}
                  />
                )}
                {outside && (
                  // Its own box, so it isn't lost among the other places.
                  <section aria-label="Café stop" className="flex flex-col gap-4 rounded-md border border-stroke-weak bg-sunken p-4">
                    <Heading level={3} size={4} className="flex items-center gap-2">
                      <CoffeeIcon className="size-6 shrink-0 text-weak" />
                      Café stop
                    </Heading>
                    <Switch
                      label={`This ${noun} stops at a café`}
                      checked={form.cafeStop}
                      onChange={(e) => set({ cafeStop: e.target.checked })}
                    />
                    {form.cafeStop && (
                      <>
                        <Checkbox
                          label="Location TBD"
                          hint={suggesting ? "Not decided yet." : "Not decided yet. Come back and add it later."}
                          checked={form.cafeTbd}
                          onChange={(e) => set({ cafeTbd: e.target.checked })}
                        />
                        {!form.cafeTbd && (
                          <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
                            <TextInput
                              label="Café location"
                              missing="Please enter the café location, or tick TBD"
                              hint="The café's name, and which one if it has several."
                              value={form.cafeName}
                              onChange={(e) => set({ cafeName: e.target.value })}
                            />
                            <TextInput
                              label="Café address"
                              optional
                              value={form.cafeAddress}
                              onChange={(e) => set({ cafeAddress: e.target.value })}
                            />
                          </div>
                        )}
                      </>
                    )}
                  </section>
                )}
                {outside && (
                  <TextInput
                    label={`Where the ${noun} goes`}
                    optional
                    hint="If that's different from where you meet."
                    placeholder="Leif Erikson Drive, Forest Park"
                    value={form.rideArea}
                    onChange={(e) => set({ rideArea: e.target.value })}
                  />
                )}
                {outside && has("end") && (
                  <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
                    <TextInput
                      label="Where it ends"
                      optional
                      autoFocus={focus("end")}
                      hint={END_HINT}
                      value={form.endName}
                      onChange={(e) => set({ endName: e.target.value })}
                    />
                    <TextInput
                      label="Address where it ends"
                      optional
                      value={form.endAddress}
                      onChange={(e) => set({ endAddress: e.target.value })}
                    />
                  </div>
                )}
                {outside && !has("end") && (
                  <div>
                    {addButtons({ end: "Add where it ends" })}
                    <Hint>{END_HINT}</Hint>
                  </div>
                )}
              </>
            ) : (
              <>
                <PlatformFields value={form.virtualPlatform} onChange={(virtualPlatform) => set({ virtualPlatform })} />
                <TextInput
                  label="Join link"
                  optional
                  hint="Only signed-in members see it."
                  type="url"
                  inputMode="url"
                  placeholder="https://…"
                  value={form.joinUrl}
                  onChange={(e) => set({ joinUrl: e.target.value })}
                />
              </>
            )}
          </Section>

          <Section title="When" icon={CalendarIcon} aside="(Oregon time)">
            <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
              <TextInput
                label={moreDates.length > 0 ? "Dates" : "Date"}
                type="date"
                missing="Please choose a date"
                value={form.startDate}
                onChange={(e) => set({ startDate: e.target.value })}
              />
              {(isCamp || has("endDate")) && (
              <TextInput
                label="End date"
                type="date"
                optional
                autoFocus={focus("endDate")}
                hint={isCamp ? "The last day of camp." : "Only for events over several days."}
                min={form.startDate || undefined}
                value={form.endDate}
                onChange={(e) => set({ endDate: e.target.value })}
                onClear={() => set({ endDate: "" })}
              />
              )}
            </div>
            {/* Close to the first date, as they're the same question. */}
            {moreDates.length > 0 && (
              <div className="-mt-4 flex flex-col gap-2">
                {moreDates.map((date, i) => (
                  <div key={i} className="grid gap-4 sm:grid-cols-2">
                    <TextInput
                      label={`Date ${i + 2}`}
                      labelHidden
                      type="date"
                      autoFocus={date === ""}
                      missing="Please choose a date, or remove it"
                      value={date}
                      onChange={(e) => setMoreDates(moreDates.map((d, x) => (x === i ? e.target.value : d)))}
                      onRemove={() => setMoreDates(moreDates.filter((_, x) => x !== i))}
                    />
                  </div>
                ))}
              </div>
            )}
            {!isCamp && (
              <div className="flex flex-col items-start gap-4">
                {canBeSeries && !form.endDate && (!recurring || moreDates.length > 0) && (
                  <div>
                    <AddButton onClick={addDate}>Add another date</AddButton>
                    {moreDates.length === 0 && <Hint>Separate days, each its own event.</Hint>}
                  </div>
                )}
                {moreDates.length === 0 && !has("endDate") && (
                  <div>
                    {addButtons({ endDate: "Add an end date" })}
                    <Hint>One event, several days in a row.</Hint>
                  </div>
                )}
              </div>
            )}
            {moreDates.length > 0 && (
              <>
                <p className="text-small text-weak">Each date becomes its own event, with its own replies.</p>
                {leadsEachDate}
              </>
            )}
            {canBeSeries && moreDates.length === 0 && (
              <>
                <Switch
                  label="Recurring?"
                  checked={recurring}
                  onChange={(e) => set({ repeat: { ...noRepeat, pattern: e.target.checked ? "weekly" : "none" } })}
                />
                {recurring && (
                  <>
                    <p className="text-small text-weak">Each date becomes its own event, with its own replies.</p>
                    <RepeatFields repeat={repeat} startDate={form.startDate} onChange={(next) => set({ repeat: next })} />
                    {leadsEachDate}
                  </>
                )}
              </>
            )}
            {sameDay}
            <ChoiceGroup legend="Time">
              <Radio name="timing" value="set" label="Set times" checked={form.timing === "set"} onChange={() => set({ timing: "set" })} />
              <Radio name="timing" value="all_day" label="All day" checked={form.timing === "all_day"} onChange={() => set({ timing: "all_day" })} />
              <Radio
                name="timing"
                value="tbd"
                label="Time TBD"
                hint={suggesting ? "Not decided yet." : "Not decided yet. Come back and set it later."}
                checked={form.timing === "tbd"}
                onChange={() => set({ timing: "tbd" })}
              />
            </ChoiceGroup>
            {form.timing === "set" && (
              <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
                <TextInput
                  label={outside ? "Meeting time" : "Start time"}
                  type="time"
                  optional
                  value={form.startTime}
                  onChange={(e) => set({ startTime: e.target.value })}
                  onClear={() => set({ startTime: "" })}
                />
                {outside && (
                  <TextInput
                    label="Roll-out time"
                    type="time"
                    optional
                    value={form.rolloutTime}
                    onChange={(e) => set({ rolloutTime: e.target.value })}
                    onClear={() => set({ rolloutTime: "" })}
                  />
                )}
                <TextInput
                  label="End time"
                  type="time"
                  optional
                  value={form.endTime}
                  onChange={(e) => set({ endTime: e.target.value })}
                  onClear={() => set({ endTime: "" })}
                />
              </div>
            )}
          </Section>
        </>
      )}

      {step >= 4 && (
        <>
          {isRide && (
            <Section
              title="Distances and pace groups"
              note={
                mixed
                  ? `A mixed ${noun} needs at least two pace groups, each with its own vibe.`
                  : "More than one route? Add a distance for each."
              }
            >
              {form.options.length > 1 ? (
                <>
                  {unitChoice}
                  {form.options.map((o) => (
                    <Card key={o.key} size="sm" className="flex flex-col gap-5">
                      <div className="flex items-start justify-between gap-3">
                        <Heading level={3} size={4}>
                          {o.name || (o.distance ? `${o.distance} ${units === "mph" ? "miles" : "km"}` : "New distance")}
                        </Heading>
                        <RemoveButton onClick={() => removeOption(o.key)}>Remove distance</RemoveButton>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
                        <TextInput
                          label={`Distance (${distanceUnit})`}
                          missing="Please enter a distance"
                          inputMode="decimal"
                          value={o.distance}
                          onChange={(e) => updateOption(o.key, { distance: e.target.value })}
                        />
                        <TextInput
                          label="Name"
                          optional
                          hint="Leave empty to use the distance."
                          placeholder="Long route"
                          value={o.name}
                          onChange={(e) => updateOption(o.key, { name: e.target.value })}
                        />
                      </div>
                      <Checkbox
                        label="WTFNB+ distance"
                        checked={o.womensSpecific}
                        onChange={(e) => updateOption(o.key, { womensSpecific: e.target.checked })}
                      />
                      <SubList title="Pace groups" addLabel="Add pace group" onAdd={() => addGroup(o.key)}>
                        {groupsFor(o.key).map(paceGroupFields)}
                      </SubList>
                      <SubList title="Route links" addLabel="Add route link" onAdd={() => set({ links: [...form.links, blankLink(o.key)] })}>
                        {linksFor(o.key).map((l) => linkFields(l, "Ride with GPS"))}
                      </SubList>
                    </Card>
                  ))}
                  <div>
                    <AddButton onClick={addDistance}>Add distance</AddButton>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
                    <TextInput
                      label={`Distance (${distanceUnit})`}
                      optional
                      inputMode="decimal"
                      value={firstDistance?.distance ?? ""}
                      onChange={(e) => updateFirstDistance({ distance: e.target.value })}
                    />
                    {nameDistance && (
                      <TextInput
                        label="Name"
                        optional
                        hint="Leave empty to use the distance."
                        placeholder="Long route"
                        value={firstDistance?.name ?? ""}
                        onChange={(e) => updateFirstDistance({ name: e.target.value })}
                      />
                    )}
                  </div>
                  {nameDistance && (
                    <Checkbox
                      label="WTFNB+ distance"
                      checked={firstDistance?.womensSpecific ?? false}
                      onChange={(e) => updateFirstDistance({ womensSpecific: e.target.checked })}
                    />
                  )}
                  <div>
                    <AddButton onClick={addDistance}>Add distance</AddButton>
                  </div>
                  {(firstDistance || realGroups.length > 0) && unitChoice}
                  <SubList title="Pace groups" addLabel="Add pace group" onAdd={() => addGroup(firstDistance?.key ?? "")}>
                    {groupsFor(firstDistance?.key ?? "").map(paceGroupFields)}
                  </SubList>
                  {firstDistance && (
                    <SubList
                      title="Route links"
                      addLabel="Add route link"
                      onAdd={() => set({ links: [...form.links, blankLink(firstDistance.key)] })}
                    >
                      {linksFor(firstDistance.key).map((l) => linkFields(l, "Ride with GPS"))}
                    </SubList>
                  )}
                </>
              )}
            </Section>
      )}

      {isRide && (ledByTeam || realGroups.length === 0) && (
        <Section title="Lead and sweep">
          {ledByTeam && (
            <Checkbox
              label="No lead or sweep needed"
              checked={form.noLeads}
              onChange={(e) => set({ noLeads: e.target.checked })}
            />
          )}
          {realGroups.length === 0
            ? leadFields(wholeRide, updateWholeRide)
            : !hideLeads && <p className="text-small text-weak">Choose them in each pace group above.</p>}
        </Section>
      )}

      {isRace && (
        <Section title="Registration and categories">
          <TextInput
            label="Registration link"
            optional
            type="url"
            inputMode="url"
            placeholder="https://…"
            value={form.registrationUrl}
            onChange={(e) => set({ registrationUrl: e.target.value })}
          />
          {(form.options.length > 0 || realGroups.length > 0) && unitChoice}
          <SubList
            title="Categories"
            note="Racers can enter several, such as both days of an omnium."
            addLabel="Add category"
            onAdd={() => set({ options: [...form.options, blankOption()] })}
          >
            {form.options.map((o) => (
              <Row key={o.key} title={o.name || "New category"} onRemove={() => removeOption(o.key)}>
                <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
                  <TextInput
                    label="Name"
                    missing="Please name this category"
                    placeholder="Cat 3/4 men"
                    value={o.name}
                    onChange={(e) => updateOption(o.key, { name: e.target.value })}
                  />
                  <TextInput
                    label={`Distance (${distanceUnit})`}
                    optional
                    inputMode="decimal"
                    value={o.distance}
                    onChange={(e) => updateOption(o.key, { distance: e.target.value })}
                  />
                </div>
                {raceDays.length > 0 && (
                  <Select label="Day" optional value={o.eventDay} onChange={(e) => updateOption(o.key, { eventDay: e.target.value })}>
                    <option value="">Every day</option>
                    {raceDays.map((d) => (
                      <option key={d} value={d}>
                        {formatShortDay(d)}
                      </option>
                    ))}
                  </Select>
                )}
                <Checkbox
                  label="WTFNB+ category"
                  checked={o.womensSpecific}
                  onChange={(e) => updateOption(o.key, { womensSpecific: e.target.checked })}
                />
              </Row>
            ))}
          </SubList>
        </Section>
      )}

      <Section title="Description" aside="(optional)">
        <TextArea
          label="Description"
          labelHidden
          optional
          rows={5}
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
        />
        {pageField("strava")}
        {pageField("ridewithgps")}
        {has("website") && (
        <TextInput
          label="Event website"
          optional
          autoFocus={focus("website")}
          type="url"
          inputMode="url"
          placeholder="https://…"
          value={form.websiteUrl}
          onChange={(e) => set({ websiteUrl: e.target.value })}
        />
        )}
        {addButtons({
          ...(isCamp ? {} : { strava: "Add a Strava event link", ridewithgps: "Add a Ride with GPS event link" }),
          website: "Add an event website",
        })}
        <SubList title="Other links" note={
            isCamp
              ? "Such as lodging, a sign-up form, a packing list or payment."
              : "For the whole event, such as a flyer."
          } addLabel="Add link" onAdd={() => set({ links: [...form.links, blankLink("")] })}>
          {linksFor("").filter((l) => l.kind === "other" || (isCamp && l.url)).map((l) => linkFields(l, isCamp ? "Lodging" : "Event flyer"))}
        </SubList>
      </Section>

      {children}
      </>
      )}

      {step < 4 && <p className="text-small text-weak">{nextUp(step, kind)}</p>}

      <div className="flex flex-col gap-4">
        {series && series.laterDates > 0 && (
          <Card>
            <ChoiceGroup
              legend="Which dates to change"
              hint={`${series.summary}. Later dates get only what you changed here, so their own leads and other differences stay.`}
            >
              <Radio
                name="scope"
                value="this"
                label="Only this date"
                checked={form.scope !== "future"}
                onChange={() => set({ scope: "this" })}
              />
              <Radio
                name="scope"
                value="future"
                label={`This and the ${series.laterDates === 1 ? "later date" : `${series.laterDates} later dates`}`}
                checked={form.scope === "future"}
                onChange={() => set({ scope: "future" })}
              />
            </ChoiceGroup>
          </Card>
        )}
        {state.status === "error" && <Alert tone="error" title={state.message} />}
        <div className="flex flex-wrap items-center gap-4">
          {step < 4 && (
            // Parts open by themselves once filled in. This opens the next one early; saving still asks for what's missing.
            <Button
              key="next"
              onClick={() => setStep(step + 1)}
            >
              Next
            </Button>
          )}
          {step >= 4 && (
            <Button key="save" type="submit" disabled={saving}>
              {saving ? "Saving…" : (submitLabel ?? (form.id ? "Save changes" : "Add event"))}
            </Button>
          )}
          {typed || form !== untouched ? (
            <Button variant="tertiary" tone="destructive" onClick={() => setDiscarding(true)}>
              {discardLabel}
            </Button>
          ) : (
            // Nothing to lose, so nothing to ask.
            discardLink("tertiary")
          )}
        </div>
        <ConfirmDialog
          open={discarding}
          onClose={() => setDiscarding(false)}
          title={`${discardLabel}?`}
          text={form.id || discardLabel === "Discard changes" ? "What you changed won't be saved." : "Everything you filled in will be lost."}
          keepLabel="Keep editing"
        >
          {discardLink("primary")}
        </ConfirmDialog>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------

function Section({
  title,
  icon: Icon,
  aside,
  note,
  children,
}: {
  title: string;
  icon?: typeof CalendarIcon;
  /** A few small words beside the title. */
  aside?: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Heading level={2} size={3}>
          <span className="flex items-center gap-2">
            {Icon && <Icon className="size-6 shrink-0 text-icon" />}
            <span>
              {title}
              {aside && <span className="text-small font-normal text-weak"> {aside}</span>}
            </span>
          </span>
        </Heading>
        {note && <p className="text-small text-weak">{note}</p>}
      </div>
      <Card className="flex flex-col gap-6">{children}</Card>
    </section>
  );
}

/** Adds a field or a row. Looks like a link, so several can be stacked without weighing down the form. */
function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="tertiary" size="sm" onClick={onClick}>
      <PlusIcon className="size-4 shrink-0" />
      {children}
    </Button>
  );
}

/** A heading, its rows and an Add button. */
function SubList({
  title,
  note,
  addLabel,
  onAdd,
  children,
}: {
  title: string;
  note?: string;
  addLabel: string;
  onAdd: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Heading level={3} size={4}>
          {title}
        </Heading>
        {note && <p className="text-tiny text-weak">{note}</p>}
      </div>
      {children}
      <div>
        <AddButton onClick={onAdd}>{addLabel}</AddButton>
      </div>
    </div>
  );
}

/** One removable row, such as a pace group or a link. */
function Row({ title, onRemove, children }: { title: string; onRemove: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-md border border-stroke-weak bg-sunken p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-small font-semibold text-strong">{title}</p>
        <RemoveButton onClick={onRemove}>Remove</RemoveButton>
      </div>
      {children}
    </div>
  );
}

function RemoveButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="tertiary" tone="destructive" size="sm" onClick={onClick}>
      {children}
    </Button>
  );
}

function PersonSelect({
  label,
  value,
  people,
  taken,
  onChange,
}: {
  label: string;
  value: string;
  people: { id: string; name: string }[];
  /** Who has another spot, and which. */
  taken: Map<string, string>;
  onChange: (id: string) => void;
}) {
  return (
    <Select label={label} optional value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Not assigned</option>
      {people.map((p) => (
        <option key={p.id} value={p.id} disabled={taken.has(p.id)}>
          {p.name || "Unnamed member"}
          {taken.has(p.id) && ` (${taken.get(p.id)})`}
        </option>
      ))}
    </Select>
  );
}

function daysBetween(from: string, to: string) {
  const days = [];
  for (let d = from; d <= to && days.length < 31; d = addDays(d, 1)) days.push(d);
  return days;
}

const OTHER_PLATFORM = "other";

/** Where a virtual event happens: one of the usual platforms, or any other by name. */
function PlatformFields({ value, onChange }: { value: string; onChange: (platform: string) => void }) {
  const [other, setOther] = useState(value !== "" && !VIRTUAL_PLATFORMS.includes(value));
  return (
    <>
      <Select
        label="Platform"
        optional
        value={other ? OTHER_PLATFORM : value}
        onChange={(e) => {
          const picked = e.target.value;
          setOther(picked === OTHER_PLATFORM);
          onChange(picked === OTHER_PLATFORM ? "" : picked);
        }}
      >
        <option value="">Not decided yet</option>
        {VIRTUAL_PLATFORMS.map((p) => (
          <option key={p}>{p}</option>
        ))}
        <option value={OTHER_PLATFORM}>Something else…</option>
      </Select>
      {other && <TextInput label="Platform name" value={value} onChange={(e) => onChange(e.target.value)} />}
    </>
  );
}
