import type { ReactNode } from "react";
import { AfterEvent, type Rated } from "@/components/AfterEvent";
import { CampEvents } from "@/components/CampSchedule";
import { EventMeta } from "@/components/EventMeta";
import { EventTags } from "@/components/EventTags";
import { HereLink, KeepFromLink } from "@/components/HereLink";
import { HiddenNotice, HideEvent } from "@/components/HideEvent";
import { LeadSweepPlate, MemberLink } from "@/components/MemberLink";
import { ShareEvent } from "@/components/ShareEvent";
import { TeamOnly } from "@/components/TeamOnly";
import { Volunteer } from "@/components/Volunteer";
import { FillSpot, type ManageLeads } from "@/components/admin/LeadsDrawer";
import { YourReply } from "@/components/YourReply";
import {
  CalendarIcon,
  ClipboardIcon,
  CoffeeIcon,
  GlobeIcon,
  InfoIcon,
  LinkIcon,
  PencilIcon,
  PinIcon,
  RepeatIcon,
  RouteIcon,
  ScreenIcon,
  type IconProps,
} from "@/components/ui/icons";
import { Alert, Avatar, Badge, Card, DownloadLink, ExternalLink, Heading, PartnerLogo, RolePlate, Tag, TextLink } from "@/components/ui";
import type { AfterEvent as After } from "@/lib/after-event";
import type { EventDetail as Detail, Link, Option, PaceGroup, Person } from "@/lib/event-detail";
import { changesOf, vibeLabels, type EventSummary } from "@/lib/event-types";
import {
  dayKey,
  formatCampDays,
  formatMeeting,
  distanceName,
  formatDistance,
  isDistanceName,
  formatFullDate,
  formatShortDate,
  formatShortDay,
  formatGroupSpeed,
  formatTimeRange,
  type Units,
  wereGoing,
} from "@/lib/format";
import { titleFor } from "@/lib/ratings";

/** "Send to a different calendar" links for one event. */
export type CalendarLinks = { google: string; download: string };

/** What's on a team camp's schedule. */
export type Schedule = { events: EventSummary[]; todayKey: string };

/** Everything on an event's page below the site header. */
export function EventDetail({
  event,
  calendar,
  schedule,
  after,
  manage,
  preview = false,
}: {
  event: Detail;
  calendar?: CalendarLinks;
  schedule?: Schedule;
  /** Once it's over: ratings and the member's private note. */
  after?: After;
  /** For admins: fills empty lead and sweep spots. */
  manage?: ManageLeads;
  /** Not on the calendar yet: only what the event is, with nothing to reply to. */
  preview?: boolean;
}) {
  const multiDay = event.endsAt && dayKey(event.endsAt) !== dayKey(event.startsAt);
  const when = multiDay
    ? `${formatShortDate(event.startsAt)} – ${formatShortDate(event.endsAt!)}`
    : `${formatFullDate(event.startsAt)} · ${formatTimeRange(event.startsAt, event.endsAt, event.timesTbd)}`;

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <p className="flex items-start gap-2 text-small font-semibold text-weak">
          <CalendarIcon className="mt-1 size-4 shrink-0" />
          {when}
        </p>
        {/* A preview sits under its page's own title. */}
        <div className="flex items-start justify-between gap-2">
          <Heading level={preview ? 2 : 1} size={preview ? 2 : 1}>
            {event.canceled ? <span className="text-weak line-through">{event.title}</span> : event.title}
          </Heading>
          {!preview && <ShareEvent id={event.id} title={event.title} />}
        </div>
        <EventTags
          event={event}
          discipline={event.discipline}
          subdiscipline={event.subdiscipline}
          inCamp={!!event.camp}
          status={event.ended ? null : event.my}
          size="md"
        />
        <EventMeta event={event} size="md" />
        {(event.audience === "team" || (!preview && countText(event))) && (
          <p className="text-small text-weak">
            {!preview && countText(event)}
            <TeamOnly audience={event.audience} alone={preview || !countText(event)} />
          </p>
        )}
      </header>

      {event.hidden && !event.ended && <HiddenNotice id={event.id} how={event.hidden} camp={event.camp} />}

      {event.canceled && (
        <CanceledNotice event={event} />
      )}

      {!event.canceled && !event.ended && <ChangedNotice event={event} when={when} />}

      {preview ? null : event.ended ? (
        after ? (
          <AfterEvent event={{ id: event.id, title: event.title, type: event.type, cafeStop: event.cafeStop }} after={after} leads={ledBy(event)} categories={categoriesFor(event, after)} />
        ) : (
          <p className="text-small text-weak">This event is over, so replies are closed.</p>
        )
      ) : (
        // A canceled event takes no new replies, but you can still remove yours.
        (!event.canceled || event.myRsvp) && <YourReply event={rsvpPart(event)} />
      )}

      {/* As close as two event cards on the same date. */}
      <div className="flex flex-col gap-3">
        <Details event={event} />
        <Plan event={event} manage={manage} />
        {calendar && !event.canceled && !event.ended && <OtherCalendars {...calendar} />}
      </div>

      {event.type === "camp" && schedule && <CampSchedule schedule={schedule} />}

      {preview ? null : event.type === "race" ? (
        <RaceRosters event={event} />
      ) : event.type === "camp" ? (
        <CampRosters event={event} />
      ) : (
        <RideRosters event={event} />
      )}

      {!preview && canHide(event) && <HideEvent id={event.id} repeats={!!event.series} camp={event.type === "camp"} />}
    </article>
  );
}

