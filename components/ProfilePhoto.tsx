"use client";

import { useRef, useState, useTransition } from "react";
import { removePhoto, savePhoto, type FormState } from "@/app/(members)/profile/actions";
import { Alert, Avatar, Button } from "@/components/ui";

/** Photos are saved this many pixels square. */
const SIZE = 320;

/** The member's photo, with buttons to add, change or remove it. Saves straight away. */
export function ProfilePhoto({ name, photo }: { name: string; photo: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<FormState>({ status: "idle" });
  const [busy, start] = useTransition();

  const choose = (file: File) =>
    start(async () => {
      setState({ status: "idle" });
      const small = await shrink(file).catch(() => null);
      if (!small) {
        setState({ status: "error", message: "That photo couldn't be opened. Try a JPG or PNG." });
        return;
      }
      const form = new FormData();
      form.set("photo", small);
      setState(await savePhoto(form).catch(() => failed));
    });

  const remove = () =>
    start(async () => {
      setState(await removePhoto().catch(() => failed));
    });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={name} src={photo} size="lg" />
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-4">
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-label="Choose a photo"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = ""; // so the same photo can be chosen again
                if (file) choose(file);
              }}
            />
            <Button variant="secondary" size="sm" aria-describedby="photo-hint" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? "Saving…" : photo ? "Change photo" : "Add a photo"}
            </Button>
            {photo && (
              <Button variant="tertiary" tone="destructive" size="sm" disabled={busy} onClick={remove}>
                Remove photo
              </Button>
            )}
          </div>
          <p id="photo-hint" className="text-tiny text-weak">
            {photo ? "Shown to other members on event lists." : "Optional. Shown to other members on event lists."}
          </p>
        </div>
      </div>
      {state.status !== "idle" && (
        <Alert tone={state.status === "error" ? "error" : "success"} title={state.message} />
      )}
    </div>
  );
}

const failed: FormState = {
  status: "error",
  message: "Something went wrong with your photo. Check your connection and try again.",
};

/**
 * Crops the middle square of a photo and makes it small, before it leaves the
 * member's device. Redrawing it also drops hidden details such as where it was taken.
 */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const draw = canvas.getContext("2d")!;
  draw.fillStyle = "white"; // behind see-through PNGs
  draw.fillRect(0, 0, SIZE, SIZE);
  draw.imageSmoothingQuality = "high";
  draw.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image"))), "image/jpeg", 0.85),
  );
}
