"use client";

import { useState, useTransition } from "react";
import type { ObraState } from "@/app/(members)/admin/obra/actions";
import { saveRoundupTime } from "@/app/(members)/admin/slack-actions";
import { Alert, Button, Select, Switch } from "@/components/ui";
import { formatClock, formatWeekday } from "@/lib/format";
import type { RoundupTime } from "@/lib/roundup-time";

/** Monday first, as on the calendar. */
const DAYS = [1, 2, 3, 4, 5, 6, 0];

/** When the weekly roundup posts itself, and a way to change that. */
export function RoundupSettings({ saved }: { saved: RoundupTime }) {
  const [editing, setEditing] = useState(false);
  const [time, setTime] = useState(saved);
  const [state, setState] = useState<ObraState>({ status: "idle" });
  const [busy, start] = useTransition();
  const change = (part: Partial<RoundupTime>) => setTime({ ...time, ...part });

  function open() {
    setTime(saved);
    setState({ status: "idle" });
    setEditing(true);
  }

  function save() {
    start(async () => {
      const result = await saveRoundupTime(time);
      setState(result);
      if (result.status === "done") setEditing(false);
    });
  }

  if (!editing) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-semibold text-strong">
            {saved.on
              ? `Posts on ${formatWeekday(saved.day)}s around ${formatClock(`${saved.hour}:00`)}`
              : "Must be posted manually"}
          </p>
          <Button variant="secondary" size="sm" onClick={open}>
            Change
          </Button>
        </div>
        {state.status === "done" && <Alert tone="success" title="Saved" onDismiss={() => setState({ status: "idle" })} />}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-4">
      <Switch label="Schedule" checked={time.on} onChange={(e) => change({ on: e.target.checked })} />
      {time.on && (
        <div className="grid w-full gap-4 sm:grid-cols-2">
          <Select label="Day" marker={false} value={time.day} onChange={(e) => change({ day: Number(e.target.value) })}>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {formatWeekday(d)}
              </option>
            ))}
          </Select>
          <Select
            label="Time"
            marker={false}
            hint="It goes out within an hour of this."
            value={time.hour}
            onChange={(e) => change({ hour: Number(e.target.value) })}
          >
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {formatClock(`${h}:00`)}
              </option>
            ))}
          </Select>
        </div>
      )}
      {state.status === "error" && <Alert tone="error" title={state.message ?? "That didn't save."} />}
      <div className="flex flex-wrap gap-3">
        <Button size="sm" disabled={busy} onClick={save}>
          {busy ? "Saving…" : "Save"}
        </Button>
        <Button variant="secondary" size="sm" disabled={busy} onClick={() => setEditing(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
