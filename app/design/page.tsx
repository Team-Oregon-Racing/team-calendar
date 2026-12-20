import type { Metadata } from "next";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  ChoiceGroup,
  Eyebrow,
  Heading,
  Radio,
  Select,
  Tag,
  TextArea,
  TextInput,
} from "@/components/ui";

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
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-stroke-weak pt-8">
      <Heading level={3}>{title}</Heading>
      {children}
    </section>
  );
}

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

      <Section title="Type">
        <Heading level={1}>Heading 1</Heading>
        <Heading level={2}>Heading 2</Heading>
        <Heading level={3}>Heading 3</Heading>
        <Heading level={4}>Heading 4</Heading>
        <p>Body text. Saturday Coffee Ride leaves from the shop at 9:00 AM.</p>
        <p className="text-weak">Secondary text, for details like distance and pace.</p>
        <p className="text-tiny text-weak">Tiny text, for hints and footnotes.</p>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Going</Button>
          <Button variant="secondary">Maybe</Button>
          <Button variant="tertiary">Cancel</Button>
          <Button variant="danger">Cancel event</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </div>
        <Button fullWidth>Full-width button for phones</Button>
      </Section>

      <Section title="Badges and tags">
        <div className="flex flex-wrap gap-2">
          <Badge>Neutral</Badge>
          <Badge tone="brand">WTFNB+ only</Badge>
          <Badge tone="success">Going</Badge>
          <Badge tone="warning">Maybe</Badge>
          <Badge tone="error">Canceled</Badge>
          <Badge tone="info">From OBRA</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <Tag>Gravel</Tag>
          <Tag>No-drop</Tag>
          <Tag>45 mi</Tag>
          <Tag>Café ride</Tag>
        </div>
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
        <Alert tone="error" title="This event has been canceled" />
      </Section>

      <Section title="Card">
        <Card className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Eyebrow>Sat, Jan 10 · 9:00 AM</Eyebrow>
            <Heading level={4}>Saturday Coffee Ride</Heading>
            <p className="text-weak">River City Bicycles · 25 or 45 mi</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Tag>Road</Tag>
            <Tag>Café ride</Tag>
            <Badge tone="success">Going</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Avatar name="Lee Lead" />
            <div className="flex flex-col">
              <span>Lee Lead</span>
              <span className="text-tiny text-weak">Ride lead, 16–18 mph group</span>
            </div>
          </div>
        </Card>
      </Section>

      <Section title="Form fields">
        <form className="flex flex-col gap-6">
          <TextInput label="Email address" type="email" placeholder="you@example.com" hint="We'll email you a sign-in link." />
          <TextInput label="Name" error="Enter your name" />
          <TextInput label="Note for the organizer" optional />
          <Select label="Pace group" defaultValue="">
            <option value="" disabled>
              Choose a pace group
            </option>
            <option>14–16 mph</option>
            <option>16–18 mph</option>
            <option>18–20 mph</option>
          </Select>
          <TextArea label="Comments" optional />
          <ChoiceGroup legend="I'm at this race to">
            <Checkbox label="Race" name="role" defaultChecked />
            <Checkbox label="Volunteer" name="role" />
            <Checkbox label="Spectate" name="role" />
          </ChoiceGroup>
          <ChoiceGroup legend="Distance units">
            <Radio label="Miles" name="units" defaultChecked />
            <Radio label="Kilometres" name="units" />
          </ChoiceGroup>
        </form>
      </Section>
    </main>
  );
}
