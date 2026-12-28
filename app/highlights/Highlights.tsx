import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { PersonaButtons } from "@/app/test-as/PersonaButtons";
import { EventCardFace } from "@/components/EventCard";
import { Alert, ButtonLink, Card, Heading, LabeledMedal, Logo, NavBadge, RolePlate, Tag, TextLink } from "@/components/ui";
import { vibeLabels, type EventSummary } from "@/lib/event-types";
import { NEXT_PATH_COOKIE } from "@/lib/auth";
import { PERSONAS } from "@/lib/test-login";

/**
 * The first thing testers see on staging: what the calendar does, where it
 * stands, and the sample people to try it as. Update it with every new
 * feature: say it here, show it in a sample if it can be seen, and move it up
 * from "Still to come".
 */
export function Highlights() {
  return (
    <main className="flex flex-col">
      <Suspense>
        <EventWaiting />
      </Suspense>
      <Band color="bg-nav">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
          <div className="on-brand flex flex-col items-start gap-6">
            <Logo className="mb-6 h-8 max-w-full md:h-10" />
            <Heading level={1}>Every team ride, race and event in one place</Heading>
            <p className="text-h4">
              Our own members-only calendar. See what&apos;s coming up, say you&apos;re going, and know who&apos;s
              leading before you leave the house.
            </p>
            <ButtonLink href="#try" variant="primary">
              Try it now
            </ButtonLink>
            <p className="w-full border-t border-current pt-4 text-tiny">
              This is a test version. All the people and most of the events are made up.
            </p>
          </div>
          <Sample>
            <EventCardFace event={rocketRide} />
            <EventCardFace event={coffeeRide} />
          </Sample>
        </div>
      </Band>

      <Band>
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
          <Sample>
            <Card size="sm" className="flex flex-col gap-6">
              <PaceGroup name="Climbers" speed="8–10 mph" vibe={vibeLabels.spicy}>
                <RolePlate role="lead" name="Lee Lead" title="🎯&nbsp; Smoothest pace" />
                <RolePlate role="sweep" name={null} />
              </PaceGroup>
              <PaceGroup name="Explorers" speed="5–7 mph" vibe={vibeLabels.social}>
                <RolePlate role="lead" name="Sam Sweep" title="🐑&nbsp; Good shepherd" />
                <RolePlate role="sweep" name="Wren WTFNB" />
              </PaceGroup>
            </Card>
            <Card size="sm" className="grid grid-cols-3 gap-4">
              {(
                [
                  ["regular", "Regular", "25 events"],
                  ["dayone", "Day one", "Rocket Ride"],
                  ["podium", "Three’s company", "Top 3 in a race"],
                ] as const
              ).map(([kind, name, text]) => (
                <LabeledMedal key={kind} kind={kind} name={name} text={text} size="sm" />
              ))}
            </Card>
          </Sample>
          {/* Words before the sample on phones, as in the other sections. */}
          <div className="max-md:order-first">
            <Points
              title="Members know what they’re signing up for"
              points={[
                ["Find the right ride", "Search by name, place or day, or filter by road, gravel, mountain and more. On the calendar, jump to any month. Tags show whether a ride is social, spicy or no-drop, and whether there’s a café stop. Recurring ones say how often they are and when they end."],
                ["See what stands out", "Cards point out featured and popular events, and rides and runs that still need a lead."],
                ["Hide what you’re not into", "Hide one event or a whole weekly series. Only you know, and you can bring it back any time."],
                ["Pick a pace group", "Each group shows its speed and who’s leading and sweeping. Members choose miles or kilometers."],
                ["Reply in a few taps", "Going, maybe or not going. For races, say whether you’re racing or spectating."],
                ["See your own plans", "My events gathers everything you’ve replied to, as a list or a calendar."],
                ["Say how it went", "After a race, add your place and time for the team to see. After any ride, run or race, you can link your Strava activity, which only you see. Ratings stay anonymous."],
                ["Step up to help", "Anyone can volunteer to lead or sweep, or suggest an event. An admin gives the final yes."],
                ["Earn badges", "Say you were at an event and it counts toward your badges. There are some for showing up, leading and sweeping, racing and trying something new, and leads and sweeps compete for more, such as “Good shepherd”, from riders’ praise. They’re in Profile, under Achievements, and on your member page."],
                ["Keep a history", "Past events hold private notes and ratings. Well-rated leads and sweeps earn a badge, and a fun title beside their name on events, such as “Good shepherd”."],
              ]}
            />
          </div>
        </div>
      </Band>

      <Band color="bg-nav-press">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
          <div className="on-brand">
            <Points
              title="Admins see what needs attention"
              points={[
                ["One to-do list", "Rides without a lead, volunteers to approve and suggestions to review are together, with a count."],
                ["Put an event in the spotlight", "Feature something big, such as team camp, so its card stands out for everyone."],
                ["Less retyping", "Set up a weekly ride once, copy a past event, or build a team camp with its own schedule."],
                ["OBRA races come to us", "Races from OBRA’s schedule are brought in, so nobody has to copy them over by hand. Weekly ones, such as Monday PIR, are spotted and can be grouped with one tap."],
                ["Washington’s races too", "Road, cyclocross, XC and gravel races from WSBA’s calendars are brought in as well. Each person decides whether to see them, and ones they reply to always show."],
                ["Reports for the board and sponsors", "See how many people came to what, by month, kind of event and discipline. Save it as a PDF or a spreadsheet, without anyone’s name."],
                ["Changes are clear", "Canceled and rescheduled events are marked for everyone. Only one admin can edit an event at a time, so no one’s work is overwritten."],
              ]}
            />
          </div>
          <Sample>
            {[
              ["Review suggested events", 3, "Members are waiting for an answer."],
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
            Only members who identify as WTFNB+ can reply to these. That setting stays between them and the admins.
          </Column>
          <Column title="Board business stays with admins">
            Events such as board meetings can be admins only. Written feedback and scores for a lead go only to that
            person and the admins.
          </Column>
        </Columns>
      </Band>

      <Band color="bg-nav">
        <div className="on-brand flex flex-col gap-8">
          <Heading>Where it stands</Heading>
          <Columns>
            <Column title="Ready to try now">
              <List items={["Everything above, on a phone or computer", "Adding an event to your Google, Apple or Outlook calendar", "Light and dark mode", "Links to Strava and Ride with GPS", "Zwift, Rouvy and other online events"]} />
            </Column>
            <Column title="Being tested">
              <List items={["General Slack posts to the whole channel when events are added, changed or canceled", "A weekly Slack roundup, including rides that need a lead or sweep"]} />
            </Column>
            <Column title="Still to come">
              <List items={["Personalized email reminders and notices, just for the events you’re going to or leading", "The full team calendar in your own calendar app, kept up to date", "Inviting and managing real members", "Opening it to the whole team"]} />
            </Column>
          </Columns>
        </div>
      </Band>

      <Band id="try" color="bg-fill-yellow">
        <div className="grid items-start gap-10 md:grid-cols-2 md:gap-16">
          <div className="on-yellow flex flex-col gap-8">
            <Heading>Five things to try</Heading>
            <ol className="flex flex-col">
              {tasks.map(([name, text], i) => (
                <li key={name} className="flex gap-4 border-t border-current py-4">
                  <span aria-hidden className="w-8 shrink-0 text-h2 font-semibold">
                    {i + 1}
                  </span>
                  <span>
                    <strong className="block text-h4 font-semibold">{name}</strong>
                    {text}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex flex-col gap-4">
            <div className="on-yellow flex flex-col gap-2">
              <Heading level={3}>Pick someone to be</Heading>
              <p>To change person or come back to this page, use the strip at the top of any page.</p>
            </div>
            <Card size="sm">
              <PersonaButtons personas={PERSONAS} />
            </Card>
          </div>
        </div>
        <div className="on-yellow flex flex-col gap-4 border-t border-current pt-8">
          <Heading>Feedback</Heading>
          <p className="text-h4 font-semibold">
            Tell us: what confused you, what&apos;s missing, and would you use this every week?
          </p>
          <p>
            Please post it in the Slack thread where you got the link. Rough notes and screenshots are great.
          </p>
          <p>
            It&apos;s all sample data that everyone testing shares, so change whatever you like. Please keep the test link
            within the board, and don&apos;t enter real members&apos; details. Emails don&apos;t work here yet. You can add single events to your own calendar, but adding the full team calendar only works once this site is live.
          </p>
        </div>
      </Band>
    </main>
  );
}

const tasks = [
  ["Look around as a member.", "Pick Morgan under “Test as”."],
  ["Join a ride.", "Find one you’d really do, choose a pace group if it has them, and say you’re going."],
  ["Volunteer or suggest.", "Offer to lead a ride, or suggest an event of your own."],
  ["Switch to an admin.", "Pick Alex, open Admin, and approve a volunteer or a suggestion."],
  ["Add an event.", "Create a ride, change its time, then cancel it."],
];

/** For someone who followed a link to an event, such as from Slack, before picking a sample person. */
async function EventWaiting() {
  const next = (await cookies()).get(NEXT_PATH_COOKIE)?.value;
  if (!next?.startsWith("/events/")) return null;
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-4 sm:px-8">
      <Alert tone="info" title="Your event is ready to open">
        First, <TextLink href="#try">pick someone to be</TextLink>. The event opens as soon as you do.
      </Alert>
    </div>
  );
}

/** One full-width stripe of the page. Put words on a colored one inside `on-brand` or `on-yellow`. */
function Band({ id, color, children }: { id?: string; color?: "bg-nav" | "bg-nav-press" | "bg-fill-yellow"; children: ReactNode }) {
  return (
    <section id={id} className={color}>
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
            <dt className="text-h4 font-semibold text-strong">{name}</dt>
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
    <div className="flex flex-col gap-2 border-t-2 border-current pt-4">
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
  ours: true,
  importedFrom: null,
  dateChanged: false,
  movedFrom: null,
  wasTbd: false,
  repeats: null,
  isNew: false,
  hidden: null,
  highlights: [],
  leadlessGroups: [],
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
  highlights: ["popular"],
  my: { kind: "rsvp", response: "going", racing: false, volunteering: false, spectating: false },
};

const coffeeRide: EventSummary = {
  ...ride,
  title: "Saturday Coffee Ride",
  repeats: "Every Saturday through Mar 27",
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
