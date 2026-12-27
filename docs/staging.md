# Setting up staging

Staging is a private copy of the calendar on the web, with made-up sample
data, for trying things on a real phone before real members see them. It
has its own database, so nothing done there touches real member data.

You do this once. It takes about 20 minutes. Claude can run the steps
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
npx supabase db push --remote --include-seed
```

`login` opens your browser to approve. `link` asks for the database
password from step 3. `db push` creates the tables, security rules and
sample people. Without `--remote` it loads into the database on your
laptop instead.

### Refresh the sample events **(Claude can do this)**

The sample events have dates set when they were loaded, so after a few weeks
most are in the past. To get fresh dates and any new samples, ask Claude to
"refresh the sample events on staging".

This replaces the sample events and suggestions in `supabase/sample_events.sql`,
**including any replies people made to them**. Events and suggestions that people
added themselves, and imported OBRA races, stay as they are.

For Claude: `db query` takes one statement, so wrap the file first. This also
makes it all or nothing. Count events and replies before and after.

```bash
{ echo 'do $refresh$ begin'; cat supabase/sample_events.sql; echo 'end $refresh$;'; } > /tmp/refresh.sql
```

```bash
npx supabase db query --remote --yes -f /tmp/refresh.sql
```

### Sign-in settings

In the Supabase dashboard for `team-calendar-staging`:

1. **Authentication > Sign In / Providers**: turn **off** "Allow new users
   to sign up". Only invited people may sign in.

Sign-in by email on staging comes later (see the last section). Until
then, you use the "Test as" switcher, and Vercel's own protection keeps
strangers out.

## 3. Create the staging site (Vercel)

1. In Vercel, click **Add New… > Project**, and import
   `Team-Oregon-Racing/team-calendar`. Leave the build settings as they are.
2. Before you click **Deploy**, open **Environment Variables** and add the
   five below. For each one, tick **Preview** only; untick **Production**
   and **Development**.

   | Name | Where to find the value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://YOUR-PROJECT-REFERENCE.supabase.co`, with nothing after `.co` (if you copy it from Supabase, delete any `/rest/v1/` on the end) |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase: **Project Settings > API Keys**, the publishable key (`sb_publishable_…`) |
   | `SUPABASE_SECRET_KEY` | Supabase: **Project Settings > API Keys > Secret keys**, create one named `vercel_staging` (`sb_secret_…`) |
   | `TEST_LOGIN_ENABLED` | `true` |
   | `TEST_LOGIN_SIGNED_OUT` | `true` (only while Vercel protection is on, step 3.5) |

   `TEST_LOGIN_ENABLED` must **never** be ticked for Production. If it is,
   the production build stops with an error that says so.
3. Click **Deploy**. This first build is from `main` and counts as
   Production. With no Production settings yet, the page shows an error
   when opened. That's expected until launch.
4. **Settings > Domains**: add a domain such as
   `team-oregon-staging.vercel.app`, and under it choose **Git branch:
   staging**. This gives staging an address that never changes.
5. **Settings > Deployment Protection**: leave **Vercel Authentication**
   **on**. Only people signed in to your Vercel account can open staging,
   which is what makes it safe for "Test as" to work without signing in.
   On your phone, you'll sign in to Vercel once in the browser.

## 4. Build staging

In GitHub Desktop, switch to `staging`, choose **Branch > Update from
main**, then **Push origin**. Vercel builds staging in a minute or two.
Switch back to `main` afterwards.

## 5. Check it works

1. Open the staging address on your phone. Vercel asks you to sign in;
   use the same account as on your computer.
2. You land on a welcome page with the sample people.
3. Tap **Test as** next to Lee Lead. A yellow "Testing as Lee Lead"
   banner appears, with the sample events below it.
4. Follow `docs/uat-checklist.md`, skipping the email sign-in tasks.

## Sharing staging with other people

Vercel can make a link that opens staging without a Vercel account.

1. In Vercel, open **Deployments** and click the newest `staging` build.
2. Click **Share**, choose **Anyone with the link**, and copy the link.
3. Open it in a private browser window to check it works. Check again after
   each staging update, in case it still shows the older build.

Testers land on a highlights page: what the calendar does, where it stands, and
the sample people to try it as. **About this prototype**, in the strip at the top of
every page, leads back to it. Its words are in `app/highlights/Highlights.tsx`;
keep "Where it stands" up to date. The live site doesn't have this page.

To switch it off, choose **Only people with access** in the same place.

