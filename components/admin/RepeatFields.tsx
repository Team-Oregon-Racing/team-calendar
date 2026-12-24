"use client";

import { useState } from "react";
import { Button, ChoiceGroup, FilterTag, Select, TextInput } from "@/components/ui";
import { formatShortDay, formatWeekday } from "@/lib/format";
import { latestUntil, noRepeat, ordinal, patternDates, repeatDates, withDefaults, type Repeat } from "@/lib/recurrence";

/** Weeks are listed from Monday. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const FIRST = 10;

/** The repeat pattern for an event, with the dates it makes. Tapping a date skips it. */
export function RepeatFields({
  repeat,
  startDate,
  onChange,
}: {
  repeat: Repeat;
  startDate: string;
  onChange: (repeat: Repeat) => void;
}) {
  const [extra, setExtra] = useState("");
  const [showAll, setShowAll] = useState(false);
  const set = (patch: Partial<Repeat>) => onChange({ ...repeat, ...patch });

  if (!startDate) return <p className="text-small text-weak">To set up a recurring event series, please set an initial starting date first.</p>;

  const filled = withDefaults(repeat, startDate);
  const all = patternDates(repeat, startDate);
  const kept = repeatDates(repeat, startDate);
  const shown = showAll ? all : all.slice(0, FIRST);
  const needsUntil = repeat.pattern !== "custom";
  const toggleDay = (day: number) =>
    set({
      weekdays: filled.weekdays.includes(day) ? filled.weekdays.filter((d) => d !== day) : [...filled.weekdays, day],
    });

  return (
    <>
      <Select
        label="Repeats"
        value={repeat.pattern}
        onChange={(e) => onChange({ ...noRepeat, until: repeat.until, pattern: e.target.value as Repeat["pattern"] })}
      >
        <option value="weekly">Weekly</option>
        <option value="monthly_date">Monthly on the {ordinal(Number(startDate.slice(8)))}</option>
        <option value="monthly_weekday">Monthly on a weekday</option>
        <option value="custom">On dates I choose</option>
      </Select>

      {repeat.pattern === "weekly" && (
        <>
          <Select label="How often" value={String(repeat.interval)} onChange={(e) => set({ interval: Number(e.target.value) })}>
            <option value="1">Every week</option>
            <option value="2">Every 2 weeks</option>
            <option value="3">Every 3 weeks</option>
            <option value="4">Every 4 weeks</option>
          </Select>
          <ChoiceGroup legend="On">
            <div className="flex flex-wrap gap-2">
              {WEEK.map((d) => (
                <FilterTag key={d} selected={filled.weekdays.includes(d)} onClick={() => toggleDay(d)}>
                  {formatWeekday(d)}
                </FilterTag>
              ))}
            </div>
          </ChoiceGroup>
        </>
      )}

      {repeat.pattern === "monthly_weekday" && (
        <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
          <Select label="Which one" value={String(filled.nth)} onChange={(e) => set({ nth: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {ordinal(n)}
              </option>
            ))}
            <option value="-1">Last</option>
          </Select>
          <Select label="Weekday" value={String(filled.weekday)} onChange={(e) => set({ weekday: Number(e.target.value) })}>
            {WEEK.map((d) => (
              <option key={d} value={d}>
                {formatWeekday(d)}
              </option>
            ))}
          </Select>
        </div>
      )}

      {needsUntil && (
        <TextInput
          label="Repeat until"
          missing="Please choose the last date"
          hint="Up to a year after the first date."
          type="date"
          min={startDate}
          max={latestUntil(startDate)}
          value={repeat.until}
          onChange={(e) => set({ until: e.target.value })}
        />
      )}

      <TextInput
        label={repeat.pattern === "custom" ? "Add a date" : "Add an extra date"}
        optional
        type="date"
        min={startDate}
        max={latestUntil(startDate)}
        value={extra}
        onChange={(e) => setExtra(e.target.value)}
        action={
          <Button
            variant="secondary"
            disabled={!extra}
            onClick={() => {
              set({
                extra: [...repeat.extra.filter((d) => d !== extra), extra],
                skipped: repeat.skipped.filter((d) => d !== extra),
              });
              setExtra("");
            }}
          >
            Add
          </Button>
        }
      />

      {all.length > 0 && (
        <ChoiceGroup
          legend={kept.length === 1 ? "1 date" : `${kept.length} dates`}
          hint="Tap a date to skip it. Tap again to put it back."
          marker={false}
        >
          <div className="flex flex-wrap gap-2">
            {shown.map((d) => {
              const on = !repeat.skipped.includes(d);
              return (
                <FilterTag
                  key={d}
                  selected={on}
                  onClick={() => set({ skipped: on ? [...repeat.skipped, d] : repeat.skipped.filter((x) => x !== d) })}
                >
                  {formatShortDay(d)}
                </FilterTag>
              );
            })}
          </div>
          {all.length > FIRST && (
            <div>
              <Button variant="tertiary" size="sm" onClick={() => setShowAll(!showAll)}>
                {showAll ? "Show fewer" : `Show all ${all.length}`}
              </Button>
            </div>
          )}
        </ChoiceGroup>
      )}
    </>
  );
}
