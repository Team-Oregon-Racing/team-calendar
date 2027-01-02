"use client";

import { Button, PrintIcon } from "@/components/ui";

/** Opens the browser's print window, which can also save a PDF. */
export function PrintButton({ disabled }: { disabled?: boolean }) {
  return (
    <Button variant="secondary" size="sm" disabled={disabled} onClick={() => window.print()}>
      <PrintIcon className="size-4" />
      Print PDF
    </Button>
  );
}
