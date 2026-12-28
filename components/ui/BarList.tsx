import { percent } from "@/lib/format";

/**
 * Amounts side by side: a name, a bar and the number. For comparing one thing
 * across months, kinds and so on. The longest bar is the biggest amount.
 * With `total`, each number also says what share of it that is. With
 * `scale="total"` a full-width bar is the total, rather than the biggest amount.
 */
export function BarList({
  label,
  bars,
  total,
  scale = "biggest",
}: {
  label: string;
  bars: { label: string; value: number }[];
  total?: number;
  scale?: "biggest" | "total";
}) {
  const most = Math.max(1, scale === "total" && total ? total : 0, ...bars.map((b) => b.value));
  // Room for the number after the longest bar.
  const room = total ? "88px" : "48px";
  return (
    <ul aria-label={label} className="flex flex-col gap-2">
      {bars.map((b) => (
        <li key={b.label} className="flex items-center gap-4 text-small">
          <span className="w-28 shrink-0 text-weak sm:w-32">{b.label}</span>
          <span className="flex min-w-0 flex-1 items-center gap-2">
            {b.value > 0 && (
              <span
                aria-hidden
                className="h-4 min-w-1 rounded-r-[4px] bg-fill-brand [print-color-adjust:exact]"
                style={{ width: `calc((100% - ${room}) * ${b.value / most})` }}
              />
            )}
            <span className="font-semibold whitespace-nowrap text-strong tabular-nums">
              {b.value}
              {total && b.value > 0 ? <span className="font-normal text-weak"> · {percent(b.value, total)}</span> : null}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
