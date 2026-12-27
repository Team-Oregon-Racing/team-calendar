"use client";

import { useState, useTransition, type FormEvent } from "react";
import { saveFeedback, saveNote, setAttendance, type AfterState, type Feedback } from "@/app/(members)/events/[id]/after-actions";
import { Alert, Button, Card, Checkbox, ChoiceGroup, Drawer, Heading, RatingInput, RatingMarks, TextArea, TextInput } from "@/components/ui";
import type { AfterEvent as After, LeadRating } from "@/lib/after-event";
import type { Person } from "@/lib/event-detail";
import { isRideOrRun, type EventType } from "@/lib/event-types";
import { formatPlace, formatShortDate } from "@/lib/format";
import { isPraise, praises, spiceLabels, starLabels, type Praise } from "@/lib/ratings";

/** Someone to rate, and what they did. */
export type Rated = { person: Person; role: string };

type Props = { event: { id: string; title: string; type: EventType; cafeStop: boolean }; after: After; leads: Rated[]; categories: Category[] };

/** A race category they can add a place for. Both are "" when there's none. */
type Category = { id: string; name: string };

/** In place of "Your reply" once an event is over: how it was, your own rating and your private note. */
export function AfterEvent({ event, after, leads, categories }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const { mine } = after;
  const hasRated = !!mine && (!!mine.stars || !!mine.spice || !!mine.comment || Object.keys(mine.leads).length > 0 || Object.keys(mine.places).length > 0);

  function send(action: () => Promise<AfterState>) {
    setError(null);
    start(async () => {
      const result = await action();
      if (result.status === "error") return setError(result.message);
      setOpen(false);
    });
  }

  const answer = (attended: boolean) => send(() => setAttendance(event.id, attended));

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
            {mine ? (mine.attended ? "You were there" : "You couldn't make it") : after.canRate ? "Did you make it?" : "Ratings are closed."}
          </p>
          {categories
            .filter((c) => mine?.places[c.id])
            .map((c) => (
              <p key={c.id} className="text-small text-weak">
                Your place{c.name && ` in ${c.name}`}: <span className="font-semibold text-strong">{formatPlace(mine!.places[c.id])}</span>
              </p>
            ))}
          {mine?.stars && <p className="text-small text-weak">Your rating: <RatingMarks value={mine.stars} max={5} /></p>}
          {mine?.spice && <p className="text-small text-weak">How spicy it was: <RatingMarks kind="spice" value={mine.spice} max={3} /></p>}
          {mine?.comment && <p className="text-small whitespace-pre-line text-weak">&ldquo;{mine.comment}&rdquo;</p>}
          {ratedLeads.map((l) => (
            <p key={l.person.id} className="text-small text-weak">
              {l.person.name}, {l.role}: <RatingMarks value={mine!.leads[l.person.id].stars} max={5} />
            </p>
          ))}
          {after.canRate && (
            <>
              <div className="flex flex-wrap items-center gap-4">
                {mine?.attended === false ? (
                  <Button variant="secondary" size="sm" disabled={busy} onClick={() => answer(true)}>
                    I was there after all
                  </Button>
                ) : (
                  <Button variant={mine ? "secondary" : "primary"} size="sm" onClick={rate}>
                    {!mine ? "Yes, rate it" : hasRated ? "Edit your rating" : "Rate it"}
                  </Button>
                )}
                {/* A rating already says they were there. */}
                {mine?.attended !== false && !hasRated && (
                  <Button variant={mine ? "tertiary" : "secondary"} size="sm" disabled={busy} onClick={() => answer(false)}>
                    {mine ? "I couldn't make it after all" : "I couldn't make it"}
                  </Button>
                )}
              </div>
              <p className="text-tiny text-weak">You can change this until {formatShortDate(after.closesAt)}.</p>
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

      <Drawer open={open} onClose={() => setOpen(false)} title="How was it?">
        <RatingForm event={event} after={after} leads={leads} categories={categories} busy={busy} error={error} onSend={(f) => send(() => saveFeedback(event.id, f))} onClose={() => setOpen(false)} />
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
      places:
        event.type === "race"
          ? categories.flatMap(({ id }) => {
              const place = number(`place-${id}`);
              return place ? [{ option: id || null, place }] : [];
            })
          : null,
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-strong">{event.title}</p>
        <p className="text-small text-weak">
          Your name is never shown with your rating, not even to admins. At a small event, people might still guess.
          Rating also lists you under who was there.
        </p>
      </div>
      {event.type === "race" && (
        <ChoiceGroup legend="Your result" optional hint="The team sees how many places and podiums you've had, but not which races.">
          {categories.map((c) => (
            <PlaceFields key={c.id} category={c} place={mine?.places[c.id]} />
          ))}
        </ChoiceGroup>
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

/** Whether they placed in a category. The number opens once they say so. */
function PlaceFields({ category: { id, name }, place }: { category: Category; place?: number }) {
  const [placed, setPlaced] = useState(place !== undefined);
  return (
    <div className="flex flex-col gap-3">
      <Checkbox label={name ? `I placed in ${name}` : "I placed"} checked={placed} onChange={(e) => setPlaced(e.target.checked)} />
      {placed && (
        <TextInput
          label={name ? `Place in ${name}` : "What place?"}
          name={`place-${id}`}
          type="number"
          inputMode="numeric"
          min={1}
          max={999}
          step={1}
          defaultValue={place}
          missing="Add your place, or untick “I placed”."
          hint="1 for 1st, 2 for 2nd and so on."
        />
      )}
    </div>
  );
}

/** Rating one lead or sweep. The rest opens once there are stars. */
function LeadFields({ lead: { person, role }, mine, cafeStop }: { lead: Rated; mine?: LeadRating; cafeStop: boolean }) {
  const [stars, setStars] = useState(mine?.stars ?? null);
  return (
    <div className="flex flex-col gap-6 border-t border-stroke-weak pt-6">
      <RatingInput
        legend={`${person.name}, ${role}`}
        name={`stars-${person.id}`}
        labels={starLabels}
        defaultValue={mine?.stars}
        onChange={setStars}
      />
      {stars !== null && (
        <>
          <ChoiceGroup legend="What did they do well?" optional hint="Praise can earn them a title that shows with their name.">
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
          Your private note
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
      <Drawer open={open} onClose={() => setOpen(false)} title="Your private note">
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
