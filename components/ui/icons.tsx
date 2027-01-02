import type { SVGProps } from "react";

// Simple line icons drawn for this app (not taken from the design kit).
// They use the text colour around them, so set colour with a text-* class.

export type IconProps = SVGProps<SVGSVGElement>;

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

export function StarIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z" />
    </Icon>
  );
}

export function PencilIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 20l1-4.5L16 4.5l3.5 3.5-11 11zM13.5 7l3.5 3.5" />
    </Icon>
  );
}

/** Two sheets, for making a copy. */
export function CopyIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5.5 15H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v.5" />
    </Icon>
  );
}

/** A clipboard with a list, for whoever organizes an event. */
export function ClipboardIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8.5 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-1.5" />
      <rect x="8.5" y="3" width="7" height="4" rx="1.25" />
      <path d="M9 12h6M9 16h4" />
    </Icon>
  );
}

/** A globe, for websites. */
export function GlobeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18" />
    </Icon>
  );
}

/** Two links of a chain. */
export function LinkIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M10 7H7.5a5 5 0 0 0 0 10H10M14 7h2.5a5 5 0 0 1 0 10H14M8.5 12h7" />
    </Icon>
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

/** A crossed-out circle. */
export function CanceledIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M5.5 5.5l13 13" />
    </Icon>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L20.5 20.5" />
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

export function PinIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 21c4.5-4.6 7-8 7-11.2a7 7 0 1 0-14 0C5 13 7.5 16.4 12 21z" />
      <circle cx="12" cy="9.8" r="2.5" />
    </Icon>
  );
}

/** Two stops joined by a winding road. */
export function RouteIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="5.5" cy="18.5" r="2.5" />
      <circle cx="18.5" cy="5.5" r="2.5" />
      <path d="M8 18.5h8.25a3.25 3.25 0 0 0 0-6.5h-8.5a3.25 3.25 0 0 1 0-6.5H16" />
    </Icon>
  );
}

/** A cup on a saucer, for café stops. One wisp of steam: two look like eyes. */
export function CoffeeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 8h12.5v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16.5 9.5h1a2.5 2.5 0 0 1 0 5h-1.25" />
      <path d="M3 21.5h15" />
      <path d="M10.25 4.75c-1.2-.9 1.2-2 0-3.25" />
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

export function PersonAddIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="10" cy="8" r="4" />
      <path d="M2.5 20.5c.5-3.7 3.4-5.5 7.5-5.5s7 1.8 7.5 5.5M19.5 7v7M16 10.5h7" />
    </Icon>
  );
}

export function TrendingIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />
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

/** Two people side by side, for a group ride. As thin as the bikes, since it's beside them. */
export function GroupIcon(props: IconProps) {
  return (
    <Icon strokeWidth={1.6} {...props}>
      <circle cx="8.5" cy="8" r="3.75" />
      <path d="M1.5 19.5c.4-3.9 3.1-5.75 7-5.75s6.6 1.85 7 5.75" />
      {/* The one behind stops short of the one in front. */}
      <path d="M14.75 4.6a3.75 3.75 0 1 1 0 6.8M17.25 13.9c3.1.3 5 2.2 5.25 5.6" />
    </Icon>
  );
}

/**
 * A running shoe, heel up, for a group run. As thin as the bikes. The sharp bend
 * above the toe is what makes it read as a shoe when it's small. One path, so the
 * lines don't darken where they meet.
 */
export function ShoeIcon(props: IconProps) {
  return (
    <Icon strokeWidth={1.6} {...props}>
      <path d="M2 7L7 3.4C7.8 2.8 8.6 3 9 3.8L10.4 6.8L12.4 5C12.8 4.6 13.2 4.5 13.6 4.5H14.4C15 4.5 15.4 4.8 15.5 5.4L16.4 12.6L20.6 14.4C22.4 15.2 22.5 17.1 20.8 17.8C17.6 19.2 13 19.9 10.2 17.2C8.4 15 8 13 5.4 11.4C3 10 2 9 2 7zM4.8 5C8.4 7.8 9.2 11.2 11.4 14.2C13.6 16.8 17.6 16.9 21.9 16M12.8 8.2H15.9M13.2 10.9H16.2" />
    </Icon>
  );
}

