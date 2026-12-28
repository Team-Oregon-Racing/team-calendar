import { resetField } from "@/app/(members)/admin/obra/actions";
import { ObraButton } from "@/components/admin/ObraButton";
import { Alert, Card, Heading } from "@/components/ui";
import type { ObraInfo } from "@/lib/admin-events";
import { formatShortDate, formatShortDay, formatTime } from "@/lib/format";

const labels: Record<string, string> = {
  title: "Title",
  date: "Date",
  location: "Place",
  discipline: "Discipline",
  website: "Website",
  organizer: "Organizer",
};

/** On the edit page of an imported race: where it came from, and which fields the sync leaves alone. */
export function ObraPanel({ id, obra }: { id: string; obra: ObraInfo }) {
  return (
    <Card className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Heading level={2} size={4}>
          From {obra.from}
        </Heading>
        <p className="text-small text-weak">
          {obra.lastSync && `Last synced ${formatShortDate(obra.lastSync)}, ${formatTime(obra.lastSync)}. `}
          {obra.from} keeps the title, date, place, discipline and website up to date until you change them here. Everything
          else is yours.
        </p>
      </div>
      {obra.dropped && (
        <Alert tone="warning" title={`No longer on ${obra.from}'s calendar`}>
          Check with the organizer, then cancel it below or keep it on the Integrations tab of the Admin page.
        </Alert>
      )}
      {obra.pinned.length > 0 && (
        <div className="flex flex-col gap-3">
          <p className="text-small font-semibold text-strong">Changed by an admin, so the sync leaves these alone</p>
          <ul className="flex flex-col gap-3">
            {obra.pinned.map((field) => (
              <li key={field} className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-small text-strong">
                  {labels[field] ?? field}
                  <span className="text-weak"> · {itSays(field, obra)}</span>
                </span>
                <ObraButton action={resetField.bind(null, id, field)} variant="secondary" size="sm">
                  Reset to {obra.from} default
                </ObraButton>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function itSays(field: string, { from, values: v }: ObraInfo) {
  if (field === "organizer") return `${from}: matched by website`;
  const value =
    field === "date"
      ? v.start_date === v.end_date
        ? formatShortDay(v.start_date)
        : `${formatShortDay(v.start_date)} – ${formatShortDay(v.end_date)}`
      : { title: v.title, location: v.location, discipline: v.discipline, website: v.website }[field];
  return `${from}: ${value || "nothing"}`;
}
