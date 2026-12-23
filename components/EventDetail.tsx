import type { ReactNode } from "react";
import { MyStatusBadge } from "@/components/EventCard";
import { YourReply } from "@/components/YourReply";
import { Alert, Avatar, Badge, Card, ExternalIcon, Heading, Tag, TextLink } from "@/components/ui";
import type { EventDetail as Detail, Link, Option, PaceGroup, Person } from "@/lib/event-detail";
import { eventTypeLabels, rideTypeLabels } from "@/lib/event-types";
import {
  dayKey,
  formatDistance,
  isDistanceName,
  formatFullDate,
  formatShortDate,
  formatShortDay,
  formatSpeedRange,
  formatTimeRange,
  type Units,
} from "@/lib/format";

/** "Add to calendar" links for one event. */
export type CalendarLinks = { google: string; download: string };

/** Everything on an event's page below the site header. */
export function EventDetail({ event, calendar }: { event: Detail; calendar?: CalendarLinks }) {
  const multiDay = event.endsAt && dayKey(event.endsAt) !== dayKey(event.startsAt);
  const when = multiDay
    ? `${formatShortDate(event.startsAt)} – ${formatShortDate(event.endsAt!)}`
    : `${formatFullDate(event.startsAt)} · ${formatTimeRange(event.startsAt, event.endsAt)}`;

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <p className="text-small font-semibold text-weak">{when}</p>
        <Heading level={1}>
          {event.canceled ? <span className="text-weak line-through">{event.title}</span> : event.title}
        </Heading>
        <div className="flex flex-wrap items-center gap-2">
          {event.canceled && <Badge tone="error">Canceled</Badge>}
          {event.dateChanged && !event.canceled && <Badge tone="warning">Date changed</Badge>}
          {event.wtfnbOnly && <Badge tone="brand">WTFNB+ only</Badge>}
          <MyStatusBadge status={event.my} size="md" />
          {event.fromObra && <Badge tone="info">OBRA</Badge>}
          <Tag>{eventTypeLabels[event.type]}</Tag>
          {event.discipline && (
            <Tag>{event.subdiscipline ? `${event.discipline} · ${event.subdiscipline}` : event.discipline}</Tag>
          )}
          {event.rideType && <Tag>{rideTypeLabels[event.rideType]}</Tag>}
          {event.locationType === "virtual" && <Tag>Virtual</Tag>}
        </div>
        <p className="text-small text-weak">{countText(event)}</p>
      </header>

      {event.canceled && (
        <Alert tone="error" title="This event is canceled">
          It stays on the calendar so everyone who replied sees the change.
        </Alert>
      )}

      {event.ended ? (
        <p className="text-small text-weak">This event is over, so replies are closed.</p>
      ) : (
        // A canceled event takes no new replies, but you can still remove yours.
        (!event.canceled || event.myRsvp) && <YourReply event={rsvpPart(event)} />
      )}

      <Details event={event} calendar={event.canceled || event.ended ? undefined : calendar} />

      {event.type === "race" ? <RaceRosters event={event} /> : <RideRosters event={event} />}
    </article>
  );
}

/** Only what the reply needs, so the browser isn't sent every roster twice. */
function rsvpPart(e: Detail) {
  const { id, type, title, canceled, registrationUrl, wtfnbOnly, options, paceGroups, myRsvp, myWtfnb, myRoles, myUnits } = e;
  return { id, type, title, canceled, registrationUrl, wtfnbOnly, options, paceGroups, myRsvp, myWtfnb, myRoles, myUnits };
}

function countText({ type, counts }: Detail) {
  const parts = [
    `${counts.going} ${type === "race" ? "registered or going" : "going"}`,
    `${counts.maybe} ${type === "race" ? "maybe or considering" : "maybe"}`,
  ];
  if (counts.notGoing > 0) parts.push(`${counts.notGoing} not going`);
  return parts.join(" · ");
}