/** Anything coming up can be hidden, unless they said yes to it or lead it. */
function canHide({ ended, hidden, my }: Detail) {
  return !ended && !hidden && (my === null || (my.kind === "rsvp" && my.response === "not_going"));
}

/** The race categories to ask a result for: the ones they raced, or one result with no category. */
function categoriesFor({ options, myRsvp }: Detail, { mine }: After) {
  const theirs = options.filter((o) => myRsvp?.categoryIds.includes(o.id) || mine?.results[o.id]);
  const named = theirs.map((o) => ({ id: o.id, name: o.name }));
  return named.length === 0 || mine?.results[""] ? [...named, { id: "", name: "" }] : named;
}

/** Its leads and sweeps who made it, each once, for rating them. */
function ledBy(event: Detail): Rated[] {
  const groups = [...event.options.flatMap((o) => o.paceGroups), ...event.paceGroups, ...(event.wholeRide ? [event.wholeRide] : [])];
  const found = new Map<string, Rated>();
  for (const role of ["lead", "sweep"] as const) {
    for (const g of groups) {
      const person = g[role];
      if (person && !found.has(person.id) && !event.absent.includes(person.id)) found.set(person.id, { person, role });
    }
  }
  return [...found.values()];
}

/** Only what the reply needs, so the browser isn't sent every roster twice. */
function rsvpPart(e: Detail) {
  const { id, type, title, canceled, wtfnbOnly, options, paceGroups, myRsvp, myWtfnb, myRoles, myUnits, campDays, overlaps, seriesDates, startsAt } = e;
  // OBRA often gives only a website, and that's where people sign up.
  const raceUrl = e.registrationUrl ?? e.websiteUrl;
  return {
    id,
    type,
    title,
    canceled,
    raceUrl,
    wtfnbOnly,
    options,
    paceGroups,
    myRsvp,
    myWtfnb,
    myRoles,
    myUnits,
    campDays,
    overlaps,
    seriesDates,
    startsAt,
  };
}

