import { Medal, type MedalKind } from "./Medal";

type Props = { kind: MedalKind; name: string; text: string; earned?: boolean; size?: "sm" | "lg" };

/** An achievement badge with its name, and how it's earned, underneath. */
export function LabeledMedal({ kind, name, text, earned = true, size = "lg" }: Props) {
  return (
    <span className="flex flex-col items-center gap-2 text-center">
      <Medal kind={kind} earned={earned} className={size === "sm" ? "size-16" : "size-24"} />
      <span className="flex flex-col">
        <span className={`font-semibold ${size === "sm" ? "text-small" : ""} ${earned ? "text-strong" : "text-weak"}`}>
          {name}
          {!earned && <span className="sr-only">, not earned yet</span>}
        </span>
        <span className="text-tiny text-weak">{text}</span>
      </span>
    </span>
  );
}
