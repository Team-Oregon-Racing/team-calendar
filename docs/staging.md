# Setting up staging

Staging is a private copy of the calendar on the web, with made-up sample
data, for trying things on a real phone before real members see them. It
has its own database, so nothing done there touches real member data.

You do this once. It takes about 30 minutes. Claude can run the steps
marked **(Claude can do this)** once you have signed in.

You need:

- A Supabase account (supabase.com) and a Vercel account (vercel.com).
  Sign up for both with GitHub, using the account that can see the
  Team-Oregon-Racing organization.
- GitHub Desktop, with this repository open.
- A password manager, for the database password.

Never paste a key or password into a file in this folder, into GitHub, or
into a chat. Keys go only into the Supabase and Vercel settings pages and
into `.env.local` on your own laptop.

---

## 1. Make a `staging` branch

Work goes to the `staging` branch first. Vercel builds the staging site
from it.

1. In GitHub Desktop, choose **Branch > New Branch…**
2. Name it `staging`, based on `main`, and click **Create Branch**.
3. Click **Publish branch**.
4. Switch back to `main` (**Current Branch** at the top, then `main`).

## 2. Create the staging database (Supabase)

1. In the Supabase dashboard, click **New project**.
2. Name: `team-calendar-staging`. Region: **West US (Oregon)**.
3. Click **Generate a password**, save it in your password manager, then
   **Create new project**. Wait about two minutes for it to start.
4. Copy the **project reference** from the address bar: the part after
   `/project/`, a string of about 20 letters. It is not a secret.

### Load the tables and sample people **(Claude can do this)**

In the Terminal, in this folder:

```bash
npx supabase login
```

```bash
npx supabase link --project-ref YOUR-PROJECT-REFERENCE
```

```bash
npx supabase db push --include-seed
```

`login` opens your browser to approve. `link` asks for the database
password from step 3. `db push` creates the tables, security rules and
sample people.

### Sign-in settings

In the Supabase dashboard for `team-calendar-staging`:

1. **Authentication > Sign In / Providers**: turn **off** "Allow new users
   to sign up". Only invited people may sign in.
2. **Authentication > Emails > Magic link**: set the subject to
   `Your Team Oregon Calendar sign-in link`, and replace the message with
   everything in `supabase/templates/magic_link.html`.
3. **Authentication > URL Configuration**: leave this for step 4, once you
   know the staging address.

Staging uses Supabase's built-in email, which only delivers to people on
your Supabase team. So staging can never email real members. Testers use
the "Test as" switcher instead of their own email.

### Invite yourself

In **SQL Editor**, run this with your own email and name. Don't save it
in any file:

```sql
insert into public.invites (email, full_name, role)
values ('your-email@example.com', 'Your Name', 'admin');
```

## 3. Create the staging site (Vercel)

1. In Vercel, click **Add New… > Project**, and import
   `Team-Oregon-Racing/team-calendar`. Leave the build settings as they are.
2. Before you click **Deploy**, open **Environment Variables** and add the
   four below. For each one, tick **Preview** only; untick **Production**
   and **Development**.

   | Name | Where to find the value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase: **Project Settings > Data API**, "Project URL" |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase: **Project Settings > API Keys**, the publishable key (`sb_publishable_…`) |
   | `SUPABASE_SECRET_KEY` | Supabase: **Project Settings > API Keys > Secret keys**, create one named `vercel-staging` (`sb_secret_…`) |
   | `TEST_LOGIN_ENABLED` | `true` |

   `TEST_LOGIN_ENABLED` must **never** be ticked for Production. If it is,
   the production build stops with an error that says so.
3. Click **Deploy**. This first build is from `main` and counts as
   Production. With no Production settings yet, the page shows an error
   when opened. That's expected until launch.
4. **Settings > Domains**: add a domain such as
   `team-oregon-staging.vercel.app`, and under it choose **Git branch:
   staging**. This gives staging an address that never changes.
5. **Settings > Deployment Protection**: turn **Vercel Authentication**
   off. Otherwise only people on your Vercel account can open staging. The
   app's own invite-only sign-in protects it, and its data is made up.

## 4. Connect the two

1. In Supabase, **Authentication > URL Configuration**:
   - **Site URL**: `https://team-oregon-staging.vercel.app` (your address
     from step 3.4)
   - **Redirect URLs**: add `https://team-oregon-staging.vercel.app/auth/confirm`
2. In GitHub Desktop, switch to `staging`, choose **Branch > Update from
   main**, then **Push origin**. Vercel builds staging in a minute or two.

## 5. Check it works

1. Open the staging address on your phone. You should see the sign-in page.
2. Enter your own email. The link should arrive within a minute and sign
   you in, and the sample events should show on the home page.
3. Open `/test-as` and tap **Test as Lee Lead**. A yellow "Testing as Lee
   Lead" banner should appear.
4. Follow `docs/uat-checklist.md`.

## Later: updating staging

- **New code:** merge `main` into `staging` in GitHub Desktop and push.
  Vercel rebuilds.
- **New database changes:** after new migrations are committed, run
  `npx supabase db push` (Claude can do this).
- **Fresh sample data:** sample dates are relative to the day they were
  loaded, so after a few weeks most events are in the past. To start over,
  run `npx supabase db reset --linked`. This **deletes everything** in
  staging (including your invite) and reloads the sample data. Then run
  the invite SQL in step 2 again.
