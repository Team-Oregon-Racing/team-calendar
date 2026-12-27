import type { ComponentProps } from "react";
import { Card, Heading, LabeledMedal } from "@/components/ui";
import { helperBadges, levels, mixBadges, raceBadges, type Achievements } from "@/lib/badges";
import { formatResult, formatShortDate } from "@/lib/format";

const count = (n: number, thing: string, things = `${thing}s`) => `${n} ${n === 1 ? thing : things}`;
const eventCount = (n: number) => count(n, "event");
const times = (n: number) => (n === 1 ? "once" : `${n} times`);

/** Such as "12 events · led 3 times · 4 finishes · 1 podium". Leaves out zeros, apart from events. */
const totals = (a: Achievements) =>
  [
    eventCount(a.events),
    a.leads > 0 && `led ${times(a.leads)}`,
    a.sweeps > 0 && `swept ${times(a.sweeps)}`,
    a.finishes > 0 && count(a.finishes, "finish", "finishes"),
    a.podiums > 0 && count(a.podiums, "podium"),
    a.wins > 0 && count(a.wins, "win"),
  ]
    .filter(Boolean)
    .join(" · ");

/** Every badge, and whether they've earned it. Day one is there once for each series. */
const badges = (a: Achievements) => [
  ...levels.map((l) => ({ key: l.kind, kind: l.kind, name: l.name, text: eventCount(l.events), earned: a.events >= l.events })),
  ...[...helperBadges, ...raceBadges, ...mixBadges].map((b) => ({
    key: b.kind,
    kind: b.kind,
    name: b.name,
    text: b.text,
    earned: a[b.count] >= b.needed,
  })),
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

/** Your own badges in Profile: earned ones first, then the rest in gray. */
export function MyAchievements({ mine }: { mine: Achievements }) {
  const all = badges(mine);
  return (
    <Card className="flex flex-col gap-6">
      <p className="text-small text-weak">{totals(mine)}</p>
      <Grid badges={[...all.filter((b) => b.earned), ...all.filter((b) => !b.earned)]} />
      {mine.results.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-stroke-weak pt-4">
          <Heading level={2} size={4}>
            Your results
          </Heading>
          <p className="text-tiny text-weak">Only you see this list.</p>
          <ul className="flex flex-col gap-2 text-small">
            {mine.results.map((r) => (
              <li key={`${r.title} ${r.startsAt.getTime()} ${r.category}`}>
                <strong className="font-semibold text-strong">{formatResult(r)}</strong>{" "}
                <span className="text-weak">
                  {[r.title, r.category, formatShortDate(r.startsAt)].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

/** What a member has earned, on their profile. Nothing at all until there's one. */
export function EarnedBadges({ earned }: { earned: Achievements }) {
  const theirs = badges(earned).filter((b) => b.earned);
  if (theirs.length === 0) return null;
  return (
    <Card className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={2} size={4}>
          Achievements
        </Heading>
        <p className="text-small text-weak">{totals(earned)}</p>
      </div>
      <Grid badges={theirs} />
    </Card>
  );
}

function Grid({ badges }: { badges: (ComponentProps<typeof LabeledMedal> & { key: string })[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
      {badges.map(({ key, ...badge }) => (
        <li key={key}>
          <LabeledMedal {...badge} />
        </li>
      ))}
    </ul>
  );
}
