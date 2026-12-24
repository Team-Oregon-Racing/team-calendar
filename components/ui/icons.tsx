import type { SVGProps } from "react";

// Simple line icons drawn for this app (not taken from the design kit).
// They use the text colour around them, so set colour with a text-* class.

type IconProps = SVGProps<SVGSVGElement>;

function Icon({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Icon>
  );
}

export function XIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Icon>
  );
}

export function FilterIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 5h16l-6.5 7.5V19l-3-1.5v-5L4 5z" />
    </Icon>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 9l6 6 6-6" />
    </Icon>
  );
}

// Main navigation
export function ListIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
    </Icon>
  );
}

export function CalendarIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </Icon>
  );
}

export function BookmarkIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6.5 3.5h11v17L12 16.5l-5.5 4z" />
    </Icon>
  );
}

export function PersonIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20.5c.5-3.7 3.7-5.5 8-5.5s7.5 1.8 8 5.5" />
    </Icon>
  );
}

export function ShieldIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3l7.5 3v5.5c0 4.5-3 7.8-7.5 9.5-4.5-1.7-7.5-5-7.5-9.5V6z" />
    </Icon>
  );
}

/** Virtual events. Our own drawing: platforms' logos aren't ours to use. */
export function ScreenIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M12 16.5v3.5M8 20h8" />
    </Icon>
  );
}

/** Leaving through a door. */
export function SignOutIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9.5" />
    </Icon>
  );
}

/** Repeating events. */
export function RepeatIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 11V9.5a3 3 0 0 1 3-3h12M16 3.5l3 3-3 3M20 13v1.5a3 3 0 0 1-3 3H5M8 20.5l-3-3 3-3" />
    </Icon>
  );
}

// Disciplines
/** Road: a road into the distance. */
export function RoadIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9 4L4 20M15 4l5 16M12 4.5v2.5M12 11v3M12 18v2" />
    </Icon>
  );
}

/** Gravel: a pile of stones. */
export function GravelIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9.5 10.5l1.5-4h3.5l1.5 4zM3.5 19l1.5-5h4.5l1.5 5zM13.5 19l1-5H19l2 5z" />
    </Icon>
  );
}

/** Mountain: two peaks. */
export function MountainIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2.5 19.5L9.5 6l4 7.5 2-3 6 9z" />
    </Icon>
  );
}

/** Cyclocross: a barrier to jump. */
export function BarrierIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 6v14M19 6v14M5 8.5h14M5 13.5h14" />
    </Icon>
  );
}

/** Track: an oval velodrome. */
export function TrackIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="2.5" y="6" width="19" height="12" rx="6" />
      <path d="M8.5 12h7" />
    </Icon>
  );
}

/** E-bike: a lightning bolt. */
export function BoltIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M13 3L5.5 13.5H11L10 21l8-11h-5.5z" />
    </Icon>
  );
}

/** Bikepacking: a packed bag. */
export function BackpackIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 20.5V11a6 6 0 0 1 12 0v9.5zM9.5 5.5V3.5h5v2M9 20.5V15h6v5.5M10 10.5h4" />
    </Icon>
  );
}

/** After a link that leaves the calendar. */
export function ExternalIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </Icon>
  );
}

/** Used for errors. */
export function ErrorIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 2.5h8l5.5 5.5v8L16 21.5H8L2.5 16V8z" />
      <path d="M9 9l6 6M15 9l-6 6" />
    </Icon>
  );
}

/** Used for warnings. */
export function WarningIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3L2 20.5h20z" />
      <path d="M12 10v4M12 17.25v.25" />
    </Icon>
  );
}

/** Used for success messages. */
export function SuccessIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M8 12.5l2.75 2.75L16 10" />
    </Icon>
  );
}

/** Used for information and neutral messages. */
export function InfoIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 11v5.5M12 7.75V8" />
    </Icon>
  );
}

/** A shield with a padlock inside, for things only admins can see. */
export function ShieldLockIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 2.5l8 3v6c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10v-6l8-3z" />
      <path d="M10 11V9.25a2 2 0 0 1 4 0V11" strokeWidth={1.75} />
      <rect x="8.25" y="10.75" width="7.5" height="5.5" rx="1" fill="currentColor" stroke="none" />
    </Icon>
  );
}
