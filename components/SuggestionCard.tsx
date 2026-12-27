import type { ReactNode } from "react";
import { Badge, Card, Heading, Tag } from "@/components/ui";
import type { Suggestion, SuggestionStatus } from "@/lib/suggestions";
import { EventTypeIcon } from "@/components/EventTypeIcon";
import { eventTypeLabels } from "@/lib/event-types";
import { formatClock, formatShortDate, formatShortDay } from "@/lib/format";

const statuses: Record<SuggestionStatus, { label: string; tone: "warning" | "success" | "neutral" }> = {
  waiting: { label: "Waiting for an admin", tone: "warning" },
  approved: { label: "Added to the calendar", tone: "success" },
  declined: { label: "Not added", tone: "neutral" },
};

/** One suggestion in a list. `children` are its links and buttons. */
export function SuggestionCard({
  suggestion: s,
  showWho = false,
  children,
}: {
  suggestion: Suggestion;
  showWho?: boolean;
  children?: ReactNode;
}) {
  const { form } = s;
  const time = form.timing === "set" && (form.startTime || form.rolloutTime);
  const status = statuses[s.status];
  return (
    <Card size="sm" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        {/* As on event cards, the status keeps the right corner and a long date wraps beside it. */}
        <div className="flex items-start justify-between gap-2">
          <p className="pt-0.5 text-tiny font-semibold text-weak">
            {form.startDate && formatShortDay(form.startDate)}
            {form.startDate && time && " · "}
            {time && <span className="whitespace-nowrap">{formatClock(time)}</span>}
          </p>
          <div className="flex shrink-0">
            <Badge size="sm" tone={status.tone}>
              {status.label}
            </Badge>
          </div>
        </div>
        <Heading level={3} size={4}>
          {form.title}
        </Heading>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Tag size="sm">
          <EventTypeIcon type={form.type} />
          {eventTypeLabels[form.type]}
        </Tag>
        {form.repeat && <Tag size="sm">Recurring</Tag>}
      </div>
      <p className="text-small text-weak">
        {showWho ? `Suggested by ${s.by} on ` : "Suggested on "}
        {formatShortDate(s.createdAt)}
      </p>
      {s.reply && (
        <p className="text-small whitespace-pre-line text-strong">
          <span className="font-semibold">{showWho ? "Your answer: " : "From the admins: "}</span>
          {s.reply}
        </p>
      )}
      {children && <div className="flex flex-wrap items-center gap-4">{children}</div>}
    </Card>
  );
}
