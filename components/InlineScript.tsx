"use client";

/**
 * A script that runs while the page is first read, before it draws. On the
 * server it is a real script; in the browser it is marked plain text, so
 * React doesn't warn about rendering a <script>. Pattern from the Next.js
 * guide "Preventing flash before hydration".
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