/** Two speech bubbles, for an off-bike event: a dinner, a meeting or a talk. */
export function ChatIcon(props: IconProps) {
  return (
    <Icon strokeWidth={1.6} {...props}>
      <path d="M4.5 3.5h9a2.5 2.5 0 0 1 2.5 2.5v4a2.5 2.5 0 0 1-2.5 2.5H8l-3.5 3v-3A2.5 2.5 0 0 1 2 10V6a2.5 2.5 0 0 1 2.5-2.5zM19 8.5a2.5 2.5 0 0 1 3 2.5v4a2.5 2.5 0 0 1-2.5 2.5v3l-3.5-3h-4a2.5 2.5 0 0 1-2.2-1.5" />
    </Icon>
  );
}

/** A graduation cap with its tassel, for a skills clinic. As thin as the bikes, in one path like the shoe. */
export function CapIcon(props: IconProps) {
  return (
    <Icon strokeWidth={1.6} {...props}>
      <path d="M11 4L21.8 7.6L13 13.2L2.2 9.2zM6.6 11V15.6C8 18.4 15.4 18.8 17.6 15.4V10.4M2.2 9.2V15.4M1.4 18.4L2.2 15.4L3.2 18.4z" />
    </Icon>
  );
}

/**
 * A waving checkered flag, for a race. One solid shape with the light checks cut
 * out, so the dark checks and the outline are the same color where they meet.
 */
export function RaceFlagIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        fill="currentColor"
        stroke="none"
        fillRule="evenodd"
        d="M3.7 4.2V21a.8.8 0 0 0 1.6 0V14.72C10 12.9 14.6 17 20.8 14.54a.8.8 0 0 0 .5-.74V3.8a.8.8 0 0 0-1.1-.74C14.5 5.35 9.5 1 4.15 3.48a.8.8 0 0 0-.45.72zM5.3 3.85L6.57 3.58L7.83 3.49L9.1 3.55L9.1 6.86L7.83 6.81L6.57 6.9L5.3 7.2zM12.9 4.16L14.17 4.37L15.43 4.51L16.7 4.55L16.7 7.88L15.43 7.84L14.17 7.7L12.9 7.49zM9.1 6.86L10.37 7.02L11.63 7.25L12.9 7.49L12.9 10.82L11.63 10.57L10.37 10.35L9.1 10.18zM16.7 7.88L17.97 7.79L19.23 7.54L20.5 7.22L20.5 10.54L19.23 10.89L17.97 11.13L16.7 11.22zM5.3 10.56L6.57 10.23L7.83 10.12L9.1 10.18L9.1 13.49L7.83 13.44L6.57 13.56L5.3 13.92zM12.9 10.82L14.17 11.03L15.43 11.17L16.7 11.22L16.7 14.55L15.43 14.51L14.17 14.36L12.9 14.15z"
      />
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

/** A sun, for light mode. */
export function SunIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </Icon>
  );
}

/** A crescent moon, for dark mode. */
export function MoonIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M20 14.2A8.5 8.5 0 0 1 9.8 4 8.5 8.5 0 1 0 20 14.2Z" />
    </Icon>
  );
}

/** A screen and a phone, for matching the device. */
export function DevicesIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 17H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 5h14a1.5 1.5 0 0 1 1.5 1.5V8M8 20.5h4" />
      <rect x="15" y="11" width="6.5" height="10" rx="1.5" />
    </Icon>
  );
}

/** Sending something on: an arrow leaving a box. */
export function ShareIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 15V3.5M8 7l4-3.5L16 7M7.5 11H6a1.5 1.5 0 0 0-1.5 1.5v6.5A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-6.5A1.5 1.5 0 0 0 18 11h-1.5" />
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

// Disciplines: the same bike each time, with one thing that sets it apart.
// Our own drawings: other apps' sport icons aren't ours to use.
const DROP_BAR = "M14 7h2.5a1.75 1.75 0 0 1 0 3.5";
const FLAT_BAR = "M13.5 6.5h3.5";

