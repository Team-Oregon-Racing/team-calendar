import { BadgeGrid } from "@/components/BadgeGrid";
import { Card, Heading, RatingMarks } from "@/components/ui";
import { cn } from "@/components/ui/cn";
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
  /** Part of a bigger card, under a dividing line, rather than a card of its own. */
  divided?: boolean;
};

/** How riders find them as a lead or sweep: badges for everyone, and the rating and quotes for themselves and admins. */
export function LeadingSection({ earned, leading, name, isMe, divided = false }: Props) {
  const shown = praiseBadges
    .filter((b) => earned.includes(b.praise))
    .map(({ kind, name, text }) => ({ key: kind, kind, name, text, earned: true }));
  if (shown.length === 0 && !leading) return null;
  const content = (
    <>
      <Heading level={2} size={4}>
        Leading and sweeping
      </Heading>
      {/* Badges beside the rating and quotes, or above them where it's too narrow. */}
      <div className="flex flex-col gap-6 sm:flex-row sm:gap-8">
        {shown.length > 0 && (
          <div className={cn(leading ? "sm:w-48 sm:shrink-0" : "w-full")}>
            <BadgeGrid badges={shown} stacked={!!leading} />
          </div>
        )}
        {leading && (
          <div className={cn("flex min-w-0 flex-1 flex-col gap-4", shown.length > 0 && "border-stroke-weak sm:border-l sm:pl-8")}>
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
      </div>
    </>
  );
  return divided ? (
    <section className="flex flex-col gap-6 border-t border-stroke-weak pt-6 sm:pt-8">{content}</section>
  ) : (
    <Card className="flex flex-col gap-6">{content}</Card>
  );
}
