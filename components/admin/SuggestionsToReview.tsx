import Link from "next/link";
import { HereLink } from "@/components/HereLink";
import { Accordion, Alert, Badge, ButtonLink, StaffName, TextLink } from "@/components/ui";
import { CheckIcon, XIcon } from "@/components/ui/icons";
import { eventTypeLabels } from "@/lib/event-types";
import { formatShortDay } from "@/lib/format";
import type { Suggestion } from "@/lib/suggestions";

/** The day, the kind of event and who suggested it. */
function About({ suggestion: { form, by, byStaff } }: { suggestion: Suggestion }) {
  return (
    <>
      {[form.startDate && formatShortDay(form.startDate), eventTypeLabels[form.type]].filter(Boolean).join(" · ")} · Suggested by{" "}
      <StaffName staff={byStaff}>{by}</StaffName>
    </>
  );
}

/** Events members suggested, waiting for an admin. `open` is for coming back from reviewing one. */
export function SuggestionsToReview({ suggestions, open }: { suggestions: Suggestion[]; open: boolean }) {
  if (suggestions.length === 0) return null;
  return (
    <Accordion title="Review suggested events" count={suggestions.length} startOpen={open}>
      <ul className="flex flex-col gap-4">
        {suggestions.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-4 border-t border-stroke-weak pt-4">
            <div className="flex min-w-0 flex-col gap-1">
              <p className="font-semibold text-strong">{s.form.title}</p>
              <p className="text-small text-weak">
                <About suggestion={s} />
              </p>
            </div>
            <ButtonLink
              as={Link}
              href={`/admin/suggestions/${s.id}`}
              variant="secondary"
              size="sm"
              className="shrink-0"
              aria-label={`Review ${s.form.title}`}
            >
              Review
            </ButtonLink>
          </li>
        ))}
      </ul>
    </Accordion>
  );
}

/** The latest answers, to look back at. */
export function DecidedSuggestions({ suggestions }: { suggestions: Suggestion[] }) {
  if (suggestions.length === 0) return null;
  return (
    <Accordion title="Past suggestions">
      <ul className="flex flex-col gap-4">
        {suggestions.map((s) => (
          <li key={s.id} className="flex flex-col gap-1 border-t border-stroke-weak pt-4">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0">
                <TextLink as={HereLink} href={s.eventId ? `/events/${s.eventId}` : `/admin/suggestions/${s.id}`} className="font-semibold">
                  {s.form.title}
                </TextLink>
              </p>
              <div className="shrink-0">
                {s.status === "approved" ? (
                  <Badge size="sm" tone="success">
                    <CheckIcon className="size-4" />
                    Added
                  </Badge>
                ) : (
                  <Badge size="sm" tone="error">
                    <XIcon className="size-4" />
                    Not added
                  </Badge>
                )}
              </div>
            </div>
            <p className="text-small text-weak">
              {s.decidedBy && (
                <>
                  {s.status === "approved" ? "Added" : "Declined"} by <StaffName staff={s.decidedByStaff}>{s.decidedBy === "You" ? "you" : s.decidedBy}</StaffName> ·{" "}
                </>
              )}
              <About suggestion={s} />
            </p>
            {s.reply && (
              <p className="text-small whitespace-pre-line text-strong">
                <StaffName staff={s.decidedByStaff}>{s.decidedBy ?? "Message"}</StaffName>: {s.reply}
              </p>
            )}
          </li>
        ))}
      </ul>
    </Accordion>
  );
}

/** What just happened to a suggestion, right after an admin answers it. */
export function SuggestionAnswered({ suggestion: s }: { suggestion: Suggestion | null }) {
  if (!s || s.status === "waiting") return null;
  return s.status === "approved" ? (
    <Alert tone="success" title={`${s.form.title} is on the calendar`}>
      <StaffName staff={s.byStaff}>{s.by}</StaffName> will see that in My events.{" "}
      {s.eventId && (
        <TextLink as={HereLink} href={`/events/${s.eventId}`}>
          See the event
        </TextLink>
      )}
    </Alert>
  ) : (
    <Alert tone="success" title={`${s.form.title} was declined`}>
      <StaffName staff={s.byStaff}>{s.by}</StaffName> will see that in My events{s.reply && ", with your message"}.
    </Alert>
  );
}
