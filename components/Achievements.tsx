import { BadgeGrid } from "@/components/BadgeGrid";
import { Card, Heading } from "@/components/ui";
import { helperBadges, levels, mixBadges, raceBadges, type Achievements, type CountedBadge } from "@/lib/badges";
import { formatResult, formatShortDate } from "@/lib/format";

const eventCount = (n: number) => `${n} ${n === 1 ? "event" : "events"}`;

const counted = (a: Achievements, b: CountedBadge) => ({
  key: b.kind,
  kind: b.kind,
  name: b.name,
  text: b.text,
  earned: a[b.count] >= b.needed,
});

/** Every badge but the ones for praise (see LeadingSection), and whether they've earned it. Day one is there once for each series. */
const badges = (a: Achievements) => [
  ...levels.map((l) => ({ key: l.kind, kind: l.kind, name: l.name, text: eventCount(l.events), earned: a.events >= l.events })),
  ...[...helperBadges, ...raceBadges, ...mixBadges].map((b) => counted(a, b)),
  ...a.firsts.map((f) => ({
    key: `${f.title} ${f.startsAt.getTime()}`,
    kind: "dayone" as const,
    name: "Day one",
    text: `${f.title}, ${formatShortDate(f.startsAt)}`,
    earned: true,
  })),
  ...(a.firsts.length === 0
    ? [{ key: "dayone", kind: "dayone" as const, name: "Day one", text: "First date of a series", earned: false }]
    : []),
];

/** How their races went, newest first. */
function Results({ of, title }: { of: Achievements; title: string }) {
  if (of.results.length === 0) return null;
  return (
    <div className="flex flex-col gap-2 border-t border-stroke-weak pt-4">
      <Heading level={2} size={4}>
        {title}
      </Heading>
      <ul className="flex flex-col gap-2 text-small">
        {of.results.map((r) => (
          <li key={`${r.title} ${r.startsAt.getTime()} ${r.category}`}>
            <strong className="font-semibold text-strong">{formatResult(r)}</strong>{" "}
            <span className="text-weak">{[r.title, r.category, formatShortDate(r.startsAt)].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Your own badges in Profile: earned ones first, then the rest in gray. */
export function MyAchievements({ mine }: { mine: Achievements }) {
  return (
    <Card className="flex flex-col gap-6">
      <Heading level={2} size={4}>
        Badges
      </Heading>
      <BadgeGrid badges={badges(mine)} />
      <Results of={mine} title="Your race results" />
    </Card>
  );
}

/** What a member has earned, as the last part of their profile's card. */
export function EarnedBadges({ earned, isMe }: { earned: Achievements; isMe: boolean }) {
  const theirs = badges(earned).filter((b) => b.earned);
  const none = theirs.length === 0 && earned.results.length === 0;
  return (
    <section className="flex flex-col gap-6 border-t border-stroke-weak pt-6 sm:pt-8">
      <Heading level={2} size={4}>
        Achievements
      </Heading>
      {none ? (
        <p className="text-small text-weak">
          {isMe ? "No badges earned yet. Confirm the events you went to and they'll show up here." : "No badges earned yet."}
        </p>
      ) : (
        <>
          <BadgeGrid badges={theirs} />
          <Results of={earned} title="Race results" />
        </>
      )}
    </section>
  );
}
