"use client";

import { useSyncExternalStore } from "react";
import { ChoiceGroup, Radio } from "@/components/ui";
import { APPEARANCE_KEY as KEY, type Appearance } from "@/lib/appearance";

function read(): Appearance {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function choose(value: Appearance) {
  try {
    if (value === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, value);
  } catch {
    // Private browsing can block storage; the choice then lasts for this page only.
  }
  if (value === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = value;
  listeners.forEach((l) => l());
}

/** System, light or dark, applied straight away. */
export function AppearanceChoice() {
  const current = useSyncExternalStore(subscribe, read, () => "system" as const);
  const option = (value: Appearance, label: string, hint?: string) => (
    <Radio
      name="appearance"
      value={value}
      label={label}
      hint={hint}
      checked={current === value}
      onChange={() => choose(value)}
    />
  );

  return (
    <ChoiceGroup legend="Appearance" hint="Saved on this device only." marker={false}>
      {option("system", "Match this device", "Light or dark, following your phone or computer setting.")}
      {option("light", "Light")}
      {option("dark", "Dark")}
    </ChoiceGroup>
  );
}
