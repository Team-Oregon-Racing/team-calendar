"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { RepeatFields } from "./RepeatFields";
import { saveEvent, type SaveState } from "@/app/(members)/admin/events/actions";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  ChoiceGroup,
  Heading,
  Radio,
  Select,
  Switch,
  TextArea,
  TextInput,
  TextLink,
} from "@/components/ui";
import {
  NEW_ORGANIZER,
  NO_SUBTYPE,
  WHOLE_RIDE,
  VIRTUAL_PLATFORMS,
  type EventForm as Form,
  type FormChoices,
  type FormLink,
  type FormOption,
  type FormPaceGroup,
  type SeriesInfo,
} from "@/lib/event-form";
import { eventTypeLabels, hasAudience, rideTypeLabels, type EventType, type RideType } from "@/lib/event-types";
import { addDays, formatShortDay, fromKm, toKm, type Units } from "@/lib/format";
import { noRepeat } from "@/lib/recurrence";

const idle: SaveState = { status: "idle" };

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
});
const blankLink = (optionKey: string): FormLink => ({ key: newKey(), optionKey, kind: "other", label: "", url: "" });

/**
 * The form for a new event or an existing one, or for a member's suggestion.
 * Shows only the fields for the chosen type.
 */
export function EventForm({
  initial,
  choices,
  cancelHref,
  series,
  canRepeat = true,
  action = saveEvent,
  suggesting = false,
  submitLabel,
  cancelLabel,
  children,
}: {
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
  submitLabel?: string;
  cancelLabel?: string;
  /** Extra fields before the save button. */
  children?: ReactNode;
}) {
  const [form, setForm] = useState<Form>({ ...initial, units: initial.units ?? choices.units });
  /** On when it came from a camp's "Add to the schedule", or is on one already. */
  const [inCamp, setInCamp] = useState(Boolean(initial.campId));
  const [state, save, saving] = useActionState(action, idle);
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  const units = form.units ?? choices.units;
  const speedUnit = units === "mph" ? "mph" : "km/h";
  const distanceUnit = units === "mph" ? "miles" : "km";
  /** Switches miles and km, converting what's already filled in so it still means the same. */
  const switchUnits = (to: Units) => {
    if (to === units) return;
    const convert = (v: string) => {
      const n = Number(v);
      return v.trim() && Number.isFinite(n) ? String(Math.round(fromKm(toKm(n, units), to) * 10) / 10) : v;
    };
    set({
      units: to,
      options: form.options.map((o) => ({ ...o, distance: convert(o.distance) })),
      paceGroups: form.paceGroups.map((g) => ({ ...g, speedMin: convert(g.speedMin), speedMax: convert(g.speedMax) })),
    });
  };
  const unitChoice = (
    <ChoiceGroup legend="Enter distances and speeds in" hint="Members see them in their own unit." marker={false}>
      <div className="flex flex-wrap gap-6">
        <Radio name="units" value="mph" label="Miles" checked={units === "mph"} onChange={() => switchUnits("mph")} />
        <Radio name="units" value="km" label="Kilometers" checked={units === "km"} onChange={() => switchUnits("km")} />
      </div>
    </ChoiceGroup>
  );
  const repeat = form.repeat ?? noRepeat;
  const recurring = repeat.pattern !== "none";
  const isRide = form.type === "ride";
  const isRace = form.type === "race";
  const isCamp = form.type === "camp";
  const team = choices.organizers.find((o) => o.isTeam);
  /** Other clubs pick their own leads, so only Team Oregon's rides have them here. */
  const ledByTeam = team !== undefined && form.organizerId === team.id;
  /** Rides on real roads can meet in one place, ride in another and end somewhere else. */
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
  const updateGroup = (key: string, patch: Partial<FormPaceGroup>) =>
    set({ paceGroups: form.paceGroups.map((g) => (g.key === key ? { ...g, ...patch } : g)) });
  const updateLink = (key: string, patch: Partial<FormLink>) =>
    set({ links: form.links.map((l) => (l.key === key ? { ...l, ...patch } : l)) });

  const realGroups = form.paceGroups.filter((g) => !g.wholeRide);
  const groupsFor = (optionKey: string) => realGroups.filter((g) => g.optionKey === optionKey);
  /** The lead and sweep of a ride without pace groups. */
  const wholeRide = form.paceGroups.find((g) => g.wholeRide);
  const updateWholeRide = (patch: Partial<FormPaceGroup>) =>
    wholeRide
      ? updateGroup(wholeRide.key, patch)
      : set({ paceGroups: [...form.paceGroups, { ...blankGroup(""), name: WHOLE_RIDE, wholeRide: true, ...patch }] });
  /** The first pace group takes over the lead and sweep already chosen for the ride. */
  const addGroup = (optionKey: string) => {
    const from = realGroups.length === 0 ? wholeRide : undefined;
    const group = { ...blankGroup(optionKey), leadId: from?.leadId ?? "", sweepId: from?.sweepId ?? "" };
    set({ paceGroups: [...form.paceGroups, group] });
  };
  const linksFor = (optionKey: string) => form.links.filter((l) => l.optionKey === optionKey);

  // Menus
  const flag = form.type === "ride" ? "forRides" : form.type === "race" ? "forRaces" : "forCommunity";
  const disciplines = choices.disciplines.filter((d) => !d.parentId && d[flag]);
  const subtypes = choices.disciplines.filter((d) => d.parentId === form.disciplineId && d[flag]);
  // Rides and races say what they are. OBRA's own races may not, and a clinic can be about anything.
  const needsDiscipline = (form.type === "ride" || form.type === "race") && !form.fromObra;
  const canHaveSecond =
    form.type === "ride" &&
    Boolean(form.subdisciplineId) &&
    form.subdisciplineId !== NO_SUBTYPE &&
    choices.disciplines.some((d) => d.id === form.disciplineId && d.twoSubtypes);
  const adminsOnly = hasAudience(form.type) && form.audience === "admins";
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

  const leadFields = (g: FormPaceGroup | undefined, update: (patch: Partial<FormPaceGroup>) => void) =>
    ledByTeam ? (
      <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
        <PersonSelect label="Lead" value={g?.leadId ?? ""} people={people} onChange={(leadId) => update({ leadId })} />
        <PersonSelect label="Sweep" value={g?.sweepId ?? ""} people={people} onChange={(sweepId) => update({ sweepId })} />
      </div>
    ) : (
      <p className="text-small text-weak">
        To choose a lead and sweep, set the organizer to {team?.name ?? "Team Oregon"}. Other clubs pick their own.
      </p>
    );

  const paceGroupFields = (g: FormPaceGroup) => (
    <Row key={g.key} title={g.name || "New pace group"} onRemove={() => set({ paceGroups: form.paceGroups.filter((x) => x.key !== g.key) })}>
      <TextInput
        label="Name"
        missing="Please name this pace group, such as A group"
        placeholder="A group"
        value={g.name}
        onChange={(e) => updateGroup(g.key, { name: e.target.value })}
      />
      <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
        <TextInput
          label={`Slowest speed (${speedUnit})`}
          optional
          inputMode="decimal"
          value={g.speedMin}
          onChange={(e) => updateGroup(g.key, { speedMin: e.target.value })}
        />
        <TextInput
          label={`Fastest speed (${speedUnit})`}
          optional
          inputMode="decimal"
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
      {leadFields(g, (patch) => updateGroup(g.key, patch))}
    </Row>
  );

  const linkFields = (l: FormLink, labelHint: string) => (
    <Row key={l.key} title={l.label || "New link"} onRemove={() => set({ links: form.links.filter((x) => x.key !== l.key) })}>
      <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
        <TextInput
          label="Label"
          missing="Please enter a label for the link"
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

  return (
    <form action={save} className="flex flex-col gap-8">
      <input type="hidden" name="form" value={JSON.stringify(ledByTeam ? form : withoutLeads(form))} />

      <Section title="What">
        <ChoiceGroup legend="Kind of event">
          {types.map((type) => (
            <Radio
              key={type}
              name="kind"
              value={type}
              label={eventTypeLabels[type]}
              checked={form.type === type}
              hint={type === "camp" ? "Several days away, with its own schedule. Add its rides and meals after saving." : undefined}
              onChange={() => {
                if (type === "camp") setInCamp(false);
                set({
                  type,
                  disciplineId: "",
                  subdisciplineId: "",
                  secondSubdisciplineId: "",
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
        <TextInput label="Title" missing="Please enter a title" value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} />
        {isRide && (
          <Select
            label="Ride type"
            missing="Please choose a ride type"
            value={form.rideType}
            onChange={(e) => set({ rideType: e.target.value as RideType | "" })}
          >
            <option value="">Choose a ride type</option>
            {(Object.keys(rideTypeLabels) as RideType[]).map((r) => (
              <option key={r} value={r}>
                {rideTypeLabels[r]}
              </option>
            ))}
          </Select>
        )}
        {form.type !== "off_bike" && !isCamp && (
          <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
            <Select
              label="Discipline"
              optional={!needsDiscipline}
              missing="Please choose a discipline"
              value={form.disciplineId}
              onChange={(e) => set({ disciplineId: e.target.value, subdisciplineId: "", secondSubdisciplineId: "" })}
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
                onChange={(e) => {
                  const id = e.target.value;
                  const second = form.secondSubdisciplineId;
                  set({ subdisciplineId: id, secondSubdisciplineId: !id || id === NO_SUBTYPE || id === second ? "" : second });
                }}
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
            {canHaveSecond && (
              <div className="sm:col-start-2">
                <Select
                  label="Second subtype"
                  optional
                  hint="Such as Social ride and XC."
                  value={form.secondSubdisciplineId}
                  onChange={(e) => set({ secondSubdisciplineId: e.target.value })}
                >
                  <option value="">None</option>
                  {subtypes
                    .filter((d) => d.id !== form.subdisciplineId)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                </Select>
              </div>
            )}
          </div>
        )}
        <Select
          label="Organizer"
          optional={form.fromObra}
          missing="Please select an organizer from the list"
          value={form.organizerId}
          onChange={(e) => set({ organizerId: e.target.value })}
        >
          <option value="">{form.fromObra ? "Not set" : "Choose an organizer"}</option>
          {choices.organizers.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
          <option value={NEW_ORGANIZER}>Add new…</option>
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
                // Camps are for the team; an "Admins only" choice stays.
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
        {hasAudience(form.type) && !isCamp && (
          <ChoiceGroup legend="Who it's open to" hint="Only invited Team Oregon members will be able to RSVP on this app.">
            <Radio
              name="audience"
              value="community"
              label="Open to the community"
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
            {!suggesting && (
              <Radio
                name="audience"
                value="admins"
                label="Admins only"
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
      </Section>

      <Section title="When" note="Oregon time.">
        <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
          <TextInput
            label="Date"
            type="date"
            missing="Please choose a date"
            value={form.startDate}
            onChange={(e) => set({ startDate: e.target.value })}
          />
          <TextInput
            label="End date"
            type="date"
            optional
            hint={isCamp ? "The last day of camp." : "Only for events over several days."}
            min={form.startDate || undefined}
            value={form.endDate}
            onChange={(e) => set({ endDate: e.target.value })}
            onClear={() => set({ endDate: "" })}
          />
        </div>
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
        {canRepeat && !series && !isCamp && !inCamp && (
          <>
            <Switch
              label="Recurring?"
              checked={recurring}
              onChange={(e) => set({ repeat: { ...noRepeat, pattern: e.target.checked ? "weekly" : "none" } })}
            />
            {recurring && (
              <>
                <p className="text-small text-weak">
                  Each date becomes its own event, with its own replies. Any leads and sweeps you pick are signed up for
                  every date.
                </p>
                <RepeatFields repeat={repeat} startDate={form.startDate} onChange={(next) => set({ repeat: next })} />
              </>
            )}
          </>
        )}
      </Section>

      <Section title="Where">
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
            {outside && (
              <TextInput
                label="Where the ride goes"
                optional
                hint="If that's different from where you meet."
                placeholder="Leif Erikson Drive, Forest Park"
                value={form.rideArea}
                onChange={(e) => set({ rideArea: e.target.value })}
              />
            )}
            <TextInput
              label={outside ? "Where you meet and roll out" : "Place"}
              optional
              placeholder="River City Bicycles on SE MLK"
              value={form.locationName}
              onChange={(e) => set({ locationName: e.target.value })}
            />
            <TextInput label="Address" optional value={form.address} onChange={(e) => set({ address: e.target.value })} />
            {outside && (
              <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
                <TextInput
                  label="Where it ends"
                  optional
                  hint="If it's somewhere else, such as a restaurant."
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
            {outside && (
              // Its own box, so it isn't lost among the other places.
              <section aria-label="Café stop" className="flex flex-col gap-4 rounded-md border border-stroke-weak bg-sunken p-4">
                <Heading level={3} size={4}>
                  ☕{"\u00a0"} Café stop
                </Heading>
                <Switch
                  label="This ride stops at a café"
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
            <TextInput
              label="Map link"
              optional
              hint={outside ? "For where you meet. Leave empty to use the address." : "Leave empty to use the address."}
              type="url"
              inputMode="url"
              placeholder="https://…"
              value={form.mapUrl}
              onChange={(e) => set({ mapUrl: e.target.value })}
            />
          </>
        ) : (
          <>
            <TextInput
              label="Platform"
              optional
              list="virtual-platforms"
              placeholder="Zwift"
              value={form.virtualPlatform}
              onChange={(e) => set({ virtualPlatform: e.target.value })}
            />
            <datalist id="virtual-platforms">
              {VIRTUAL_PLATFORMS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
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

      {isRide && (
        <Section
          title="Distances and pace groups"
          note="Optional. Add a distance for each route, with its pace groups and route links."
        >
          {(form.options.length > 0 || realGroups.length > 0) && unitChoice}
          {form.options.map((o) => (
            <Card key={o.key} size="sm" className="flex flex-col gap-5">
              <div className="flex items-start justify-between gap-3">
                <Heading level={3} size={4}>
                  {o.name || (o.distance ? `${o.distance} ${units === "mph" ? "mi" : "km"}` : "New distance")}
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
            <Button variant="secondary" size="sm" onClick={() => set({ options: [...form.options, blankOption()] })}>
              Add distance
            </Button>
          </div>
          {form.options.length === 0 && (
            <SubList
              title="Pace groups"
              note="For a ride without set distances."
              addLabel="Add pace group"
              onAdd={() => addGroup("")}
            >
              {groupsFor("").map(paceGroupFields)}
            </SubList>
          )}
        </Section>
      )}

      {isRide && realGroups.length === 0 && (
        <Section title="Lead and sweep" note="For the entire ride. If you add pace groups, each one has its own.">
          {leadFields(wholeRide, updateWholeRide)}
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

      <Section title="Details">
        <TextArea
          label="Description"
          optional
          rows={5}
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
        />
        <TextInput
          label="Event website"
          optional
          type="url"
          inputMode="url"
          placeholder="https://…"
          value={form.websiteUrl}
          onChange={(e) => set({ websiteUrl: e.target.value })}
        />
        <SubList title="Links" note={
            isCamp
              ? "Such as lodging, a sign-up form, a packing list or payment."
              : "For the whole event, such as a flyer, or its page on Strava or Ride with GPS."
          } addLabel="Add link" onAdd={() => set({ links: [...form.links, blankLink("")] })}>
          {linksFor("").map((l) => linkFields(l, isCamp ? "Lodging" : "Event flyer"))}
        </SubList>
      </Section>

      {children}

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
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : (submitLabel ?? (form.id ? "Save changes" : "Add event"))}
          </Button>
          <TextLink as={Link} href={cancelHref} className="text-small">
            {cancelLabel ?? (form.id ? "Discard changes" : "Discard event")}
          </TextLink>
        </div>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Heading level={2} size={3}>
          {title}
        </Heading>
        {note && <p className="text-small text-weak">{note}</p>}
      </div>
      <Card className="flex flex-col gap-6">{children}</Card>
    </section>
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
        <Button variant="secondary" size="sm" onClick={onAdd}>
          {addLabel}
        </Button>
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

/** What's saved for another club's ride. The choices stay on screen in case the organizer is switched back. */
function withoutLeads(form: Form): Form {
  return { ...form, paceGroups: form.paceGroups.map((g) => ({ ...g, leadId: "", sweepId: "" })) };
}

function PersonSelect({
  label,
  value,
  people,
  onChange,
}: {
  label: string;
  value: string;
  people: { id: string; name: string }[];
  onChange: (id: string) => void;
}) {
  return (
    <Select label={label} optional value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Not assigned</option>
      {people.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name || "Unnamed member"}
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
