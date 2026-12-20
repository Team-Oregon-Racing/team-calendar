import type { HTMLAttributes } from "react";
import { cn } from "./cn";

/** Raised surface with the kit's border, corner radius and shadow. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-lg border border-stroke-weak bg-raised p-6 shadow-raised sm:p-8", className)}
      {...props}
    />
  );
}
