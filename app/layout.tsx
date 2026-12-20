import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// Inter is the Practical UI kit's font. next/font serves it from our own
// site, so members' browsers never contact Google.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Team Oregon Calendar",
  description: "Members-only calendar of Team Oregon rides, races and events.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-base text-strong">{children}</body>
    </html>
  );
}
