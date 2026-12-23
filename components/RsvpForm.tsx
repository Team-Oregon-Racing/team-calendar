"use client";

import { useActionState, useState } from "react";
import { removeRsvp, saveRsvp, type RsvpState } from "@/app/(members)/events/[id]/actions";
import { Alert, Button, Card, Checkbox, ChoiceGroup, Heading, Radio, TextInput } from "@/components/ui";
import type { EventDetail, MyRsvp, Option, PaceGroup } from "@/lib/event-detail";
import { formatDistance, formatShortDay, formatSpeedRange, type Units } from "@/lib/format";

/** What the form needs from the event page's data. */
export type RsvpEvent = Pick<
  EventDetail,
  "id" | "type" | "wtfnbOnly" | "options" | "paceGroups" | "myRsvp" | "myWtfnb" | "myRoles" | "myUnits"
>;

const idle: RsvpState = { status: "idle" };

/**
 * "Your reply" box on an event page: going, maybe or not going, plus the
 * choices for each event type (distance and pace group for rides; racing,
 * volunteering, spectating and categories for races).
 */
export function RsvpForm({ event }: { event: RsvpEvent }) {
  const [saveState, save, saving] = useActionState(saveRsvp, idle);
  const [removeState, remove, removing] = useActionState(removeRsvp, idle);
  // Show whichever message came from the last button pressed.
  const [last, setLast] = useState<"save" | "remove">("save");
  const state = last === "save" ? saveState : removeState;

  const mustSayWtfnb = event.wtfnbOnly && !event.myWtfnb;

  return (
    <Card size="sm" className="flex flex-col gap-6">
      <Heading level={2} size={4}>
        Your reply
      </Heading>

      {event.myRoles.map((r) => (
        <Alert key={`${r.role}-${r.group}`} tone="brand" title={`Pace group ${r.role}: ${r.group}`}>
          An admin assigned you to this. To hand it over, ask an admin.
        </Alert>
      ))}

      <form action={save} className="flex flex-col gap-6">
        <input type="hidden" name="eventId" value={event.id} />
        {/* Starts again from the saved reply whenever it changes. */}
        <Fields key={JSON.stringify(event.myRsvp)} event={event} />

        {mustSayWtfnb && (
          <Checkbox
            name="wtfnb"
            required
            label="I identify as WTFNB+"
            hint="This event is for women, trans, femme, non-binary and gender-expansive riders. Ticking this saves it to your profile."
          />
        )}

        {state.status !== "idle" && (
          <Alert tone={state.status === "error" ? "error" : "success"} title={state.message} />
        )}

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" onClick={() => setLast("save")} disabled={saving || removing}>
            {saving ? "Saving…" : event.myRsvp ? "Update my reply" : "Save my reply"}
          </Button>
          {event.myRsvp && (
            <Button
              type="submit"
              formAction={remove}
              formNoValidate
              onClick={() => setLast("remove")}
              variant="tertiary"
              tone="destructive"
              disabled={saving || removing}
            >
              {removing ? "Removing…" : "Remove my reply"}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}

function Fields({ event }: { event: RsvpEvent }) {
  if (event.type === "race") return <RaceFields event={event} />;
  if (event.type === "ride") return <RideFields event={event} />;
  return <AnswerRadios mine={event.myRsvp} withNotGoing />;
}

/** Going / maybe (/ not going) radios. Races relabel them for racers. */
function AnswerRadios({
  mine,
  withNotGoing,
  racing,
}: {
  mine: MyRsvp | null;
  withNotGoing?: boolean;
  racing?: boolean;
}) {
  const current =
    mine?.response === "going" || mine?.response === "registered"
      ? "yes"
      : mine?.response === "maybe" || mine?.response === "considering"
        ? "maybe"
        : mine?.response === "not_going"
          ? "no"
          : undefined;
  return (
    <ChoiceGroup legend={racing ? "Are you signed up?" : "Are you going?"}>
      <Radio
        name="answer"
        value="yes"
        required
        defaultChecked={current === "yes"}
        label={racing ? "Registered" : "Going"}
        hint={racing ? "I've signed up on the race website" : undefined}
      />
      <Radio
        name="answer"
        value="maybe"
        defaultChecked={current === "maybe"}
        label={racing ? "Considering" : "Maybe"}
        hint={racing ? "I'm thinking about it" : undefined}
      />
      {withNotGoing && <Radio name="answer" value="no" defaultChecked={current === "no"} label="Not going" />}
    </ChoiceGroup>
  );
}

// ---------------------------------------------------------------------------
// Rides: going or maybe, then a distance and a pace group if offered
// ---------------------------------------------------------------------------

function RideFields({ event }: { event: RsvpEvent }) {
  const mine = event.myRsvp;
  const units = event.myUnits;
  // With only one distance there is nothing to choose.
  const onlyOption = event.options.length === 1 ? event.options[0].id : null;
  const [optionId, setOptionId] = useState(onlyOption ?? mine?.optionId ?? "");
  const [paceGroupId, setPaceGroupId] = useState(mine?.paceGroupId ?? "");

  // Pace groups under the chosen distance, plus any that belong to the whole ride.
  const option = event.options.find((o) => o.id === optionId);
  const groups = [...(option?.paceGroups ?? []), ...event.paceGroups];
  const showGroups = event.options.length === 0 ? event.paceGroups.length > 0 : optionId !== "" && groups.length > 0;

  return (
    <>
      <AnswerRadios mine={mine} />

      {onlyOption && <input type="hidden" name="optionId" value={onlyOption} />}
      {event.options.length > 1 && (
        <ChoiceGroup legend="Distance" optional>
          {event.options.map((o) => (
            <Radio
              key={o.id}
              name="optionId"
              value={o.id}
              checked={optionId === o.id}
              onChange={() => {
                setOptionId(o.id);
                setPaceGroupId("");
              }}
              label={optionLabel(o, units)}
            />
          ))}
          <Radio
            name="optionId"
            value=""
            checked={optionId === ""}
            onChange={() => {
              setOptionId("");
              setPaceGroupId("");
            }}
            label="Not sure yet"
          />
        </ChoiceGroup>
      )}

      {showGroups && (
        <ChoiceGroup legend="Pace group" optional>
          {groups.map((g) => (
            <Radio
              key={g.id}
              name="paceGroupId"
              value={g.id}
              checked={paceGroupId === g.id}
              onChange={() => setPaceGroupId(g.id)}
              label={g.name}
              hint={groupHint(g, units)}
            />
          ))}
          <Radio
            name="paceGroupId"
            value=""
            checked={paceGroupId === ""}
            onChange={() => setPaceGroupId("")}
            label="Not sure yet"
          />
        </ChoiceGroup>
      )}
    </>
  );
}

function optionLabel(o: Option, units: Units) {
  const nameIsDistance = o.distanceKm != null && /^\s*[\d.]+\s*(mi|miles?|km)\s*$/i.test(o.name);
  if (nameIsDistance) return formatDistance(o.distanceKm!, units);
  return o.distanceKm != null ? `${o.name} (${formatDistance(o.distanceKm, units)})` : o.name;
}

function groupHint(g: PaceGroup, units: Units) {
  return [formatSpeedRange(g.speedMinKph, g.speedMaxKph, units), g.description].filter(Boolean).join(" · ") || undefined;
}

// ---------------------------------------------------------------------------
// Races: any mix of racing, volunteering and spectating
// ---------------------------------------------------------------------------

function RaceFields({ event }: { event: RsvpEvent }) {
  const mine = event.myRsvp;
  const [racing, setRacing] = useState(mine?.racing ?? false);
  const [volunteering, setVolunteering] = useState(mine?.volunteering ?? false);

  return (
    <>
      <ChoiceGroup legend="How are you taking part?" hint="Pick any that apply.">
        <Checkbox name="racing" checked={racing} onChange={(e) => setRacing(e.target.checked)} label="Racing" />
        <Checkbox
          name="volunteering"
          checked={volunteering}
          onChange={(e) => setVolunteering(e.target.checked)}
          label="Volunteering"
        />
        <Checkbox name="spectating" defaultChecked={mine?.spectating} label="Spectating" />
      </ChoiceGroup>

      <AnswerRadios mine={mine} racing={racing} />

      {racing && event.options.length > 0 && (
        <ChoiceGroup legend="Categories" hint="Pick each one you're entering." optional>
          {event.options.map((o) => (
            <Checkbox
              key={o.id}
              name="categoryIds"
              value={o.id}
              defaultChecked={mine?.categoryIds.includes(o.id)}
              label={o.womensSpecific ? `${o.name} (WTFNB+)` : o.name}
              hint={o.day ? formatShortDay(o.day) : undefined}
            />
          ))}
        </ChoiceGroup>
      )}

      {volunteering && (
        <TextInput
          name="volunteerNote"
          label="Volunteer note"
          hint="For example, “course marshal, morning”."
          optional
          maxLength={200}
          defaultValue={mine?.volunteerNote ?? ""}
        />
      )}
    </>
  );
}
