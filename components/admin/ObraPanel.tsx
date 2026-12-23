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
          From OBRA
        </Heading>
        <p className="text-small text-weak">
          {obra.lastSync && `Last synced ${formatShortDate(obra.lastSync)}, ${formatTime(obra.lastSync)}. `}
          OBRA keeps the title, date, place, discipline and website up to date until you change them here. Everything
          else is yours.
        </p>
      </div>
      {obra.dropped && (
        <Alert tone="warning" title="No longer on OBRA's calendar">
          Check with the organizer, then cancel it below or keep it from the OBRA races page.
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
                  <span className="text-weak"> · {obraSays(field, obra.values)}</span>
                </span>
                <ObraButton action={resetField.bind(null, id, field)} variant="secondary" size="sm">
                  Reset to OBRA default
                </ObraButton>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function obraSays(field: string, v: ObraInfo["values"]) {
  if (field === "organizer") return "OBRA: matched by website";
  const value =
    field === "date"
      ? v.start_date === v.end_date
        ? formatShortDay(v.start_date)
        : `${formatShortDay(v.start_date)} – ${formatShortDay(v.end_date)}`
      : { title: v.title, location: v.location, discipline: v.discipline, website: v.website }[field];
  return `OBRA: ${value || "nothing"}`;
}
