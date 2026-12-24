import { PersonaButtons } from "@/app/test-as/PersonaButtons";
import { Alert, Card, Eyebrow, Heading, Logo } from "@/components/ui";
import { PERSONAS } from "@/lib/test-login";

/**
 * What staging shows instead of the email form: a welcome for people trying
 * the calendar from a shared link, with the sample people to sign in as.
 */
export function TesterWelcome() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-col gap-2">
        <Logo layout="stacked" className="mb-6 h-16 self-start" />
        <Eyebrow>Early preview</Eyebrow>
        <Heading level={1}>Try the Team Oregon Calendar</Heading>
        <p className="text-weak">
          One place for the club&apos;s rides, races and get-togethers, where members say what they&apos;re coming to.
          It&apos;s still being built, and we&apos;d like to know what you think.
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <Heading level={2} size={4}>
          Pick someone to be
        </Heading>
        <p className="text-weak">
          These members are made up. Start with Morgan to see what most members will see, then try Alex to run things as
          an admin. Use <strong className="text-strong">Switch person</strong> at the top of any page to change.
        </p>
        <Card size="sm">
          <PersonaButtons personas={PERSONAS} />
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <Heading level={2} size={4}>
          Things to try
        </Heading>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-strong">
          <li>
            <strong>As Morgan:</strong> say you&apos;re going to a ride, look around the calendar, then find your reply
            under My events.
          </li>
          <li>
            <strong>As Riley:</strong> open Foxglove Omnium and change which categories you&apos;re racing.
          </li>
          <li>
            <strong>As Alex:</strong> open Admin and add an event, then switch to Morgan and reply to it. Look at OBRA
            races in Admin too, where race listings come in from OBRA.
          </li>
        </ul>
      </section>

      <Alert tone="info" title="Good to know">
        Everyone trying this shares the same sample people and events, so you may see other people&apos;s changes. Please
        don&apos;t enter real names, emails or private details. Emails and subscribing from your own calendar app
        don&apos;t work here yet.
      </Alert>

      <p className="text-weak">Send your thoughts to the person who shared this link with you. Rough notes are great.</p>
    </main>
  );
}
