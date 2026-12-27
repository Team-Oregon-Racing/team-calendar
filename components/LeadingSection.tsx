import { BadgeGrid } from "@/components/BadgeGrid";
import { Card, Heading, RatingMarks } from "@/components/ui";
import { praiseBadges } from "@/lib/badges";
import type { LeadingRating } from "@/lib/members";
import type { Praise } from "@/lib/ratings";

type Props = {
  /** What they've been praised for enough to earn its badge. */
  earned: Praise[];
  /** Their rating and quotes, which the database gives only to themselves and admins. */
  leading: LeadingRating | null;
  /** Whose page it is, for who else sees the rating. */
  name: string;
  isMe: boolean;
  /** Also show the badges they haven't earned yet, in gray. */
  showAll?: boolean;
};

/** How riders find them as a lead or sweep: badges for everyone, and the rating and quotes for themselves and admins. */
export function LeadingSection({ earned, leading, name, isMe, showAll = false }: Props) {
  const votes = leading?.ready ? leading.praise : {};
  const all = praiseBadges.map(({ kind, name, text, praise }) => {
    const times = votes[praise];
    return {
      key: kind,
      kind,
      name,
      text: times ? `Praised ${times === 1 ? "once" : `${times} times`}` : text,
      earned: earned.includes(praise),
      // Ones on their way, for those who may see them.
      show: showAll || !!times || earned.includes(praise),
    };
  });
  const shown = all.filter((b) => b.show).map(({ key, kind, name, text, earned }) => ({ key, kind, name, text, earned }));
  if (shown.length === 0 && !leading) return null;
  return (
    <Card className="flex flex-col gap-6">
      <Heading level={2} size={4}>
        Leading and sweeping
      </Heading>
      <BadgeGrid badges={shown} />
      {leading && (
        <div className="flex flex-col gap-4 border-t border-stroke-weak pt-4">
          {leading.ready ? (
            <>
              <p className="text-small text-weak">
                <RatingMarks value={leading.stars} max={5} />{" "}
                <span className="font-semibold text-strong">{leading.stars}</span> from {leading.people}{" "}
                {leading.people === 1 ? "person" : "people"}
              </p>
              {leading.comments.map((c, i) => (
                <blockquote key={i} className="border-l-2 border-stroke-strong pl-4 whitespace-pre-line text-strong">
                  &ldquo;{c}&rdquo;
                </blockquote>
              ))}
            </>
          ) : (
            <p className="text-small text-weak">Your rating shows once 3 people have rated you.</p>
          )}
          <p className="text-tiny text-weak">
            {isMe ? "Only you and admins see your rating and quotes." : `Only ${name} and admins see this rating and the quotes.`}
          </p>
        </div>
      )}
    </Card>
  );
}
