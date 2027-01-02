import type { ReactNode } from "react";
import { ActionList } from "@/components/ui";

/** Sets what admins and event managers can do apart from what every member sees. Fill it with ActionRows. */
export function AdminBar({ label = "Admin", children }: { label?: string; children: ReactNode }) {
  return (
    <ActionList title={label} label={`${label} tools`}>
      {children}
    </ActionList>
  );
}