function countText({ type, counts, ended, canceled, cameToo }: Detail) {
  if (canceled) return wereGoing(counts);
  if (ended) {
    const said = `${counts.going} said they were ${type === "race" ? "registered or " : ""}going`;
    return [
      said,
      counts.absent > 0 && `${counts.absent} couldn't make it`,
      cameToo.length > 0 && `${cameToo.length} more came`,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const parts = [
    `${counts.going} ${type === "race" ? "registered or going" : "going"}`,
    `${counts.maybe} ${type === "race" ? "maybe or considering" : "maybe"}`,
  ];
  if (counts.notGoing > 0) parts.push(`${counts.notGoing} not going`);
  return parts.join(" · ");
}

function Details({ event }: { event: Detail }) {
  const where =
    event.locationType === "virtual" ? (
      <>
        <p>{event.virtualPlatform ?? "Virtual"}</p>
        {event.joinUrl && <ExternalLink url={event.joinUrl}>{event.virtualPlatform ? `Join on ${event.virtualPlatform}` : "Join link"}</ExternalLink>}
      </>
    ) : event.locationName || event.address || event.mapUrl ? (
      <>
        <Place name={event.locationName} address={event.address} url={event.mapUrl} />
      </>
    ) : null;

  // A ride with a roll-out time, its own area or another end spot says where to meet, not just where.
  const meets = event.rolloutTime || event.rideArea || event.endName || event.endAddress;
  const whereLabel = event.locationType === "virtual" ? "Where (virtual)" : meets ? "Meet and roll out" : "Where";

  return (
    <Card size="sm" className="flex flex-col gap-4">
      <Heading level={2} size={4}>
        Details
      </Heading>
      <dl className="flex flex-col gap-5">
        {event.camp && (
          <DetailRow label="Part of" icon={CalendarIcon}>
            <p>
              <TextLink as={HereLink} href={`/events/${event.camp.id}`}>
                {event.camp.title}
              </TextLink>
            </p>
          </DetailRow>
        )}
        {event.rideArea && <DetailRow label="Route" icon={RouteIcon}>{event.rideArea}</DetailRow>}
        {(where || event.rolloutTime) && (
          <DetailRow label={whereLabel} icon={event.locationType === "virtual" ? ScreenIcon : PinIcon}>
            {event.rolloutTime && (
              <p className="font-semibold">
                {formatMeeting(event.startsAt, event.rolloutTime)}
              </p>
            )}
            {where}
          </DetailRow>
        )}
        {event.cafeStop && (
          <DetailRow label="Café stop" icon={CoffeeIcon}>
            {event.cafeName ? <Place name={event.cafeName} address={event.cafeAddress} url={null} /> : <p>TBD</p>}
          </DetailRow>
        )}
        {(event.endName || event.endAddress) && (
          <DetailRow label="Ends at" icon={PinIcon}>
            <Place name={event.endName} address={event.endAddress} url={null} />
          </DetailRow>
        )}
        {event.series && (
          <DetailRow label="Repeats" icon={RepeatIcon}>
            <p>{event.series.summary}</p>
            {event.series.next.length > 0 && (
              <ul className="flex flex-wrap gap-x-4 gap-y-1">
                {event.series.next.map((d) => (
                  <li key={d.id}>
                    <TextLink as={KeepFromLink} href={`/events/${d.id}`} className="text-small">
                      {formatShortDate(d.startsAt)}
                    </TextLink>
                  </li>
                ))}
              </ul>
            )}
          </DetailRow>
        )}
        {event.organizer && (
          <DetailRow label="Organizer" icon={ClipboardIcon}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {event.organizerLogo && <PartnerLogo {...event.organizerLogo} />}
              <p>{event.organizer}</p>
            </div>
            {event.clubUrl && <ExternalLink url={event.clubUrl} logo="ridewithgps">Club page on Ride with GPS</ExternalLink>}
          </DetailRow>
        )}
        {event.websiteUrl && (
          <DetailRow label="Website" icon={GlobeIcon}>
            <ExternalLink url={event.websiteUrl}>Event website</ExternalLink>
          </DetailRow>
        )}
        {event.registrationUrl && (
          <DetailRow label="Registration" icon={PencilIcon}>
            <ExternalLink url={event.registrationUrl}>Register on the race website</ExternalLink>
          </DetailRow>
        )}
        {event.links.length > 0 && (
          <DetailRow label="Links" icon={LinkIcon}>
            <LinkList links={event.links} />
          </DetailRow>
        )}
        {event.description && (
          <DetailRow label="About" icon={InfoIcon}>
            <p className="whitespace-pre-line">{event.description}</p>
          </DetailRow>
        )}
      </dl>
    </Card>
  );
}

/** Links for putting the event in the member's own calendar. */
function OtherCalendars({ google, download }: CalendarLinks) {
  return (
    <Card size="sm" className="flex flex-col gap-1">
      {/* A label like the ones in the details, since this is a small extra. */}
      <h2 className="text-tiny font-semibold text-weak">Send to a different calendar</h2>
      <ul className="flex flex-col gap-1">
        <li>
          <ExternalLink url={google}>Google Calendar</ExternalLink>
        </li>
        <li>
          <DownloadLink url={download}>iCal, Outlook/other (.ics file)</DownloadLink>
        </li>
      </ul>
    </Card>
  );
}

/** What's on offer, in a card of its own: distances or categories, and pace groups with their lead and sweep. */
function Plan({ event, manage }: { event: Detail; manage?: ManageLeads }) {
  const units = event.myUnits;
  const many = event.options.length > 1;
  const distances = many ? "Distances" : "Distance";
  const withGroups = event.options.some((o) => o.paceGroups.some((g) => g.name || g.speedMinKph || g.speedMaxKph));
  const label = event.type === "race" ? (many ? "Categories" : "Category") : withGroups ? `${distances} / Pace` : distances;
  // A canceled event leaves out spots no one had, and groups with nothing else to say.
  const filled = (g: { lead: Person | null; sweep: Person | null } | null) => !event.canceled || Boolean(g?.lead || g?.sweep);
  const worthShowing = (g: PaceGroup) => filled(g) || Boolean(g.name || g.description || g.speedMinKph || g.speedMaxKph);
  const wholeRide = event.hasLeads && filled(event.wholeRide) ? event.wholeRide : null;
  const paceGroups = event.paceGroups.filter(worthShowing);
  if (event.options.length === 0 && paceGroups.length === 0 && !wholeRide) return null;
  return (
    <Card size="sm" className="flex flex-col gap-6">
      {event.options.length > 0 && (
        <PlanSection label={label}>
          {/* Their names are nearly as big as the card's title, so they need room of their own. */}
          <ul className="flex flex-col gap-6 pt-2">
            {event.options.map((o) => {
              const groups = o.paceGroups.filter(worthShowing);
              return (
                <li key={o.id} className="flex flex-col gap-3">
                  <OptionInfo option={o} units={units} />
                  {groups.length > 0 && <PaceGroupList groups={groups} event={event} manage={manage} />}
                </li>
              );
            })}
          </ul>
        </PlanSection>
      )}
      {paceGroups.length > 0 && (
        <PlanSection label={paceGroups.some((g) => g.name) ? "Pace groups" : paceGroups.some((g) => g.speedMinKph || g.speedMaxKph) ? "Pace" : "Lead and sweep"}>
          <PaceGroupList groups={paceGroups} event={event} manage={manage} />
        </PlanSection>
      )}
      {wholeRide && (
        <PlanSection label="Lead and sweep">
          <LeadAndSweep of={{ ...wholeRide, name: null }} event={event} manage={manage} />
        </PlanSection>
      )}
    </Card>
  );
}

/** One part of the plan, under a card heading like "Your reply". */
function PlanSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <Heading level={2} size={4}>
        {label}
      </Heading>
      {children}
    </section>
  );
}

