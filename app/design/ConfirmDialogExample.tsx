"use client";

import { useState } from "react";
import { Button, ConfirmDialog } from "@/components/ui";

export function ConfirmDialogExample() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Open confirm pop-up
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Discard event?"
        text="Everything you filled in will be lost."
        keepLabel="Keep editing"
      >
        <Button tone="destructive" onClick={() => setOpen(false)}>
          Discard event
        </Button>
      </ConfirmDialog>
    </div>
  );
}
