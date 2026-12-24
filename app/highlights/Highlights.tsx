import type { ReactNode } from "react";
import { PersonaButtons } from "@/app/test-as/PersonaButtons";
import { EventCardFace } from "@/components/EventCard";
import { ButtonLink, Card, Heading, Logo, NavBadge, RolePlate, Tag, cn } from "@/components/ui";
import { vibeLabels, type EventSummary } from "@/lib/event-types";
import { PERSONAS } from "@/lib/test-login";

/**
 * The first thing testers see on staging: what the calendar does, where it
 * stands, and the sample people to try it as. When something is finished,
 * move it up from "Still to come".
 */
export function Highlights() {
  return (
    <main className="flex flex-col">
      <Band brand>
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
          <div className="on-brand flex flex-col items-start gap-6">
            <Logo className="mb-2 h-6 sm:h-8" />
            <Heading level={1}>Every team ride, race and run in one place</Heading>
            <p>
              Our own members-only calendar. See what&apos;s coming up, say you&apos;re going, and know who&apos;s
              leading before you leave the house.
            </p>
            <ButtonLink href="#try" variant="primary">
              Try it now
            </ButtonLink>
            <p className="text-tiny">This is a test version. All the people and most of the events are made up.</p>
          </div>
          <Sample>
            <EventCardFace event={rocketRide} />
            <EventCardFace event={coffeeRide} />
          </Sample>
        </div>
      </Band>

      <Band>
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
          <Points
            title="Members know what they’re signing up for"
            points={[
              ["Find the right ride", "Filter by road, gravel, mountain and more. Tags show whether a ride is social, spicy or no-drop, and whether there’s a café stop."],
              ["Pick a pace group", "Each group shows its speed and who’s leading and sweeping, in miles or kilometers."],
              ["Reply in a few taps", "Going, maybe or not going. For races, say whether you’re racing or spectating."],
              ["Step up to help", "Anyone can volunteer to lead or sweep, or suggest an event. An admin gives the final yes."],
              ["Keep a history", "Past events hold private notes and ratings. Well-rated leads and sweeps earn a fun title beside their name."],
            ]}
          />
          <Sample>
            <Card size="sm" className="flex flex-col gap-6">
              <PaceGroup name="Climbers" speed="8–10 mph" vibe={vibeLabels.spicy}>
                <RolePlate role="lead" name="Lee Lead" title="🎯&nbsp; Smoothest pace" />
                <RolePlate role="sweep" name={null} />
              </PaceGroup>
              <PaceGroup name="Explorers" speed="5–7 mph" vibe={vibeLabels.social}>
                <RolePlate role="lead" name="Sam Sweep" title="🐑&nbsp; Best shepherd" />
                <RolePlate role="sweep" name="Wren WTFNB" />
              </PaceGroup>
            </Card>
          </Sample>
        </div>
      </Band>

      <Band sunken>
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
          <Points
            title="Admins see what needs attention"
            points={[
              ["One to-do list", "Rides without a lead, volunteers to approve and suggestions to review are together, with a count."],
              ["Less retyping", "Set up a weekly ride once, copy a past event, or build a team camp with its own schedule."],
              ["OBRA races come to us", "Races from OBRA’s schedule are brought in, so nobody has to copy them over by hand."],
              ["Changes are clear", "Canceled and rescheduled events are marked for everyone. Only one admin can edit an event at a time."],
            ]}
          />
          <Sample>
            {[
              ["Suggested events", 3, "Members are waiting for an answer."],
              ["Needs a lead or sweep", 4, "Tuesday No-Drop, Zwift Team Ride and more."],
              ["Volunteers to approve", 2, "Morgan offered to lead the Climbers."],
            ].map(([title, count, text]) => (
              <Card key={title} size="sm" className="flex flex-col gap-1">
                <span className="flex items-center gap-2 text-h4 font-semibold">
                  {title} <NavBadge tone="neutral">{count}</NavBadge>
                </span>
                <span className="text-small text-weak">{text}</span>
              </Card>
            ))}
          </Sample>
        </div>
      </Band>

      <Band>
        <Heading>The right people see the right things</Heading>
        <Columns>
          <Column title="Members only">
            There&apos;s no public page. Each event says if it&apos;s for the team only or if friends outside the team are
            welcome to come along.
          </Column>
          <Column title="Room for WTFNB+ events">
            Only members who identify as WTFNB+ can reply to these. That setting stays between them and the admins unless
            they choose to show it.
          </Column>
          <Column title="Board business stays with admins">
            Events such as board meetings can be admins only. Written feedback and scores for a lead go only to that
            person and the admins.
          </Column>
        </Columns>
      </Band>

      <Band sunken>
        <Heading>Where it stands</Heading>
        <Columns>
          <Column title="Ready to try now">
            <List items={["Everything above, on a phone or computer", "Light and dark mode", "Links to Strava and Ride with GPS", "Zwift, Rouvy and other online events"]} />
          </Column>
          <Column title="Being tested">
            <List items={["Slack posts for new, changed and canceled events", "A weekly Slack roundup, including rides that need a lead or sweep"]} />
          </Column>
          <Column title="Still to come">
            <List items={["Email reminders and notices", "Seeing events in your own calendar app", "Inviting and managing real members", "Reports for the board"]} />
          </Column>
        </Columns>
      </Band>

      <Band id="try" brand>
        <div className="grid items-start gap-10 md:grid-cols-2 md:gap-16">
          <div className="on-brand flex flex-col gap-6">
            <Heading>Pick someone to be</Heading>
            <p>
              Start with Morgan to see what most members will see, then try Alex to run things as an admin. To change
              person or come back to this page, use the strip at the top of any page.
            </p>
            <ol className="flex list-decimal flex-col gap-3 pl-5">
              <li><strong>As Morgan, join a ride.</strong> Find one you&apos;d really do and say you&apos;re going.</li>
              <li><strong>Volunteer or suggest.</strong> Offer to lead a ride, or suggest an event of your own.</li>
              <li><strong>As Riley, look at a race.</strong> Open Foxglove Omnium and change your categories.</li>
              <li><strong>As Alex, open Admin.</strong> Approve a volunteer or a suggestion.</li>
              <li><strong>Add an event.</strong> Create a ride, change its time, then cancel it.</li>
            </ol>
            <p className="font-semibold">
              Then tell us what confused you, what&apos;s missing, and whether you&apos;d use this every week. Rough notes
              are great.
            </p>
            <p className="text-tiny">
              Everyone testing shares the same sample events, so you may see other people&apos;s changes. Please keep the
              link to yourself, and don&apos;t enter real members&apos; names, emails or private details.
            </p>
          </div>
          <Card size="sm">
            <PersonaButtons personas={PERSONAS} />
          </Card>
        </div>
      </Band>
    </main>
  );
}

