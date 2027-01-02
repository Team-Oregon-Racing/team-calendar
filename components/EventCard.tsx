import Link from "next/link";
import { ChangeIcon } from "@/components/ChangeIcon";
import { DidYouMakeIt } from "@/components/DidYouMakeIt";
import { EventMeta } from "@/components/EventMeta";
import { EventTags } from "@/components/EventTags";
import { HighlightIcon } from "@/components/HighlightIcon";
import { MyStatusBadge } from "@/components/MyStatusBadge";
import { TeamOnly } from "@/components/TeamOnly";
import { Badge, ButtonLink, CanceledIcon, Card, Heading, NoteLockIcon, RatingMarks, TextLink } from "@/components/ui";
import { canceledLabels, changesOf, highlightLabels, type EventSummary, type PastInfo } from "@/lib/event-types";
import { eventIn, withFrom } from "@/lib/back";
import { dayKey, formatShortDate, formatTimeRange, wereGoing } from "@/lib/format";

/**
 * One event in a list. The whole card links to the event page, unless it has buttons. `from` says
 * where the member is, so the event page can offer the way back: "me", or a
 * calendar day such as "2027-03-13" ("me-2027-03-13" on My events), or a
 * search such as "search:coffee" ("calendar-search:coffee" on the calendar),
 * or the address of the page, such as the team camp whose schedule this is
 * in (see readFrom in lib/back). One that's over asks whether the member was
 * there, then has a button for their report.
 */
export function EventCard(props: CardProps) {
  const { event, from } = props;
  const href = withFrom(`/events/${event.id}`, from);
  // With buttons on it, the card itself isn't a link: only its title is.
  if (wantsReport(event.past)) return <EventCardFace {...props} href={href} />;
  return (
    <Link href={href} className="block rounded-lg">
      <EventCardFace {...props} interactive />
    </Link>
  );
}

type CardProps = { event: EventSummary; from?: string };

/** What an event's card looks like, without the link. The highlights page shows sample ones. */
export function EventCardFace({ event, from, interactive, href }: CardProps & { interactive?: boolean; /** Makes the title a link. */ href?: string }) {
  const { past } = event;
  const title = event.canceled ? <span className="text-weak line-through">{event.title}</span> : event.title;
  const report = wantsReport(past);
  const reportHref = withFrom(`/events/${event.id}?report=1`, from);
  const multiDay = event.endsAt && dayKey(event.endsAt) !== dayKey(event.startsAt);
  const when = multiDay
    ? `${formatShortDate(event.startsAt)} – ${formatShortDate(event.endsAt!)}`
    : formatTimeRange(event.startsAt, event.endsAt, event.timesTbd);
  const where =
    event.locationType === "virtual"
      ? null
      : event.rideArea && event.locationName
        ? `${event.rideArea} · Meet at ${event.locationName}`
        : (event.rideArea ?? event.locationName);

  return (
    <Card size="sm" interactive={interactive} strip={stripFor(event)} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        {/* The member's own status keeps the right corner; a long date wraps beside it. */}
        <div className="flex items-start justify-between gap-2">
          <p className="pt-0.5 text-tiny font-semibold text-weak">{when}</p>
          <div className="flex shrink-0 items-center gap-2">
            {event.hidden && event.hidden !== "wsba" && <Badge size="sm">Hidden</Badge>}
            {event.isNew && (
              <Badge size="sm" tone="brand">
                New
              </Badge>
            )}
            {past ? <PastBadge event={event} past={past} /> : !event.ended && <MyStatusBadge status={event.my} />}
          </div>
        </div>
        <Heading level={3} size={4}>
          {href ? (
            <TextLink as={Link} href={href}>
              {title}
            </TextLink>
          ) : (
            title
          )}
        </Heading>
        {where && <p className="text-tiny text-weak">{where}</p>}
        <EventMeta event={event} />
      </div>

      <EventTags
        event={event}
        discipline={event.discipline?.name}
        subdiscipline={event.subdiscipline}
        // Goes without saying on the camp's own schedule.
        inCamp={!!event.camp && event.camp.id !== eventIn(from)}
        size="sm"
      />

      {/* The badge already says they couldn't make it. */}
      {(report ? past?.hasNote : past?.attended !== false || past.hasNote) && (
        <p className="text-tiny text-weak empty:hidden">
          {past ? (
            <PastText past={past} />
          ) : (
            <>
              {countText(event)}
              <TeamOnly audience={event.audience} alone={!countText(event)} />
            </>
          )}
        </p>
      )}
      {report && !past!.confirmed && (
        <DidYouMakeIt
          eventId={event.id}
          title={event.title}
          reportHref={reportHref}
          added={past!.attended === true}
          closesAt={past!.closesAt}
        />
      )}
      {report && past!.confirmed && (
        <div>
          <ButtonLink
            as={Link}
            href={reportHref}
            size="sm"
            aria-label={`Add your report for ${event.title}`}
          >
            Add your report
          </ButtonLink>
        </div>
      )}
    </Card>
  );
}

