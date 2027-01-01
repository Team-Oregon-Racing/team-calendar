import type { ComponentPropsWithoutRef, ElementType } from "react";
import { Avatar } from "./Avatar";
import { cn } from "./cn";
import type { Staff } from "@/lib/staff";
import { StaffShield } from "./StaffName";

const roles = {
  lead: { label: "Lead", tone: "bg-fill-brand-weak text-brand" },
  sweep: { label: "Sweep", tone: "bg-fill-weak text-strong" },
};

/**
 * Name plate for a ride's lead or sweep: the role, then a tiny photo and the
 * name. Both roles' labels are as wide, so stacked plates line up. A rounded
 * rectangle, so it never looks like a tag or a status. Pass
 * `as={Link}` and an `href` to make the whole plate lead to their profile.
 * `title` is one they've earned, in its own section at the end, or under the
 * name on phones, where names need the room. With no `name`, it's a dashed,
 * empty spot; pass `as="button"` and an `action`, such as "Choose", when it can be filled from here.
 * `longAction` leaves out "Not yet assigned" on phones, where both don't fit.
 */
export function RolePlate<T extends ElementType = "span">({
  as,
  role,
  name,
  photo,
  staff,
  isMe,
  title,
  action,
  longAction,
  ...props
}: {
  as?: T;
  role: keyof typeof roles;
  name: string | null;
  /** From avatarUrl(). */
  photo?: string | null;
  /** Puts a shield after the name of an admin or event manager. */
  staff?: Staff | null;
  isMe?: boolean;
  title?: string | null;
  action?: string;
  longAction?: boolean;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "role" | "name" | "staff" | "title" | "action" | "longAction" | "className" | "children">) {
  const Component: ElementType = as ?? "span";
  const { label, tone } = roles[role];
  return (
    <Component
      className={cn(
        "inline-flex min-h-10 max-w-full items-stretch overflow-hidden rounded-sm border text-small",
        name ? "border-stroke-weak bg-raised" : "border-dashed border-stroke-strong",
        as && "state-layer cursor-pointer text-left",
      )}
      {...props}
    >
      <span className={cn("flex min-w-16 shrink-0 items-center px-2 text-tiny font-semibold", name ? tone : "text-weak")}>{label}</span>{" "}
      <span className={cn("flex min-w-0 items-center gap-2 px-2", longAction && "max-sm:hidden")}>
        {name && <Avatar name={name} src={photo} size="xs" />}
        <span className={cn("flex min-w-0 flex-col", title && "max-sm:py-1")}>
          <span className="flex min-w-0 items-center gap-1">
            <span className={cn("truncate", name ? "font-semibold text-strong" : "text-weak")}>{name ?? "Not yet assigned"}</span>
            <StaffShield staff={staff} />
            {isMe && <span className="shrink-0 text-weak">(you)</span>}
          </span>
          {title && <span className="text-tiny text-weak sm:hidden">{title}</span>}
        </span>
      </span>
      {title && (
        <>
          {" "}
          <span className="flex shrink-0 items-center border-l border-stroke-weak px-2 text-tiny text-weak max-sm:hidden">{title}</span>
        </>
      )}
      {action && (
        <>
          {" "}
          <span className="flex shrink-0 items-center pr-3 pl-1 text-tiny font-semibold text-brand underline underline-offset-2">{action}</span>
        </>
      )}
    </Component>
  );
}
