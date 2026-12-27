import { SearchIcon, XIcon } from "./icons";

/** A search box, with a button to empty it. `label` is what it says while empty. */
export function SearchInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div role="search" className="relative">
      <SearchIcon className="pointer-events-none absolute top-3 left-3 size-6 text-icon" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        enterKeyHint="search"
        autoComplete="off"
        maxLength={100}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full appearance-none rounded-sm border border-stroke-strong bg-raised px-12 text-small text-strong placeholder:text-placeholder [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="state-layer absolute top-0 right-0 grid size-12 cursor-pointer place-items-center rounded-sm text-icon"
        >
          <XIcon className="size-5" />
        </button>
      )}
    </div>
  );
}
