import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLink, Avatar, Badge, ButtonLink, Card, ExternalLink, Heading, ShieldLockIcon, Tag } from "@/components/ui";
import { EarnedBadges } from "@/components/Achievements";
import { LeadingSection } from "@/components/LeadingSection";
import { getAchievements } from "@/lib/badges";
import { getMember } from "@/lib/members";
import { praises } from "@/lib/ratings";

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
  const [{ id }, { event }] = await Promise.all([params, searchParams]);
  const member = await getMember(id);
  if (!member) notFound();
  const earned = await getAchievements(id, true);
  const fromEvent = typeof event === "string" && /^[0-9a-f-]{36}$/i.test(event) ? event : null;

  return (
    <>
      {fromEvent ? (
        <ArrowLink as={Link} href={`/events/${fromEvent}`}>
          Back to the event
        </ArrowLink>
      ) : (
        member.isMe && (
          <ArrowLink as={Link} href="/profile">
            Profile
          </ArrowLink>
        )
      )}
      <Card className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-6">
          <Avatar name={member.name} src={member.photo} size="lg" />
          <div className="flex flex-col gap-3">
            <Heading level={1} size={2}>
              {member.name}
            </Heading>
            {(member.admin || member.wtfnb) && (
              <div className="flex flex-wrap gap-2">
                {member.admin && <Badge size="sm">Admin</Badge>}
                {member.wtfnb && (
                  <Badge size="sm" tone="brand">
                    {member.wtfnb === "admins" && <ShieldLockIcon className="size-4 shrink-0" />}
                    {member.wtfnb === "admins" ? "WTFNB+ · only admins see this" : "WTFNB+"}
                  </Badge>
                )}
              </div>
            )}
            {member.earned.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {member.earned.map((p) => (
                  <Tag key={p} size="sm">
                    {praises[p].title}
                  </Tag>
                ))}
              </div>
            )}
          </div>
        </div>
        {member.slackUrl ? (
          <p>
            <ExternalLink url={member.slackUrl}>{member.isMe ? "Your Slack profile" : "Message on Slack"}</ExternalLink>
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
      </Card>
      <LeadingSection earned={earned.praise} leading={member.leading} name={member.name} isMe={member.isMe} />
      <EarnedBadges earned={earned} />
    </>
  );
}
