"use client";

import { useState, useTransition } from "react";
import { featureEvent, type FeatureState } from "@/app/(members)/events/[id]/feature-actions";
import { Alert, Button, StarIcon } from "@/components/ui";

/** Adds an event to the highlights at the top of Upcoming, or takes it off. */
export function FeatureButton({ id, featured }: { id: string; featured: boolean }) {
  const [state, setState] = useState<FeatureState>({ status: "idle" });
  const [busy, start] = useTransition();
  return (
    <>
      <Button variant="secondary" size="sm" disabled={busy} onClick={() => start(async () => setState(await featureEvent(id, !featured)))}>
        <StarIcon className="size-4" />
        {featured ? "Stop featuring" : "Feature"}
      </Button>
      {state.status === "error" && (
        <div className="w-full">
          <Alert tone="error" title={state.message} />
        </div>
      )}
    </>
  );
}