/** What's different about an event that changed lately: one message, however many things changed. */
function ChangedNotice({ event, when }: { event: Detail; when: string }) {
  const changes = changesOf(event);
  if (changes.length === 0) return null;
  const place =
    event.locationType === "virtual"
      ? event.virtualPlatform ? `virtual, on ${event.virtualPlatform}` : "virtual"
      : `at ${[event.locationName, event.address].filter(Boolean).join(", ")}`;
  const now = {
    date: `It's now ${when}.`,
    place: `It's now ${place}.`,
    route: "Check the new route before you go.",
  };
  if (changes.length === 1) {
    return <Alert tone="warning" title={changes[0].text}>{now[changes[0].kind]}</Alert>;
  }
  return (
    <Alert tone="warning" title="This event has changed">
      <ul className="flex flex-col gap-2 pt-1">
        {changes.map(({ kind, text }) => (
          <li key={kind}>
            <span className="font-semibold">{text}.</span> {now[kind]}
          </li>
        ))}
      </ul>
    </Alert>
  );
}

/** One distance or category: its title, length, day and route links. */
function OptionInfo({ option, units }: { option: Option; units: Units }) {
  const meta = [
    option.day && formatShortDay(option.day),
    !isDistanceName(option.name, option.distanceKm) &&
      option.distanceKm != null &&
      formatDistance(option.distanceKm, units),
    option.discipline,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <Heading level={3} size={5}>
          {optionTitle(option, units)}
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
  );
}