function Details({ event, calendar }: { event: Detail; calendar?: CalendarLinks }) {
  const where =
    event.locationType === "virtual" ? (
      <>
        <p>{event.virtualPlatform ?? "Online"}</p>
        {event.joinUrl && <ExternalLink url={event.joinUrl}>Join link</ExternalLink>}
      </>
    ) : event.locationName || event.address ? (
      <>
        {event.locationName && event.address && <p>{event.locationName}</p>}
        <ExternalLink url={mapLink(event)}>{event.address || event.locationName}</ExternalLink>
      </>
    ) : null;

  return (
    <Card size="sm" className="flex flex-col gap-5">
      <dl className="grid gap-4 sm:grid-cols-[8rem_1fr] sm:gap-x-6">
        {where && <DetailRow label={event.locationType === "virtual" ? "Where (online)" : "Where"}>{where}</DetailRow>}
        {event.organizer && <DetailRow label="Organizer">{event.organizer}</DetailRow>}
        {event.websiteUrl && (
          <DetailRow label="Website">
            <ExternalLink url={event.websiteUrl}>Event website</ExternalLink>
          </DetailRow>
        )}
        {event.registrationUrl && (
          <DetailRow label="Registration">
            <ExternalLink url={event.registrationUrl}>Register on the race website</ExternalLink>
          </DetailRow>
        )}
        {event.links.length > 0 && (
          <DetailRow label="Links">
            <LinkList links={event.links} />
          </DetailRow>
        )}
        {calendar && (
          <DetailRow label="Add to calendar">
            <ul className="flex flex-col gap-1">
              <li>
                <ExternalLink url={calendar.google}>Google Calendar</ExternalLink>
              </li>
              <li>
                <TextLink href={calendar.download} download className="text-small">
                  Apple Calendar, Outlook or other (.ics file)
                </TextLink>
              </li>
            </ul>
          </DetailRow>
        )}
      </dl>
      {event.description && <p className="whitespace-pre-line text-strong">{event.description}</p>}
    </Card>
  );
}

