"use client";

import { useActionState } from "react";
import type { ObraState } from "@/app/(members)/admin/obra/actions";
import { Alert, Button, type ButtonProps } from "@/components/ui";

/** A button that runs one action and shows how it went. */
export function ObraButton({
  action,
  busyLabel = "Working…",
  children,
  ...button
}: { action: () => Promise<ObraState>; busyLabel?: string } & Pick<ButtonProps, "variant" | "tone" | "size" | "children">) {
  const [state, run, busy] = useActionState<ObraState>(() => action(), { status: "idle" });
  return (
    <form action={run} className="flex flex-col items-start gap-4">
      <Button type="submit" disabled={busy} {...button}>
        {busy ? busyLabel : children}
      </Button>
      {state.message && !busy && (
        <Alert tone={state.status === "error" ? "error" : "success"} title={state.message} />
      )}
    </form>
  );
}
