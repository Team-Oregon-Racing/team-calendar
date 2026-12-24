"use client";

import { useRef, useState, useTransition } from "react";
import { removeLogo, saveLogo, type LogoState, type LogoVersion } from "@/app/(members)/admin/organizers/logo-actions";
import { Alert, Button, Hint, cn } from "@/components/ui";
import type { Organizer } from "@/lib/organizers";
import { darkVersion, prepareLogo } from "@/lib/prepare-logo";

const failed: LogoState = {
  status: "error",
  message: "Something went wrong with that logo. Check your connection and try again.",
};

/**
 * An organizer's logo and its dark mode version. Each saves straight away. A
 * first logo gets a dark mode version made from it, to keep or replace.
 */
export function OrganizerLogos({ organizer }: { organizer: Organizer }) {
  const [state, setState] = useState<LogoState | null>(null);
  const [busy, start] = useTransition();

  const choose = (version: LogoVersion, file: File) =>
    start(async () => {
      setState(null);
      const small = await prepareLogo(file).catch(() => null);
      if (!small) return setState({ status: "error", message: "That logo couldn't be opened. Try an SVG, PNG or JPG." });
      const saved = await send(version, small);
      if (version === "dark" || saved.status === "error") return setState(saved);
      // One that's already there may be their own, so it isn't replaced.
      if (organizer.logo?.dark) return setState({ status: "saved", message: "The logo is saved. Check that the dark mode logo still matches." });
      const made = await makeDark(small);
      setState(
        made.status === "error"
          ? { status: "saved", message: "The logo is saved, but a dark mode logo couldn't be made from it." }
          : { status: "saved", message: "The logo is saved, with a dark mode logo made from it." },
      );
    });

  const send = (version: LogoVersion, logo: Blob) => {
    const form = new FormData();
    form.set("logo", logo);
    return saveLogo(organizer.id, version, form).catch(() => failed);
  };
  const makeDark = async (logo: Blob) => {
    const dark = await darkVersion(logo).catch(() => null);
    return dark ? send("dark", dark) : failed;
  };
  /** From the logo that's already saved. */
  const makeDarkAgain = (src: string) =>
    start(async () => {
      setState(null);
      const logo = await fetch(src)
        .then((r) => (r.ok ? r.blob() : null))
        .catch(() => null);
      setState(logo ? await makeDark(logo) : failed);
    });
  const remove = (version: LogoVersion) =>
    start(async () => setState(await removeLogo(organizer.id, version).catch(() => failed)));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold text-strong">Logo</h3>
        <p className="text-small text-weak">Shown beside their name on events. Ask them before adding it. Logos save straight away.</p>
      </div>
      <LogoRow
        name="logo"
        src={organizer.logo?.light ?? null}
        busy={busy}
        hint="An SVG or a large PNG works best."
        onChoose={(f) => choose("light", f)}
        onRemove={() => remove("light")}
      />
      {organizer.logo && (
        <LogoRow
          name="dark mode logo"
          dark
          src={organizer.logo.dark}
          busy={busy}
          hint={
            organizer.logo.dark
              ? "If this doesn't look right, change it to their own version for dark backgrounds."
              : "Without one, the logo sits on white in dark mode."
          }
          onMake={() => makeDarkAgain(organizer.logo!.light)}
          onChoose={(f) => choose("dark", f)}
          onRemove={() => remove("dark")}
        />
      )}
      <div role="status" className="empty:hidden">
        {state && <Alert tone={state.status === "error" ? "error" : "success"} title={state.message} />}
      </div>
    </div>
  );
}

/** One version: how it looks on its own background, with buttons to change it. */
function LogoRow({
  name,
  dark,
  src,
  busy,
  hint,
  onChoose,
  onRemove,
  onMake,
}: {
  name: string;
  dark?: boolean;
  src: string | null;
  busy: boolean;
  hint: string;
  onChoose: (file: File) => void;
  onRemove: () => void;
  /** Makes this version from the logo. */
  onMake?: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const hintId = `${dark ? "dark" : "light"}-logo-hint`;
  return (
    <div className="flex flex-col items-start gap-2">
      {src && (
        <span className={cn("rounded-sm border border-stroke-weak p-4", dark ? "bg-logo-tile-dark" : "bg-logo-tile")}>
          {/* Private and already small, so Next's image resizing doesn't apply. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={`Their ${name}`} className="h-12 w-auto max-w-full object-contain" />
        </span>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <input
          ref={input}
          type="file"
          accept="image/svg+xml,image/png,image/jpeg,image/webp"
          aria-label={`Choose a ${name}`}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // so the same file can be chosen again
            if (file) onChoose(file);
          }}
        />
        <Button variant="secondary" size="sm" aria-describedby={hintId} disabled={busy} onClick={() => input.current?.click()}>
          {busy ? "Saving…" : `${src ? "Change" : "Add a"} ${name}`}
        </Button>
        {!src && onMake && (
          <Button variant="tertiary" size="sm" disabled={busy} onClick={onMake}>
            Make one from the logo
          </Button>
        )}
        {src && (
          <Button variant="tertiary" tone="destructive" size="sm" disabled={busy} onClick={onRemove}>
            Remove {name}
          </Button>
        )}
      </div>
      <Hint id={hintId}>{hint}</Hint>
    </div>
  );
}
