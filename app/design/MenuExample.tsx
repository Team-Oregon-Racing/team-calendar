"use client";

import { LinkIcon, Menu, ShareIcon } from "@/components/ui";

export function MenuExample() {
  return (
    <div className="flex max-w-72 items-start justify-between gap-2">
      <p className="text-strong">Three dots, lined up with the right edge</p>
      <Menu
        label="More options"
        items={[
          { label: "Share event", icon: <ShareIcon />, onSelect: (close) => close() },
          { label: "Another option", icon: <LinkIcon />, onSelect: (close) => close() },
        ]}
      />
    </div>
  );
}
