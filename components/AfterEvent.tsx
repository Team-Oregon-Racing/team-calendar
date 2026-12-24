"use client";

import { useState, useTransition, type FormEvent } from "react";
import { saveFeedback, saveNote, type AfterState, type Feedback } from "@/app/(members)/events/[id]/after-actions";
import { Alert, Button, Card, Checkbox, ChoiceGroup, Drawer, Heading, RatingInput, RatingMarks, TextArea } from "@/components/ui";
import type { AfterEvent as After, LeadRating } from "@/lib/after-event";
import type { Person } from "@/lib/event-detail";
import { isRideOrRun, type EventType } from "@/lib/event-types";
import { formatShortDate } from "@/lib/format";
import { isPraise, praises, spiceLabels, starLabels, type Praise } from "@/lib/ratings";

/** Someone to rate, and what they did. */
export type Rated = { person: Person; role: string };

type Props = { event: { id: string; title: string; type: EventType; cafeStop: boolean }; after: After; leads: Rated[] };

/** In place of "Your reply" once an event is over: how it was, your own rating and your private note. */
export function AfterEvent({ event, after, leads }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const { mine } = after;

  function send(feedback: Feedback) {
    setError(null);
    start(async () => {
      const result = await saveFeedback(event.id, feedback);
      if (result.status === "error") return setError(result.message);
      setOpen(false);
    });
  }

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
          {mine?.attended ? (
            <>
              <p className="font-semibold text-strong">You were there</p>
              {mine.stars && <p className="text-small text-weak">Your rating: <RatingMarks value={mine.stars} max={5} /></p>}
              {mine.spice && <p className="text-small text-weak">How spicy it was: <RatingMarks kind="spice" value={mine.spice} max={3} /></p>}
              {mine.comment && <p className="text-small whitespace-pre-line text-weak">&ldquo;{mine.comment}&rdquo;</p>}
              {ratedLeads.map((l) => (
                <p key={l.person.id} className="text-small text-weak">
                  {l.person.name}, {l.role}: <RatingMarks value={mine.leads[l.person.id].stars} max={5} />
                </p>
              ))}
              {after.canRate && (
                <Button variant="secondary" size="sm" className="self-start" onClick={rate}>
                  {mine.stars ? "Edit your rating" : "Rate it"}
                </Button>
              )}
            </>
          ) : mine ? (
            <>
              <p className="text-small text-weak">You said you weren&apos;t there.</p>
              {after.canRate && (
                <Button variant="tertiary" size="sm" className="self-start" onClick={rate}>
                  I was there after all
                </Button>
              )}
            </>
          ) : after.canRate ? (
            <>
              <p className="font-semibold text-strong">Were you there?</p>
              <div className="flex flex-wrap items-center gap-4">
                <Button size="sm" onClick={rate}>
                  Yes, rate it
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => send({ attended: false, stars: null, spice: null, comment: "", leads: [] })}
                >
                  I wasn&apos;t there
                </Button>
              </div>
            </>
          ) : (
            <p className="text-small text-weak">Ratings are closed.</p>
          )}
          {after.canRate && <p className="text-tiny text-weak">Ratings are open until {formatShortDate(after.closesAt)}.</p>}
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
        <RatingForm event={event} after={after} leads={leads} busy={busy} error={error} onSend={send} onClose={() => setOpen(false)} />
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
      attended: true,
      stars: number("stars"),
      spice: number("spice"),
      comment: text("comment"),
      leads: others.flatMap(({ person: { id } }) => {
        const stars = number(`stars-${id}`);
        return stars ? [{ id, stars, praise: form.getAll(`praise-${id}`).filter(isPraise), comment: text(`comment-${id}`) }] : [];
      }),
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="font-semibold text-strong">{event.title}</p>
        <p className="text-small text-weak">
          Your name is never shown with your rating, not even to admins. At a small event, people might still guess.
        </p>
      </div>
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