Anyone with the link can act as any sample person, including the admin, so
send it only to people you trust. Never add real members' details to staging.

## Later: updating staging

- **New code:** merge `main` into `staging` in GitHub Desktop and push.
  Vercel rebuilds.
- **New database changes:** after new migrations are committed, run
  `npx supabase db push --remote` (Claude can do this).
- **Fresh sample data:** sample dates are relative to the day they were
  loaded, so after a few weeks most events are in the past. To start over,
  run `npx supabase db reset --linked`. This **deletes everything** in
  staging (including any invite you added) and reloads the sample data.

## Later: email sign-in on staging (with the email steps)

Supabase doesn't let free projects created after June 3, 2026 change the
sign-in email while using its built-in email. Our sign-in page needs our
own email (`supabase/templates/magic_link.html`), so staging needs an
email service first. That's Brevo, which the email step sets up anyway.
Then:

1. In Brevo: verify a sender email, and create an SMTP key.
2. In Supabase, **Authentication > Emails > SMTP Settings**: turn on custom
   SMTP. Host `smtp-relay.brevo.com`, port `587`, and the username and key
   from Brevo.
3. **Authentication > Emails > Magic link**: subject `Your Team Oregon
   Calendar sign-in link`, message from `supabase/templates/magic_link.html`.
4. **Authentication > URL Configuration**: Site URL
   `https://team-oregon-staging.vercel.app`; Redirect URLs, add
   `https://team-oregon-staging.vercel.app/auth/confirm`.
5. **SQL Editor**: invite yourself (with your own email and name; don't
   save it in any file):

   ```sql
   insert into public.invites (email, full_name, role)
   values ('your-email@example.com', 'Your Name', 'admin');
   ```
6. In Vercel, remove `TEST_LOGIN_SIGNED_OUT`. "Test as" then needs your own
   sign-in first, and you can turn Vercel Authentication off so other
   testers can open staging.

## Slack posts to the board's test channel

The calendar posts new events, cancellations, and changes to the time or place
in Slack. It uses our own small Slack app, which can only post.

1. At api.slack.com/apps, create an app from scratch in the club's workspace.
   If it asks for scopes, add the bot scope `incoming-webhook` and nothing else.
2. Open **Incoming Webhooks**, switch it **On**, click **Add New Webhook** and
   pick the private test channel.
3. Copy the address. It's a secret: whoever has it can post there. If it ever
   leaks, delete it on the same Slack page and add a new one.
4. In Vercel, **Settings > Environment Variables**, add `SLACK_WEBHOOK_URL` for
   **Preview** only, marked Sensitive.
5. Push to `staging`, or redeploy its newest build, so Vercel picks it up.
6. On staging, open **Admin** and tap **Post roundup now**.

Staging posts every event, Admins only and WTFNB+ only ones included. The live
site leaves those two out until they have a channel of their own. On the live
site the roundup goes out by itself on Sundays between 5 and 6 AM Portland time,
all year. It needs `CRON_SECRET` and `SUPABASE_SECRET_KEY` below, and a
`SLACK_WEBHOOK_URL` for **Production**.

### The Sunday roundup on staging

Vercel only runs scheduled jobs on the live site, so on staging the database
starts it instead. It needs one secret, kept in both places:

1. In Vercel, **Settings > Deployment Protection**, find **Protection Bypass for
   Automation** and add a secret. It lets whoever has it past staging's sign-in.
2. Copy it. In Supabase, open `team-calendar-staging`, find **Vault** (under
   **Integrations**) and add a secret named exactly `staging_roundup_secret`,
   with the copied text as its value.
3. Push to `staging`, or redeploy its newest build: only builds made after step 1
   know the secret.
4. **(Claude can do this)** Add the schedule, once:

   ```bash
   npx supabase db query --remote --yes --file supabase/staging_roundup.sql
   ```

Until the secret is in Supabase, the schedule does nothing. If you change it in
Vercel, change it in Supabase too and redeploy. To stop the posts, delete it from
Supabase.

## Later: the scheduled jobs (at launch)

The site reads OBRA's race schedule once a day. Vercel only runs daily jobs on
the live site, so on staging use **Sync now** on the OBRA races page instead.

At launch, add two settings in Vercel for **Production** only, both as Secret:

- `CRON_SECRET`: a long random text, for example from a password manager. It
  stops anyone but Vercel starting the jobs.
- `SUPABASE_SECRET_KEY`: from the live Supabase project, not staging.

Until then Vercel still tries once a day and is turned away. That's harmless.
