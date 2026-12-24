import type { ComponentPropsWithoutRef, ElementType } from "react";
import { Avatar } from "./Avatar";
import { cn } from "./cn";

const roles = {
  lead: { label: "Lead", tone: "bg-fill-brand-weak text-brand" },
  sweep: { label: "Sweep", tone: "bg-fill-weak text-strong" },
};

/**
 * Name plate for a ride's lead or sweep: the role, then a tiny photo and the
 * name. A rounded rectangle, so it never looks like a tag or a status. Pass
 * `as={Link}` and an `href` to make the whole plate lead to their profile.
 * `title` is one they've earned, in its own section at the end. With no `name`, it's a dashed, empty spot.
 */
export function RolePlate<T extends ElementType = "span">({
  as,
  role,
  name,
  photo,
  isMe,
  title,
  ...props
}: {
  as?: T;
  role: keyof typeof roles;
  name: string | null;
  /** From avatarUrl(). */
  photo?: string | null;
  isMe?: boolean;
  title?: string | null;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "role" | "name" | "title" | "className" | "children">) {
  const Component: ElementType = as ?? "span";
  const { label, tone } = roles[role];
  return (
    <Component
      className={cn(
        "inline-flex min-h-10 max-w-full items-stretch overflow-hidden rounded-sm border text-small",
        name ? "border-stroke-weak bg-raised" : "border-dashed border-stroke-strong",
        as && "state-layer",
      )}
      {...props}
    >
      <span className={cn("flex shrink-0 items-center px-2 text-tiny font-semibold", name ? tone : "text-weak")}>{label}</span>{" "}
      <span className="flex min-w-0 items-center gap-2 px-2">
        {name && <Avatar name={name} src={photo} size="xs" />}
        <span className="flex min-w-0 gap-1">
          <span className={cn("truncate", name ? "font-semibold text-strong" : "text-weak")}>{name ?? "Not yet assigned"}</span>
          {isMe && <span className="shrink-0 text-weak">(you)</span>}
        </span>
      </span>
      {title && (
        <>
          {" "}
          <span className="flex shrink-0 items-center border-l border-stroke-weak px-2 text-tiny text-weak">{title}</span>
        </>
      )}
    </Component>
  );
}
