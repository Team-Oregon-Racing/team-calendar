"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLink, ButtonLink, ChevronDownIcon, Drawer, Heading, NavBadge, cn } from "@/components/ui";
import { addMonths, formatMonth, formatMonthName } from "@/lib/format";

/**
 * The month's name, between links to the ones either side. Tapping the name
 * opens a drawer to jump to any month of any year, or back to today. `first` and `last` are where
 * the calendar ends, if it does.
 */
export function MonthNav({
  month,
  thisMonth,
  base,
  first,
  last,
  newMonths = [],
}: {
  /** All months are like "2027-01". */
  month: string;
  thisMonth: string;
  /** A month's address, up to the month itself, such as "/calendar?month=". */
  base: string;
  first?: string;
  last?: string;
  /** Months with events marked "New". */
  newMonths?: string[];
}) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const inRange = (m: string) => (!first || m >= first) && (!last || m <= last);
  const prev = addMonths(month, -1);
  const next = addMonths(month, 1);
  const name = formatMonth(month);

  return (
    <nav aria-label="Months" className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
      <span>
        {inRange(prev) && (
          <ArrowLink
            as={Link}
            href={base + prev}
            scroll={false}
            aria-label={`Previous month, ${formatMonth(prev)}`}
            className="whitespace-nowrap"
          >
            <MonthName month={prev} />
          </ArrowLink>
        )}
      </span>
      <Heading level={2} size={3} className="whitespace-nowrap">
        {inRange(prev) || inRange(next) ? (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              setYear(Number(month.slice(0, 4)));
              setOpen(true);
            }}
            className="state-layer flex h-12 cursor-pointer items-center gap-1 rounded-sm px-2"
          >
            {name}
            <span className="sr-only">, choose another month</span>
            <ChevronDownIcon className="size-5 shrink-0 text-icon" />
          </button>
        ) : (
          name
        )}
      </Heading>
      <span className="text-right">
        {inRange(next) && (
          <ArrowLink
            as={Link}
            arrow="next"
            href={base + next}
            scroll={false}
            aria-label={`Next month, ${formatMonth(next)}`}
            className="whitespace-nowrap"
          >
            <MonthName month={next} />
          </ArrowLink>
        )}
      </span>

      <Drawer open={open} onClose={() => setOpen(false)} title="Go to a month">
        <div className="flex items-center justify-between gap-4">
          <YearButton
            year={year - 1}
            onSelect={setYear}
            disabled={!!first && `${year - 1}-12` < first}
            className="rotate-90"
          />
          <p aria-live="polite" className="text-h3 font-semibold text-strong">
            {year}
          </p>
          <YearButton
            year={year + 1}
            onSelect={setYear}
            disabled={!!last && `${year + 1}-01` > last}
            className="-rotate-90"
          />
        </div>
        <ul className="grid grid-cols-3 gap-2">
          {Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`).map((m) => {
            const box = "flex h-12 items-center justify-center rounded-sm border text-small";
            return (
              <li key={m}>
                {inRange(m) ? (
                  <Link
                    href={base + m}
                    scroll={false}
                    prefetch={false}
                    onClick={() => setOpen(false)}
                    aria-label={`${formatMonth(m)}${m === thisMonth ? ", this month" : ""}${newMonths.includes(m) ? ", new events" : ""}`}
                    aria-current={m === month ? "true" : undefined}
                    className={cn(
                      "state-layer gap-2",
                      box,
                      m === month
                        ? "border-transparent bg-fill-brand font-semibold text-on-fill"
                        : m === thisMonth
                          ? "border-stroke-brand-strong font-semibold text-brand"
                          : "border-stroke-weak text-strong",
                    )}
                  >
                    {formatMonthName(m).slice(0, 3)}
                    {newMonths.includes(m) && m !== month && <NavBadge tone="brand">New</NavBadge>}
                  </Link>
                ) : (
                  <span aria-hidden className={cn(box, "border-transparent text-disabled")}>
                    {formatMonthName(m).slice(0, 3)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <ButtonLink as={Link} href={base + thisMonth} scroll={false} variant="secondary" onClick={() => setOpen(false)}>
          Go to today
        </ButtonLink>
      </Drawer>
    </nav>
  );
}

function YearButton({
  year,
  onSelect,
  disabled,
  className,
}: {
  year: number;
  onSelect: (year: number) => void;
  disabled: boolean;
  /** Which way the arrow points. */
  className: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(year)}
      disabled={disabled}
      aria-label={`Go to ${year}`}
      className="state-layer grid size-12 cursor-pointer place-items-center rounded-sm text-icon disabled:invisible"
    >
      <ChevronDownIcon className={cn("size-6", className)} />
    </button>
  );
}

/** "Nov" on phones, "November" on wider screens. */
function MonthName({ month }: { month: string }) {
  const name = formatMonthName(month);
  return (
    <>
      <span className="sm:hidden">{name.slice(0, 3)}</span>
      <span className="hidden sm:inline">{name}</span>
    </>
  );
}