/** The admin's own map link, or a map search for the place, which phones open in their maps app. */
function mapLink({ mapUrl, locationName, address }: Detail) {
  const place = [locationName, address].filter(Boolean).join(", ");
  return mapUrl ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 sm:contents">
      <dt className="text-tiny font-semibold text-weak sm:pt-0.5">{label}</dt>
      <dd className="flex flex-col gap-1 text-strong">{children}</dd>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Rides, community and off-bike events
// ---------------------------------------------------------------------------

function RideRosters({ event }: { event: Detail }) {
  const units = event.myUnits;
  const hasPlan = event.options.length > 0 || event.paceGroups.length > 0;
  return (
    <section className="flex flex-col gap-6" aria-labelledby="whos-going">
      <Heading level={2} size={3}>
        <span id="whos-going">{event.options.length > 0 ? "Distances and who's going" : "Who's going"}</span>
      </Heading>

      {event.options.map((o) => (
        <OptionSection key={o.id} option={o} units={units}>
          {o.paceGroups.map((g) => (
            <PaceGroupCard key={g.id} group={g} units={units} />
          ))}
          {(o.noPaceGroup.length > 0 || o.paceGroups.length === 0) && (
            <Card size="sm">
              <Roster title={o.paceGroups.length > 0 ? "Pace group not chosen" : "Riders going"} people={o.noPaceGroup} />
            </Card>
          )}
        </OptionSection>
      ))}

      {event.paceGroups.length > 0 && (
        <div className="flex flex-col gap-3">
          {event.options.length > 0 && (
            <Heading level={3} size={4}>
              Pace groups
            </Heading>
          )}
          {event.paceGroups.map((g) => (
            <PaceGroupCard key={g.id} group={g} units={units} />
          ))}
        </div>
      )}

      {(event.goingOther.length > 0 || !hasPlan) && (
        <Card size="sm">
          <Roster
            title={!hasPlan ? "Going" : event.options.length > 0 ? "Distance not chosen" : "Pace group not chosen"}
            people={event.goingOther}
          />
        </Card>
      )}
      <Card size="sm">
        <Roster title="Maybe" people={event.maybe} />
      </Card>
    </section>
  );
}

function PaceGroupCard({ group, units }: { group: PaceGroup; units: Units }) {
  const speed = formatSpeedRange(group.speedMinKph, group.speedMaxKph, units);
  return (
    <Card size="sm" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <Heading level={4} size={4}>
            {group.name}
          </Heading>
          {speed && <p className="text-small font-semibold text-strong">{speed}</p>}
        </div>
        {group.description && <p className="text-small text-weak">{group.description}</p>}
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-2 text-small">
        <LeadSweep label="Lead" person={group.lead} />
        <LeadSweep label="Sweep" person={group.sweep} />
      </dl>
      <Roster title="Riders going" people={group.riders} />
    </Card>
  );
}

function LeadSweep({ label, person }: { label: string; person: Person | null }) {
  return (
    <div className="flex items-center gap-2">
      <dt className="text-weak">{label}</dt>
      <dd className="font-semibold text-strong">
        {person ? person.isMe ? `${person.name} (you)` : person.name : <Tag size="sm">Not yet assigned</Tag>}
      </dd>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Races
// ---------------------------------------------------------------------------

function RaceRosters({ event }: { event: Detail }) {
  const units = event.myUnits;
  const noCategory = event.racingNoCategory;
  const anyWithout = Object.values(noCategory).some((people) => people.length > 0);
  return (
    <>
      <section className="flex flex-col gap-6" aria-labelledby="racing">
        <Heading level={2} size={3}>
          <span id="racing">{event.options.length > 0 ? "Categories and who's racing" : "Who's racing"}</span>
        </Heading>
        {event.options.map((o) => (
          <OptionSection key={o.id} option={o} units={units}>
            <RacerRosters racers={o} />
          </OptionSection>
        ))}
        {(anyWithout || event.options.length === 0) && (
          <div className="flex flex-col gap-3">
            {event.options.length > 0 && (
              <Heading level={3} size={4}>
                Category not chosen
              </Heading>
            )}
            <RacerRosters racers={noCategory} />
          </div>
        )}
      </section>

      <section className="flex flex-col gap-6" aria-labelledby="helping">
        <Heading level={2} size={3}>
          <span id="helping">Volunteers and spectators</span>
        </Heading>
        <Card size="sm" className="grid gap-6 sm:grid-cols-2">
          <Roster title="Volunteering" people={event.volunteers} notes />
          <Roster title="Spectating" people={event.spectators} />
          {event.maybe.length > 0 && <Roster title="Maybe" people={event.maybe} />}
        </Card>
      </section>
    </>
  );
}

function RacerRosters({ racers }: { racers: Detail["racingNoCategory"] }) {
  return (
    <Card size="sm" className="grid gap-6 sm:grid-cols-2">
      <Roster title="Registered" people={racers.registered} />
      {racers.racersGoing.length > 0 && <Roster title="Going, not registered yet" people={racers.racersGoing} />}
      <Roster title="Considering" people={racers.considering} />
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

/** A distance or category: its heading, details and links, then what's under it. */
function OptionSection({ option, units, children }: { option: Option; units: Units; children: ReactNode }) {
  // A name that is only a distance ("40 mi") is shown in the member's own unit.
  const nameIsDistance = isDistanceName(option.name, option.distanceKm);
  const title = nameIsDistance ? formatDistance(option.distanceKm!, units) : option.name;
  const meta = [
    option.day && formatShortDay(option.day),
    !nameIsDistance && option.distanceKm != null && formatDistance(option.distanceKm, units),
    option.discipline,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-3 border-t border-stroke-weak pt-5">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Heading level={3} size={4}>
            {title}
          </Heading>
          {option.womensSpecific && (
            <Badge size="sm" tone="brand">
              WTFNB+
            </Badge>
          )}
        </div>
        {meta.length > 0 && <p className="text-small text-weak">{meta.join(" · ")}</p>}
        {option.links.length > 0 && <LinkList links={option.links} />}
      </div>
      {children}
    </div>
  );
}

/** A titled list of names, with a count. Volunteers can show their note. */
function Roster({ title, people, notes }: { title: string; people: (Person & { note?: string | null })[]; notes?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-tiny font-semibold text-weak">
        {title} <span className="font-normal">({people.length})</span>
      </h4>
      {people.length === 0 ? (
        <p className="text-small text-weak">No one yet</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {people.map((p) => (
            <li key={p.id} className="flex items-center gap-3">
              <Avatar name={p.name} size="sm" />
              <div className="flex flex-col">
                <span className="text-small text-strong">
                  {p.name}
                  {p.isMe && <span className="text-weak"> (you)</span>}
                </span>
                {notes && p.note && <span className="text-tiny text-weak">{p.note}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LinkList({ links }: { links: Link[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {links.map((l) => (
        <li key={l.url}>
          <ExternalLink url={l.url}>
            {l.site && !l.label.toLowerCase().includes(l.site.toLowerCase()) ? `${l.label} on ${l.site}` : l.label}
          </ExternalLink>
        </li>
      ))}
    </ul>
  );
}

/** Opens in a new tab, since it leaves the calendar; the arrow says so. */
function ExternalLink({ url, children }: { url: string; children: ReactNode }) {
  return (
    <TextLink href={url} target="_blank" rel="noopener noreferrer" className="text-small">
      {children}
      <ExternalIcon className="ml-1 inline size-4 align-[-2px]" />
      <span className="sr-only"> (opens in a new tab)</span>
    </TextLink>
  );
}
