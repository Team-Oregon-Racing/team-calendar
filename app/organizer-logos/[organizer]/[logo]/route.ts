import { createClient } from "@/lib/supabase/server";

const ID = /^[0-9a-f-]{36}$/;

/**
 * An organizer's logo. The logo store is private: it's read as the signed-in
 * member, so the database's rules decide who can see it.
 */
export async function GET(_request: Request, ctx: RouteContext<"/organizer-logos/[organizer]/[logo]">) {
  const { organizer, logo } = await ctx.params;
  if (!ID.test(organizer) || !ID.test(logo)) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("organizer-logos").download(`${organizer}/${logo}`);
  if (error || !data) return new Response("Not found", { status: 404 });

  return new Response(data, {
    headers: {
      "Content-Type": "image/png",
      "X-Content-Type-Options": "nosniff",
      // A new logo gets a new address, so the browser can keep this one a while.
      "Cache-Control": "private, max-age=86400",
    },
  });
}