/** Whether they can still say how it went, and haven't. */
function wantsReport(past: PastInfo | null) {
  return !!past && past.canRate && past.attended !== false && !past.stars && !past.result;
}

/** "Needs a lead", or "Needs a lead · Steady" when another group has one. Several aren't named. */
function needsLeadText({ leadlessGroups }: EventSummary) {
  if (leadlessGroups.length === 0) return highlightLabels.needs_lead;
  const which = leadlessGroups.length > 1 ? "2 or more pace groups" : leadlessGroups[0];
  return `${highlightLabels.needs_lead} · ${which}`;
}

const highlightTones = { featured: "brand", needs_lead: "info", popular: "success" } as const;

/** A canceled, rescheduled or highlighted event says so across the top of its card. News comes before highlights. */
function stripFor(event: EventSummary) {
  if (event.canceled) {
    return { tone: "error" as const, content: <><CanceledIcon className="size-4 shrink-0" /> {event.canceledPart ? canceledLabels[event.canceledPart] : "Canceled"}</> };
  }
  const changes = changesOf(event);
  if (changes.length > 0) {
    return {
      tone: "warning" as const,
      content: (
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {changes.map(({ kind, text }) => (
            <span key={kind} className="flex items-center gap-2">
              <ChangeIcon kind={kind} /> {text}
            </span>
          ))}
        </span>
      ),
    };
  }
  if (event.highlights.length === 0) return undefined;
  return {
    // The color of the most important one, when there are several.
    tone: highlightTones[event.highlights[0]],
    content: (
      <span className="flex flex-wrap items-center gap-x-4">
        {event.highlights.map((h) => (
          <span key={h} className="flex items-center gap-2">
            <HighlightIcon kind={h} /> {h === "needs_lead" ? needsLeadText(event) : highlightLabels[h]}
          </span>
        ))}
      </span>
    ),
  };
}

function PastBadge({ event, past }: { event: EventSummary; past: PastInfo }) {
  if (past.attended === false) return <Badge size="sm">Couldn&apos;t make it</Badge>;
  if (event.my?.kind === "lead") return <Badge size="sm" tone="success">You led</Badge>;
  if (event.my?.kind === "sweep") return <Badge size="sm" tone="success">You swept</Badge>;
  return past.attended ? <Badge size="sm" tone="success">You were there</Badge> : null;
}

function PastText({ past }: { past: PastInfo }) {
  if (!past.hasNote) return <HowItWas past={past} />;
  // The dot sits in the space before the note. When the note wraps to its own line,
  // that space falls outside the box and is cut off, so no dot is left hanging.
  return (
    <span className="block overflow-x-clip">
      <span className="-ml-4 flex flex-wrap items-baseline gap-y-1">
        <span className="pl-4 empty:hidden">
          <HowItWas past={past} />
        </span>
        <span className="relative pl-4 whitespace-nowrap">
          <span className="absolute left-0 w-4 text-center">·</span>
          <NoteLockIcon className="inline size-5 align-middle" /> Private note
        </span>
      </span>
    </span>
  );
}

function HowItWas({ past }: { past: PastInfo }) {
  if (past.stars || past.result) {
    return (
      <>
        {past.result && (
          <>
            Your result: <strong className="font-semibold text-strong">{past.result}</strong>
          </>
        )}
        {past.result && past.stars && " · "}
        {past.stars && (
          <>
            Your rating: <RatingMarks value={past.stars} max={5} />
          </>
        )}
      </>
    );
  }
  return past.hasNote ? null : "Not rated";
}

function countText({ counts, ended, canceled }: EventSummary) {
  if (canceled) return wereGoing(counts);
  if (ended) return `${counts.going} said they were going`;
  if (counts.going === 0 && counts.maybe === 0) return "No one has replied yet";
  const going = `${counts.going} going`;
  return counts.maybe > 0 ? `${going} · ${counts.maybe} maybe` : going;
}
