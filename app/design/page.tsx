import { ChangeIcon } from "@/components/ChangeIcon";
import { HighlightIcon } from "@/components/HighlightIcon";
import { DisciplineIcon } from "@/components/DisciplineIcon";
import { EventTypeIcon } from "@/components/EventTypeIcon";
import { ConfirmDialogExample } from "./ConfirmDialogExample";
import { DrawerExample } from "./DrawerExample";
import { EmptyStateExample } from "./EmptyStateExample";
import type { Metadata } from "next";
import Link from "next/link";
import {
  Accordion,
  ActionList,
  ActionRow,
  CopyIcon,
  PencilIcon,
  PersonAddIcon,
  ShieldIcon,
  Alert,
  Avatar,
  Badge,
  BarList,
  Tooltip,
  Button,
  CalendarIcon,
  Card,
  CheckIcon,
  Checkbox,
  ChevronDownIcon,
  ChoiceGroup,
  Divider,
  ErrorIcon,
  CanceledIcon,
  Eyebrow,
  Heading,
  NavBadge,
  InfoIcon,
  Logo,
  LabeledMedal,
  ListIcon,
  Radio,
  RadioSegment,
  DevicesIcon,
  MoonIcon,
  SunIcon,
  RatingInput,
  RatingMarks,
  RolePlate,
  Select,
  DownloadIcon,
  NoteLockIcon,
  PrintIcon,
  ShieldLockIcon,
  StaffName,
  Switch,
  SuccessIcon,
  Tag,
  TextArea,
  TextInput,
  TextLink,
  ViewSwitch,
  WarningIcon,
  PlusIcon,
  XIcon,
} from "@/components/ui";
import { helperBadges, levels, mixBadges, praiseBadges, raceBadges } from "@/lib/badges";
import { spiceLabels, starLabels } from "@/lib/ratings";
import { CAFE_STOP, vibeLabels } from "@/lib/event-types";
import { CoffeeIcon } from "@/components/ui/icons";
import { FilterTagDemo } from "./FilterTagDemo";
import { SearchInputDemo } from "./SearchInputDemo";

export const metadata: Metadata = {
  title: "Design reference · Team Oregon Calendar",
  robots: { index: false },
};

const swatches: { name: string; className: string }[] = [
  { name: "Background", className: "bg-base" },
  { name: "Sunken", className: "bg-sunken" },
  { name: "Raised", className: "bg-raised" },
  { name: "Brand", className: "bg-fill-brand" },
  { name: "Success", className: "bg-fill-success" },
  { name: "Warning", className: "bg-fill-warning" },
  { name: "Error", className: "bg-fill-error" },
  { name: "Information", className: "bg-fill-info" },
  { name: "Selected", className: "bg-fill-selected" },
  { name: "Strong", className: "bg-fill-strong" },
  { name: "Weak fill", className: "bg-fill-weak" },
  { name: "Inverse", className: "bg-inverse" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-stroke-weak pt-8">
      <Heading level={3}>{title}</Heading>
      {children}
    </section>
  );
}

/** Every achievement badge, with its name and how it's earned. */
const achievementBadges = [
  ...levels.map(({ kind, name, events }) => ({ kind, name, text: `${events} ${events === 1 ? "event" : "events"}` })),
  { kind: "dayone" as const, name: "Day one", text: "First date of a series" },
  ...helperBadges,
  ...praiseBadges,
  ...raceBadges,
  ...mixBadges,
];

/**
 * A page that shows every component in components/ui, so the look can be
 * checked in light and dark mode on a phone and a desktop.
 */
