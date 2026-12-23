# Team Oregon Calendar: project conventions

@AGENTS.md

A members-only calendar for Team Oregon, a cycling club of about 60 members.
The people maintaining it are not developers and use Claude Code, so keep things
simple, explain changes in plain words, and prefer fewer moving parts.

## Stack

- Next.js (App Router, TypeScript), Tailwind CSS
- Supabase: Postgres, magic-link email sign-in, row-level security
- Vercel for hosting
- Next.js in this repo is newer than most training data. Check the docs in
  `node_modules/next/dist/docs/` before using an API you are unsure of.

## Rules that must not be broken

- The repository is public. Never commit secrets, keys, passwords or real member
  data. Secrets live in Vercel and Supabase settings and in `.env.local`, which
  is git-ignored. `.env.example` lists names only.
- Never expose the Supabase service-role key to the browser. Only server code
  may use it.
- Never disable row-level security on any table.
- Seed data uses made-up people only.
- The Practical UI design kit is licensed to Katie. Never commit kit files,
  Figma exports, icons or screenshots. Only token values and our own code.
- Never enable the "Test as" login outside local and staging.
- Never send real member emails from staging.

## Conventions

- Keep dependencies minimal. Ask before adding a package.
- Commit in small steps with clear messages.
- Times are stored as `timestamptz` and shown in `America/Los_Angeles`.
- Distances and speeds are stored in kilometres and shown in each member's unit.
- UI uses only design tokens and components from `components/ui`. Change a
  component there, never restyle it on a single page.
- Design tokens live in `app/globals.css` (values read from the Practical UI
  kit through the Figma connector). Use the token classes, such as `bg-base`,
  `bg-raised`, `text-strong`, `text-weak`, `border-stroke-weak`, `bg-fill-brand`,
  `text-h3`, `rounded-md`, `shadow-raised`. Tailwind's own colour palette is
  switched off on purpose.
- Spacing (padding, margins, gaps) goes in multiples of 8 pixels. The only
  exceptions are 2, 4, 12 and 20. In Tailwind steps: 2, 4, 6, 8, 10, 12 and so
  on, plus 0.5, 1, 3 and 5. So no `px-7` or `gap-9`.
- Every component must look right in light and dark mode. Check `/design`
  in both after changing one.

## Commands

- `npm run dev` starts the app at http://localhost:3000
- `npm run build` checks that the app builds
- `npm run lint` checks code style
