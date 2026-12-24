"use client";

import { useActionState, useState } from "react";
import type { SaveState } from "@/app/(members)/admin/events/actions";
import { withdrawSuggestion } from "@/app/(members)/suggestions/actions";
import { Alert, Button } from "@/components/ui";

const idle: SaveState = { status: "idle" };

/** Takes back a waiting suggestion, after a confirm step. */
export function WithdrawSuggestion({ id }: { id: string }) {
  const [sure, setSure] = useState(false);
  const [state, withdraw, busy] = useActionState(() => withdrawSuggestion(id), idle);

  if (!sure) {
    return (
      <Button variant="tertiary" tone="destructive" size="sm" onClick={() => setSure(true)}>
        Withdraw…
      </Button>
    );
  }
  return (
    <form action={withdraw} className="flex w-full flex-col gap-3">
      <p className="text-small text-strong">Withdraw this suggestion? It&apos;s deleted for good.</p>
      {state.status === "error" && <Alert tone="error" title={state.message} />}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="sm" tone="destructive" disabled={busy}>
          Withdraw
        </Button>
        <Button variant="secondary" tone="neutral" size="sm" onClick={() => setSure(false)}>
          Keep it
        </Button>
      </div>
    </form>
  );
}
