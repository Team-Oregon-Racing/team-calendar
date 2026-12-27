import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLink, Avatar, Badge, ButtonLink, Card, ExternalLink, Heading, RatingMarks, ShieldLockIcon, Tag } from "@/components/ui";
import { EarnedBadges } from "@/components/Achievements";
import { getAchievements } from "@/lib/badges";
import { getMember, type LeadingRating, type MemberProfile } from "@/lib/members";
import { praises, type Praise } from "@/lib/ratings";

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
      <EarnedBadges earned={earned} />
      {member.leading && <Leading member={member} leading={member.leading} />}
    </>
  );
}

/** How they do as a lead or sweep, for themselves and admins. */
function Leading({ member, leading }: { member: MemberProfile; leading: LeadingRating }) {
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Heading level={2} size={4}>
          As a lead and sweep
        </Heading>
        <p className="text-tiny text-weak">
          {member.isMe ? "Only you and admins see this" : `Only ${member.name} and admins see this`}, and never who said it.
        </p>
      </div>
      {!leading.ready ? (
        <p className="text-small text-weak">Your ratings show once 3 people have rated you.</p>
      ) : (
        <>
          <p className="text-small text-weak">
            <RatingMarks value={leading.stars} max={5} /> <span className="font-semibold text-strong">{leading.stars}</span> from{" "}
            {leading.people} {leading.people === 1 ? "person" : "people"}
          </p>
          {Object.keys(leading.praise).length > 0 && (
            <ul className="flex flex-col gap-1 text-small text-strong">
              {(Object.keys(praises) as Praise[])
                .filter((p) => leading.praise[p])
                .sort((a, b) => leading.praise[b]! - leading.praise[a]!)
                .map((p) => (
                  <li key={p}>
                    {praises[p].label} <span className="text-weak">({leading.praise[p]})</span>
                  </li>
                ))}
            </ul>
          )}
          {leading.comments.length > 0 && (
            <ul className="flex flex-col gap-2 border-t border-stroke-weak pt-4">
              {leading.comments.map((c, i) => (
                <li key={i} className="text-small whitespace-pre-line text-strong">
                  &ldquo;{c}&rdquo;
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
