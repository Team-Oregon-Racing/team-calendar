"use client";

import { useActionState, useRef, useState } from "react";
import { resetCalendarLinks, type FormState } from "@/app/(members)/profile/actions";
import { Alert, Button, ExternalLink, Heading } from "@/components/ui";
import { googleSubscribeUrl, webcalUrl } from "@/lib/ical";
import type { MyProfile } from "@/lib/me";

const idle: FormState = { status: "idle" };

/** The two private calendar-feed addresses, with copy and reset. */
export function CalendarLinks({ feeds }: { feeds: MyProfile["feeds"] }) {
  const [confirming, setConfirming] = useState(false);
  const [state, reset, resetting] = useActionState(resetCalendarLinks, idle);

  return (
    <div className="flex flex-col gap-8">
      <FeedLink title="All club events" hint="Every ride, run, race and event on the club calendar." url={feeds.all} />
      <FeedLink
        title="Only my events"
        hint="Events you've replied to, or lead or sweep."
        url={feeds.mine}
      />

      {state.status !== "idle" && (
        <Alert tone={state.status === "error" ? "error" : "success"} title={state.message} />
      )}

      {confirming ? (
        <div className="flex flex-col gap-4">
          <Alert tone="warning" title="Reset your calendar links?">
            Both links stop working straight away, in every calendar app that uses them. You&apos;ll need to add
            the new links again.
          </Alert>
          <form
            action={() => {
              setConfirming(false);
              reset();
            }}
            className="flex flex-wrap gap-3"
          >
            <Button type="submit" tone="destructive" disabled={resetting}>
              Reset links
            </Button>
            <Button variant="secondary" tone="neutral" onClick={() => setConfirming(false)}>
              Keep my links
            </Button>
          </form>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-tiny text-weak">
            Shared a link by mistake? Reset them, and anyone with the old links stops seeing your calendar.
          </p>
          <div>
            <Button variant="secondary" tone="destructive" disabled={resetting} onClick={() => setConfirming(true)}>
              {resetting ? "Resetting…" : "Reset links…"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function FeedLink({ title, hint, url }: { title: string; hint: string; url: string }) {
  const [copy, setCopy] = useState<"idle" | "copied" | "blocked">("idle");
  const text = useRef<HTMLElement>(null);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopy("copied");
      setTimeout(() => setCopy("idle"), 3000);
    } catch {
      // Some browsers block copying. Highlight the link so it can be copied by hand.
      const range = document.createRange();
      if (text.current) range.selectNodeContents(text.current);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      setCopy("blocked");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Heading level={3} size={4}>
          {title}
        </Heading>
        <p className="text-tiny text-weak">{hint}</p>
      </div>
      {/* The same names as on an event's page. These keep themselves up to date, so there's no file to save. */}
      <ul className="flex flex-col gap-1">
        <li>
          <ExternalLink url={googleSubscribeUrl(url)}>Google Calendar</ExternalLink>
        </li>
        <li>
          <ExternalLink url={webcalUrl(url)} app>
            iCal, Outlook/other
          </ExternalLink>
        </li>
      </ul>
      <p className="text-tiny text-weak">Or copy the link into another calendar app:</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <code
          ref={text}
          className="min-w-0 flex-1 rounded-sm border border-stroke-weak bg-sunken px-3 py-2 text-tiny break-all text-strong select-all"
        >
          {url}
        </code>
        <Button variant="secondary" size="sm" onClick={copyLink} aria-label={`Copy the ${title.toLowerCase()} link`}>
          {copy === "copied" ? "Copied" : "Copy"}
        </Button>
      </div>
      {copy === "blocked" && (
        <p role="status" className="text-tiny text-weak">
          This browser didn&apos;t let us copy. The link is highlighted: copy it yourself (on a phone, press and hold
          it).
        </p>
      )}
    </div>
  );
}