export default function DesignPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-10 sm:px-8">
      <header className="flex flex-col gap-2">
        <Eyebrow>Design reference</Eyebrow>
        <Heading level={1}>Team Oregon Calendar</Heading>
        <p className="text-weak">
          Every building block the app uses, rebuilt from the Practical UI kit. Switch your device to dark mode to
          check the dark colours.
        </p>
      </header>

      <Section title="Colours">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {swatches.map((s) => (
            <div key={s.name} className="flex flex-col gap-1">
              <div className={`h-16 rounded-md border border-stroke-weak ${s.className}`} />
              <span className="text-tiny text-weak">{s.name}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Logo">
        <Logo className="h-6 self-start" />
        <Logo layout="stacked" className="h-16 self-start" />
      </Section>

      <Section title="Type">
        <Heading level={1}>Heading 1</Heading>
        <Heading level={2}>Heading 2</Heading>
        <Heading level={3}>Heading 3</Heading>
        <Heading level={4}>Heading 4</Heading>
        <Heading level={4} size={5}>Size 5, for parts of a card</Heading>
        <Heading level={4} size={6}>Size 6, for a small title inside a card</Heading>
        <p>Body text. Saturday Coffee Ride leaves from the shop at 9:00 AM.</p>
        <p className="text-weak">Secondary text, for details like distance and pace.</p>
        <p className="text-tiny text-weak">Tiny text, for hints and footnotes.</p>
      </Section>

      <Section title="Buttons">
        {(["brand", "neutral", "destructive"] as const).map((tone) => (
          <div key={tone} className="flex flex-wrap items-center gap-3">
            <Button tone={tone}>Primary</Button>
            <Button tone={tone} variant="secondary">
              Secondary
            </Button>
            <Button tone={tone} variant="tertiary">
              Tertiary
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled>Disabled</Button>
          <Button variant="secondary" disabled>
            Disabled
          </Button>
          <Button variant="tertiary" disabled>
            Disabled
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button>Going</Button>
          <Button variant="secondary">Maybe</Button>
          <Button variant="tertiary" tone="neutral">
            Not going
          </Button>
        </div>
        <Button fullWidth>Full-width button for phones</Button>
      </Section>

      <Section title="Achievement badges">
        {[true, false].map((earned) => (
          <div key={String(earned)} className="flex flex-col gap-4">
            <Heading level={3} size={4}>
              {earned ? "Earned" : "Not earned yet"}
            </Heading>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
              {achievementBadges.map(({ kind, name, text }) => (
                <li key={kind}>
                  <LabeledMedal kind={kind} name={name} text={text} earned={earned} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Section>

      <Section title="Badges and tags">
        <div className="flex flex-wrap gap-2">
          <Badge>Neutral</Badge>
          <Badge tone="brand">WTFNB+ only</Badge>
          <Badge tone="success">Going</Badge>
          <Badge tone="warning">Maybe</Badge>
          <Badge tone="error">Canceled</Badge>
          <Badge tone="info">OBRA</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge size="sm">Small</Badge>
          <Badge size="sm" tone="success">
            Going
          </Badge>
          <Badge size="sm" tone="error">
            Canceled
          </Badge>
          <NavBadge tone="red">{3}</NavBadge>
          <NavBadge tone="red">{120}</NavBadge>
          <NavBadge tone="brand">New</NavBadge>
          <NavBadge tone="neutral">{7}</NavBadge>
          <span className="rounded-sm bg-nav p-2">
            <NavBadge tone="onNav">New</NavBadge>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tag>Gravel</Tag>
          <Tag>No-drop</Tag>
          <Tag>45 miles</Tag>
          <Tag>
            <CoffeeIcon className="size-4 shrink-0" />
            {CAFE_STOP}
          </Tag>
          <Tag size="sm">Small tag</Tag>
          <Tag>
            <EventTypeIcon type="ride" />
            Group ride
          </Tag>
          <Tag>
            <EventTypeIcon type="run" />
            Run
          </Tag>
          <Tag>
            <EventTypeIcon type="community" />
            Skills clinic
          </Tag>
          <Tag>
            <EventTypeIcon type="race" />
            Race
          </Tag>
          <Tag>
            <EventTypeIcon type="off_bike" />
            Off-bike
          </Tag>
          {["Road", "Gravel", "Mountain", "Cyclocross (CX)", "Track", "E-bike", "Bikepacking"].map((name) => (
            <Tag key={name}>
              <DisciplineIcon name={name} />
              {name}
            </Tag>
          ))}
        </div>
        <p className="text-tiny text-weak">Lead and sweep name plates:</p>
        <div className="flex flex-wrap items-center gap-2">
          <RolePlate as={Link} href="/design" role="lead" name="Lee Lead" staff="admin" title={"🌶️\u00a0 Spiciest"} />
          <RolePlate as={Link} href="/design" role="sweep" name="Sam Sweep" staff="event_manager" isMe />
          <RolePlate as={Link} href="/design" role="sweep" name="Someone With A Long Name" title={"☕\u00a0 Café connoisseur"} />
          <RolePlate role="sweep" name={null} />
          <RolePlate as="button" type="button" role="lead" name={null} action="Choose" />
          <RolePlate as="button" type="button" role="sweep" name={null} action="Review volunteers" longAction />
        </div>
        <p className="text-tiny text-weak">Ratings to give and to read:</p>
        <div className="flex flex-wrap items-start gap-8">
          <RatingInput legend="The event" name="demo-stars" labels={starLabels} defaultValue={4} />
          <RatingInput legend="How spicy was it really?" name="demo-spice" kind="spice" labels={spiceLabels} defaultValue={2} />
          <div className="flex flex-col gap-2">
            <RatingMarks value={4} max={5} />
            <RatingMarks value={3.5} max={5} />
            <RatingMarks kind="spice" value={2} max={3} />
          </div>
        </div>
        <p className="text-tiny text-weak">Filter tags (tap to switch on and off):</p>
        <FilterTagDemo />
      </Section>

      <Section title="Alerts">
        <Alert tone="success" title="You're going">
          We added this ride to your events.
        </Alert>
        <Alert tone="info" title="Check your email">
          We sent a sign-in link to alex.admin@example.com.
        </Alert>
        <Alert tone="warning" title="Weather watch">
          Rain is likely. The organizer will post an update by 7 AM.
        </Alert>
        <Alert tone="error" canceled title="This event has been canceled" />
        <Alert tone="brand" title="WTFNB+ only">
          This ride is for women, trans, femme and non-binary riders.
        </Alert>
        <Alert tone="neutral" title="Imported from OBRA">
          Details come from the OBRA calendar and update daily.
        </Alert>
      </Section>

      <Section title="Card">
        <Card className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Eyebrow>Sat, Jan 10 · 9:00 AM</Eyebrow>
            <Heading level={4}>Saturday Coffee Ride</Heading>
            <p className="text-weak">River City Bicycles on SE MLK · 25 or 45 miles</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Tag>Road</Tag>
            <Tag>
            <CoffeeIcon className="size-4 shrink-0" />
            {CAFE_STOP}
          </Tag>
            <Badge tone="success">Going</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Avatar name="Lee Lead" />
            <div className="flex flex-col">
              <span>
                <StaffName staff="admin">Lee Lead</StaffName>
              </span>
              <span className="text-tiny text-weak">Ride lead, 16–18 mph group</span>
            </div>
          </div>
        </Card>
        <Card size="sm" strip={{ tone: "error", content: <><CanceledIcon className="size-4 shrink-0" /> Canceled</> }}>
          <p className="text-small">A red strip, when a card is about something canceled.</p>
        </Card>
        <Card size="sm" strip={{ tone: "warning", content: <><CalendarIcon className="size-4 shrink-0" /> Rescheduled · was Sat, Jan 9</> }}>
          <p className="text-small">A yellow strip, when something changed.</p>
        </Card>
        <Card size="sm" strip={{ tone: "warning", content: <><ChangeIcon kind="place" /> New location · was The fountain</> }}>
          <p className="text-small">The same for a new location.</p>
        </Card>
        <Card size="sm" strip={{ tone: "warning", content: <><ChangeIcon kind="route" /> New route</> }}>
          <p className="text-small">And for a new route.</p>
        </Card>
        {(
          [
            ["featured", "brand", "Featured"],
            ["needs_lead", "info", "Needs a lead"],
            ["popular", "success", "Popular"],
          ] as const
        ).map(([kind, tone, label]) => (
          <Card key={kind} size="sm" strip={{ tone, content: <><HighlightIcon kind={kind} /> {label}</> }}>
            <p className="text-small">For an event that should stand out. Each reason has its own color and icon.</p>
          </Card>
        ))}
      </Section>

      <Section title="Action list">
        <ActionList title="Admin" icon={ShieldIcon} label="Example actions" count={1} countLabel="1 waiting">
          <ActionRow icon={PersonAddIcon} count={1} countLabel="1 waiting">
            Leads and sweeps
          </ActionRow>
          <ActionRow icon={CopyIcon}>Duplicate</ActionRow>
          <ActionRow icon={PencilIcon}>Edit event</ActionRow>
          <ActionRow icon={CanceledIcon} tone="destructive">Cancel event</ActionRow>
        </ActionList>
      </Section>

      <Section title="Accordion">
        <Accordion title="Needs a lead or sweep" count={2}>
          <p className="text-small text-weak">What&apos;s inside shows when it&apos;s open.</p>
        </Accordion>
      </Section>

      <Section title="Tooltip">
        <Tooltip text="Shows on hover, tap or keyboard focus.">
          <Badge size="sm" tone="brand">
            Hover or tap
          </Badge>
        </Tooltip>
      </Section>

      <Section title="Bars">
        <BarList
          label="Example"
          bars={[
            { label: "Group ride", value: 24 },
            { label: "Race", value: 9 },
            { label: "Off-bike", value: 0 },
          ]}
        />
      </Section>

      <Section title="Search">
        <SearchInputDemo />
      </Section>

      <Section title="View switch">
        <ViewSwitch
          label="Example"
          views={[
            { href: "/design", label: "List", icon: ListIcon, current: true },
            { href: "/design?view=calendar", label: "Calendar", icon: CalendarIcon, current: false },
          ]}
        />
      </Section>

      <Section title="Drawer">
        <DrawerExample />
      </Section>

      <Section title="Confirm pop-up">
        <ConfirmDialogExample />
      </Section>

      <Section title="Empty states">
        <EmptyStateExample />
      </Section>

      <Section title="Links, dividers and icons">
        <p>
          Read the <TextLink as={Link} href="/design">club ride guidelines</TextLink> before your first ride.
        </p>
        <Divider />
        <div className="flex flex-wrap items-center gap-4">
          <CheckIcon className="size-6 text-icon" />
          <XIcon className="size-6 text-icon" />
          <PlusIcon className="size-6 text-icon" />
          <ChevronDownIcon className="size-6 text-icon" />
          <ShieldLockIcon className="size-6 text-icon" />
          <NoteLockIcon className="size-6 text-icon" />
          <PrintIcon className="size-6 text-icon" />
          <DownloadIcon className="size-6 text-icon" />
          <InfoIcon className="size-6 text-icon-info" />
          <SuccessIcon className="size-6 text-icon-success" />
          <WarningIcon className="size-6 text-icon-warning" />
          <ErrorIcon className="size-6 text-icon-error" />
          <CanceledIcon className="size-6 text-icon-error" />
        </div>
      </Section>

      <Section title="Form fields">
        <form className="flex flex-col gap-6">
          <TextInput label="Email address" type="email" placeholder="you@example.com" hint="We'll email you a sign-in link." />
          <TextInput label="Name" error="Please enter your name" />
          <TextInput label="Note for the organizer" optional />
          <Select label="Pace group" defaultValue="">
            <option value="" disabled>
              Choose a pace group
            </option>
            <option>14–16 mph</option>
            <option>16–18 mph</option>
            <option>18–20 mph</option>
          </Select>
          <TextInput label="Event name" defaultValue="Saturday Coffee Ride" disabled />
          <TextArea label="Comments" optional />
          <ChoiceGroup legend="I'm at this race to">
            <Checkbox label="Race" name="role" defaultChecked />
            <Checkbox label="Volunteer" name="role" />
            <Checkbox label="Spectate" name="role" />
          </ChoiceGroup>
          <Switch label="Recurring?" defaultChecked />
          <ChoiceGroup legend="Distance units" hint="Used for distances and speeds across the app.">
            <Radio label="Miles" name="units" defaultChecked />
            <Radio label="Kilometres" name="units" />
          </ChoiceGroup>
          <ChoiceGroup legend="Appearance" hint="A few short choices, joined." marker={false} joined>
            <RadioSegment label="Match device" icon={<DevicesIcon />} name="appearance-joined" defaultChecked />
            <RadioSegment label="Light" icon={<SunIcon />} name="appearance-joined" />
            <RadioSegment label="Dark" icon={<MoonIcon />} name="appearance-joined" />
          </ChoiceGroup>
          <ChoiceGroup legend="Units" legendHidden hint="Joined, without icons or a label." marker={false} joined>
            <RadioSegment label="Miles" name="units-joined" defaultChecked />
            <RadioSegment label="Kilometers" name="units-joined" />
          </ChoiceGroup>
          <ChoiceGroup legend="Ride type" error="Please choose a ride type">
            <Radio label="No-drop" name="ride-type" />
            <Radio label={vibeLabels.spicy} name="ride-type" />
            <Radio label="Not sure yet" name="ride-type" hint="You can change it later" />
          </ChoiceGroup>
          <ChoiceGroup legend="Disabled choices" optional>
            <Checkbox label="Checked and disabled" defaultChecked disabled />
            <Checkbox label="Disabled" disabled />
          </ChoiceGroup>
        </form>
      </Section>
    </main>
  );
}
