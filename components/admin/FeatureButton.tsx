"use client";

import { useState, useTransition } from "react";
import { featureEvent, type FeatureState } from "@/app/(members)/events/[id]/feature-actions";
import { ActionRow, Alert, StarIcon } from "@/components/ui";

/** Makes an event's card stand out as "Featured", or stops it. */
export function FeatureButton({ id, featured }: { id: string; featured: boolean }) {
  const [state, setState] = useState<FeatureState>({ status: "idle" });
  const [busy, start] = useTransition();
  return (
    <>
      <ActionRow icon={StarIcon} disabled={busy} onClick={() => start(async () => setState(await featureEvent(id, !featured)))}>
        {featured ? "Stop featuring this event" : "Feature this event"}
      </ActionRow>
      {state.status === "error" && (
        <div className="px-4 pb-4">
          <Alert tone="error" title={state.message} />
        </div>
      )}
    </>
  );
}
