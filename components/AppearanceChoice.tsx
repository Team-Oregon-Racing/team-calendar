"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { ChoiceGroup, DevicesIcon, MoonIcon, RadioSegment, SunIcon } from "@/components/ui";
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
  const option = (value: Appearance, label: string, icon: ReactNode) => (
    <RadioSegment
      name="appearance"
      value={value}
      label={label}
      icon={icon}
      checked={current === value}
      onChange={() => choose(value)}
    />
  );

  return (
    <ChoiceGroup legend="Appearance" hint="Saved on this device only." marker={false} joined>
      {option("system", "Match device", <DevicesIcon />)}
      {option("light", "Light", <SunIcon />)}
      {option("dark", "Dark", <MoonIcon />)}
    </ChoiceGroup>
  );
}
