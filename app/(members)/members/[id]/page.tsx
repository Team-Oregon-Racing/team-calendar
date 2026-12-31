import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar, Badge, ButtonLink, Card, ExternalLink, Heading, ShieldLockIcon, Tooltip } from "@/components/ui";
import { BackLink, reportHref } from "@/components/BackLink";
import { EarnedBadges } from "@/components/Achievements";
import { LeadingSection } from "@/components/LeadingSection";
import { getAchievements } from "@/lib/badges";
import { getMember } from "@/lib/members";

export const metadata: Metadata = {
  title: "Member · Team Oregon Calendar",
};

/** A member's profile, as other members see it. */
export default function MemberPage({ params, searchParams }: PageProps<"/members/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <Suspense fallback={<p className="text-weak">Loading…</p>}>
        <Member params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Member({ params, searchParams }: Pick<PageProps<"/members/[id]">, "params" | "searchParams">) {
  const [{ id }, { event, from }] = await Promise.all([params, searchParams]);
  const member = await getMember(id);
  if (!member) notFound();
  const earned = await getAchievements(id);
  const fromEvent = typeof event === "string" && /^[0-9a-f-]{36}$/i.test(event) ? event : null;
  const report = reportHref(from);
  // An event keeps where the member came from before it, so they can go all the way back.
  const before = typeof from === "string" ? `?from=${encodeURIComponent(from)}` : "";
  const back = fromEvent
    ? { href: `/events/${fromEvent}${before}`, label: "Back to the event" }
    : report
      ? { href: report, label: "Reports" }
      : member.isMe
        ? { href: "/profile", label: "Profile" }
        : { href: "/", label: "Upcoming" };

  return (
    <>
      <BackLink href={back.href}>{back.label}</BackLink>
      <Card className="flex flex-col gap-6 sm:gap-8">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-6">
            <Avatar name={member.name} src={member.photo} size="lg" />
            <div className="flex flex-col gap-3">
              <Heading level={1} size={2}>
                {member.name}
              </Heading>
              {(member.admin || member.eventManager || member.wtfnb) && (
                <div className="flex flex-wrap gap-2">
                  {member.admin && <Badge size="sm">Admin</Badge>}
                  {member.eventManager && <Badge size="sm">Event manager</Badge>}
                  {member.wtfnb && (
                    <Tooltip text="Only admins can see this tag">
                      <Badge size="sm" tone="brand">
                        <ShieldLockIcon className="size-4 shrink-0" />
                        WTFNB+
                      </Badge>
                    </Tooltip>
                  )}
                </div>
              )}
            </div>
          </div>
          {member.slackUrl ? (
            <p>
              <ExternalLink url={member.slackUrl}>{member.isMe ? "Slack profile" : "Message on Slack"}</ExternalLink>
            </p>
          ) : (
            <p className="text-small text-weak">
              {member.isMe ? "You haven't added your Slack profile yet." : "No Slack profile added yet."}
            </p>
          )}
          {member.isMe && (
            <div>
              <ButtonLink as={Link} href="/profile" size="sm">
                Edit your profile
              </ButtonLink>
            </div>
          )}
        </div>
        <LeadingSection earned={earned.praise} leading={member.leading} name={member.name} isMe={member.isMe} divided />
        <EarnedBadges earned={earned} isMe={member.isMe} />
      </Card>
    </>
  );
}
