import type { ComponentProps, ReactNode } from "react";
import { Card, Heading, LabeledMedal } from "@/components/ui";
import { helperBadges, levels, mixBadges, raceBadges, type Achievements } from "@/lib/badges";
import { formatResult, formatShortDate } from "@/lib/format";

const count = (n: number, thing: string, things = `${thing}s`) => `${n} ${n === 1 ? thing : things}`;
const eventCount = (n: number) => count(n, "event");
const times = (n: number) => (n === 1 ? "once" : `${n} times`);
const helperCounts = (a: Achievements) =>
  [a.leads > 0 && `led ${times(a.leads)}`, a.sweeps > 0 && `swept ${times(a.sweeps)}`].filter(Boolean).join(" · ");
const raceCounts = (a: Achievements) => [count(a.finishes, "finish", "finishes"), count(a.podiums, "podium"), count(a.wins, "win")].join(" · ");

/** Your own badges in Profile: earned ones, and what's next. */
export function MyAchievements({ mine }: { mine: Achievements }) {
  const next = levels.find((l) => l.events > mine.events);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-small text-weak">
        Badges count past events you said you were going to, led, swept or were added to. If you couldn&apos;t make it, say
        so on the event&apos;s page. Everyone on the team can see your badges and totals, including from WTFNB+ only
        events. Admins only events are left out of what they see.
      </p>
      <Card className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={4}>
            Events you&apos;ve been to: {mine.events}
          </Heading>
          <p className="text-small text-weak">
            {next ? `${next.events - mine.events} more to earn ${next.name}.` : "You've earned every one."}
          </p>
        </div>
        <Grid>
          {levels.map((l) => {
            const earned = mine.events >= l.events;
            return <Item key={l.kind} kind={l.kind} name={l.name} earned={earned} text={eventCount(l.events)} />;
          })}
        </Grid>
      </Card>
      <Card className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={4}>
            Leading and sweeping
          </Heading>
          <p className="text-small text-weak">
            {helperCounts(mine)
              ? `You've ${helperCounts(mine).replace(" · ", " and ")}.`
              : "Volunteer to lead or sweep on any Team Oregon ride or run that needs someone."}
          </p>
        </div>
        <Grid>
          {helperBadges.map((b) => (
            <Item key={b.kind} kind={b.kind} name={b.name} text={b.text} earned={mine[b.count] >= b.needed} />
          ))}
        </Grid>
      </Card>
      <Card className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={4}>
            Racing
          </Heading>
          <p className="text-small text-weak">
            {mine.results.length > 0
              ? raceCounts(mine)
              : "When you rate a race you were at, say if you finished and what place you came in. The top 3 is a podium."}
          </p>
        </div>
        <Grid>
          {raceBadges.map((b) => (
            <Item key={b.kind} kind={b.kind} name={b.name} text={b.text} earned={mine[b.count] >= b.needed} />
          ))}
        </Grid>
        {mine.results.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-stroke-weak pt-4">
            <Heading level={3} size={4}>
              Your results
            </Heading>
            <p className="text-tiny text-weak">Only you see this list. The team sees your counts and badges.</p>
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
      <Card className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={4}>
            Mix it up
          </Heading>
          <p className="text-small text-weak">
            {mine.kinds} of 4 kinds of event and {mine.months} of 12 months so far. A week is Monday to Sunday.
          </p>
        </div>
        <Grid>
          {mixBadges.map((b) => (
            <Item key={b.kind} kind={b.kind} name={b.name} text={b.text} earned={mine[b.count] >= b.needed} />
          ))}
        </Grid>
      </Card>
      <Card className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <Heading level={2} size={4}>
            There from the start
          </Heading>
          <p className="text-small text-weak">Go to the very first date of a recurring event to earn Day one.</p>
        </div>
        <Grid>
          {mine.firsts.length === 0 && <Item kind="dayone" name="Day one" earned={false} text="First in a series" />}
          <Firsts firsts={mine.firsts} />
        </Grid>
      </Card>
    </div>
  );
}

/** What a member has earned, on their profile. Nothing at all until there's one. */
export function EarnedBadges({ earned }: { earned: Achievements }) {
  const top = levels.filter((l) => earned.events >= l.events);
  const counted = [...helperBadges, ...raceBadges, ...mixBadges].filter((b) => earned[b.count] >= b.needed);
  if (top.length + counted.length === 0) return null;
  return (
    <Card className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={2} size={4}>
          Achievements
        </Heading>
        <p className="text-small text-weak">
          {[eventCount(earned.events), helperCounts(earned), earned.finishes > 0 && raceCounts(earned)].filter(Boolean).join(" · ")}
        </p>
      </div>
      <Grid>
        {top.map((l) => (
          <Item key={l.kind} kind={l.kind} name={l.name} earned text={eventCount(l.events)} />
        ))}
        {counted.map((b) => (
          <Item key={b.kind} kind={b.kind} name={b.name} earned text={b.text} />
        ))}
        <Firsts firsts={earned.firsts} />
      </Grid>
    </Card>
  );
}

function Firsts({ firsts }: { firsts: Achievements["firsts"] }) {
  return firsts.map((f) => (
    <Item
      key={`${f.title} ${f.startsAt.getTime()}`}
      kind="dayone"
      name="Day one"
      earned
      text={`${f.title}, ${formatShortDate(f.startsAt)}`}
    />
  ));
}

const Grid = ({ children }: { children: ReactNode }) => (
  <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">{children}</ul>
);

function Item(props: ComponentProps<typeof LabeledMedal>) {
  return (
    <li>
      <LabeledMedal {...props} />
    </li>
  );
}
