"use client";

import { useState } from "react";
import { Button, Drawer } from "@/components/ui";

export function DrawerExample() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Open a drawer
      </Button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Drawer title">
        <p>Slides up from the bottom on phones, and in from the right on wider screens.</p>
      </Drawer>
    </div>
  );
}
