/**
 * Amounts side by side: a name, a bar and the number. For comparing one thing
 * across months, kinds and so on. The longest bar is the biggest amount.
 */
export function BarList({ label, bars }: { label: string; bars: { label: string; value: number }[] }) {
  const most = Math.max(1, ...bars.map((b) => b.value));
  return (
    <ul aria-label={label} className="flex flex-col gap-2">
      {bars.map((b) => (
        <li key={b.label} className="flex items-center gap-4 text-small">
          <span className="w-32 shrink-0 text-weak">{b.label}</span>
          <span className="flex min-w-0 flex-1 items-center gap-2">
            {b.value > 0 && (
              <span
                aria-hidden
                className="h-4 min-w-1 rounded-r-[4px] bg-fill-brand [print-color-adjust:exact]"
                // Leaves room for the number after the longest bar.
                style={{ width: `calc((100% - 48px) * ${b.value / most})` }}
              />
            )}
            <span className="font-semibold text-strong tabular-nums">{b.value}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