function BikeIcon({
  bar = DROP_BAR,
  up = 0,
  children,
  ...props
}: IconProps & { bar?: string; up?: number }) {
  return (
    <Icon strokeWidth={1.4} {...props}>
      <g transform={up ? `translate(0 ${-up})` : undefined}>
        {/* Wheels, frame, seat, fork and handlebar. One path, as the text colour is slightly see-through and crossing lines would show. */}
        <path
          d={`M1.5 16a4 4 0 1 0 8 0a4 4 0 1 0-8 0M14.5 16a4 4 0 1 0 8 0a4 4 0 1 0-8 0M5.5 16l3.5-6h6L11.5 16zM11.5 16L8 7.5M6.5 7.5h3M18.5 16L15 7${bar}`}
        />
      </g>
      {children}
    </Icon>
  );
}

/** Road: the plain bike, with drop bars. */
export function RoadIcon(props: IconProps) {
  return <BikeIcon {...props} />;
}

/** Gravel: loose stones under the wheels. */
export function GravelIcon(props: IconProps) {
  return (
    <BikeIcon up={3.5} {...props}>
      <path d="M3 20h.01M7.5 21.5h.01M12 20h.01M16.5 21.5h.01M21 20h.01" strokeWidth={2.4} />
    </BikeIcon>
  );
}

/** Mountain: flat bars, in front of two peaks. Wider than the others, so set its height only. */
export function MountainIcon(props: IconProps) {
  return (
    <BikeIcon bar={FLAT_BAR} viewBox="-9 0 33 24" {...props}>
      {/* Stops short of the back wheel, so the bike looks nearer. */}
      <path d="M-8 14.5L-3 7l2.6 3.4 2-2 1.3 1.4" />
    </BikeIcon>
  );
}

/** Cyclocross: over a barrier. */
export function CyclocrossIcon(props: IconProps) {
  return (
    <BikeIcon up={5} {...props}>
      <path d="M8 22.5v-5M16 22.5v-5M6.5 18.5h11" />
    </BikeIcon>
  );
}

/** Track: a solid disc for a back wheel. */
export function TrackIcon(props: IconProps) {
  return (
    <BikeIcon {...props}>
      <circle cx="5.5" cy="16" r="4" fill="currentColor" stroke="none" />
    </BikeIcon>
  );
}

/** E-bike: a lightning bolt in front. Wider than the others, so set its height only. */
export function EbikeIcon(props: IconProps) {
  return (
    <BikeIcon bar={FLAT_BAR} viewBox="0 0 30 24" {...props}>
      <path d="M27 2L22.25 8H25l-1 5 5-6.25h-2.9z" fill="currentColor" stroke="none" />
    </BikeIcon>
  );
}

/** Bikepacking: bags in the frame, behind the seat and on the bars. */
export function BikepackingIcon(props: IconProps) {
  return (
    <BikeIcon {...props}>
      <path d="M9 10h6l-3.5 6z" fill="currentColor" stroke="none" />
      <rect x="1.5" y="5.5" width="5.5" height="3.5" rx="1" fill="currentColor" stroke="none" />
      <rect x="15.5" y="5.5" width="5" height="5" rx="1.25" fill="currentColor" stroke="none" />
    </BikeIcon>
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

/** Used for errors: a filled circle with an exclamation point cut out of it. */
export function ErrorIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        fill="currentColor"
        stroke="none"
        fillRule="evenodd"
        d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zM10.75 7.5a1.25 1.25 0 0 1 2.5 0v5a1.25 1.25 0 0 1-2.5 0zM12 15a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8z"
      />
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

/** A written note with a padlock on its corner, for notes only the member can see. */
export function NoteLockIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9.5 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M8 7.5h6M8 12h3" />
      <path d="M15 16v-1.25a2 2 0 0 1 4 0V16" strokeWidth={1.75} />
      <rect x="12.75" y="15.5" width="8.5" height="6.5" rx="1.25" fill="currentColor" stroke="none" />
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

export function PrintIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <path d="M7 14h10v7H7z" />
    </Icon>
  );
}

export function DownloadIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3v12M7 10.5l5 5 5-5M4 20.5h16" />
    </Icon>
  );
}
