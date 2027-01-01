import { Card } from "@/components/ui";
import { percent } from "@/lib/format";

type Totals = { attended: number; /** All of them, nobody-went ones too. */ events: number; people: number; teamSize: number; average: string };

/** The three main numbers at the top of a report. The landing page shows it too, with sample numbers. They're bigger when the card is wide. */
export function ReportTotals({ attended, events, people, teamSize, average }: Totals) {
  return (
    <Card className="@container">
      <dl className="grid grid-cols-3 gap-4">
        <Big label="Events attended" value={attended} note={`of ${events} ${events === 1 ? "event" : "events"}`} />
        <Big label="Turnout" value={percent(people, teamSize)} note={`${people} of ${teamSize} members`} />
        <Big label="Average" value={average} note={average === "1" ? "person per event" : "people per event"} />
      </dl>
    </Card>
  );
}

function Big({ label, value, note }: { label: string; value: number | string; note: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-small text-weak">{label}</dt>
      <dd className="text-h2 @md:text-h1 print:text-h1 font-semibold text-strong">{value}</dd>
      <dd className="text-tiny text-weak">{note}</dd>
    </div>
  );
}
