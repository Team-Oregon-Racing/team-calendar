"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { saveFeedback, saveNote, setAttendance, type AfterState, type Feedback } from "@/app/(members)/events/[id]/after-actions";
import { Alert, Button, Card, Checkbox, ChoiceGroup, Drawer, ExternalLink, Heading, Radio, RatingInput, RatingMarks, Select, StaffName, TextArea, TextInput } from "@/components/ui";
import type { AfterEvent as After, LeadRating, RaceResult } from "@/lib/after-event";
import type { Person } from "@/lib/event-detail";
import { isRideOrRun, type EventType } from "@/lib/event-types";
import { formatResult, formatShortDate } from "@/lib/format";
import { isPraise, praises, spiceLabels, starLabels, type Praise } from "@/lib/ratings";

/** Someone to rate, and what they did. */
export type Rated = { person: Person; role: string };

type Props = { event: { id: string; title: string; type: EventType; cafeStop: boolean }; after: After; leads: Rated[]; categories: Category[] };

/** A race category they can add a result for. Both are "" when there's none. */
type Category = { id: string; name: string };

/** In place of "Your reply" once an event is over: how it was, your own rating and your private note. */
export function AfterEvent({ event, after, leads, categories }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const { mine } = after;

  // "Add your report" on a card leads straight to the form.
  const path = usePathname();
  const params = useSearchParams();
  const asked = params.has("report") && after.canRate;
  const [wasAsked, setWasAsked] = useState(false);
  if (asked !== wasAsked) {
    setWasAsked(asked);
    if (asked) setOpen(true);
  }
  function close() {
    setOpen(false);
    if (!params.has("report")) return;
    // So it doesn't open again on the way back here.
    const rest = new URLSearchParams(params);
    rest.delete("report");
    window.history.replaceState(null, "", rest.size > 0 ? `${path}?${rest}` : path);
  }
  const hasRated = !!mine && (!!mine.stars || !!mine.spice || !!mine.comment || Object.keys(mine.leads).length > 0 || Object.keys(mine.results).length > 0 || !!after.strava);

  function send(action: () => Promise<AfterState>) {
    setError(null);
    start(async () => {
      const result = await action();
      if (result.status === "error") return setError(result.message);
      close();
    });
  }

  const answer = (attended: boolean) => send(() => setAttendance(event.id, attended));

  /** Saves that they were there right away, then offers the rating. */
  function confirm() {
    setError(null);
    start(async () => {
      const result = await setAttendance(event.id, true);
      if (result.status === "error") return setError(result.message);
      setOpen(true);
    });
  }
  const confirmed = !!mine?.confirmed;
  const race = event.type === "race";

  function rate() {
    setError(null);
    setOpen(true);
  }

  const ratedLeads = mine ? leads.filter((l) => mine.leads[l.person.id]) : [];
  return (
    <>
      <Card size="sm" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={4}>
            This event is over
          </Heading>
          <Average after={after} />
        </div>

        <div className="flex flex-col gap-3 border-t border-stroke-weak pt-4">
          <p className="font-semibold text-strong">
            {confirmed
              ? mine.attended
                ? "You were there"
                : "You couldn't make it"
              : mine
                ? `An admin added you.${after.canRate ? " Were you there?" : ""}`
                : after.canRate
                  ? "Did you make it?"
                  : "Ratings are closed."}
          </p>
          {categories
            .filter((c) => mine?.results[c.id])
            .map((c) => (
              <p key={c.id} className="text-small text-weak">
                Your result{c.name && ` in ${c.name}`}:{" "}
                <span className="font-semibold text-strong">{formatResult(mine!.results[c.id])}</span>
              </p>
            ))}
          {mine?.stars && <p className="text-small text-weak">Your rating: <RatingMarks value={mine.stars} max={5} /></p>}
          {mine?.spice && <p className="text-small text-weak">How spicy it was: <RatingMarks kind="spice" value={mine.spice} max={3} /></p>}
          {mine?.comment && <p className="text-small whitespace-pre-line text-weak">&ldquo;{mine.comment}&rdquo;</p>}
          {after.strava && (
            <p className="text-small">
              <ExternalLink url={after.strava}>Your Strava activity</ExternalLink>
            </p>
          )}
          {ratedLeads.map((l) => (
            <p key={l.person.id} className="text-small text-weak">
              <StaffName staff={l.person.staff}>{l.person.name}</StaffName>, {l.role}: <RatingMarks value={mine!.leads[l.person.id].stars} max={5} />
            </p>
          ))}
          {after.canRate && (
            <>
              <div className="flex flex-wrap items-center gap-4">
                {mine?.attended === false ? (
                  <Button variant="secondary" size="sm" disabled={busy} onClick={() => answer(true)}>
                    I was there after all
                  </Button>
                ) : confirmed ? (
                  <Button variant="secondary" size="sm" onClick={rate}>
                    {race
                      ? hasRated ? "Edit result and rating" : "Add your result"
                      : hasRated ? "Edit your rating" : "Rate it"}
                  </Button>
                ) : (
                  <Button size="sm" disabled={busy} onClick={confirm}>
                    Yes, I was there
                  </Button>
                )}
                {/* A rating already says they were there. */}
                {mine?.attended !== false && !hasRated && (
                  <Button variant={confirmed ? "tertiary" : "secondary"} size="sm" disabled={busy} onClick={() => answer(false)}>
                    {confirmed ? "I couldn't make it after all" : "I couldn't make it"}
                  </Button>
                )}
              </div>
              <p className="text-tiny text-weak">
                {confirmed
                  ? `You can change this until ${formatShortDate(after.closesAt)}.`
                  : `Confirm by ${formatShortDate(after.closesAt)} for it to count toward your badges.`}
              </p>
            </>
          )}
          {error && !open && <Alert tone="error" title={error} />}
        </div>

        {after.comments.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-stroke-weak pt-4">
            <h3 className="text-tiny font-semibold text-weak">Comments, which only admins see</h3>
            <ul className="flex flex-col gap-2">
              {after.comments.map((c, i) => (
                <li key={i} className="text-small whitespace-pre-line text-strong">
                  &ldquo;{c}&rdquo;
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <PrivateNote eventId={event.id} title={event.title} note={after.note} />

      <Drawer open={open} onClose={close} title="How did it go?">
        <RatingForm event={event} after={after} leads={leads} categories={categories} busy={busy} error={error} onSend={(f) => send(() => saveFeedback(event.id, f))} onClose={close} />
      </Drawer>
    </>
  );
}

function Average({ after }: { after: After }) {
  if (after.ratings === 0) return <p className="text-small text-weak">No ratings yet.</p>;
  if (after.stars === null) return <p className="text-small text-weak">The average shows once 3 people have rated it.</p>;
  return (
    <>
      <p className="text-small text-weak">
        <RatingMarks value={after.stars} max={5} /> <span className="font-semibold text-strong">{after.stars}</span> from{" "}
        {after.ratings} {after.ratings === 1 ? "rating" : "ratings"}
      </p>
      {after.spice !== null && (
        <p className="text-small text-weak">
          How spicy it really was: <RatingMarks kind="spice" value={after.spice} max={3} />
        </p>
      )}
    </>
  );
}

function RatingForm({
  event,
  after,
  leads,
  categories,
  busy,
  error,
  onSend,
  onClose,
}: Props & { busy: boolean; error: string | null; onSend: (f: Feedback) => void; onClose: () => void }) {
  const mine = after.mine;
  const asksStrava = event.type === "race" || isRideOrRun(event.type);
  const answered = !!mine && (!!mine.stars || !!mine.comment || Object.keys(mine.leads).length > 0 || Object.keys(mine.results).length > 0 || !!after.strava);
  const others = leads.filter((l) => !l.person.isMe && !l.person.former);

  // Not a form action: React would clear the answers after an error.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const number = (name: string) => Number(form.get(name)) || null;
    const text = (name: string) => String(form.get(name) ?? "").trim();
    onSend({
      stars: number("stars"),
      spice: number("spice"),
      comment: text("comment"),
      leads: others.flatMap(({ person: { id } }) => {
        const stars = number(`stars-${id}`);
        return stars ? [{ id, stars, praise: form.getAll(`praise-${id}`).filter(isPraise), comment: text(`comment-${id}`) }] : [];
      }),
      results:
        event.type === "race"
          ? categories.flatMap(({ id }) => {
              const went = form.get(`result-${id}`);
              if (!went || went === "none") return [];
              // The top 3 are answers of their own.
              const place = went === "finished" ? number(`place-${id}`) : Number(went) || null;
              const seconds = 3600 * Number(form.get(`h-${id}`)) + 60 * Number(form.get(`m-${id}`)) + Number(form.get(`s-${id}`));
              return [{ option: id || null, finished: went !== "dnf", place, seconds: seconds || null }];
            })
          : null,
      strava: asksStrava ? text("strava") : null,
    });
  }

  const strava = asksStrava && (
    <TextInput
      label="Your Strava activity"
      name="strava"
      inputMode="url"
      autoComplete="off"
      optional
      maxLength={500}
      defaultValue={after.strava ?? ""}
      hint="Paste its link from Strava. Only you see it here."
    />
  );
  const privacy = (
    <p className="text-small text-weak">
      Your name is never shown with your rating, not even to admins. At a small event, people might still guess.
      Rating also lists you under who was there.
    </p>
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-strong">{event.title}</p>
        {event.type !== "race" && privacy}
      </div>
      {event.type === "race" && (
        <>
          {categories.map((c, i) => (
            <ResultFields
              key={c.id}
              category={c}
              result={mine?.results[c.id]}
              answered={answered}
              hint={
                // Once is enough, after the last one.
                i === categories.length - 1
                  ? "The team sees your results, but never your rating."
                  : undefined
              }
            />
          ))}
          {strava}
          <div className="border-t border-stroke-weak pt-6">{privacy}</div>
        </>
      )}
      <RatingInput legend="The event" name="stars" labels={starLabels} defaultValue={mine?.stars} />
      {isRideOrRun(event.type) && (
        <RatingInput legend="How spicy was it really?" name="spice" kind="spice" labels={spiceLabels} defaultValue={mine?.spice} />
      )}
      <TextArea
        label="Comment"
        name="comment"
        optional
        rows={3}
        maxLength={1000}
        defaultValue={mine?.comment}
        hint="Only admins see this."
      />
      {event.type !== "race" && strava}
      {others.map((l) => (
        <LeadFields key={l.person.id} cafeStop={event.cafeStop} lead={l} mine={mine?.leads[l.person.id]} />
      ))}
      {error && <Alert tone="error" title={error} />}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </Button>
        <Button variant="tertiary" onClick={onClose}>
          Close without saving
        </Button>
      </div>
    </form>
  );
}

/** The lowest place in the list. Anyone further back can leave it out. */
const LAST_PLACE = 200;

/** How a race went, in one category. The top 3 take one tap, and other places come from a list. */
function ResultFields({
  category: { id, name },
  result,
  answered,
  hint,
}: {
  category: Category;
  result?: RaceResult;
  /** They've saved this form before, so having no result means they didn't race. */
  answered: boolean;
  hint?: string;
}) {
  const [went, setWent] = useState(
    !result ? (answered ? "none" : undefined) : (!result.finished ? "dnf" : result.place && result.place <= 3 ? String(result.place) : "finished"),
  );
  const option = (value: string, label: string) => (
    <Radio name={`result-${id}`} value={value} label={label} required checked={went === value} onChange={() => setWent(value)} />
  );
  // One saved before there was a list could be lower.
  const lower = result?.place && result.place > 3 ? result.place : null;
  const places = Array.from({ length: LAST_PLACE - 3 }, (_, i) => i + 4);
  if (lower && lower > LAST_PLACE) places.push(lower);
  return (
    <div className="flex flex-col gap-4">
      <ChoiceGroup legend={name ? `Your result in ${name}` : "Your result"} missing="Please choose your result" hint={hint}>
        {option("1", "1st place")}
        {option("2", "2nd place")}
        {option("3", "3rd place")}
        {option("finished", "Finished, 4th or lower")}
        {option("dnf", "Didn't finish (DNF)")}
        {option("none", "I didn't race")}
      </ChoiceGroup>
      {went === "finished" && (
        <Select label={name ? `Place in ${name}` : "What place?"} name={`place-${id}`} optional defaultValue={lower ?? ""}>
          <option value="">Not sure</option>
          {places.map((place) => (
            <option key={place} value={place}>
              {formatResult({ finished: true, place, seconds: null })}
            </option>
          ))}
        </Select>
      )}
      {went && went !== "dnf" && went !== "none" && <TimeFields name={name} id={id} seconds={result?.seconds ?? 0} />}
    </div>
  );
}

/** A finish time, picked rather than typed. Left at zero, there's no time. */
function TimeFields({ name, id, seconds }: Category & { seconds: number }) {
  const part = (key: string, label: string, count: number, value: number) => (
    <Select label={label} name={`${key}-${id}`} optional marker={false} defaultValue={value}>
      {Array.from({ length: Math.max(count, value + 1) }, (_, n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
    </Select>
  );
  return (
    <ChoiceGroup legend={name ? `Your time in ${name}` : "Your time"} optional>
      <div className="grid grid-cols-3 gap-4">
        {part("h", "Hours", 25, Math.floor(seconds / 3600))}
        {part("m", "Minutes", 60, Math.floor(seconds / 60) % 60)}
        {part("s", "Seconds", 60, seconds % 60)}
      </div>
    </ChoiceGroup>
  );
}

/** Rating one lead or sweep. The rest opens once there are stars. */
function LeadFields({ lead: { person, role }, mine, cafeStop }: { lead: Rated; mine?: LeadRating; cafeStop: boolean }) {
  const [stars, setStars] = useState(mine?.stars ?? null);
  return (
    <div className="flex flex-col gap-6 border-t border-stroke-weak pt-6">
      <RatingInput
        legend={
          <>
            <StaffName staff={person.staff}>{person.name}</StaffName>, {role}
          </>
        }
        name={`stars-${person.id}`}
        labels={starLabels}
        defaultValue={mine?.stars}
        onChange={setStars}
      />
      {stars !== null && (
        <>
          <ChoiceGroup legend="What did they do well?" optional hint="Praise can earn them a badge, and a title that shows with their name.">
            {(Object.keys(praises) as Praise[]).filter((p) => p !== "cafe" || cafeStop).map((p) => (
              <Checkbox key={p} name={`praise-${person.id}`} value={p} label={praises[p].label} defaultChecked={mine?.praise.includes(p)} />
            ))}
          </ChoiceGroup>
          <TextArea
            label={`Feedback for ${person.name}`}
            name={`comment-${person.id}`}
            optional
            rows={3}
            maxLength={1000}
            defaultValue={mine?.comment}
            hint={`Only ${person.name} and admins see this, without your name.`}
          />
        </>
      )}
    </div>
  );
}

/** A note about an event that only its writer can read. */
function PrivateNote({ eventId, title, note }: { eventId: string; title: string; note: string | null }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = String(new FormData(e.currentTarget).get("note") ?? "");
    setError(null);
    start(async () => {
      const result: AfterState = await saveNote(eventId, text);
      if (result.status === "error") return setError(result.message);
      setOpen(false);
    });
  }

  return (
    <Card size="sm" className="flex flex-col items-start gap-3">
      <div className="flex flex-col gap-1">
        <Heading level={2} size={4}>
          Private note
        </Heading>
        <p className="text-tiny text-weak">Only you can read it, not even admins.</p>
      </div>
      {note && <p className="whitespace-pre-line text-strong">{note}</p>}
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {note ? "Edit note" : "Add a note"}
      </Button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Private note">
        <form onSubmit={submit} className="flex flex-col gap-6">
          <p className="font-semibold text-strong">{title}</p>
          <TextArea
            label="Note"
            name="note"
            optional
            rows={8}
            maxLength={5000}
            defaultValue={note ?? ""}
            hint={note ? "Only you can read it. Empty it to remove the note." : "Only you can read it."}
          />
          {error && <Alert tone="error" title={error} />}
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save note"}
            </Button>
            <Button variant="tertiary" onClick={() => setOpen(false)}>
              Close without saving
            </Button>
          </div>
        </form>
      </Drawer>
    </Card>
  );
}