/** Each pace group in a light box of its own, so they're easy to tell apart. */
function PaceGroupList({ groups, event, manage }: { groups: PaceGroup[]; event: Detail; manage?: ManageLeads }) {
  return (
    <ul className="flex flex-col gap-2">
      {groups.map((g) => {
        const speed = formatGroupSpeed(g, event.myUnits, event.type === "run");
        return (
          <li key={g.id} className="flex flex-col gap-1 rounded-md bg-fill-weaker p-3">
            {/* The only pace group under a distance has no name. */}
            {(g.name || speed) && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <p>
                  <span className="font-semibold">{g.name ?? speed}</span>
                  {g.name && speed && <span className="text-small text-weak"> · {speed}</span>}
                </p>
                {g.vibe && <Tag size="sm">{vibeLabels[g.vibe]}</Tag>}
              </div>
            )}
            {g.description && <p className="text-small text-weak">{g.description}</p>}
            {/* Other clubs pick their own. */}
            {event.hasLeads && <LeadAndSweep of={g} event={event} manage={manage} />}
          </li>
        );
      })}
    </ul>
  );
}

/** A name that is only a distance ("40 mi") is shown in the member's own unit. */
function optionTitle(option: Option, units: Units) {
  return distanceName(option.name, option.distanceKm, units);
}

/** A place with its map: the admin's own link, or a map search, which phones open in their maps app. */
function Place({ name, address, url }: { name: string | null; address: string | null; url: string | null }) {
  const search = encodeURIComponent([name, address].filter(Boolean).join(", "));
  return (
    <>
      {name && address && <p>{name}</p>}
      <ExternalLink url={url ?? `https://www.google.com/maps/search/?api=1&query=${search}`}>{address || name || "See the map"}</ExternalLink>
    </>
  );
}

/** One of the event's details. Its icon sits in a soft circle on the left, which sets the details apart. */
function DetailRow({ label, icon: Icon, children }: { label: string; icon: (props: IconProps) => ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 gap-y-1">
      <dt className="contents">
        <span className="row-span-2 grid size-10 place-items-center rounded-full bg-fill-brand-weak text-brand">
          <Icon className="size-5" />
        </span>
        <span className="text-tiny font-semibold text-weak">{label}</span>
      </dt>
      <dd className="flex flex-col gap-1 text-strong">{children}</dd>
    </div>
  );
}

/** Says whether it's this date, the rest of its series or all of it that's off. */
function CanceledNotice({ event }: { event: Detail }) {
  const { canceledPart: part, canceledNext: next } = event;
  if (part === "series" || part === "rest") {
    return (
      <Alert tone="error" canceled title={part === "series" ? "The whole series is canceled" : "The rest of this series is canceled"}>
        {part === "rest" && "This date and every later one are off. "}The dates stay on the calendar so everyone who replied sees the change.
      </Alert>
    );
  }
  return (
    <Alert tone="error" canceled title={part ? "This date in the series is canceled" : "This event is canceled"}>
      {next && (
        <>
          The next one is{" "}
          <TextLink as={KeepFromLink} href={`/events/${next.id}`}>
            {formatShortDate(next.startsAt)}
          </TextLink>
          .{" "}
        </>
      )}
      This cancellation stays on the calendar so everyone who replied sees the change.
    </Alert>
  );
}

// ---------------------------------------------------------------------------
// Rides, community and off-bike events
// ---------------------------------------------------------------------------

/** Whether an event took place, so its lists say who was there. */
const tookPlace = (event: Detail) => event.ended && !event.canceled;

/** Over or canceled, so nobody is about to join an empty list. */
const isOff = (event: Detail) => event.ended || event.canceled;

