"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { HereLink } from "@/components/HereLink";
import { Alert, TextLink } from "@/components/ui";
import { formatShortDate } from "@/lib/format";
import { dismissAnswers, dismissCanceled, dismissLeads } from "@/lib/notice-actions";
import type { AnswerNotice, CanceledNotice, LeadNotice, Notices } from "@/lib/notices";

/** How often to look for new messages while the app is on screen. */
const EVERY_MS = 60_000;

/** The member's messages, one at a time, on every page until each is dismissed. New ones show up within a minute. */
export function NoticeList({ sent }: { sent: Notices }) {
  const path = usePathname();
  const [notices, setNotices] = useState(sent);
  // Saving something on a page, such as a reply, sends new ones.
  const [lastSent, setLastSent] = useState(sent);
  if (sent !== lastSent) {
    setLastSent(sent);
    setNotices(sent);
  }
  // Gone from the screen straight away, whatever an answer already on its way says.
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
  const justDismissed = useRef(false);
  const firstPath = useRef(path);

  useEffect(() => {
    let current = true;
    async function ask() {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/notices");
        if (!response.ok) return;
        const answer: Notices = await response.json();
        if (current) setNotices(answer);
      } catch {
        // Offline: keep what we have.
      }
    }
    if (firstPath.current !== path) ask();
    firstPath.current = "";
    const timer = setInterval(ask, EVERY_MS);
    document.addEventListener("visibilitychange", ask);
    return () => {
      current = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [path]);

  async function dismiss(ids: string[], save: (ids: string[]) => Promise<boolean>) {
    justDismissed.current = true;
    setDismissed((before) => new Set([...before, ...ids]));
    const saved = await save(ids).catch(() => false);
    // It wasn't saved, so bring it back rather than have it return later.
    if (!saved) setDismissed((before) => new Set([...before].filter((id) => !ids.includes(id))));
  }

  // One at a time: cancellations first, then leading and sweeping, then answers.
  const waiting = [
    ...notices.canceled.map((c) => ({ kind: "canceled" as const, key: `canceled ${c.eventIds[0]}`, ids: c.eventIds, save: dismissCanceled, of: c })),
    ...notices.leads.map((l) => ({ kind: "lead" as const, key: `lead ${l.ids[0]}`, ids: l.ids, save: dismissLeads, of: l })),
    ...notices.answers.map((a) => ({ kind: "answer" as const, key: `answer ${a.id}`, ids: [a.id], save: dismissAnswers, of: a })),
  ].filter((n) => !n.ids.every((id) => dismissed.has(id)));
  // One that arrives while another is being read waits its turn.
  const [reading, setReading] = useState<string>();
  const current = waiting.find((n) => n.key === reading) ?? waiting[0];
  if (current && current.key !== reading) setReading(current.key);

  // The next one takes the place of the one just dismissed, for the keyboard too.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Only right after dismissing: a message that arrives by itself leaves the cursor alone.
    if (justDismissed.current) box.current?.querySelector("button")?.focus({ preventScroll: true });
    justDismissed.current = false;
  }, [current?.key]);

  if (!current) return null;
  const onDismiss = () => dismiss(current.ids, current.save);
  return (
    <section aria-label="Messages for you" className="mx-auto w-full max-w-3xl overflow-x-clip px-4 pt-4 sm:px-8 print:hidden">
      <div key={current.key} ref={box} className={dismissed.size > 0 ? "slide-in" : undefined}>
        {current.kind === "canceled" && <Canceled canceled={current.of} onDismiss={onDismiss} />}
        {current.kind === "lead" && <Leading lead={current.of} onDismiss={onDismiss} />}
        {current.kind === "answer" && <Answered answer={current.of} onDismiss={onDismiss} />}
      </div>
    </section>
  );
}

const eventLink = (id: string, text: string) => (
  <TextLink as={HereLink} href={`/events/${id}`}>
    {text}
  </TextLink>
);

/** "Tue, Jan 5", or "12 dates from Tue, Jan 5". */
const datesOf = (count: number, startsAt: string) =>
  `${count > 1 ? `${count} dates from ` : ""}${formatShortDate(new Date(startsAt))}`;

function Canceled({ canceled, onDismiss }: { canceled: CanceledNotice; onDismiss: () => void }) {
  return (
    <Alert tone="error" canceled title={`${canceled.title} is canceled`} onDismiss={onDismiss}>
      {datesOf(canceled.eventIds.length, canceled.startsAt)}. {eventLink(canceled.eventIds[0], "See the event")}
    </Alert>
  );
}

function Leading({ lead, onDismiss }: { lead: LeadNotice; onDismiss: () => void }) {
  return (
    <Alert tone="brand" title={`You're ${lead.role === "lead" ? "leading" : "sweeping"} ${lead.title}`} onDismiss={onDismiss}>
      {datesOf(lead.ids.length, lead.startsAt)}. You&apos;ve been marked as going. Can&apos;t make it? Change your reply on {eventLink(lead.eventId, "the event's page")}.
    </Alert>
  );
}

function Answered({ answer, onDismiss }: { answer: AnswerNotice; onDismiss: () => void }) {
  return (
    <Alert
      tone={answer.approved ? "success" : "info"}
      title={answer.approved ? "Your suggestion is on the calendar" : "Your suggestion wasn't added"}
      onDismiss={onDismiss}
    >
      <TextLink as={HereLink} href={answer.eventId ? `/events/${answer.eventId}` : `/suggestions/${answer.id}`}>
        {answer.title}
      </TextLink>
      {answer.reply && <p className="whitespace-pre-line">From the admins: {answer.reply}</p>}
    </Alert>
  );
}
