import type { ReactNode } from "react";
import { cn } from "./cn";

// Achievement badges drawn for this app: a chainring with a picture inside.

export type MedalKind = "first" | "rolling" | "warm" | "regular" | "bigring" | "century" | "dayone" | "placed" | "hunter" | "podium" | "champagne" | "topstep";

const medals: Record<MedalKind, { color: string; art: ReactNode }> = {
  // A road heading for the hills
  first: {
    color: "text-fill-info",
    art: (
      <>
        <path d="M17 33l8-10 6 7 5-6 11 9" />
        <path d="M27 46l3-13M37 46l-3-13M32 45v-3M32 38v-2" />
      </>
    ),
  },
  // A wheel at speed
  rolling: {
    color: "text-fill-success",
    art: (
      <>
        <circle cx="36" cy="32" r="11" />
        <path d="M36 21v22M25 32h22M28.2 24.2l15.6 15.6M43.8 24.2L28.2 39.8" strokeWidth="1.5" />
        <path d="M16 26h6M14 32h7M16 38h6" />
      </>
    ),
  },
  warm: {
    color: "text-fill-error",
    art: (
      <>
        <path d="M33 17c1 7 10 10 10 19a11 11 0 0 1-22 0c0-5 3-7 4-11 3 1 4 3 4 5 3-3 5-7 4-13z" />
        <path d="M32 46c-3 0-5-2-5-5 0-3 3-4 5-7 2 3 5 4 5 7 0 3-2 5-5 5z" />
      </>
    ),
  },
  // A bolt
  regular: { color: "text-fill-brand", art: <path d="M35 16L21 35h10l-2 13 14-19H33z" fill="currentColor" /> },
  // A chainring with its crank arm
  bigring: {
    color: "text-fill-strong",
    art: (
      <>
        <circle cx="29" cy="30" r="13" pathLength={28} strokeWidth="4" strokeDasharray="1 1" strokeLinecap="butt" />
        <circle cx="29" cy="30" r="10.5" />
        <circle cx="29" cy="30" r="3" />
        <path d="M31.5 32.5L44 45M40 48l7-6" strokeWidth="4" />
      </>
    ),
  },
  // A crown over the number
  century: {
    color: "text-fill-yellow",
    art: (
      <>
        <path d="M23 28l-2-11 7 5 4-7 4 7 7-5-2 11z" fill="currentColor" />
        <path d="M21 35v11M18.5 37l2.5-2" strokeWidth="3" />
        <rect x="26" y="35" width="8" height="11" rx="4" strokeWidth="3" />
        <rect x="38" y="35" width="8" height="11" rx="4" strokeWidth="3" />
      </>
    ),
  },
  // A race number
  placed: {
    color: "text-fill-brand",
    art: (
      <>
        <rect x="17" y="21" width="30" height="23" rx="3" />
        <path d="M22 26h.01M42 26h.01" strokeWidth="3" />
        <path d="M27 29l-3 10M34 29l-3 10M23 32h12M22 36h12M41 30v9M39 32l2-2" strokeWidth="2" />
      </>
    ),
  },
  // Points jersey
  hunter: {
    color: "text-fill-success",
    art: (
      <>
        <path d="M25 18l-9 6 4 7 4-2v17h16V29l4 2 4-7-9-6c-1 3-3 4-7 4s-6-1-7-4z" />
        <path d="M29 28h.01M36 31h.01M29 35h.01M36 38h.01M29 41h.01" strokeWidth="4" />
      </>
    ),
  },
  podium: {
    color: "text-fill-warning",
    art: <path d="M26 45V27h12v18M26 34H15v11h34v-8H38M30 17l2.5-2v7" />,
  },
  // A bottle, popped
  champagne: {
    color: "text-fill-strong",
    art: (
      <>
        <path d="M30 23h5v6c0 3 4 4 4 8v11H26V37c0-4 4-5 4-8zM26 38h13" />
        <path d="M32.5 18v-2M25 20l-3-3M40 20l3-3M21 26h-3M44 26h3" />
      </>
    ),
  },
  // A cup
  topstep: {
    color: "text-fill-yellow",
    art: (
      <>
        <path d="M24 18h16v9a8 8 0 0 1-16 0z" fill="currentColor" />
        <path d="M24 21h-6c0 6 2 9 7 9M40 21h6c0 6-2 9-7 9M32 35v7M25 46h14M28 42h8" />
      </>
    ),
  },
  // Sunrise
  dayone: {
    color: "text-fill-warning",
    art: (
      <>
        <path d="M23 38a9 9 0 0 1 18 0" fill="currentColor" />
        <path d="M15 38h34M21 44h22M32 19v5M18.5 24.5l3.5 3.5M45.5 24.5L42 28" />
      </>
    ),
  },
};

/** An achievement's picture. Not earned yet, it's only an outline. Always say its name beside it. */
export function Medal({ kind, earned = true, className }: { kind: MedalKind; earned?: boolean; className?: string }) {
  const { color, art } = medals[kind];
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden
      focusable="false"
      className={cn("size-16 shrink-0", earned ? color : "text-weak opacity-60", className)}
    >
      {earned ? (
        <>
          <circle cx="32" cy="32" r="28.5" fill="none" stroke="currentColor" strokeWidth="5" pathLength={40} strokeDasharray="1.1 0.9" />
          <circle cx="32" cy="32" r="27.5" fill="currentColor" />
        </>
      ) : (
        <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
      )}
      <g
        className={earned ? (color === "text-fill-yellow" ? "on-yellow" : "text-on-fill") : undefined}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {earned && <circle cx="32" cy="32" r="24" strokeWidth="1" opacity="0.5" />}
        {art}
      </g>
    </svg>
  );
}
