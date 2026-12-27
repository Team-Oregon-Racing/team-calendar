import { useId, type ReactNode } from "react";
import { cn } from "./cn";

// Achievement badges illustrated for this app. Like the logo, they're pictures,
// so they have colors of their own that stay the same in dark mode.

export type MedalKind = "first" | "rolling" | "warm" | "regular" | "bigring" | "century" | "dayone" | "finish" | "finishes" | "hunter" | "podium" | "champagne" | "topstep";

type Art = {
  /** Color blends, top to bottom. `rim` and `sky` are the frame and background. */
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
        <path d="M60 24L39 48l7-2 5 7 7-6 6 8 5-7 7 3 4-2z" fill={c("snow")} />
        <path d="M60 24l20 25-4 2-7-3-3 4z" fill="#a9c8e4" />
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
        <g transform="rotate(35 97 9)">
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
  const { blends, scene, front, band } = medals[kind];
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
          <path d={INNER} />
        </clipPath>
      </defs>
      <path d={OUTER} fill={c("rim")} strokeLinejoin="round" />
      <g clipPath={c("frame")}>
        <path d={INNER} fill={c("sky")} />
        <g transform={shift}>{scene(c)}</g>
      </g>
      <path d={INNER} fill="none" stroke="#000" strokeWidth="1.5" opacity="0.25" />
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