function whoTitle(event: Detail) {
  return tookPlace(event) ? "Who was there" : isOff(event) ? "Who said they were going" : "Who's going";
}

const maybeTitle = (event: Detail) => (event.ended ? "Said maybe" : "Maybe");

/** People who came to a past event without having said they would. */
const cameToo = (event: Detail) => (tookPlace(event) ? event.cameToo : []);

function RideRosters({ event }: { event: Detail }) {
  const was = tookPlace(event);
  const riders = `${event.type === "run" ? "Runners" : "Riders"}${was || event.canceled ? "" : " going"}`;
  const units = event.myUnits;
  const hasPlan = event.options.length > 0 || event.paceGroups.length > 0;
  const others = [...event.goingOther, ...cameToo(event)];
  // A canceled event only lists who had replied.
  const { canceled } = event;
  const anyIn = (groups: PaceGroup[]) => groups.some((g) => g.riders.length > 0);
  const options = canceled ? event.options.filter((o) => o.noPaceGroup.length > 0 || anyIn(o.paceGroups)) : event.options;
  const groupsShow = canceled ? anyIn(event.paceGroups) : event.paceGroups.length > 0;
  if (canceled && options.length === 0 && !groupsShow && others.length === 0 && event.maybe.length === 0) return null;
  return (
    <section className="flex flex-col gap-6" aria-labelledby="whos-going">
      <Heading level={2} size={3}>
        <span id="whos-going">{whoTitle(event)}</span>
      </Heading>

      {options.map((o) => (
        // With only one distance, its name is already in the details above.
        <RosterSection key={o.id} title={event.options.length > 1 ? optionTitle(o, units) : null}>
          {o.paceGroups.map((g) => (
            <PaceGroupRoster key={g.id} group={g} riders={riders} hideEmpty={canceled} />
          ))}
          {(o.noPaceGroup.length > 0 || o.paceGroups.length === 0) && (
            <Roster title={o.paceGroups.length > 0 ? "Pace group not chosen" : riders} people={withRoles(o.noPaceGroup, event.wholeRide)} notes />
          )}
        </RosterSection>
      ))}

      {groupsShow && (
        <RosterSection title={event.options.length > 0 ? "Pace groups" : null}>
          {event.paceGroups.map((g) => (
            <PaceGroupRoster key={g.id} group={g} riders={riders} hideEmpty={canceled} />
          ))}
        </RosterSection>
      )}

      {(others.length > 0 || (!hasPlan && !canceled)) && (
        <Card size="sm">
          <Roster
            title={!hasPlan ? (was ? "There" : "Going") : event.options.length > 0 ? "Distance not chosen" : "Pace group not chosen"}
            people={withRoles(others, event.wholeRide)}
            notes
          />
        </Card>
      )}
      {((!was && !canceled) || event.maybe.length > 0) && (
        <Card size="sm">
          <Roster title={maybeTitle(event)} people={event.maybe} />
        </Card>
      )}
    </section>
  );
}

function PaceGroupRoster({ group, riders, hideEmpty }: { group: PaceGroup; riders: string; hideEmpty?: boolean }) {
  return <Roster hideEmpty={hideEmpty} title={group.name ? `${group.name}: ${riders.toLowerCase()}` : riders} people={withRoles(group.riders, group)} notes />;
}

