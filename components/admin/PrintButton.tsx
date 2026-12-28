"use client";

import { Button } from "@/components/ui";

/** Opens the browser's print window, which can also save a PDF. */
export function PrintButton() {
  return (
    <Button variant="secondary" size="sm" onClick={() => window.print()}>
      Print or save as PDF
    </Button>
  );
}
