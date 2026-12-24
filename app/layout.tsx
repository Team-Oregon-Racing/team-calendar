import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { InlineScript } from "@/components/InlineScript";
import { appearanceScript } from "@/lib/appearance";

// Inter is the Practical UI kit's font. next/font serves it from our own
// site, so members' browsers never contact Google.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Team Oregon Calendar",
  description: "Members-only calendar of Team Oregon rides, runs, races and events.",
};

// Fills the whole screen on phones, and tells us how much the home bar and corners cover.
export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The appearance script may add data-theme to <html> before React loads.
    <html lang="en" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <InlineScript html={appearanceScript} />
      </head>
      <body className="flex min-h-full flex-col bg-base text-strong">{children}</body>
    </html>
  );
}
