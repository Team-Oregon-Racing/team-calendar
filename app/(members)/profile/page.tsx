import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MyAchievements } from "@/components/Achievements";
import { AppearanceChoice } from "@/components/AppearanceChoice";
import { CalendarLinks } from "@/components/CalendarLinks";
import { LeadingSection } from "@/components/LeadingSection";
import { MyDetailsForm } from "@/components/MyDetailsForm";
import { ProfilePhoto } from "@/components/ProfilePhoto";
import { SignOutButton } from "@/components/SignOutButton";
import { Alert, Card, Heading, Tabs, ArrowLink, TextLink } from "@/components/ui";
import { getAchievements } from "@/lib/badges";
import { getMyProfile } from "@/lib/me";
import { getLeading } from "@/lib/members";
import { testLoginEnabled } from "@/lib/test-login";

export const metadata: Metadata = {
  title: "Profile · Team Oregon Calendar",
};

/** The member's own details, calendar links, appearance and sign out. */
export default function ProfilePage({ searchParams }: PageProps<"/profile">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="flex flex-col gap-4">
        <Suspense fallback={null}>
          <BackToEvent searchParams={searchParams} />
        </Suspense>
        <div className="flex items-center justify-between gap-4">
          <Heading level={1}>Profile</Heading>
          <SignOutButton />
        </div>
      </div>
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Profile />
      </Suspense>
    </main>
  );
}

/** For members sent here from an event, such as a WTFNB+ only one. */
async function BackToEvent({ searchParams }: { searchParams: PageProps<"/profile">["searchParams"] }) {
  const { event } = await searchParams;
  if (typeof event !== "string" || !/^[0-9a-f-]{36}$/i.test(event)) return null;
  return (
    <ArrowLink as={Link} href={`/events/${event}`}>
      Back to the event
    </ArrowLink>
  );
}

async function Profile() {
  const profile = await getMyProfile();
  const [achievements, leading] = await Promise.all([getAchievements(profile.id, false), getLeading(profile.id)]);
  const praise = <LeadingSection key="praise" earned={achievements.praise} leading={leading} name={profile.name} isMe />;
  // First for people who lead or sweep, and last for everyone else.
  const helps = !!leading || achievements.praise.length > 0 || achievements.leads + achievements.sweeps > 0;
  return (
    <>
      <Tabs
        label="Profile sections"
        tabs={[
          {
            id: "details",
            label: "Your details",
            content: (
              <Card>
                <div className="flex flex-col gap-8">
                  <ProfilePhoto name={profile.name} photo={profile.photo} />
                  <MyDetailsForm profile={{ name: profile.name, units: profile.units, wtfnb: profile.wtfnb, slackUrl: profile.slackUrl }} />
                  <p className="text-small text-weak">
                    <TextLink as={Link} href={`/members/${profile.id}`}>
                      See your profile
                    </TextLink>{" "}
                    the way other members do.
                  </p>
                </div>
              </Card>
            ),
          },
          { id: "achievements", label: "Achievements", content: (
              <div className="flex flex-col gap-6">
                {helps && praise}
                <MyAchievements mine={achievements} />
                {!helps && praise}
              </div>
            ),
          },
          {
            id: "calendar-links",
            label: "Calendar links",
            content: (
              <div className="flex flex-col gap-4">
                {testLoginEnabled() && (
                  <Alert title="These links don't work in the prototype">
                    You can still add one event at a time: open the event and look for &ldquo;Add to calendar&rdquo;.
                  </Alert>
                )}
                <p className="text-small text-weak">
                  Add one of these to Google Calendar, Apple Calendar or Outlook, and club events appear there and
                  stay up to date. Each link is private to you: anyone who has it can see the calendar, so don&apos;t
                  share it.
                </p>
                <p className="text-small text-weak">
                  Google Calendar checks for changes on its own schedule, often only every 12 to 24 hours, so a new or
                  changed event can take a day to appear there. This site is always up to date.
                </p>
                <Card>
                  <CalendarLinks feeds={profile.feeds} />
                </Card>
              </div>
            ),
          },
          {
            id: "appearance",
            label: "Appearance",
            content: (
              <Card>
                <AppearanceChoice />
              </Card>
            ),
          },
        ]}
      />
      {profile.email && (
        <p className="border-t border-stroke-weak pt-6 text-small text-weak">Signed in as {profile.email}</p>
      )}
    </>
  );
}