/** The lead and sweep of a pace group (or the entire ride), and the way to volunteer for an open spot. */
function LeadAndSweep({
  of,
  event,
  manage,
}: {
  of: { id: string; name: string | null; vibe?: PaceGroup["vibe"]; lead: Person | null; sweep: Person | null };
  event: Detail;
  manage?: ManageLeads;
}) {
  // On a mixed ride, titles go by the group's own vibe.
  const ride = { vibe: of.vibe ?? event.vibe, noDrop: event.noDrop, cafeStop: event.cafeStop };
  const open = (["lead", "sweep"] as const).filter((role) => !of[role]);
  const taking = event.canVolunteer && open.length > 0 && event.my?.kind !== "lead" && event.my?.kind !== "sweep";
  const roles = (["lead", "sweep"] as const).filter((role) => of[role] || !event.canceled);
  if (roles.length === 0) return null;
  return (
    <>
      <ul className="flex flex-wrap gap-2 pt-1">
        {roles.map((role) => {
          const person = of[role];
          const plate = person ? (
            <LeadSweepPlate role={role} person={person} title={titleFor(event.praised[person.id], ride)} />
          ) : (
            <RolePlate role={role} name={null} />
          );
          return (
            <li key={role} className="flex min-w-0">
              {manage ? (
                <FillSpot groupId={of.id} role={role} manage={manage}>
                  {plate}
                </FillSpot>
              ) : (
                plate
              )}
            </li>
          );
        })}
      </ul>
      {taking && (
        <Volunteer
          group={{ id: of.id, name: of.name }}
          event={`${event.title} · ${formatShortDate(event.startsAt)}`}
          open={open}
          offers={event.myOffers.filter((o) => o.groupId === of.id)}
        />
      )}
    </>
  );
}

/** Marks the lead and sweep in a list of riders. */
function withRoles(people: Person[], of: { lead: Person | null; sweep: Person | null } | null) {
  return people.map((p) => ({ ...p, note: p.id === of?.lead?.id ? "Lead" : p.id === of?.sweep?.id ? "Sweep" : null }));
}

// ---------------------------------------------------------------------------
// Team camps
// ---------------------------------------------------------------------------

/** The camp's rides, meals and clinics by day. Each has its own page and replies. */
function CampSchedule({ schedule }: { schedule: Schedule }) {
  return (
    <section className="flex flex-col gap-6" aria-labelledby="schedule">
      <div className="flex flex-col gap-1">
        <Heading level={2} size={3}>
          <span id="schedule">Schedule</span>
        </Heading>
        {schedule.events.length > 0 && (
          <p className="text-small text-weak">Open one to see the details and reply to it.</p>
        )}
      </div>
      {schedule.events.length === 0 ? (
        <Card size="sm">
          <p className="text-small text-weak">Nothing on the schedule yet.</p>
        </Card>
      ) : (
        <CampEvents {...schedule} />
      )}
    </section>
  );
}

