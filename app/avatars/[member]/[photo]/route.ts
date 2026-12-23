import { createClient } from "@/lib/supabase/server";

const ID = /^[0-9a-f-]{36}$/;

/**
 * A member's profile photo. The photo store is private: it's read as the
 * signed-in member, so the database's rules decide who can see it.
 */
export async function GET(_request: Request, ctx: RouteContext<"/avatars/[member]/[photo]">) {
  const { member, photo } = await ctx.params;
  if (!ID.test(member) || !ID.test(photo)) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("avatars").download(`${member}/${photo}`);
  if (error || !data) return new Response("Not found", { status: 404 });

  return new Response(data, {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      // A new photo gets a new address, so the browser can keep this one a while.
      "Cache-Control": "private, max-age=86400",
    },
  });
}
