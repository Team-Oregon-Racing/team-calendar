"use client";

import { useOptimistic, useState, useTransition } from "react";
import { showWsba } from "@/app/(members)/events/[id]/hide-actions";
import { Alert, Switch } from "@/components/ui";

/** Shows or hides races in Washington, everywhere and until changed. Ones the member is part of always show. */
export function WsbaSwitch({ on }: { on: boolean }) {
  const [shown, setShown] = useOptimistic(on);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  return (
    <div className="flex min-h-8 flex-col items-start justify-center gap-3">
      <Switch
        size="sm"
        aria-label="Show WSBA races, in Washington"
        // On a phone it shares a row with two buttons.
        label={
          <>
            WSBA<span className="max-sm:hidden"> races</span>
          </>
        }
        checked={shown}
        onChange={(e) => {
          const next = e.target.checked;
          start(async () => {
            setShown(next);
            const result = await showWsba(next);
            setError(result.status === "error" ? result.message : null);
          });
        }}
      />
      {error && <Alert tone="error" title={error} />}
    </div>
  );
}
