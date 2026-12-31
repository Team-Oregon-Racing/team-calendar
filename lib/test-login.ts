// "Test as": switch between the made-up sample people in one tap, on the
// local laptop and on staging only. Each switch is a real sign-in, so
// row-level security behaves exactly as it will for real members.

/**
 * On only when TEST_LOGIN_ENABLED is "true", and never on Vercel's
 * production site, whatever the setting says. next.config.ts also stops a
 * production build that has the setting on.
 */
export function testLoginEnabled() {
  return process.env.TEST_LOGIN_ENABLED === "true" && process.env.VERCEL_ENV !== "production";
}

/**
 * On staging (a Vercel preview), you must first sign in with your own
 * invited email, so a stranger with the address can't use the switcher.
 * The exception: TEST_LOGIN_SIGNED_OUT is "true", which is only safe while
 * Vercel's own Deployment Protection is on, so only people signed in to
 * the Vercel account, or given its shareable link, can open staging at all.
 * On the laptop it always works signed out.
 */
export function testLoginNeedsSignIn() {
  return process.env.VERCEL_ENV === "preview" && process.env.TEST_LOGIN_SIGNED_OUT !== "true";
}

/** Staging before email sign-in works: the sign-in page welcomes testers instead. */
export function openToTesters() {
  return testLoginEnabled() && process.env.TEST_LOGIN_SIGNED_OUT === "true";
}

export type Persona = { email: string; name: string; role: string; checks: string };

/** The sample people in supabase/seed.sql. Only these can be switched to. */
export const PERSONAS: Persona[] = [
  {
    email: "alex.admin@example.com",
    name: "Alex Admin",
    role: "Admin",
    checks: "Creating, editing and canceling events; leads and sweeps; OBRA races",
  },
  {
    email: "lee.lead@example.com",
    name: "Lee Lead",
    role: "Admin",
    checks: "Seeing “You're leading”; being a second admin, such as two admins editing one event",
  },
  {
    email: "eve.events@example.com",
    name: "Eve Events",
    role: "Event manager",
    checks: "Adding and changing Team Oregon events, leads and sweeps, but not other clubs' events",
  },
  { email: "sam.sweep@example.com", name: "Sam Sweep", role: "Member", checks: "Seeing “You're sweeping”" },
  {
    email: "riley.racer@example.com",
    name: "Riley Racer",
    role: "Member",
    checks: "Race replies and categories; distances and speeds in km",
  },
  {
    email: "morgan.member@example.com",
    name: "Morgan Member",
    role: "Member",
    checks: "Everyday replies; how a WTFNB+ only event looks to other members",
  },
  {
    email: "wren.wtfnb@example.com",
    name: "Wren WTFNB",
    role: "Member, WTFNB+",
    checks: "Replying to a WTFNB+ only event",
  },
  { email: "nia.new@example.com", name: "Nia New", role: "New member", checks: "Empty pages for someone with no replies" },
];

export function findPersona(email: string | undefined | null) {
  return PERSONAS.find((p) => p.email === email?.toLowerCase()) ?? null;
}