/** One full-width stripe of the page. */
function Band({ id, brand, sunken, children }: { id?: string; brand?: boolean; sunken?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={cn(brand && "bg-nav", sunken && "bg-sunken")}>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-12 sm:px-8 md:py-16">{children}</div>
    </section>
  );
}

/** Real parts of the app with sample content, to look at rather than use. */
function Sample({ children }: { children: ReactNode }) {
  return (
    <div inert className="flex flex-col gap-4">
      {children}
    </div>
  );
}

function Points({ title, points }: { title: string; points: [string, string][] }) {
  return (
    <div className="flex flex-col gap-8">
      <Heading>{title}</Heading>
      <dl className="flex flex-col gap-4">
        {points.map(([name, text]) => (
          <div key={name}>
            <dt className="font-semibold text-strong">{name}</dt>
            <dd className="text-weak">{text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function PaceGroup({ name, speed, vibe, children }: { name: string; speed: string; vibe: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="flex flex-wrap items-center gap-2">
        <strong>{name}</strong> <span className="text-weak">{speed}</span> <Tag size="sm">{vibe}</Tag>
      </p>
      {children}
    </div>
  );
}

const Columns = ({ children }: { children: ReactNode }) => <div className="grid gap-8 md:grid-cols-3">{children}</div>;

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t border-stroke-strong pt-4">
      <Heading level={3} size={4}>
        {title}
      </Heading>
      <div className="text-weak">{children}</div>
    </div>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

const ride: EventSummary = {
  id: "sample",
  type: "ride",
  title: "",
  startsAt: new Date("2027-01-07T18:00:00-08:00"),
  endsAt: new Date("2027-01-07T20:00:00-08:00"),
  timesTbd: false,
  listDay: "2027-01-07",
  locationType: "in_person",
  locationName: null,
  virtualPlatform: null,
  vibe: null,
  noDrop: false,
  cafeStop: false,
  audience: "community",
  rideArea: null,
  discipline: { id: "road", name: "Road" },
  subdiscipline: null,
  wtfnbOnly: false,
  canceled: false,
  fromObra: false,
  dateChanged: false,
  movedFrom: null,
  repeats: null,
  isNew: false,
  ended: false,
  camp: null,
  counts: { going: 0, maybe: 0 },
  my: null,
};

const rocketRide: EventSummary = {
  ...ride,
  title: "🚀 Rocket Ride",
  locationName: "Cyclepath on NE MLK",
  vibe: "extra_spicy",
  repeats: "Every Thursday",
  counts: { going: 9, maybe: 2 },
  my: { kind: "rsvp", response: "going", racing: false, volunteering: false, spectating: false },
};

const coffeeRide: EventSummary = {
  ...ride,
  title: "Saturday Coffee Ride",
  startsAt: new Date("2027-01-09T09:00:00-08:00"),
  endsAt: new Date("2027-01-09T11:30:00-08:00"),
  locationName: "River City Bicycles on SE MLK",
  vibe: "social",
  noDrop: true,
  cafeStop: true,
  audience: "team",
  counts: { going: 6, maybe: 1 },
  my: { kind: "lead" },
};
