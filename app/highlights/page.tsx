import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { testLoginEnabled } from "@/lib/test-login";
import { Highlights } from "./Highlights";

export const metadata: Metadata = {
  title: "Highlights · Team Oregon Calendar",
};

/** Local and staging only: what the calendar does and what to try. Production says "not found". */
export default function HighlightsPage() {
  if (!testLoginEnabled()) notFound();
  return <Highlights />;
}