/** Who's coming, and which days if not all of them. */
function CampRosters({ event }: { event: Detail }) {
  const { campDays, daysOf, goingOther } = event;
  const there = tookPlace(event) ? "There" : "Going";
  const withDays = (people: Person[]) =>
    people.map((p) => ({
      ...p,
      note: campDays.length > 1 ? (daysOf[p.id] ? formatCampDays(daysOf[p.id], campDays) : "The whole camp") : null,
    }));
  const perDay = campDays.map((d) => ({
    day: d,
    going: goingOther.filter((p) => !daysOf[p.id] || daysOf[p.id].includes(d)).length,
  }));
  const { canceled, maybe } = event;
  if (canceled && goingOther.length === 0 && maybe.length === 0) return null;
  return (
    <section className="flex flex-col gap-6" aria-labelledby="whos-going">
      <Heading level={2} size={3}>
        <span id="whos-going">{whoTitle(event)}</span>
      </Heading>
      {(!canceled || goingOther.length > 0) && <Card size="sm" className="flex flex-col gap-4">
        <Roster title={there} people={[...withDays(goingOther), ...cameToo(event)]} notes />
        {campDays.length > 1 && goingOther.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-stroke-weak pt-4">
            <h4 className="text-tiny font-semibold text-weak">{there} each day</h4>
            <dl className="flex flex-wrap gap-x-6 gap-y-2 text-small">
              {perDay.map(({ day, going }) => (
                <div key={day} className="flex flex-col">
                  <dt className="text-weak">{formatShortDay(day)}</dt>
                  <dd className="font-semibold text-strong">{going}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Card>}
      {(!canceled || maybe.length > 0) && <Card size="sm">
        <Roster title={maybeTitle(event)} people={withDays(maybe)} notes />
      </Card>}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Races
// ---------------------------------------------------------------------------

function RaceRosters({ event }: { event: Detail }) {
  const units = event.myUnits;
  const noCategory = event.racingNoCategory;
  const some = (racers: Detail["racingNoCategory"]) => [racers.registered, racers.racersGoing, racers.considering].some((people) => people.length > 0);
  const anyWithout = some(noCategory);
  const off = isOff(event);
  const { canceled } = event;
  const options = off ? event.options.filter(some) : event.options;
  const showRacing = !off || anyWithout || options.length > 0;
  const showHelping = !off || [event.volunteers, event.spectators, event.maybe, event.cameToo].some((people) => people.length > 0);
  return (
    <>
      {event.results.length > 0 && (
        <section className="flex flex-col gap-6" aria-labelledby="results">
          <Heading level={2} size={3}>
            <span id="results">Team results</span>
          </Heading>
          {event.results.map(({ category, people }) => (
            <Card key={category} size="sm">
              <Roster title={category ?? (event.options.length > 0 ? "No category" : "Team Oregon")} people={people} notes />
            </Card>
          ))}
        </section>
      )}

      {showRacing && <section className="flex flex-col gap-6" aria-labelledby="racing">
        <Heading level={2} size={3}>
          <span id="racing">{canceled ? "Who said they were racing" : off ? "Who was racing" : "Who's racing"}</span>
        </Heading>
        {options.map((o) => (
          <RosterSection key={o.id} title={optionTitle(o, units)}>
            <RacerRosters racers={o} hideEmpty={canceled} />
          </RosterSection>
        ))}
        {(anyWithout || (event.options.length === 0 && !off)) && (
          <RosterSection title={event.options.length > 0 ? "Category not chosen" : null}>
            <RacerRosters racers={noCategory} hideEmpty={canceled} />
          </RosterSection>
        )}
      </section>}

      {showHelping && <section className="flex flex-col gap-6" aria-labelledby="helping">
        <Heading level={2} size={3}>
          <span id="helping">Volunteers and spectators</span>
        </Heading>
        <Card size="sm" className="grid gap-6 sm:grid-cols-2">
          <Roster hideEmpty={canceled} title="Volunteering" people={event.volunteers} notes />
          <Roster hideEmpty={canceled} title="Spectating" people={event.spectators} />
          {event.maybe.length > 0 && <Roster title={maybeTitle(event)} people={event.maybe} />}
          {/* Nobody knows yet whether they raced, helped or watched. */}
          {cameToo(event).length > 0 && <Roster title="Came to the race" people={cameToo(event)} />}
        </Card>
      </section>}
    </>
  );
}

function RacerRosters({ racers, hideEmpty }: { racers: Detail["racingNoCategory"]; hideEmpty?: boolean }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <Roster hideEmpty={hideEmpty} title="Registered" people={racers.registered} />
      {racers.racersGoing.length > 0 && <Roster title="Going, not registered yet" people={racers.racersGoing} />}
      <Roster hideEmpty={hideEmpty} title="Considering" people={racers.considering} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

/** A card with the lists of people for one distance or category, titled with its name. */
function RosterSection({ title, children }: { title: string | null; children: ReactNode }) {
  return (
    <Card size="sm" className="flex flex-col gap-4">
      {title && (
        <Heading level={3} size={6}>
          {title}
        </Heading>
      )}
      <div className="flex flex-col gap-6">{children}</div>
    </Card>
  );
}

/** A titled list of names, with a count. A note can say more, such as a volunteer's job. */
function Roster({
  title,
  people,
  notes,
  hideEmpty,
}: {
  title: string;
  people: (Person & { note?: string | null })[];
  notes?: boolean;
  /** Leaves the list out when no one is on it, instead of "No one yet". */
  hideEmpty?: boolean;
}) {
  if (hideEmpty && people.length === 0) return null;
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
              <Avatar name={p.name} src={p.photo} size="sm" />
              <div className="flex flex-col">
                <span className="text-small text-strong">
                  <MemberLink person={p} />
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
          <ExternalLink url={l.url} logo={l.site === "Ride with GPS" ? "ridewithgps" : undefined}>
            {l.site && !l.label.toLowerCase().includes(l.site.toLowerCase()) ? `${l.label} on ${l.site}` : l.label}
          </ExternalLink>
        </li>
      ))}
    </ul>
  );
}
