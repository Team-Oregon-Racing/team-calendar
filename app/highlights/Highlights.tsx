import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { PersonaButtons } from "@/app/test-as/PersonaButtons";
import { EventCardFace } from "@/components/EventCard";
import { ReportTotals } from "@/components/admin/ReportTotals";
import { Accordion, Alert, BarList, Button, ButtonLink, Card, Heading, LabeledMedal, Logo, RolePlate, Tag, TextLink } from "@/components/ui";
import { vibeLabels, type EventSummary } from "@/lib/event-types";
import { NEXT_PATH_COOKIE } from "@/lib/auth";
import { PERSONAS } from "@/lib/test-login";

/**
 * The first thing testers see on staging: what the calendar does, where it
 * stands, and the sample people to try it as. Update it with every new
 * feature: say it in the column it fits, keeping the three about even, show it
 * in a sample if it can be seen, and move it up from "Still to come".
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
        <Heading>Members know what they’re signing up for</Heading>
        <Sample className="grid gap-4 md:grid-cols-[3fr_2fr]">
          <Card size="sm" className="flex flex-col justify-center gap-6">
            <PaceGroup name="Climbers" speed="8–10 mph" vibe={vibeLabels.spicy}>
              <RolePlate role="lead" name="Sam Sweep" />
              <RolePlate role="sweep" name={null} />
            </PaceGroup>
            <PaceGroup name="Explorers" speed="5–7 mph" vibe={vibeLabels.social}>
              <RolePlate role="lead" name="Lee Lead" staff="admin" title="🧭&nbsp; Human GPS" />
              <RolePlate role="sweep" name="Wren WTFNB" />
            </PaceGroup>
          </Card>
          <Card size="sm" className="grid grid-cols-2 content-center items-start gap-4">
            {(
              [
                ["regular", "Regular", "25 events"],
                ["dayone", "Day one", "First date of a series"],
                ["podium", "Three’s company", "Top 3 in a race"],
                ["camper", "Happy camper", "Went to a team camp"],
              ] as const
            ).map(([kind, name, text]) => (
              <LabeledMedal key={kind} kind={kind} name={name} text={text} size="sm" />
            ))}
          </Card>
        </Sample>
        <Columns>
          <Column title="Find your ride">
            <Points
              points={[
                ["Search and filter", "By name, place, day or kind of riding."],
                ["Know what it’s like", "Tags show if it’s social, spicy or no-drop, and if there’s a café stop."],
                ["See what stands out", "Cards point out popular events, and rides that need a lead."],
                ["Hide what you’re not into", "One event or a whole series. Only you know."],
              ]}
            />
          </Column>
          <Column title="Join in">
            <Points
              points={[
                ["Pick a pace group", "See each group’s speed, lead and sweep, in miles or kilometers."],
                ["Reply in a few taps", "For one date, or every date of a weekly ride at once."],
                ["See your own plans", "Your events stand out on the calendar, and you’re warned if two conflict."],
                ["Step up to help", "Volunteer to lead or suggest an event, and see the answer in the app."],
              ]}
            />
          </Column>
          <Column title="Look back">
            <Points
              points={[
                ["Say how it went", "Share your race result with the team. Ratings stay anonymous."],
                ["Link your Strava", "Add your activity to an event. Only you see it."],
                ["Earn badges", "For showing up, leading, racing and trying something new."],
                ["Thank a great lead", "Your praise can earn them a title, such as “Human GPS”."],
              ]}
            />
          </Column>
        </Columns>
      </Band>

      <Band color="bg-nav-press">
        <div className="on-brand">
          <Heading>Admins and event managers see what needs attention</Heading>
        </div>
        <Sample className="grid gap-4 md:grid-cols-2">
          {/* The To do list, as on the Admin page. */}
          <div className="flex flex-col gap-4">
            <Accordion title="Review suggested events" count={2} startOpen>
              <ul className="flex flex-col gap-4">
                {[
                  ["Gorge Gravel Loop", "Sat, Jan 16", "Morgan"],
                  ["Flat Tire Clinic", "Wed, Jan 20", "Riley"],
                ].map(([title, day, by]) => (
                  <li key={title} className="flex items-center justify-between gap-4 border-t border-stroke-weak pt-4">
                    <div className="flex min-w-0 flex-col gap-1">
                      <p className="font-semibold text-strong">{title}</p>
                      <p className="text-small text-weak">
                        {day} · Suggested by {by}
                      </p>
                    </div>
                    <Button variant="secondary" size="sm" className="shrink-0">
                      Review
                    </Button>
                  </li>
                ))}
              </ul>
            </Accordion>
            <Accordion title="Needs a lead or sweep" count={4}>
              {null}
            </Accordion>
            <Accordion title="Volunteers to approve" count={2}>
              {null}
            </Accordion>
          </div>
          {/* The top of a report. */}
          <div className="flex flex-col gap-4">
            <ReportTotals attended={48} events={56} people={49} teamSize={60} average="9.4" />
            <Card className="flex flex-1 flex-col gap-4">
              <Heading level={3} size={4}>
                How members took part
              </Heading>
              <BarList
                label="How many members did each thing"
                bars={[
                  { label: "Group ride", value: 41 },
                  { label: "Raced", value: 18 },
                  { label: "Led or swept", value: 15 },
                  { label: "Volunteered", value: 12 },
                ]}
                total={60}
                scale="total"
              />
            </Card>
          </div>
        </Sample>
        <div className="on-brand">
          <Columns>
            <Column title="Stay on top of it">
              <Points
                points={[
                  ["One to-do list", "Rides that still need a lead, volunteers and suggestions, all together."],
                  ["Changes are clear", "Cancellations and new dates, locations or routes are marked for everyone."],
                  ["Reports for sponsors", "How many came to what, as a PDF or spreadsheet, without names."],
                ]}
              />
            </Column>
            <Column title="Add events quickly">
              <Points
                points={[
                  ["Less retyping", "Set up a weekly ride once, pick several dates, or copy a past event."],
                  ["Fewer clashes", "Pick a date, and see what’s already on that day."],
                  ["Spotlight an event", "Feature something big, such as team camp."],
                ]}
              />
            </Column>
            <Column title="Races come to us">
              <Points
                points={[
                  ["From OBRA", "The schedule is brought in for us, and weekly races can be grouped."],
                  ["From Washington too", "WSBA’s races are there for anyone who switches them on."],
                  ["Without the repeats", "A race that’s clearly on both calendars is only added once."],
                ]}
              />
            </Column>
          </Columns>
        </div>
      </Band>

      <Band>
        <Heading>The right people see the right things</Heading>
        <Columns>
          <Column title="Members only">
            There&apos;s no public page. Each event says if it&apos;s just for the team or if friends are welcome.
          </Column>
          <Column title="Room for WTFNB+ events">
            Only members who identify as WTFNB+ can reply. That setting stays between them, admins and event managers.
          </Column>
          <Column title="Board business stays with admins">
            Board meetings can be admin only. Written feedback about a lead goes only to them and the admins. Event
            managers look after Team Oregon&apos;s own events, without the rest of the admin tools.
          </Column>
        </Columns>
      </Band>

      <Band color="bg-nav">
        <div className="on-brand flex flex-col gap-8">
          <Heading>Where it stands</Heading>
          <Columns>
            <Column title="Ready to try now">
              <List items={["Everything above, on a phone or computer", "Adding an event to your Google, Apple or Outlook calendar", "Sharing an event with teammates", "Light and dark mode", "Links to Strava and Ride with GPS", "Zwift, Rouvy and other online events"]} />
            </Column>
            <Column title="Being tested">
              <List items={["Slack posts when events are added, changed or canceled", "A weekly Slack roundup, including rides that need a lead or sweep"]} />
            </Column>
            <Column title="Still to come">
              <List items={["Email reminders for the events you’re going to or leading", "The full team calendar in your own calendar app", "Inviting and managing real members", "Opening it to the whole team"]} />
            </Column>
          </Columns>
        </div>
      </Band>

      <Band id="try" color="bg-fill-yellow">
        <div className="grid items-start gap-10 md:grid-cols-2 md:grid-rows-[auto_1fr] md:gap-x-16">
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
          {/* Beside both the tasks and the feedback; between them on phones. */}
          <div className="flex flex-col gap-4 md:col-start-2 md:row-span-2 md:row-start-1">
            <div className="on-yellow flex flex-col gap-2">
              <Heading level={3}>Pick someone to be</Heading>
              <p>To change person or come back to this page, use the strip at the top of any page.</p>
            </div>
            <Card size="sm">
              <PersonaButtons personas={PERSONAS} />
            </Card>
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
              It&apos;s all shared sample data, so change whatever you like. Please keep the link within the board, and
              don&apos;t enter real members&apos; details. Emails don&apos;t work here yet.
            </p>
          </div>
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
function Sample({ className = "flex flex-col gap-4", children }: { className?: string; children: ReactNode }) {
  return (
    <div inert className={className}>
      {children}
    </div>
  );
}

/** What it does, a few to a column, so new ones don't leave a gap beside them. */
function Points({ points }: { points: [string, string][] }) {
  return (
    <dl className="flex flex-col gap-4">
      {points.map(([name, text]) => (
        <div key={name}>
          <dt className="font-semibold text-strong">{name}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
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
  runType: null,
  runWorkout: false,
  wtfnbOnly: false,
  canceled: false,
  canceledPart: null,
  ours: true,
  importedFrom: null,
  dateChanged: false,
  movedFrom: null,
  wasTbd: false,
  newPlace: null,
  newRoute: false,
  repeats: null,
  isNew: false,
  hidden: null,
  highlights: [],
  leadlessGroups: [],
  ended: false,
  past: null,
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
