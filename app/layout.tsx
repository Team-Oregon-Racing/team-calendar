import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Team Oregon Calendar",
  description: "Members-only calendar of Team Oregon rides, races and events.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
