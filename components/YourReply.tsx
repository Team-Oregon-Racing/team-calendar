"use client";

import { useState, useTransition, type FormEvent } from "react";
import { markRegistered, removeRsvp, saveRsvp, type RsvpState } from "@/app/(members)/events/[id]/actions";
import { HereLink } from "@/components/HereLink";
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  ChoiceGroup,
  Drawer,
  ExternalIcon,
  Heading,
  Radio,
  TextInput,
  TextLink,
} from "@/components/ui";
import type { EventDetail, Option, PaceGroup } from "@/lib/event-detail";
import { isRideOrRun } from "@/lib/event-types";
import type { SeriesDate } from "@/lib/series-reply";
import { dayKey, formatCampDays, formatDistance, formatShortDay, formatGroupSpeed, isDistanceName, type Units } from "@/lib/format";

/** What the reply needs from the event page's data. */
export type ReplyEvent = Pick<
  EventDetail,
  | "id"
  | "type"
  | "title"
  | "startsAt"
  | "canceled"
  | "wtfnbOnly"
  | "options"
  | "paceGroups"
  | "myRsvp"
  | "myWtfnb"
  | "myRoles"
  | "myUnits"
  | "campDays"
  | "overlaps"
  | "seriesDates"
> & {
  /** Where racers sign up. */
  raceUrl: string | null;
};

const idle: RsvpState = { status: "idle" };

/**
 * "Your reply" on an event page: a short summary of what the member said.
 * Replying and editing both open the form in a drawer, and saving closes it.
 */
