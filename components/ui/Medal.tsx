import { useId, type ReactNode } from "react";
import { cn } from "./cn";
import { markShape } from "./Logo";

// Achievement badges illustrated for this app. Like the logo, they're pictures,
// so they have colors of their own that stay the same in dark mode.

export type MedalKind = "first" | "rolling" | "warm" | "regular" | "bigring" | "century" | "dayone" | "allround" | "evergreen" | "hattrick" | "camper" | "loaded" | "idea" | "follow" | "wind" | "piper" | "back" | "broom" | "angel" | "welcome" | "shepherd" | "spiciest" | "pace" | "navigator" | "cafe" | "finish" | "finishes" | "hunter" | "podium" | "champagne" | "topstep";

type Art = {
  /** A round rosette, for praise from other members. Everything else is a hexagon. */
  round?: boolean;
  /** Color blends, top to bottom. `rim` and `sky` are the frame and background. Don't name one `frame`: that's the shape everything is trimmed to. */
  blends: Record<string, string[]> & { rim: string[]; sky: string[] };
  /** Drawn inside the frame. `c` gives a blend's color. */
  scene: (c: (blend: string) => string) => ReactNode;
  /** Drawn on top, where it may stick out of the frame. */
  front?: (c: (blend: string) => string) => ReactNode;
  /** How many it takes, in a band across the lower left corner. */
  band?: { text: string; color: string };
};

const OUTER = "M60 5l47.6 27.5v55L60 115 12.4 87.5v-55z";
const INNER = "M60 11l42.4 24.5v49L60 109 17.6 84.5v-49z";

const n = (v: number) => Math.round(v * 10) / 10;

// The rosette: 16 scallops around a circle.
const SCALLOPS = Array.from({ length: 16 }, (_, i) => {
  const a = ((i + 1) * Math.PI) / 8;
  return `A10.5 10.5 0 0 1 ${n(60 + 50 * Math.cos(a))} ${n(60 + 50 * Math.sin(a))}`;
});
const ROUND_OUTER = `M110 60${SCALLOPS.join("")}z`;
const ROUND_INNER = "M60 15.5a44.5 44.5 0 0 1 0 89a44.5 44.5 0 0 1 0 -89z";

/** Rays spreading out from a point. */
function Rays({ x, y, count, color, opacity }: { x: number; y: number; count: number; color: string; opacity: number }) {
  const at = (a: number) => `${n(x + 100 * Math.cos(a))} ${n(y + 100 * Math.sin(a))}`;
  const step = (2 * Math.PI) / count;
  const d = Array.from({ length: count }, (_, i) => `M${x} ${y}L${at(i * step)}L${at((i + 0.5) * step)}z`).join("");
  return <path d={d} fill={color} opacity={opacity} />;
}

/** Four-pointed twinkles, each as [x, y, size]. */
function Sparkles({ at, color = "#fff" }: { at: [number, number, number][]; color?: string }) {
  const d = at.map(([x, y, s]) => {
    const i = n(s * 0.25);
    return `M${x} ${n(y - s)}L${n(x + i)} ${n(y - i)}L${n(x + s)} ${y}L${n(x + i)} ${n(y + i)}L${x} ${n(y + s)}L${n(x - i)} ${n(y + i)}L${n(x - s)} ${y}L${n(x - i)} ${n(y - i)}z`;
  });
  return <path d={d.join("")} fill={color} />;
}

