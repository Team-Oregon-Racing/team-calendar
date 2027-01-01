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

/** The member's messages, on every page until each is dismissed. New ones show up within a minute. */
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
    setDismissed((before) => new Set([...before, ...ids]));
    const saved = await save(ids).catch(() => false);
    // It wasn't saved, so bring it back rather than have it return later.
    if (!saved) setDismissed((before) => new Set([...before].filter((id) => !ids.includes(id))));
  }

  const canceled = notices.canceled.filter((c) => !c.eventIds.every((id) => dismissed.has(id)));
  const leads = notices.leads.filter((l) => !l.ids.every((id) => dismissed.has(id)));
  const answers = notices.answers.filter((a) => !dismissed.has(a.id));
  if (canceled.length + leads.length + answers.length === 0) return null;
  return (
    <section aria-label="Messages for you" className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 pt-4 sm:px-8 print:hidden">
      {canceled.length > 0 && (
        <Canceled canceled={canceled} onDismiss={() => dismiss(canceled.flatMap((c) => c.eventIds), dismissCanceled)} />
      )}
      {leads.length > 0 && <Leads leads={leads} onDismiss={() => dismiss(leads.flatMap((l) => l.ids), dismissLeads)} />}
      {answers.length > 0 && <Answers answers={answers} onDismiss={() => dismiss(answers.map((a) => a.id), dismissAnswers)} />}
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

function Canceled({ canceled, onDismiss }: { canceled: CanceledNotice[]; onDismiss: () => void }) {
  const [only] = canceled;
  if (canceled.length === 1) {
    return (
      <Alert tone="error" title={`${only.title} is canceled`} onDismiss={onDismiss}>
        {datesOf(only.eventIds.length, only.startsAt)}. {eventLink(only.eventIds[0], "See the event")}
      </Alert>
    );
  }
  return (
    <Alert tone="error" title="Some of your events are canceled" onDismiss={onDismiss}>
      <ul className="flex flex-col gap-1">
        {canceled.map((c) => (
          <li key={c.eventIds[0]}>
            {eventLink(c.eventIds[0], c.title)} · {datesOf(c.eventIds.length, c.startsAt)}
          </li>
        ))}
      </ul>
    </Alert>
  );
}

function Leads({ leads, onDismiss }: { leads: LeadNotice[]; onDismiss: () => void }) {
  const [only] = leads;
  if (leads.length === 1) {
    return (
      <Alert tone="brand" title={`You're ${only.role === "lead" ? "leading" : "sweeping"} ${only.title}`} onDismiss={onDismiss}>
        {datesOf(only.ids.length, only.startsAt)}. We&apos;ve marked you as going. Can&apos;t make it? Change your reply on {eventLink(only.eventId, "the event's page")}.
      </Alert>
    );
  }
  return (
    <Alert tone="brand" title="You've been chosen to lead or sweep" onDismiss={onDismiss}>
      <ul className="flex flex-col gap-1">
        {leads.map((l) => (
          <li key={l.ids[0]}>
            {l.role === "lead" ? "Lead" : "Sweep"} {eventLink(l.eventId, l.title)} · {datesOf(l.ids.length, l.startsAt)}
          </li>
        ))}
      </ul>
      <p className="pt-1">We&apos;ve marked you as going. Can&apos;t make one? Change your reply on its page.</p>
    </Alert>
  );
}

function Answers({ answers, onDismiss }: { answers: AnswerNotice[]; onDismiss: () => void }) {
  const [only] = answers;
  const title = (a: AnswerNotice) => (
    <TextLink as={HereLink} href={a.eventId ? `/events/${a.eventId}` : `/suggestions/${a.id}`}>
      {a.title}
    </TextLink>
  );
  if (answers.length === 1) {
    return (
      <Alert
        tone={only.approved ? "success" : "info"}
        title={only.approved ? "Your suggestion is on the calendar" : "Your suggestion wasn't added"}
        onDismiss={onDismiss}
      >
        {title(only)}
        {only.reply && <p className="whitespace-pre-line">From the admins: {only.reply}</p>}
      </Alert>
    );
  }
  return (
    <Alert tone="info" title="Your suggestions were answered" onDismiss={onDismiss}>
      <ul className="flex flex-col gap-1">
        {answers.map((a) => (
          <li key={a.id}>
            {title(a)} · {a.approved ? "On the calendar" : "Not added"}
            {a.reply && <span className="whitespace-pre-line">: {a.reply}</span>}
          </li>
        ))}
      </ul>
    </Alert>
  );
}