export function YourReply({ event }: { event: ReplyEvent }) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<RsvpState>(idle);
  const [busy, setBusy] = useState<"save" | "remove" | "register" | null>(null);
  const [pending, start] = useTransition();
  const [scope, setScope] = useState<Scope>("this");
  const [chosen, setChosen] = useState<string[]>([]);
  /** Goes up each time the form opens, so it starts from what's saved. */
  const [opened, setOpened] = useState(0);

  const replied = event.myRsvp !== null;
  // WTFNB+ only events: members say so once, on their profile.
  const needsProfile = event.wtfnbOnly && !event.myWtfnb;
  const canAnswer = !event.canceled && !needsProfile;

  function send(kind: "save" | "remove" | "register", form: FormData) {
    setBusy(kind);
    setResult(idle);
    start(async () => {
      const answer = await { save: saveRsvp, remove: removeRsvp, register: markRegistered }[kind](form);
      setResult(answer);
      if (answer.status === "saved") setOpen(false);
    });
  }

  // Not a form action: React would clear the member's choices after an error.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    send("save", new FormData(e.currentTarget));
  }

  function sendFor(kind: "remove" | "register") {
    const form = new FormData();
    form.set("eventId", event.id);
    if (kind === "remove") alsoReplied.forEach((d) => form.append("alsoDates", d.id));
    send(kind, form);
  }

  const mustRegister = canAnswer && event.myRsvp?.racing && event.myRsvp.response === "going";

  const summary = summarize(event);
  /** The other dates this is also for. */
  const also = !canAnswer || scope === "this" ? [] : event.seriesDates.filter((d) => scope === "all" || chosen.includes(d.id));
  const alsoReplied = also.filter((d) => d.answer !== null);
  const alsoLeading = also.filter((d) => d.roles.length > 0);

  return (
    <Card size="sm" className="flex flex-col gap-4">
      {event.myRoles.map((r) => (
        <Alert key={`${r.role}-${r.group}`} tone="brand" title={r.group ? `Pace group ${r.role}: ${r.group}` : `You're ${r.role === "lead" ? "leading" : "sweeping"} this ${event.type === "run" ? "run" : "ride"}`}>
          {canAnswer
            ? "Can't make it? Change your reply to Not going, and an admin will see the spot is open."
            : "An admin assigned you to this. To hand it over, ask an admin."}
        </Alert>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <Heading level={2} size={4}>
            Your reply
          </Heading>
          {summary ? (
            <>
              <p className="font-semibold text-strong">{summary.answer}</p>
              {summary.details.map((d) => (
                <p key={d} className="text-small text-weak">
                  {d}
                </p>
              ))}
            </>
          ) : (
            <p className="text-small text-weak">
              {needsProfile ? "This event is for WTFNB+ members." : "You haven't replied yet."}
            </p>
          )}
        </div>
        {(replied || canAnswer) && (
          <Button
            variant={replied ? "secondary" : "primary"}
            onClick={() => {
              setResult(idle);
              setScope("this");
              setChosen([]);
              setOpened(opened + 1);
              setOpen(true);
            }}
          >
            {!replied ? "Reply" : canAnswer ? "Edit reply" : "Remove reply"}
          </Button>
        )}
      </div>

      {needsProfile && !event.canceled && (
        <Alert tone="info" title="Is that you?">
          <div className="flex flex-col items-start gap-4">
            <p>
              It&apos;s for women, trans, femme, non-binary and gender-expansive riders. Tick &ldquo;I identify as
              WTFNB+&rdquo; on your profile once, and you can reply to all of these events.
            </p>
            <ButtonLink as={HereLink} href="/profile" variant="secondary" size="sm">
              Go to my profile
            </ButtonLink>
          </div>
        </Alert>
      )}

      {result.status === "saved" && !open && <Alert tone="success" title={result.message} />}

      {result.status === "error" && !open && <Alert tone="error" title={result.message} />}

      {mustRegister && (
        <Alert tone="warning" title="You haven't registered for this race yet">
          <div className="flex flex-col items-start gap-4">
            <p>Saying you&apos;re going here doesn&apos;t sign you up for the race. Do that on the race website.</p>
            <div className="flex flex-wrap items-center gap-4">
              {event.raceUrl && (
                <ButtonLink href={event.raceUrl} target="_blank" rel="noopener noreferrer" variant="primary" size="sm">
                  Race website
                  <ExternalIcon className="size-4" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </ButtonLink>
              )}
              <Button variant="secondary" size="sm" onClick={() => sendFor("register")} disabled={pending}>
                {pending && busy === "register" ? "Saving…" : "I've registered"}
              </Button>
            </div>
          </div>
        </Alert>
      )}

      <Drawer open={open} onClose={() => setOpen(false)} title={replied ? "Edit your reply" : "Reply"}>
        <p className="text-weak">{event.title}</p>
        <form key={opened} onSubmit={submit} className="flex flex-col gap-6">
          <input type="hidden" name="eventId" value={event.id} />
          {canAnswer ? (
            <Fields event={event} also={also} scope={scope} setScope={setScope} chosen={chosen} setChosen={setChosen} />
          ) : (
            <p className="text-strong">
              {event.canceled
                ? "This event is canceled, so you can only remove your reply."
                : "This event is WTFNB+ only and your profile doesn't say that's you, so you can only remove your reply."}
            </p>
          )}

          {result.status === "error" && <Alert tone="error" title={result.message} />}

          {replied && (event.myRoles.length > 0 || alsoLeading.length > 0) && (
            <p className="text-small text-weak">
              {alsoLeading.length === 0
                ? `Removing your reply also takes you off as ${rolesText(event)}.`
                : `Removing your replies also takes you off as ${leadingText(event, alsoLeading)}.`}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4">
            {canAnswer && (
              <Button type="submit" disabled={pending}>
                {pending && busy === "save" ? "Saving…" : also.length > 0 ? `Save for ${also.length + 1} dates` : "Save reply"}
              </Button>
            )}
            {replied && (
              <Button variant="tertiary" tone="destructive" onClick={() => sendFor("remove")} disabled={pending}>
                {pending && busy === "remove"
                  ? "Removing…"
                  : alsoReplied.length > 0
                    ? `Remove my ${alsoReplied.length + 1} replies`
                    : "Remove my reply"}
              </Button>
            )}
          </div>
        </form>
      </Drawer>
    </Card>
  );
}

/** The saved reply in a few words, or null before there is one. */
function summarize(event: ReplyEvent) {
  const mine = event.myRsvp;
  if (!mine) return null;
  const answer = {
    going: mine.racing ? "Going, not registered yet" : "Going",
    registered: "Going, and registered",
    maybe: "Maybe",
    considering: "Maybe",
    not_going: "Not going",
  }[mine.response];

  const details: string[] = [];
  if (event.type === "race") {
    const roles = [mine.racing && "racing", mine.volunteering && "volunteering", mine.spectating && "spectating"]
      .filter(Boolean)
      .join(", ");
    if (roles) details.push(roles[0].toUpperCase() + roles.slice(1));
    const categories = event.options.filter((o) => mine.categoryIds.includes(o.id)).map((o) => o.name);
    if (categories.length > 0) details.push(categories.join(" · "));
    if (mine.volunteerNote) details.push(`Volunteer note: ${mine.volunteerNote}`);
  } else if (event.type === "camp") {
    if (mine.response !== "not_going" && event.campDays.length > 1) {
      details.push(mine.campDays ? formatCampDays(mine.campDays, event.campDays) : "The whole camp");
    }
  } else {
    const option = event.options.find((o) => o.id === mine.optionId);
    const group = [...event.paceGroups, ...event.options.flatMap((o) => o.paceGroups)].find(
      (g) => g.id === mine.paceGroupId,
    );
    const ride = [option && optionLabel(option, event.myUnits), group?.name].filter(Boolean).join(" · ");
    if (ride) details.push(ride);
  }
  return { answer, details };
}

/** "lead of A group and sweep of B group", or just "lead" for the whole ride. */
function rolesText(event: ReplyEvent) {
  return event.myRoles.map((r) => (r.group ? `${r.role} of ${r.group}` : r.role)).join(" and ");
}

/** "lead on this date, and sweep on Tue, Jan 12", across several dates of a series. */
function leadingText(event: ReplyEvent, dates: SeriesDate[]) {
  return [
    ...(event.myRoles.length > 0 ? [`${rolesText(event)} on this date`] : []),
    ...dates.map((d) => `${d.roles.join(" and ")} on ${d.day}`),
  ].join("; ");
}

type Answer = "yes" | "maybe" | "no";

/** Which dates of a series a reply is for. */
type Scope = "this" | "some" | "all";

/** The questions, one step at a time: the rest appear once the first is answered. */
function Fields({
  event,
  also,
  scope,
  setScope,
  chosen,
  setChosen,
}: {
  event: ReplyEvent;
  /** The other dates of the series it's also for. */
  also: SeriesDate[];
  scope: Scope;
  setScope: (scope: Scope) => void;
  chosen: string[];
  setChosen: (ids: string[]) => void;
}) {
  const mine = event.myRsvp;
  const [answer, setAnswer] = useState<Answer | null>(
    mine ? ({ going: "yes", registered: "yes", maybe: "maybe", considering: "maybe", not_going: "no" } as const)[mine.response] : null,
  );
  // The same other event can clash with this date only once, but with several dates of a series.
  const overlaps = [...event.overlaps, ...also.flatMap((d) => d.overlaps)].filter((o, i, all) => all.findIndex((x) => x.id === o.id) === i);
  const different = also.filter((d) => d.answer !== null && d.answer !== answer);
  const leading = also.filter((d) => d.roles.length > 0);
  const option = (value: Answer, label: string) => (
    <Radio
      name="answer"
      value={value}
      required
      checked={answer === value}
      onChange={() => setAnswer(value)}
      label={label}
    />
  );

  return (
    <>
      <ChoiceGroup legend="Are you going?" missing="Please pick Going, Maybe or Not going">
        {option("yes", "Going")}
        {option("maybe", "Maybe")}
        {option("no", "Not going")}
      </ChoiceGroup>
      {also.map((d) => (
        <input key={d.id} type="hidden" name="alsoDates" value={d.id} />
      ))}
      {answer && event.seriesDates.length > 0 && (
        <ChoiceGroup legend="Which dates?" marker={false}>
          <Radio name="scope" value="this" checked={scope === "this"} onChange={() => setScope("this")} label="Just this date" />
          <Radio name="scope" value="some" checked={scope === "some"} onChange={() => setScope("some")} label="Choose dates" />
          <Radio
            name="scope"
            value="all"
            checked={scope === "all"}
            onChange={() => setScope("all")}
            label="All upcoming dates"
            hint={`This one and ${event.seriesDates.length} more, through ${event.seriesDates.at(-1)!.day}`}
          />
        </ChoiceGroup>
      )}
      {answer && scope === "some" && <SeriesDates event={event} chosen={chosen} setChosen={setChosen} />}
      {answer && different.length > 0 && (
        <p className="text-small text-weak">
          This also changes {different.length === 1 ? "1 date" : `${different.length} dates`} you replied to differently:{" "}
          {different.map((d) => `${d.day} (${ANSWER_LABELS[d.answer!]})`).join("; ")}.
        </p>
      )}
      {answer === "yes" && overlaps.length > 0 && (
        <Alert tone="warning" title={`This event may conflict with ${overlaps.length === 1 ? "another event" : "other events"} you're going to`}>
          <ul className="flex flex-col gap-1">
            {overlaps.map((o) => (
              <li key={o.id}>
                {/* In a new tab, so the reply stays as it is. */}
                <TextLink href={`/events/${o.id}`} target="_blank">
                  {o.title}
                </TextLink>
                <br />
                {o.when}
              </li>
            ))}
          </ul>
        </Alert>
      )}
      {answer === "no" && (event.myRoles.length > 0 || leading.length > 0) && (
        <Alert
          tone="warning"
          title={`You'll be taken off as ${leading.length === 0 ? rolesText(event) : leadingText(event, leading)}`}
        >
          Admins will see that the spot is open. If it&apos;s soon, let one of them know as well.
        </Alert>
      )}
      {answer && answer !== "no" && isRideOrRun(event.type) && <RideFields event={event} />}
      {answer && answer !== "no" && event.type === "race" && <RaceFields event={event} going={answer === "yes"} several={also.length > 0} />}
      {answer && answer !== "no" && event.type === "camp" && event.campDays.length > 1 && <CampFields event={event} />}
    </>
  );
}

const ANSWER_LABELS: Record<Answer, string> = { yes: "Going", maybe: "Maybe", no: "Not going" };

/** A weekly ride can go on all year. The first few are enough for most. */
const FIRST_DATES = 8;

/** The coming dates of a series, each with what the member said before. The one that's open is always included. */
function SeriesDates({ event, chosen, setChosen }: { event: ReplyEvent; chosen: string[]; setChosen: (ids: string[]) => void }) {
  const [showAll, setShowAll] = useState(false);
  const dates = event.seriesDates;
  const shown = dates.filter((d, i) => showAll || i < FIRST_DATES || chosen.includes(d.id));
  const thisDate = (
    <Checkbox
      key={event.id}
      checked
      disabled
      label={formatShortDay(dayKey(event.startsAt))}
      hint="This event"
    />
  );
  const before = shown.filter((d) => d.startsAt < event.startsAt);
  const option = (d: SeriesDate) => (
    <Checkbox
      key={d.id}
      checked={chosen.includes(d.id)}
      onChange={(e) => setChosen(e.target.checked ? [...chosen, d.id] : chosen.filter((id) => id !== d.id))}
      label={d.day}
      hint={[d.answer && `You said ${ANSWER_LABELS[d.answer]}`, d.roles.length > 0 && `You're the ${d.roles.join(" and ")}`]
        .filter(Boolean)
        .join(" · ") || undefined}
    />
  );
  return (
    <ChoiceGroup legend="Choose the dates" marker={false} needsOne="Please pick at least one more date, or choose Just this date">
      {before.map(option)}
      {thisDate}
      {shown.slice(before.length).map(option)}
      {dates.length > FIRST_DATES && (
        <div>
          <Button variant="tertiary" size="sm" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Show fewer" : `Show all ${dates.length + 1}`}
          </Button>
        </div>
      )}
    </ChoiceGroup>
  );
}

/** Team camps: people stay for different days. Starts with all of them ticked. */
function CampFields({ event }: { event: ReplyEvent }) {
  const mine = event.myRsvp?.campDays;
  return (
    <ChoiceGroup
      legend="Which days will you be there?"
      hint="Reply to each ride or meal on the schedule separately."
      needsOne="Please pick at least one day, or choose Not going"
    >
      {event.campDays.map((d) => (
        <Checkbox
          key={d}
          name="campDays"
          value={d}
          defaultChecked={!mine || mine.includes(d)}
          label={formatShortDay(d)}
        />
      ))}
    </ChoiceGroup>
  );
}

// ---------------------------------------------------------------------------
// Rides: a distance and a pace group, if offered
// ---------------------------------------------------------------------------

function RideFields({ event }: { event: ReplyEvent }) {
  const mine = event.myRsvp;
  const units = event.myUnits;
  // With only one distance there is nothing to choose.
  const onlyOption = event.options.length === 1 ? event.options[0].id : null;
  const [optionId, setOptionId] = useState(onlyOption ?? mine?.optionId ?? "");
  const [paceGroupId, setPaceGroupId] = useState(mine?.paceGroupId ?? "");

  // Pace groups under the chosen distance, plus any that belong to the whole ride.
  const option = event.options.find((o) => o.id === optionId);
  const groups = [...(option?.paceGroups ?? []), ...event.paceGroups];
  // The only pace group under a distance has no name, and everyone on it is in it.
  const onlyGroup = groups.find((g) => g.name === null)?.id ?? null;
  const showGroups = !onlyGroup && (event.options.length === 0 ? event.paceGroups.length > 0 : optionId !== "" && groups.length > 0);

  return (
    <>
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

      {onlyGroup && <input type="hidden" name="paceGroupId" value={onlyGroup} />}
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
              hint={groupHint(g, units, event.type === "run")}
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
  if (isDistanceName(o.name, o.distanceKm)) return formatDistance(o.distanceKm!, units);
  return o.distanceKm != null ? `${o.name} (${formatDistance(o.distanceKm, units)})` : o.name;
}

function groupHint(g: PaceGroup, units: Units, run: boolean) {
  return [formatGroupSpeed(g, units, run), g.description].filter(Boolean).join(" · ") || undefined;
}

// ---------------------------------------------------------------------------
// Races: any mix of racing, volunteering and spectating
// ---------------------------------------------------------------------------

function RaceFields({ event, going, several }: { event: ReplyEvent; going: boolean; several: boolean }) {
  const mine = event.myRsvp;
  const [racing, setRacing] = useState(mine?.racing ?? false);
  const [volunteering, setVolunteering] = useState(mine?.volunteering ?? false);

  return (
    <>
      <ChoiceGroup
        legend="How are you taking part?"
        hint="Pick any that apply."
        needsOne="Please pick racing, volunteering or spectating"
      >
        <Checkbox name="racing" checked={racing} onChange={(e) => setRacing(e.target.checked)} label="Racing" />
        <Checkbox
          name="volunteering"
          checked={volunteering}
          onChange={(e) => setVolunteering(e.target.checked)}
          label="Volunteering"
        />
        <Checkbox name="spectating" defaultChecked={mine?.spectating} label="Spectating" />
      </ChoiceGroup>

      {racing && going && (
        <div className="flex flex-col gap-3">
          <ChoiceGroup legend="Have you registered?" optional>
            <Checkbox
              name="registered"
              defaultChecked={mine?.response === "registered"}
              label="I've signed up on the race website"
              hint={several ? "This counts for this date only." : "Not yet? Leave this empty and come back later."}
            />
          </ChoiceGroup>
          {event.raceUrl && (
            <TextLink
              href={event.raceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="self-start text-small"
            >
              Open the race website
              <span className="sr-only"> (opens in a new tab)</span>
            </TextLink>
          )}
        </div>
      )}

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