const medals: Record<MedalKind, Art> = {
  // The road to Mt. Hood
  first: {
    blends: {
      rim: ["#7fe3ff", "#1c6fb0"],
      sky: ["#1b7fc4", "#8fdcf0", "#ffe9b8"],
      snow: ["#ffffff", "#cfe6f7"],
      hill: ["#2fa66a", "#0f5e4a"],
      road: ["#5b6478", "#2b3142"],
    },
    scene: (c) => (
      <>
        <circle cx="86" cy="36" r="9" fill="#fff3c4" />
        <path d="M10 82L60 24l50 58z" fill="#5b7fa8" />
        <path d="M60 24l50 58H66l4-24z" fill="#3f5f8a" />
        <path d="M60 23.6L39 48l7-2 5 7 7-6 6 8 5-7 7 3 4-2z" fill={c("snow")} />
        <path d="M60 23.6L82 49l-6 2-7-3-3 4z" fill="#a9c8e4" />
        <path d="M10 74q24-12 48 0t54-4v44H10z" fill="#1f8a63" />
        <path d="M10 84q28-14 52-2t50-4v36H10z" fill={c("hill")} />
        <path d="M44 77L45.1 79.2L47 81.4L49.5 83.6L52.2 85.8L54.7 87.9L56.7 90.1L58 92.3L58.4 94.5L58 96.7L56.7 98.9L54.9 101.1L52.7 103.2L50.4 105.4L48.2 107.6L46.4 109.8L45 112L75 112L74.2 109.8L73.9 107.6L74 105.4L74.2 103.2L74.4 101.1L74.3 98.9L73.6 96.7L72.2 94.5L70 92.3L66.9 90.1L63.3 87.9L59.2 85.8L55 83.6L51.1 81.4L48 79.2L46 77z" fill={c("road")} />
        <path d="M50.5 82.6L51.9 83.5L53.3 84.5L54.8 85.4L55.5 85.4L54 84.5L52.5 83.5L51.1 82.6zM58.9 88.2L60.5 89.5L61.9 90.8L63.1 92L64.4 92L63.1 90.8L61.6 89.5L59.8 88.2zM64.8 95.2L64.9 96.8L64.7 98.5L64.1 100.1L66.1 100.1L66.6 98.5L66.7 96.8L66.3 95.2zM62.1 103.6L60.6 105.8L59.4 108L58.6 110.2L61.7 110.2L62.3 108L63.3 105.8L64.5 103.6z" fill="#ffd84d" />
        <path d="M27 66l8 14H19zM27 74l10 16H17zM94 62l8 14H86zM94 70l10 17H84z" fill="#0b4638" />
        <path d="M27 66l8 14h-8zM27 76l10 14H27zM94 62l8 14h-8zM94 72l10 15H94z" fill="#14604b" />
      </>
    ),
  },
  // A wheel at speed
  rolling: {
    blends: {
      rim: ["#a4f0b8", "#0b7a63"],
      sky: ["#0c8f7c", "#0a4f5c"],
      tire: ["#3b4256", "#141824"],
      rimmed: ["#f4f8ff", "#8fa2bf"],
    },
    scene: () => (
      <>
        <path d="M0 70L120 10v24L0 94z" fill="#fff" opacity="0.08" />
        <path d="M12 38h30M4 50h26M10 62h22" stroke="#7ff0c0" strokeWidth="4" strokeLinecap="round" />
        <path d="M22 44h16M16 56h12" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        <ellipse cx="68" cy="79" rx="28" ry="4" fill="#052f38" opacity="0.6" />
      </>
    ),
    front: (c) => (
      <>
        <circle cx="68" cy="47" r="30" fill={c("tire")} />
        <circle cx="68" cy="47" r="30" fill="none" stroke="#565f78" strokeWidth="1.5" strokeDasharray="3 3" />
        <circle cx="68" cy="47" r="24" fill="#0d6d6a" stroke={c("rimmed")} strokeWidth="4.5" />
        <path d="M68 25v44M46 47h44M52.4 31.4l31.2 31.2M83.6 31.4L52.4 62.6M59.6 26.7l16.8 40.6M76.4 26.7L59.6 67.3M47.7 38.6l40.6 16.8M47.7 55.4l40.6-16.8" stroke="#dce8f8" strokeWidth="1" />
        <circle cx="68" cy="47" r="5.5" fill="#ff9f43" />
        <circle cx="66.5" cy="45.5" r="2" fill="#ffe0b0" />
        <path d="M44 33a28 28 0 0 1 20-13" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
      </>
    ),
    band: { text: "5", color: "#19b36b" },
  },
  // A flame
  warm: {
    blends: {
      rim: ["#ffc07a", "#a51f4d"],
      sky: ["#5a1846", "#2a0d2e"],
      outer: ["#ff4d4d", "#e0214f"],
      middle: ["#ffb02e", "#ff6b2b"],
      core: ["#fff6c9", "#ffd23f"],
    },
    scene: () => (
      <>
        <circle cx="60" cy="52" r="40" fill="#ff5a3c" opacity="0.18" />
        <circle cx="60" cy="54" r="29" fill="#ff8a3c" opacity="0.22" />
        <path d="M30 48l2-4 2 4-2 4zM88 38l2-4 2 4-2 4zM36 28l1.5-3 1.5 3-1.5 3zM92 62l1.5-3 1.5 3-1.5 3zM26 68l1.5-3 1.5 3-1.5 3z" fill="#ffb02e" />
      </>
    ),
    front: (c) => (
      <>
        <path d="M63 6c3 14 24 25 24 47a27 27 0 0 1-54 0c0-13 9-18 11-29 7 3 9 8 9 13 7-7 13-18 10-31z" fill={c("outer")} />
        <path d="M63 6c3 14 24 25 24 47a27 27 0 0 1-27 27c14-8 20-20 16-36-3-13-14-22-13-38z" fill="#b3134a" opacity="0.55" />
        <path d="M61 30c1 10 15 15 15 30a16 16 0 0 1-32 0c0-8 5-11 7-18 4 2 6 5 6 8 3-4 6-11 4-20z" fill={c("middle")} />
        <path d="M60 52c4 6 8 8 8 15a8 8 0 0 1-16 0c0-7 5-9 8-15z" fill={c("core")} />
      </>
    ),
    band: { text: "10", color: "#f0503c" },
  },
  // Lightning, for someone who keeps the lights on
  regular: {
    blends: {
      rim: ["#c9b6ff", "#3b2fb0"],
      sky: ["#2a1f7a", "#5a4be0", "#9a7bff"],
      bolt: ["#fff27a", "#ffb300"],
      cloud: ["#ffffff", "#b9b4f5"],
    },
    scene: (c) => (
      <>
        <Rays x={60} y={46} count={14} color="#fff" opacity={0.08} />
        <path d="M14 74a11 11 0 0 1 15-14 14 14 0 0 1 25 4 10 10 0 0 1 9 18v40H14z" fill={c("cloud")} opacity="0.9" />
        <path d="M58 80a11 11 0 0 1 11-15 13 13 0 0 1 23-6 12 12 0 0 1 16 12v50H58z" fill={c("cloud")} opacity="0.65" />
        <Sparkles at={[[32, 38, 5], [90, 40, 6], [82, 26, 3]]} />
      </>
    ),
    front: (c) => (
      <>
        <path d="M71 7L36 48h19l-9 33 38-45H64z" fill="#1c1259" opacity="0.35" transform="translate(3 3)" />
        <path d="M71 7L36 48h19l-9 33 38-45H64z" fill={c("bolt")} />
        <path d="M71 7L58 42h20L46 81l38-45H64z" fill="#ff9800" opacity="0.6" />
        <path d="M66 15L42 45" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
      </>
    ),
    band: { text: "25", color: "#ff9d1e" },
  },
  // A chainring with its crank and pedal
  bigring: {
    blends: {
      rim: ["#b8c7dc", "#29364f"],
      sky: ["#2f7fb8", "#123a63"],
      steel: ["#ffffff", "#b4c3d8"],
      crank: ["#ffb03a", "#f0701c"],
    },
    scene: () => (
      <>
        <Rays x={54} y={44} count={12} color="#fff" opacity={0.07} />
        <Sparkles at={[[93, 38, 5]]} />
      </>
    ),
    front: (c) => (
      <>
        <path d="M80.9 41.3L86.5 42.7L86.5 45.3L80.9 46.7L80.4 49.7L85.3 52.8L84.5 55.3L78.7 54.9L77.3 57.6L81.1 62L79.5 64.2L74.1 62L72 64.1L74.2 69.5L72 71.1L67.6 67.3L64.9 68.7L65.3 74.5L62.8 75.3L59.7 70.4L56.7 70.9L55.3 76.5L52.7 76.5L51.3 70.9L48.3 70.4L45.2 75.3L42.7 74.5L43.1 68.7L40.4 67.3L36 71.1L33.8 69.5L36 64.1L33.9 62L28.5 64.2L26.9 62L30.7 57.6L29.3 54.9L23.5 55.3L22.7 52.8L27.6 49.7L27.1 46.7L21.5 45.3L21.5 42.7L27.1 41.3L27.6 38.3L22.7 35.2L23.5 32.7L29.3 33.1L30.7 30.4L26.9 26L28.5 23.8L33.9 26L36 23.9L33.8 18.5L36 16.9L40.4 20.7L43.1 19.3L42.7 13.5L45.2 12.7L48.3 17.6L51.3 17.1L52.7 11.5L55.3 11.5L56.7 17.1L59.7 17.6L62.8 12.7L65.3 13.5L64.9 19.3L67.6 20.7L72 16.9L74.2 18.5L72 23.9L74.1 26L79.5 23.8L81.1 26L77.3 30.4L78.7 33.1L84.5 32.7L85.3 35.2L80.4 38.3zM74 44a20 20 0 1 0 -40 0a20 20 0 1 0 40 0z" fill={c("steel")} fillRule="evenodd" />
        <path d="M54 44L54 23M54 44L74 37.5M54 44L66.3 61M54 44L41.7 61M54 44L34 37.5" stroke="#8fa3bf" strokeWidth="6" />
        <g fill="#3c5270">
          {[[54, 21], [75.9, 36.9], [67.5, 62.6], [40.5, 62.6], [32.1, 36.9]].map(([x, y]) => (
            <circle key={`${x} ${y}`} cx={x} cy={y} r="2" />
          ))}
        </g>
        <path d="M54 44L90 68" stroke="#0d2743" strokeWidth="14" strokeLinecap="round" opacity="0.35" transform="translate(1 2.5)" />
        <path d="M54 44L90 68" stroke="#f58220" strokeWidth="11" strokeLinecap="round" />
        <path d="M54 41L88 63.7" stroke="#ffd08a" strokeWidth="2" strokeLinecap="round" />
        <circle cx="54" cy="44" r="9" fill={c("crank")} />
        <circle cx="54" cy="44" r="4" fill="#26354d" />
        <rect x="78" y="62" width="25" height="13" rx="3" fill="#26354d" />
        <path d="M82 66h17M82 71h17" stroke="#93a7c4" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
    band: { text: "50", color: "#1d6fd1" },
  },
  // A crown
  century: {
    blends: {
      rim: ["#ffe488", "#b3700a"],
      sky: ["#2b0f5c", "#6d1f8f", "#c23a8a"],
      gold: ["#fff0a0", "#ffc21f", "#e08a00"],
    },
    scene: () => (
      <>
        <Rays x={60} y={50} count={16} color="#ffd34d" opacity={0.16} />
        <Sparkles at={[[41, 31, 4], [79, 31, 4]]} color="#fff3c0" />
      </>
    ),
    front: (c) => (
      <>
        <path d="M30 70l-7-36 20 14 17-29 17 29 20-14-7 36z" fill={c("gold")} />
        <path d="M60 19l17 29 20-14-7 36H60z" fill="#c76f00" opacity="0.35" />
        <path d="M43 48l17 22H30zM77 48l13 22H60z" fill="#fff" opacity="0.16" />
        <rect x="29" y="66" width="62" height="10" rx="3" fill="#e39100" />
        <rect x="29" y="66" width="62" height="4" rx="2" fill="#ffdf70" />
        <circle cx="23" cy="33" r="4.5" fill="#ff5d8f" />
        <circle cx="60" cy="17" r="5.5" fill="#4fd0ff" />
        <circle cx="97" cy="33" r="4.5" fill="#ff5d8f" />
        <path d="M60 50l6 8-6 8-6-8z" fill="#ff3f6e" />
        <path d="M60 50l6 8h-12z" fill="#ff9ab5" />
      </>
    ),
    band: { text: "100", color: "#e0327c" },
  },
  // Sunrise over the hills
  dayone: {
    blends: {
      rim: ["#ffd98a", "#c2410c"],
      sky: ["#e2447a", "#ff8a4c", "#ffd76b"],
      sun: ["#fffbe0", "#ffc531"],
      far: ["#a8579f", "#6d3b8f"],
      near: ["#4b2a7b", "#221650"],
    },
    scene: (c) => (
      <>
        <Rays x={60} y={66} count={18} color="#fff3b0" opacity={0.3} />
        <circle cx="60" cy="64" r="29" fill="#fff0a8" opacity="0.35" />
        <circle cx="60" cy="64" r="21" fill={c("sun")} />
        <path d="M24 40h18a4 4 0 0 0-5-5 7 7 0 0 0-12 2zM78 32h20a4 4 0 0 0-5-5 8 8 0 0 0-13 2z" fill="#fff" opacity="0.75" />
        <path d="M10 76l18-14 16 12 16-10 18 12 14-12 20 14v40H10z" fill={c("far")} />
        <path d="M10 86q20-12 42 0t60-6v36H10z" fill={c("near")} />
        <path d="M10 98q26-12 50-2t52-4v26H10z" fill="#160e38" />
        <path d="M42 28q4-4 7 0 3-4 7 0M54 38q3-3 5 0 2-3 5 0" fill="none" stroke="#5a1d58" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  // A wheel, a shoe, a race flag and a coffee
  allround: {
    blends: { rim: ["#ffe9a8", "#b8862a"], sky: ["#ffffff", "#f4f6fb"], shoe: ["#ff8f6b", "#e0452f"], mug: ["#ffffff", "#d5dcea"] },
    scene: () => (
      <>
        <path d="M0 0h60v60H0z" fill="#2f7de0" />
        <path d="M60 0h60v60H60z" fill="#ffb52e" />
        <path d="M0 60h60v60H0z" fill="#1fa37a" />
        <path d="M60 60h60v60H60z" fill="#d6417f" />
        <path d="M60 0v120M0 60h120" stroke="#fff" strokeWidth="3" />
      </>
    ),
    front: (c) => (
      <>
        <circle cx="40" cy="42" r="12.5" fill="none" stroke="#141c33" strokeWidth="4" />
        <path d="M40 31v22M29 42h22M32.2 34.200l15.6 15.600M47.8 34.200L32.2 49.8" stroke="#fff" strokeWidth="1.5" />
        <circle cx="40" cy="42" r="2.5" fill="#fff" />
        <path d="M67 37c3 2 6 1 8-3l4-1 11 10c4 1 7 3 7 7H67z" fill={c("shoe")} />
        <path d="M66 49h32v2.500a2.5 2.5 0 0 1-2.5 2.500h-27a2.5 2.5 0 0 1-2.5-2.500z" fill="#fff" />
        <path d="M79 38l4-2.500M82.5 41l4-2.500M86 44l4-2.5" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M31 67v23" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        <g transform="translate(4 8) scale(0.88)">
          <path d="M30.5 67h22v16h-22z" fill="#fff" />
        <path d="M30.5 67H36v5.300h-5.500zM41.5 67H47v5.300h-5.500zM36 72.300h5.500v5.400H36zM47 72.300h5.500v5.400H47zM30.5 77.700H36V83h-5.500zM41.5 77.700H47V83h-5.500z" fill="#141c33" />
        </g>
        <path d="M88 77h4a4.5 4.5 0 0 1 0 9h-5" fill="none" stroke="#e6ebf5" strokeWidth="3" />
        <path d="M68 74h21v12a7 7 0 0 1-7 7h-7a7 7 0 0 1-7-7z" fill={c("mug")} />
        <ellipse cx="78.5" cy="74.5" rx="10.5" ry="2.5" fill="#6b3a1e" />
        <path d="M75 69q-2-2.5 0-5M82 69q-2-2.5 0-5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  // A fir that stays green through winter, spring, summer and fall
  evergreen: {
    blends: { rim: ["#d8f5b0", "#1d6b45"], sky: ["#8fd0f5", "#5a9fd6"], light: ["#4fc27d", "#17794c"], dark: ["#1f8a58", "#0b4a34"] },
    scene: () => (
      <>
        <path d="M39 0h21v120H39z" fill="#f59ac0" />
        <path d="M60 0h21v120H60z" fill="#ffd257" />
        <path d="M81 0h30v120H81z" fill="#ef8044" />
        <path d="M0 74q30-8 60-2t60-4v52H0z" fill="#0d3d2f" opacity="0.35" />
        <g fill="#fff">
          <circle cx="25" cy="42" r="2" />
          <circle cx="33" cy="50" r="2" />
          <circle cx="23" cy="52" r="1.6" />
          <circle cx="34" cy="36" r="1.6" />
        </g>
        <path d="M86 42q6-3 8 2-5 4-8-2zM92 56q6-3 7 2-5 3-7-2zM86 66q5-3 7 2-5 3-7-2z" fill="#a83415" />
      </>
    ),
    front: (c) => (
      <>
        <path d="M56.5 66h7v16l-7-3z" fill="#6b3a1e" />
        <path d="M60 14l13 22h-6l12 17h-7l13 18q-25 6-50 0l13-18h-7l12-17h-6z" fill={c("light")} />
        <path d="M60 14l13 22h-6l12 17h-7l13 18q-12.5 3-25 3z" fill={c("dark")} />
        <path d="M47 36q13 5 26 0l-6 0q-7 2-14 0zM41 53q19 6 38 0h-7q-12 3-24 0z" fill="#0b4a34" opacity="0.5" />
      </>
    ),
    band: { text: "12", color: "#1b5fa8" },
  },
  // A top hat with three stars
  hattrick: {
    blends: { rim: ["#ffc6dd", "#8f1d4f"], sky: ["#ff5f8f", "#7a1450"], hat: ["#3a4466", "#141a2e"], star: ["#fff3a0", "#ffb31f"] },
    scene: () => <Rays x={60} y={48} count={16} color="#fff" opacity={0.12} />,
    front: (c) => (
      <g transform="translate(10 7) scale(0.78)">
        <path d="M64 13l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9-4.3-4.1 5.9-.8zM42 22l2.2 4.5 4.9.7-3.6 3.4.9 4.9-4.4-2.4-4.4 2.4.9-4.9-3.6-3.4 4.9-.7zM86 22l2.2 4.5 4.9.7-3.6 3.4.9 4.9-4.4-2.4-4.4 2.4.9-4.9-3.6-3.4 4.9-.7z" fill={c("star")} />
        <ellipse cx="64" cy="76" rx="32" ry="7" fill="#3d0a28" opacity="0.4" />
        <ellipse cx="64" cy="73" rx="32" ry="7" fill={c("hat")} />
        <path d="M45 41h38l-3 32q-16 5-32 0z" fill={c("hat")} />
        <path d="M46.9 61q17 5 34.2 0L80 73q-16 5-32 0z" fill="#ff4f6d" />
        <ellipse cx="64" cy="41" rx="19" ry="4.5" fill="#0b0f1d" />
        <path d="M50 47l2 12" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.35" />
      </g>
    ),
    band: { text: "3", color: "#5b2fb8" },
  },
  // A tent flying the team's flag, below Mt. Hood
  camper: {
    blends: { rim: ["#ffd9a0", "#2d6b4a"], sky: ["#1a2260", "#5a559f", "#ff9a62"], hood: ["#7f8fc8", "#44558f"], snow: ["#ffffff", "#d3def5"], tent: ["#ffb03a", "#e0561c"], glow: ["#fff6c4", "#ffc23d"], flag: ["#ffffff", "#dfe5f0"] },
    scene: (c) => (
      <>
        <Sparkles at={[[60, 20, 2.5], [25, 42, 3], [96, 54, 2.5]]} />
        <path d="M-6 84l28-32 20-25 19 24 37 33z" fill={c("hood")} />
        <path d="M42 27l19 24 37 33H54l-8-34z" fill="#26346a" opacity="0.4" />
        <path d="M42 27l14 18-4 3-4-3-5 6-5-6-5 4-4-5z" fill={c("snow")} />
        <path d="M42 27l14 18-4 3-4-3-5 6z" fill="#93a6d6" opacity="0.55" />
        <path d="M13 90l9-26 9 26zM89 90l9-26 9 26zM80 90l7-19 7 19z" fill="#0f3b32" />
        <path d="M10 85q26-5 50-2t50-2v40H10z" fill="#1d5a41" />
      </>
    ),
    front: (c) => (
      <>
        <ellipse cx="60" cy="91" rx="29" ry="2.5" fill="#0a2a1f" opacity="0.5" />
        <path d="M60 56V27" stroke="#fff3d0" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M61 29q7-2.5 14 0t14 0v18q-7 2.5-14 0t-14 0z" fill={c("flag")} />
        <path d="M75 29q7 2.5 14 0v18q-7 2.5-14 0z" fill="#8ea3c8" opacity="0.25" />
        <svg x="64.5" y="31.8" width="21" height="12.7" viewBox="378 0 112.5 68" fill="#000">
          {markShape}
        </svg>
        <path d="M60 53l30 38H30z" fill={c("tent")} />
        <path d="M60 53l30 38H72z" fill="#8f2c10" opacity="0.35" />
        <path d="M60 64l12 27H48z" fill={c("glow")} />
        <path d="M60 64l4 27H48z" fill="#e88a1a" opacity="0.45" />
        <path d="M60 53L30 91" stroke="#ffe0a3" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
      </>
    ),
  },
  // A loaded bike on a mountain road. The background is hazy so the bags stand out.
  loaded: {
    blends: {
      rim: ["#ffe3a6", "#1f6f8c"],
      sky: ["#2a86c9", "#9bd8ee", "#fff0c9"],
      far: ["#a9cfe6", "#d5e9f0"],
      near: ["#7fb9c4", "#a5d3cd"],
      ground: ["#2f9468", "#0f4f44"],
      tire: ["#3b4256", "#10141f"],
      bike: ["#ff6a5a", "#c01f36"],
      bag: ["#ffd766", "#f08a1c"],
    },
    scene: (c) => (
      <>
        <Rays x={60} y={58} count={18} color="#fff" opacity={0.18} />
        <circle cx="60" cy="54" r="30" fill="#fffbe0" opacity="0.45" />
        <path d="M22 40h17a4 4 0 0 0-5-5 6.5 6.5 0 0 0-10.5 2zM84 31h15a4 4 0 0 0-5-4.5 6 6 0 0 0-9.5 2z" fill="#fff" opacity="0.85" />
        <path d="M6 82l24-24 8 7 20-31 18 27 9-9 29 30z" fill={c("far")} />
        <path d="M58 34l-9 14 5-1 4 4 5-4 5 1z" fill="#fff" />
        <path d="M58 34l10 14-5-1-5 4z" fill="#dbe8f2" />
        <path d="M4 84q18-18 34-9t30-3 30 1 20 9v10H4z" fill={c("near")} />
        <path d="M6 87q28-6 54-1t54-2v34H6z" fill={c("ground")} />
        <path d="M6 93q30-5 54 0t54-2v5q-30 6-54 2T6 99z" fill="#0b3b34" opacity="0.35" />
      </>
    ),
    front: (c) => (
      <>
        <ellipse cx="60" cy="90" rx="29" ry="2.5" fill="#072a26" opacity="0.4" />
        <circle cx="38" cy="75" r="12.5" fill="#fff" opacity="0.55" />
        <circle cx="82" cy="75" r="12.5" fill="#fff" opacity="0.55" />
        <path d="M26.4 71.9L49.6 78.1M29.5 66.5L46.5 83.5M34.9 63.4L41.1 86.6M41.1 63.4L34.9 86.6M46.5 66.5L29.5 83.5M49.6 71.9L26.4 78.1M70.4 71.9L93.6 78.1M73.5 66.5L90.5 83.5M78.9 63.4L85.1 86.6M85.1 63.4L78.9 86.6M90.5 66.5L73.5 83.5M93.6 71.9L70.4 78.1" stroke="#5a6580" strokeWidth="0.7" />
        <path d="M24 75a14 14 0 1 0 28 0a14 14 0 1 0-28 0M68 75a14 14 0 1 0 28 0a14 14 0 1 0-28 0" fill="none" stroke={c("tire")} strokeWidth="4.5" />
        <path d="M27.5 69a12 12 0 0 1 7-6M71.5 69a12 12 0 0 1 7-6" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" opacity="0.6" />
        <path d="M38 75l15-23h20L59 75zM59 75l-9-28M82 75l-9.5-31" fill="none" stroke="#5c0a1c" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M38 75l15-23h20L59 75zM59 75l-9-28M82 75l-9.5-31" fill="none" stroke={c("bike")} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M55 51.300h16" stroke="#ffc2ba" strokeWidth="1" strokeLinecap="round" />
        <path d="M44 45.500q6-2 12-.5" fill="none" stroke="#1b2233" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M71.5 43q5-2 8.5 0t1 5" fill="none" stroke="#1b2233" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M49 48l-3 10-20-5q-5-2-3.5-7 2-4.5 7-3.500z" fill={c("bag")} />
        <path d="M47.5 53l-1.5 5-20-5q-3.5-1.5-3.7-4.500z" fill="#b85a08" opacity="0.4" />
        <path d="M28 44.5l14 3.3" stroke="#fff6cf" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M34 44.5l-2.7 9.800M41 46.200l-2.7 9.8" stroke="#5a3a1c" strokeWidth="2" />
        <rect x="75.5" y="46" width="16" height="15" rx="6.5" fill={c("bag")} />
        <path d="M75.5 54h16v.5a6.5 6.5 0 0 1-6.5 6.500h-3a6.5 6.5 0 0 1-6.5-6.500z" fill="#b85a08" opacity="0.4" />
        <path d="M79 49h8" stroke="#fff6cf" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M80.5 46v15M86.5 46v15" stroke="#5a3a1c" strokeWidth="2" />
        <circle cx="59" cy="75" r="4" fill="#1b2233" />
        <circle cx="59" cy="75" r="1.5" fill="#c8d0e0" />
        <circle cx="38" cy="75" r="2" fill="#1b2233" />
        <circle cx="82" cy="75" r="2" fill="#1b2233" />
      </>
    ),
  },
  // A light bulb
  idea: {
    blends: { rim: ["#fff0a8", "#c98a12"], sky: ["#2b3f9e", "#141a4a"], glass: ["#fffbe0", "#ffd23d"], base: ["#e3e8f2", "#8d99b3"] },
    scene: () => (
      <>
        <Rays x={60} y={50} count={16} color="#ffe27a" opacity={0.2} />
        <circle cx="60" cy="50" r="34" fill="#ffe27a" opacity="0.22" />
      </>
    ),
    front: (c) => (
      <>
        <path d="M60 25a23 23 0 0 0-14 41.200c3 2.6 4 5 4 8.800h20c0-3.8 1-6.2 4-8.800A23 23 0 0 0 60 25z" fill={c("glass")} />
        <path d="M55 74l-3-19 5 4 3-5 3 5 5-4-3 19" fill="none" stroke="#e0761c" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M44 48a16 16 0 0 1 9-14" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="50" y="76" width="20" height="5" rx="2.5" fill={c("base")} />
        <rect x="50" y="82.5" width="20" height="5" rx="2.5" fill={c("base")} />
        <path d="M54 89h12q-1 5-6 5t-6-5z" fill="#5a6580" />
        <path d="M29 50h-5M91 50h5M37 30l-3-3M83 30l3-3" stroke="#ffd84d" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  // A signpost
  follow: {
    blends: { rim: ["#ffe0a3", "#b4641a"], sky: ["#17a2b8", "#a5ecd9"], wood: ["#c98a4b", "#8a5426"], sign: ["#ffb03a", "#f0701c"], sign2: ["#4f7bff", "#2747c9"] },
    scene: () => (
      <>
        <path d="M24 44h20a4.5 4.5 0 0 0-5-5.5 7.5 7.5 0 0 0-13 2zM76 30h20a4.5 4.5 0 0 0-5-5.5 7.5 7.5 0 0 0-13 2z" fill="#fff" opacity="0.8" />
        <path d="M10 88q26-16 52-4t50-6v40H10z" fill="#2f9e6b" />
        <path d="M10 98q30-12 54-2t48-6v30H10z" fill="#17704e" />
      </>
    ),
    front: (c) => (
      <>
        <path d="M57 26h7v72h-7z" fill={c("wood")} />
        <path d="M61 26h3v72h-3z" fill="#5c3514" opacity="0.4" />
        <path d="M55.5 26l5-5 5 5z" fill="#8a5426" />
        <path d="M28 32h53l13 11-13 11H28z" fill={c("sign")} />
        <path d="M28 32h53l3 2.500H28z" fill="#ffd894" />
        <path d="M40 37l7 6-7 6M52 37l7 6-7 6M64 37l7 6-7 6" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M38 62h38l10 8-10 8H38z" fill={c("sign2")} />
        <path d="M46 70h22" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" opacity="0.85" />
      </>
    ),
  },
  // Wind turbines, as in the Gorge
  wind: {
    blends: { rim: ["#bfe9ff", "#2b7fa8"], sky: ["#2f9fd8", "#c9f1f5"], tower: ["#ffffff", "#c3d2de"], hill: ["#e2b84f", "#9a7420"] },
    scene: (c) => (
      <>
        <g fill="none" stroke="#fff" strokeLinecap="round" strokeWidth="3" opacity="0.85">
          <path d="M14 34h20a5 5 0 1 0-5-5M14 42h30a6 6 0 1 1-6 6" />
        </g>
        <path d="M10 76q30-14 54-4t48-8v50H10z" fill={c("hill")} />
        <path d="M87.2 52h1.800l1 24h-3.800z" fill="#eef4f8" />
        <path d="M88.8 50.1L92.1 51.9L99.7 60.3L99.1 61.1L87 52.2zM88.4 52.1L85.1 54.1L74 56.5L73.7 55.6L87.5 49.5zM86.8 50.8L86.7 47L90.2 36.2L91.2 36.3L89.6 51.3z" fill="#fff" />
        <path d="M10 88q34-10 58 0t44-8v40H10z" fill="#7d5c14" />
      </>
    ),
    front: (c) => (
      <>
        <path d="M58.2 40h3.600l2.7 48h-9z" fill={c("tower")} />
        <path d="M60 40h1.800l2.7 48H60z" fill="#8fa5b8" opacity="0.5" />
        <path d="M58.9 39.6L58.9 31.3L70.2 10.7L71.2 11.1L61.5 40.5zM60.9 39.2L68.1 43.3L80.2 63.5L79.5 64.1L58.8 41zM60.2 41.2L53.1 45.3L29.5 45.8L29.4 44.8L59.7 38.4z" fill="#0f4a6b" opacity="0.22" transform="translate(2 2.5)" />
        <path d="M58.9 39.6L58.9 31.3L70.2 10.7L71.2 11.1L61.5 40.5zM60.9 39.2L68.1 43.3L80.2 63.5L79.5 64.1L58.8 41zM60.2 41.2L53.1 45.3L29.5 45.8L29.4 44.8L59.7 38.4z" fill={c("tower")} />
        <circle cx="60" cy="40" r="4" fill="#ff7a3c" />
      </>
    ),
    band: { text: "5", color: "#1c86b8" },
  },
  // A pipe and its tune
  piper: {
    blends: { rim: ["#ffd3f0", "#7a2a9c"], sky: ["#8a35c9", "#34115f"], pipe: ["#fff0a0", "#ffc21f", "#c97c00"] },
    scene: () => (
      <>
        <Rays x={60} y={46} count={14} color="#fff" opacity={0.07} />
        <path d="M18 62C36 30 52 74 72 44S96 40 104 24" fill="none" stroke="#ffb3e6" strokeWidth="2" opacity="0.5" />
        <path d="M18 70C36 38 52 82 72 52s24-4 32-20" fill="none" stroke="#ffb3e6" strokeWidth="2" opacity="0.35" />
      </>
    ),
    front: (c) => (
      <>
        <g transform="translate(6 -3) rotate(-32 60 50) translate(9 7.5) scale(0.85)">
          <rect x="24" y="45" width="74" height="12" rx="5" fill={c("pipe")} />
          <path d="M26 46.500h70" stroke="#fffbe0" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
          <path d="M34 44h5v14h-5zM86 44h5v14h-5z" fill="#a85f00" />
          <g fill="#4a2200">
            <circle cx="50" cy="51" r="2.6" />
            <circle cx="59" cy="51" r="2.6" />
            <circle cx="68" cy="51" r="2.6" />
            <circle cx="77" cy="51" r="2.6" />
          </g>
        </g>
        <g fill="#fff">
          <path d="M38 22v18a5 4 0 1 1-3-3.700V18l15-4v18a5 4 0 1 1-3-3.700V20z" />
          <path d="M83 52v15a5 4 0 1 1-3-3.700V49q9 1 9 10-2-5-6-7z" />
        </g>
      </>
    ),
    band: { text: "10", color: "#e0489c" },
  },
  // A shield with a heart
  back: {
    blends: { rim: ["#ffc2c9", "#a11d3c"], sky: ["#ff7f7a", "#8f1f4a"], shield: ["#ffffff", "#c9d6ea"], heart: ["#ff5f7c", "#d81f4a"] },
    scene: () => (
      <>
        <Rays x={60} y={58} count={16} color="#fff" opacity={0.12} />
        <Sparkles at={[[28, 46, 4], [92, 46, 4], [90, 80, 3], [30, 80, 3]]} />
      </>
    ),
    front: (c) => (
      <>
        <path d="M60 23q14 9 29 9v25c0 20-13 33-29 40-16-7-29-20-29-40V32q15 0 29-9z" fill="#4a0c28" opacity="0.3" transform="translate(2 3)" />
        <path d="M60 23q14 9 29 9v25c0 20-13 33-29 40-16-7-29-20-29-40V32q15 0 29-9z" fill="#2f4f9e" />
        <path d="M60 30q11 7 23 7.500V57c0 16-10 27-23 33-13-6-23-17-23-33V37.500Q49 37 60 30z" fill={c("shield")} />
        <path d="M60 30q11 7 23 7.500V57c0 16-10 27-23 33z" fill="#8ea6cc" opacity="0.4" />
        <path d="M60 77C48 69 43 62 43 55a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 7-5 14-17 22z" fill={c("heart")} />
        <path d="M48 55a4.5 4.5 0 0 1 4-4.5" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
      </>
    ),
  },
  // A broom
  broom: {
    blends: { rim: ["#c9f7e6", "#1b7a6a"], sky: ["#22b39a", "#0c4a52"], handle: ["#ffcf8a", "#b86a2a"], straw: ["#ffe27a", "#e09a1c"] },
    scene: () => (
      <>
        <Rays x={60} y={46} count={14} color="#fff" opacity={0.08} />
        <Sparkles at={[[42, 26, 6], [31, 42, 4], [96, 58, 4]]} />
        <path d="M66 82q22 6 44-2v30H66z" fill="#073940" opacity="0.4" />
      </>
    ),
    front: (c) => (
      <g transform="translate(4 -3) rotate(-32 62 46)">
        <rect x="58.5" y="2" width="6" height="48" rx="3" fill={c("handle")} />
        <path d="M60.5 5v42" stroke="#fff0d0" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
        <path d="M54 50h15c1 9 6 16 11 29-12 4-25 4-37 0 5-13 10-20 11-29z" fill={c("straw")} />
        <path d="M58 56l-6 24M61.5 56v26M65 56l6 24" stroke="#b36f0c" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M53 47h17v9H53z" fill="#ff5a3c" />
        <path d="M53 47h17v3H53z" fill="#ff9a80" />
      </g>
    ),
    band: { text: "5", color: "#e8662f" },
  },
  // A wheel with wings and a halo
  angel: {
    blends: { rim: ["#ffe9a8", "#b8862a"], sky: ["#1f2f8f", "#4a63cf", "#8fb0f5"], wing: ["#ffffff", "#c8d5f5"], tire: ["#3b4256", "#141824"] },
    scene: () => (
      <>
        <Rays x={60} y={48} count={18} color="#fff" opacity={0.2} />
        <path d="M14 82a10 10 0 0 1 16-8 13 13 0 0 1 24 3 10 10 0 0 1 14 2 12 12 0 0 1 22-4 10 10 0 0 1 18 7v34H14z" fill="#fff" opacity="0.75" />
      </>
    ),
    front: (c) => (
      <g transform="translate(11.4 8) scale(0.81)">
        {[undefined, "translate(120 0) scale(-1 1)"].map((side) => (
          <g key={side ?? "left"} transform={side}>
            <path d="M50 44C36 42 22 34 14 20c-4 12-2 20 5 26-3 1-5 1-7 0 2 9 8 13 15 14-2 1-4 1.5-6 1.5 7 8 20 9 30 2z" fill={c("wing")} />
            <path d="M19 46c8 5 17 6 27 4M27 60c7 1 14 0 21-3" fill="none" stroke="#8ea3d6" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        ))}
        <circle cx="60" cy="50" r="19" fill={c("tire")} />
        <circle cx="60" cy="50" r="14" fill="#5b7fe0" stroke="#e8eefb" strokeWidth="3" />
        <path d="M60 37v26M47 50h26M50.8 40.800l18.4 18.400M69.2 40.800L50.8 59.2" stroke="#e8eefb" strokeWidth="1.2" />
        <circle cx="60" cy="50" r="3.5" fill="#ff9f43" />
        <ellipse cx="60" cy="20" rx="15" ry="5" fill="none" stroke="#d98a00" strokeWidth="4.5" />
        <ellipse cx="60" cy="19.5" rx="15" ry="5" fill="none" stroke="#ffd84d" strokeWidth="3" />
      </g>
    ),
    band: { text: "10", color: "#5a53c9" },
  },
  // A wave in a cycling glove
  welcome: {
    round: true,
    blends: { rim: ["#ffe08a", "#e0702a"], sky: ["#ff9a4d", "#ffd27a"], skin: ["#ffd9a8", "#f0a868"], glove: ["#3f8cff", "#1c3fa8"] },
    scene: (c) => (
      <>
        <Rays x={60} y={62} count={16} color="#fff" opacity={0.22} />
        <path d="M25 45q1-7 6-12M32 48q1-5 4-8M95 52q4 9 1 18M88 55q2 6 0 12" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
        <g transform="rotate(10 60 64)">
          <g fill={c("skin")} stroke="#a85a2a" strokeWidth="1.5">
            <rect x="42" y="33" width="9" height="28" rx="4.5" />
            <rect x="51.5" y="27" width="9" height="32" rx="4.5" />
            <rect x="61" y="29" width="9" height="32" rx="4.5" />
            <rect x="70.5" y="36" width="8" height="26" rx="4" />
            <rect x="29" y="54" width="9" height="26" rx="4.5" transform="rotate(-42 33 67)" />
          </g>
          <path d="M41.5 49h10v-4h9.500v2h9.500v4h8.500v22q0 17-15 18H56q-10-1-16-11L32 69l7-6 2.5 3z" fill={c("glove")} stroke="#142a7a" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M51.5 50v11M61 48v13M70.5 52v10" stroke="#142a7a" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
          <path d="M60.5 82c-13-8-9-17-4-17 2 0 3.5 1.5 4 3 .5-1.5 2-3 4-3 5 0 9 9-4 17z" fill="#fff" />
          <rect x="46" y="88" width="28" height="9" rx="3" fill="#ffd84d" stroke="#b8751a" strokeWidth="1.5" />
        </g>
      </>
    ),
  },
  // A happy sheep
  shepherd: {
    round: true,
    blends: { rim: ["#c4f29a", "#2f8a4a"], sky: ["#58b8ee", "#d5f3ff"], hill: ["#6cc65a", "#2c8a4a"], wool: ["#ffffff", "#d3dcef"], face: ["#56607c", "#2b3146"] },
    scene: (c) => (
      <>
        <path d="M22 40a6 6 0 0 1 9-5 8 8 0 0 1 14 3 5 5 0 0 1 1 9H26a5 5 0 0 1-4-7z" fill="#fff" opacity="0.8" />
        <path d="M10 80q26-16 52-8t50-6v50H10z" fill="#8bd873" />
        <path d="M10 90q30-12 54-5t46-5v36H10z" fill={c("hill")} />
        <g transform="translate(5 1)">
          <ellipse cx="55" cy="97" rx="27" ry="4" fill="#14603a" opacity="0.5" />
          <path d="M45 84v13M65 84v13" stroke="#2b3146" strokeWidth="6" strokeLinecap="round" />
          <path d="M33 87a10 10 0 0 1-6-16 10 10 0 0 1 5-16 11 11 0 0 1 14-9 12 12 0 0 1 18 0 11 11 0 0 1 14 9 10 10 0 0 1 5 16 10 10 0 0 1-6 16 11 11 0 0 1-14 4 12 12 0 0 1-16 0 11 11 0 0 1-14-4z" fill={c("wool")} stroke="#8c9abb" strokeWidth="1.5" />
          <path d="M42 61q-11-3-13 4 5 6 14 2zM68 61q11-3 13 4-5 6-14 2z" fill="#3a4259" />
          <path d="M42 57h26v12q0 15-13 15T42 69z" fill={c("face")} />
          <circle cx="49.5" cy="65" r="3.5" fill="#fff" />
          <circle cx="60.5" cy="65" r="3.5" fill="#fff" />
          <circle cx="50" cy="65.5" r="1.8" fill="#141824" />
          <circle cx="60" cy="65.5" r="1.8" fill="#141824" />
          <path d="M51.5 76q3.5 3 7 0" fill="none" stroke="#ffb3a8" strokeWidth="2" strokeLinecap="round" />
          <path d="M41 60a7 7 0 0 1-1-12 8 8 0 0 1 9-7 8 8 0 0 1 12 0 8 8 0 0 1 9 7 7 7 0 0 1-1 12 7 7 0 0 1-9 1 7 7 0 0 1-10 0 7 7 0 0 1-9-1z" fill={c("wool")} stroke="#8c9abb" strokeWidth="1.5" />
        </g>
      </>
    ),
  },
  // A chili pepper on fire
  spiciest: {
    round: true,
    blends: { rim: ["#ffb35c", "#b0183a"], sky: ["#4a0f3a", "#a81e3c"], outer: ["#ff8a2b", "#ff4a2b"], middle: ["#ffe066", "#ffab2e"], chili: ["#ff6a5a", "#c40f2e"], stem: ["#7fe06a", "#1f8a3c"] },
    scene: (c) => (
      <>
        <Rays x={60} y={66} count={16} color="#ffb35c" opacity={0.14} />
        <path d="M60 110C32 110 20 92 24 72c3 5 6 7 10 8-3-16 4-28 12-36 0 8 3 12 7 14 0-14 6-24 15-31-1 12 4 18 9 25 2-4 3-8 2-13 10 9 18 22 17 37 2-1 4-4 5-7 4 22-10 41-41 41z" fill={c("outer")} />
        <path d="M60 110c-18 0-27-12-24-26 3 4 6 5 9 5-2-12 4-20 10-25 1 6 4 9 7 10 1-7 4-12 9-16 0 10 13 16 13 31 2-1 3-2 4-4 1 15-10 25-28 25z" fill={c("middle")} />
        <g transform="translate(-1 9) scale(0.94)">
          <path d="M71 41c12-3 20 5 19 18-2 21-22 36-52 34-4 0-4-4-1-5 15-4 21-13 22-26 1-11 3-18 12-21z" fill={c("chili")} stroke="#7a0a24" strokeWidth="2" strokeLinejoin="round" />
          <path d="M81 48c5 6 3 18-6 27-5 5-11 9-18 11" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" opacity="0.55" />
          <path d="M67 45c1-7 7-10 13-9 7 0 11 5 11 12-4-3-7-3-10-1-4-4-9-5-14-2z" fill={c("stem")} stroke="#0f5a2a" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M80 37q0-8 7-11" fill="none" stroke="#1f8a3c" strokeWidth="5" strokeLinecap="round" />
        </g>
        <Sparkles at={[[32, 50, 4], [47, 32, 3]]} color="#ffe066" />
      </>
    ),
  },
  // A metronome, keeping time
  pace: {
    round: true,
    blends: { rim: ["#a8f0e4", "#1f6f9a"], sky: ["#0f5c7a", "#2fb0b0"], wood: ["#f0a860", "#a8562a"], panel: ["#fff6e0", "#f0d8a8"], weight: ["#ff7a5c", "#d42a4a"] },
    scene: (c) => (
      <>
        <circle cx="60" cy="86" r="62" fill="none" stroke="#fff" strokeWidth="10" opacity="0.08" />
        <path d="M28 46q9-14 22-19M92 46q-9-14-22-19" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="7 7" opacity="0.8" />
        <ellipse cx="60" cy="96" rx="33" ry="4" fill="#083447" opacity="0.5" />
        <path d="M51 34h18l17 60H34z" fill={c("wood")} stroke="#6b3216" strokeWidth="2" strokeLinejoin="round" />
        <path d="M54 41h12l8.5 34h-29z" fill={c("panel")} />
        <path d="M60 46h4M60 53h5.500M60 60h7M60 67h8.5" stroke="#b8803c" strokeWidth="2" strokeLinecap="round" />
        <path d="M37 82h46l3.5 12h-53z" fill="#7a3a1c" />
        <circle cx="60" cy="88" r="3" fill="#ffd84d" />
        <path d="M60 80L80 31" stroke="#26345c" strokeWidth="4" strokeLinecap="round" />
        <path d="M60 80L80 31" stroke="#e8eefb" strokeWidth="2" strokeLinecap="round" />
        <path d="M-7.5 -6h15l-2.5 12h-10z" transform="translate(74 46) rotate(22)" fill={c("weight")} stroke="#8a1538" strokeWidth="1.5" strokeLinejoin="round" />
      </>
    ),
  },
  // A compass on a map
  navigator: {
    round: true,
    blends: { rim: ["#ffe9a8", "#a8762a"], sky: ["#a5dba0", "#5fb58a"], brass: ["#ffe08a", "#b8751a"], dial: ["#ffffff", "#dbe6f5"] },
    scene: (c) => (
      <>
        <path d="M10 44q22 8 34-6t30-28h40v26q-22 2-32 20T10 74z" fill="#7cc8f0" />
        <path d="M10 88q30-14 50 4t54-10M80 10q8 30 34 40" fill="none" stroke="#fff" strokeWidth="4" opacity="0.7" />
                <circle cx="61" cy="65" r="32" fill="#1c4a3a" opacity="0.35" />
        <circle cx="60" cy="25.5" r="5" fill="none" stroke="#b8751a" strokeWidth="3.5" />
        <circle cx="60" cy="61" r="31" fill={c("brass")} stroke="#7a4a12" strokeWidth="1.5" />
        <circle cx="60" cy="61" r="24.5" fill={c("dial")} stroke="#7a4a12" strokeWidth="1.5" />
        <path d="M60 39.500v5M60 77.500v5M38.5 61h5M76.5 61h5" stroke="#26345c" strokeWidth="3" strokeLinecap="round" />
        <g transform="rotate(35 60 61)">
          <path d="M60 41l6.5 20h-13z" fill="#ff5a3c" />
          <path d="M60 41l6.5 20H60z" fill="#c4203a" />
          <path d="M60 81l6.5-20h-13z" fill="#5b7fe0" />
          <path d="M60 81l6.5-20H60z" fill="#2b3f9a" />
        </g>
        <circle cx="60" cy="61" r="3.5" fill="#ffd84d" stroke="#7a4a12" strokeWidth="1.5" />
        <path d="M37 50a26 26 0 0 1 14-13" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      </>
    ),
  },
  // Coffee with a heart of steam
  cafe: {
    round: true,
    blends: { rim: ["#f5c99a", "#8a4a2a"], sky: ["#7a3f2a", "#d98a5a"], cup: ["#ffffff", "#cfdcf0"], sleeve: ["#4fc4b0", "#1c7f86"], table: ["#a85f38", "#6b341c"] },
    scene: (c) => (
      <>
        <Rays x={60} y={56} count={16} color="#ffe0b0" opacity={0.12} />
        <path d="M10 86h100v30H10z" fill={c("table")} />
        <path d="M10 86h100" stroke="#e0a070" strokeWidth="2" />
        <g transform="translate(5 0)">
          <path d="M55 46C38 35 43 23 49.5 23c3 0 5 2 5.5 4 .5-2 2.5-4 5.5-4C67 23 72 35 55 46z" fill="#fff" opacity="0.92" />
          <ellipse cx="55" cy="92" rx="30" ry="5" fill="#3f1c0e" opacity="0.5" />
          <ellipse cx="55" cy="90" rx="27" ry="5" fill={c("cup")} stroke="#8c9abb" strokeWidth="1.5" />
          <path d="M78 61h3a8 8 0 0 1 0 16h-6" fill="none" stroke="#8c9abb" strokeWidth="8" />
          <path d="M78 61h3a8 8 0 0 1 0 16h-6" fill="none" stroke="#f4f8ff" strokeWidth="5" />
          <path d="M30 54h50v14q0 21-17 21H47q-17 0-17-21z" fill={c("cup")} stroke="#8c9abb" strokeWidth="1.5" />
          <path d="M30.5 65h49q0 6-1.5 11H32q-1.5-5-1.5-11z" fill={c("sleeve")} />
          <ellipse cx="55" cy="54" rx="25" ry="5.5" fill="#f4f8ff" stroke="#8c9abb" strokeWidth="1.5" />
          <ellipse cx="55" cy="54.5" rx="21" ry="3.5" fill="#6b341c" />
          <path d="M36 61v12" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
        </g>
      </>
    ),
  },
  // A race number, pinned on
  finish: {
    blends: { rim: ["#8fd0ff", "#1c3fa8"], sky: ["#2f7bff", "#142a7a"], paper: ["#ffffff", "#dbe4f5"] },
    scene: () => (
      <>
        <path d="M0 96L96 0h30L0 126z" fill="#fff" opacity="0.08" />
        <path d="M28 80h76L74 116H28z" fill="#0b1a57" opacity="0.4" />
      </>
    ),
    front: (c) => (
      <g transform="rotate(-6 60 60)">
        <path d="M22 36q38-5 76 0l2 48q-40 5-80 0z" fill={c("paper")} />
        <path d="M72 34.3q14 .4 26 1.7l2 48q-10 1.3-20 1.8z" fill="#9fb2d6" opacity="0.35" />
        <path d="M20.5 72.5q39.5 5 79 0L100 84q-40 5-80 0z" fill="#ff5a3c" />
        <text x="60" y="68" textAnchor="middle" fontSize="31" fontWeight="800" fill="#16213e">327</text>
        <path d="M44 80.5h32" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        {/* Safety pins */}
        {[[27, 41, -35], [93, 41, 35], [26, 79, 35], [94, 79, -35]].map(([x, y, a]) => (
          <g key={`${x} ${y}`} transform={`translate(${x} ${y}) rotate(${a})`} fill="none" strokeLinecap="round">
            <path d="M-8 -2H6a2.5 2.5 0 0 1 0 5H-6" stroke="#26345c" strokeWidth="3.5" />
            <path d="M-8 -2H6a2.5 2.5 0 0 1 0 5H-6" stroke="#f3f6fc" strokeWidth="1.6" />
            <circle cx="-8" cy="0" r="2.6" fill="#ffd84d" stroke="#26345c" strokeWidth="1" />
          </g>
        ))}
      </g>
    ),
  },
  // A checkered flag
  finishes: {
    blends: { rim: ["#ffd0a0", "#b23a12"], sky: ["#ff8a3c", "#c4281f"], pole: ["#fff3d0", "#c9a25a"], cloth: ["#ffffff", "#e3e8f2"] },
    scene: () => (
      <>
        <Rays x={60} y={44} count={16} color="#fff" opacity={0.12} />
        <path d="M39 17L42.6 18.9L46.1 20.6L49.7 21.7L53.2 22.2L56.8 22.1L60.4 21.3L63.9 20L67.5 18.5L71.1 17L74.6 15.7L78.2 14.9L81.8 14.8L85.3 15.3L88.9 16.4L92.4 18.1L96 20L96 58L92.4 56.1L88.9 54.4L85.3 53.3L81.8 52.8L78.2 52.9L74.6 53.7L71.1 55L67.5 56.5L63.9 58L60.4 59.3L56.8 60.1L53.2 60.2L49.7 59.7L46.1 58.6L42.6 56.9L39 55z" fill="#5c0f12" opacity="0.35" transform="translate(3 4)" />
      </>
    ),
    front: (c) => (
      <>
        <rect x="35" y="10" width="4.5" height="66" rx="2" fill={c("pole")} />
        <circle cx="37.2" cy="9" r="4" fill="#ffd84d" />
        <path d="M39 17L42.6 18.9L46.1 20.6L49.7 21.7L53.2 22.2L56.8 22.1L60.4 21.3L63.9 20L67.5 18.5L71.1 17L74.6 15.7L78.2 14.9L81.8 14.8L85.3 15.3L88.9 16.4L92.4 18.1L96 20L96 58L92.4 56.1L88.9 54.4L85.3 53.3L81.8 52.8L78.2 52.9L74.6 53.7L71.1 55L67.5 56.5L63.9 58L60.4 59.3L56.8 60.1L53.2 60.2L49.7 59.7L46.1 58.6L42.6 56.9L39 55z" fill={c("cloth")} />
        <path d="M39 17L41.9 18.5L44.7 19.9L47.5 21.1L50.4 21.9L50.4 31.4L47.5 30.6L44.7 29.4L41.9 28L39 26.5zM39 36L41.9 37.5L44.7 38.9L47.5 40.1L50.4 40.9L50.4 50.4L47.5 49.6L44.7 48.4L41.9 47L39 45.5zM50.4 31.4L53.2 31.8L56.1 31.7L59 31.2L61.8 30.3L61.8 39.8L59 40.7L56.1 41.2L53.2 41.2L50.4 40.9zM50.4 50.4L53.2 50.8L56.1 50.7L59 50.2L61.8 49.3L61.8 58.8L59 59.7L56.1 60.2L53.2 60.2L50.4 59.9zM61.8 20.8L64.7 19.7L67.5 18.5L70.3 17.3L73.2 16.2L73.2 25.7L70.3 26.8L67.5 28L64.7 29.2L61.8 30.3zM61.8 39.8L64.7 38.7L67.5 37.5L70.3 36.3L73.2 35.2L73.2 44.7L70.3 45.8L67.5 47L64.7 48.2L61.8 49.3zM73.2 25.7L76.1 24.8L78.9 24.3L81.8 24.2L84.6 24.6L84.6 34.1L81.8 33.8L78.9 33.8L76.1 34.3L73.2 35.2zM73.2 44.7L76.1 43.8L78.9 43.3L81.8 43.2L84.6 43.6L84.6 53.1L81.8 52.8L78.9 52.8L76.1 53.3L73.2 54.2zM84.6 15.1L87.5 15.9L90.3 17.1L93.2 18.5L96 20L96 29.5L93.2 28L90.3 26.6L87.5 25.4L84.6 24.6zM84.6 34.1L87.5 34.9L90.3 36.1L93.2 37.5L96 39L96 48.5L93.2 47L90.3 45.6L87.5 44.4L84.6 43.6z" fill="#1b2233" />
        <path d="M50.4 21.9L53.2 22.2L56.1 22.2L59 21.7L61.8 20.8L64.7 19.7L67.5 18.5L67.5 56.5L64.7 57.7L61.8 58.8L59 59.7L56.1 60.2L53.2 60.2L50.4 59.9zM84.6 15.1L87.5 15.9L90.3 17.1L93.2 18.5L96 20L96 58L93.2 56.5L90.3 55.1L87.5 53.9L84.6 53.1z" fill="#0b1020" opacity="0.14" />
      </>
    ),
    band: { text: "10", color: "#26354d" },
  },
  // An arrow in the bullseye
  hunter: {
    blends: {
      rim: ["#d6ff8f", "#3a7d0a"],
      sky: ["#1f7a55", "#07302a"],
      ring: ["#ff6a5c", "#d92b45"],
      paper: ["#ffffff", "#dfe8ee"],
    },
    scene: () => <Rays x={60} y={44} count={16} color="#d8ff8a" opacity={0.12} />,
    front: (c) => (
      <>
        <circle cx="61" cy="47" r="31" fill="#04211c" opacity="0.35" />
        <circle cx="60" cy="44" r="31" fill={c("ring")} />
        <circle cx="60" cy="44" r="24" fill={c("paper")} />
        <circle cx="60" cy="44" r="17" fill={c("ring")} />
        <circle cx="60" cy="44" r="10" fill={c("paper")} />
        <circle cx="60" cy="44" r="4.5" fill={c("ring")} />
        <path d="M62 47l27-27" stroke="#4a0f1c" strokeWidth="4" strokeLinecap="round" opacity="0.3" />
        <path d="M60 44l26-26" stroke="#26354d" strokeWidth="4" strokeLinecap="round" />
        <path d="M82 22V11l9-9v11z" fill="#ffd84d" />
        <path d="M82 22h11l9-9H91z" fill="#f5a80f" />
      </>
    ),
    band: { text: "10", color: "#5f9e14" },
  },
  // The podium, with a medal overhead
  podium: {
    blends: {
      rim: ["#ffcf9a", "#8a4a12"],
      sky: ["#0f5f73", "#083142"],
      top: ["#ffd666", "#f0a010"],
      left: ["#e8eef7", "#a8b6cb"],
      right: ["#f0a878", "#b8683a"],
      medal: ["#fff3a8", "#ffb71f"],
    },
    scene: (c) => (
      <>
        <path d="M60 0L20 110h80z" fill="#8ff0ff" opacity="0.16" />
        <path d="M30 44l4 2-2 4-4-2zM88 40l4-2 2 4-4 2zM38 30l3-1 1 3-3 1zM82 26l3 2-2 3-3-2z" fill="#ff6b8a" />
        <path d="M24 56l3-2 2 3-3 2zM94 56l4 1-1 4-4-1zM74 20l3 0 0 3-3 0z" fill="#ffd84d" />
        <path d="M46 62h28v48H46z" fill={c("top")} />
        <path d="M20 74h26v40H20z" fill={c("left")} />
        <path d="M74 80h28v34H74z" fill={c("right")} />
        <path d="M46 62h28v5H46z" fill="#fff2bd" />
        <path d="M20 74h26v4H20z" fill="#fff" />
        <path d="M74 80h28v4H74z" fill="#ffd3b5" />
        <text x="60" y="87" textAnchor="middle" fontSize="18" fontWeight="800" fill="#8a4a00">1</text>
        <text x="36" y="90" textAnchor="middle" fontSize="11" fontWeight="800" fill="#50607d">2</text>
        <text x="83" y="94" textAnchor="middle" fontSize="11" fontWeight="800" fill="#6b3212">3</text>
      </>
    ),
    front: (c) => (
      <>
        <path d="M48 8h10l5 22h-7z" fill="#ff4f6d" />
        <path d="M72 8H62l-5 22h7z" fill="#c9254b" />
        <circle cx="60" cy="41" r="14" fill={c("medal")} />
        <circle cx="60" cy="41" r="10" fill="none" stroke="#d98a00" strokeWidth="1.5" />
        <path d="M60 33.5l2.3 4.9 5.2.6-3.9 3.6 1.1 5.2-4.7-2.7-4.7 2.7 1.1-5.2-3.9-3.6 5.2-.6z" fill="#d98a00" />
      </>
    ),
  },
  // A bottle, popped
  champagne: {
    blends: {
      rim: ["#ffb3dc", "#8a1560"],
      sky: ["#d62f86", "#5c0f4e"],
      glass: ["#3fae6a", "#0d4f33"],
      foil: ["#ffe28a", "#d99a1a"],
    },
    scene: () => (
      <>
        <Rays x={76} y={26} count={14} color="#fff" opacity={0.12} />
        <g fill="#ffe9f5" opacity="0.75">
          <circle cx="32" cy="34" r="3" />
          <circle cx="42" cy="24" r="2" />
          <circle cx="28" cy="50" r="2" />
          <circle cx="94" cy="58" r="3" />
          <circle cx="88" cy="70" r="2" />
        </g>
      </>
    ),
    front: (c) => (
      <>
        <g transform="rotate(28 56 50)">
          <path d="M51 20h10v16c0 6 9 8 9 18v31H42V54c0-10 9-12 9-18z" fill={c("glass")} />
          <path d="M57 20h4v16c0 6 9 8 9 18v31H60V54c0-9-3-12-3-18z" fill="#062f1f" opacity="0.4" />
          <path d="M50 17h12v15H50z" fill={c("foil")} />
          <path d="M42 56h28v17H42z" fill="#fff6dc" />
          <path d="M42 56h28v3H42zM42 70h28v3H42z" fill={c("foil")} />
          <path d="M46 50v32" stroke="#b8ffd2" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
        </g>
        <g fill="#fff">
          <circle cx="73" cy="19" r="6" />
          <circle cx="80" cy="23" r="5" />
          <circle cx="79" cy="14" r="5" />
          <circle cx="87" cy="17" r="4" />
          <circle cx="87" cy="27" r="2.5" />
          <circle cx="71" cy="10" r="2.5" />
        </g>
        <g transform="rotate(52 97 9)">
          <rect x="92" y="4" width="10" height="11" rx="2" fill="#d9a066" />
          <rect x="91" y="3" width="12" height="5" rx="2.5" fill="#f0c48f" />
        </g>
      </>
    ),
    band: { text: "5", color: "#f08a1d" },
  },
  // A cup in laurels
  topstep: {
    blends: {
      rim: ["#fff0a8", "#c47f00"],
      sky: ["#c8102e", "#5a0620"],
      gold: ["#fff6bf", "#ffc929", "#e08f00"],
      leaf: ["#ffe07a", "#d99200"],
    },
    scene: (c) => (
      <>
        <Rays x={60} y={52} count={16} color="#ffb347" opacity={0.2} />
        <g fill={c("leaf")}>
          {[1, -1].map((side) => (
            <g key={side} transform={side === 1 ? undefined : "translate(120 0) scale(-1 1)"}>
              <path d="M50 101C28 94 20 72 28 46" fill="none" stroke="#d99200" strokeWidth="2" />
              {([[28, 48, 10], [25, 60, -10], [26, 72, -28], [32, 84, -46], [42, 94, -64]] as const).map(([x, y, a]) => (
                <path key={y} d="M0 0q-7-5-4-13 8 4 4 13zM1 1q6-6 11-2-3 6-11 2z" transform={`translate(${x} ${y}) rotate(${a})`} />
              ))}
            </g>
          ))}
        </g>
      </>
    ),
    front: (c) => (
      <>
        <path d="M43 32H30c0 16 6 24 18 25M77 32h13c0 16-6 24-18 25" fill="none" stroke="#f0a800" strokeWidth="5" strokeLinecap="round" />
        <path d="M40 24h40v18c0 15-9 23-20 23s-20-8-20-23z" fill={c("gold")} />
        <path d="M60 24h20v18c0 15-9 23-20 23z" fill="#b86a00" opacity="0.35" />
        <rect x="37" y="21" width="46" height="6" rx="3" fill="#fff0a0" />
        <path d="M56 64h8l2 14H54z" fill="#e09a00" />
        <path d="M46 78h28v7H46z" fill="#ffd34d" />
        <path d="M42 85h36v9H42z" fill="#3a1420" />
        <path d="M42 85h36v3H42z" fill="#6b2a3c" />
        <path d="M47 31v12" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
        <path d="M60 32l3 6.5 7 .8-5.2 4.8 1.4 7-6.2-3.5-6.2 3.5 1.4-7L50 39.3l7-.8z" fill="#fff8d6" />
      </>
    ),
  },
};

/** An achievement's picture. Not earned yet, it's gray and faded. Always say its name beside it. */
export function Medal({ kind, earned = true, className }: { kind: MedalKind; earned?: boolean; className?: string }) {
  // Each badge's own names for its blends, so one on a hidden tab can't affect another.
  const id = useId();
  const { round, blends, scene, front, band } = medals[kind];
  const [outer, inner] = round ? [ROUND_OUTER, ROUND_INNER] : [OUTER, INNER];
  const c = (blend: string) => `url(#${id}${blend})`;
  // Room for the band: the picture sits a little lower.
  const shift = band ? "translate(0 7)" : undefined;
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden
      focusable="false"
      className={cn("size-16 shrink-0 overflow-visible", !earned && "opacity-40 grayscale", className)}
    >
      <defs>
        {Object.entries(blends).map(([name, colors]) => (
          <linearGradient key={name} id={id + name} x1="0" y1="0" x2="0" y2="1">
            {colors.map((color, i) => (
              <stop key={color} offset={i / (colors.length - 1)} stopColor={color} />
            ))}
          </linearGradient>
        ))}
        <clipPath id={`${id}frame`}>
          <path d={inner} />
        </clipPath>
      </defs>
      <path d={outer} fill={c("rim")} strokeLinejoin="round" />
      <g clipPath={c("frame")}>
        <path d={inner} fill={c("sky")} />
        <g transform={shift}>{scene(c)}</g>
      </g>
      <path d={inner} fill="none" stroke="#000" strokeWidth="1.5" opacity="0.25" />
      {front && <g transform={shift}>{front(c)}</g>}
      {band && (
        <g clipPath={c("frame")}>
          <g transform="translate(38.8 96.8) rotate(30)">
            <path d="M-50 -21H60V10H-50z" fill={band.color} />
            <path d="M-50 -21H60v2H-50z" fill="#fff" opacity="0.5" />
            <text x="0" y="-3.5" textAnchor="middle" fontSize="17" fontWeight="800" fill="#fff" stroke="#000" strokeOpacity="0.3" strokeWidth="2" paintOrder="stroke">
              {band.text}
            </text>
          </g>
        </g>
      )}
    </svg>
  );
}
