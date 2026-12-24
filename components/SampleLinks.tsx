"use client";

import { useEffect, useState } from "react";
import { Button, Drawer } from "@/components/ui";

/** Made-up addresses in the sample data, which lead nowhere. */
const isSample = (host: string) => /(^|\.)example\.(com|org|net)$/.test(host) || host === "example.slack.com";

/**
 * Local and staging only: a link in the sample data explains itself, instead
 * of sending testers to an empty page.
 */
export function SampleLinks() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function check(e: MouseEvent) {
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || !isSample(link.hostname)) return;
      e.preventDefault();
      setOpen(true);
    }
    // First in line, before the link itself.
    document.addEventListener("click", check, true);
    return () => document.removeEventListener("click", check, true);
  }, []);

  return (
    <Drawer open={open} onClose={() => setOpen(false)} title="This is a sample link">
      <p>
        This event is made up, so its link has nowhere to go. On a real event, it opens the website in a new tab, such as
        a race&apos;s registration page, a route or someone&apos;s Slack profile.
      </p>
      <div>
        <Button onClick={() => setOpen(false)}>Got it</Button>
      </div>
    </Drawer>
  );
}
