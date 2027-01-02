import type { ReactNode } from "react";
import { ActionList, ShieldIcon } from "@/components/ui";

/** Sets what admins and event managers can do apart from what every member sees. Fill it with ActionRows. */
export function AdminBar({
  label = "Admin",
  waiting = 0,
  children,
}: {
  label?: string;
  /** Lead and sweep spots with volunteers to answer, so a closed list still says so. */
  waiting?: number;
  children: ReactNode;
}) {
  return (
    <ActionList title={label} icon={ShieldIcon} label={`${label} tools`} count={waiting} countLabel={`${waiting} with volunteers waiting`}>
      {children}
    </ActionList>
  );
}
