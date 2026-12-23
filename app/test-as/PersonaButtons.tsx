"use client";

import { useActionState } from "react";
import { Alert, Avatar, Button } from "@/components/ui";
import type { Persona } from "@/lib/test-login";
import { switchPersona } from "./actions";

/** One row per sample person, each with a button that signs in as them. */
export function PersonaButtons({ personas }: { personas: Persona[] }) {
  const [state, action, pending] = useActionState(switchPersona, null);
  return (
    <div className="flex flex-col gap-4">
      {state && <Alert tone="error" title={state.message} />}
      <ul className="flex flex-col divide-y divide-stroke-weak">
        {personas.map((p) => (
          <li key={p.email} className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0">
            <Avatar name={p.name} size="sm" />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-small font-semibold text-strong">
                {p.name} <span className="font-normal text-weak">· {p.role}</span>
              </span>
              <span className="text-tiny text-weak">{p.checks}</span>
            </div>
            <form action={action}>
              <input type="hidden" name="email" value={p.email} />
              <Button type="submit" variant="secondary" size="sm" disabled={pending} aria-label={`Test as ${p.name}`}>
                Test as
              </Button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
