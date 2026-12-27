-- STAGING ONLY. Not a migration, so it never reaches the live database, where
-- Vercel's own schedule does this (vercel.json). Safe to run again.
--
-- Calls staging's roundup job on Sundays at both hours (UTC) that can be 5 AM in
-- Portland; the job itself skips the one that isn't. The secret stays in Supabase's
-- Vault, and without it nothing is called. Setup: docs/staging.md.
do $setup$ begin
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  perform cron.schedule('staging-slack-roundup', '0 12,13 * * 0', $job$
    select net.http_get(
      url := 'https://team-oregon-staging.vercel.app/api/cron/roundup',
      headers := jsonb_build_object(
        'x-vercel-protection-bypass', decrypted_secret,
        'authorization', 'Bearer ' || decrypted_secret
      ),
      timeout_milliseconds := 30000
    )
    from vault.decrypted_secrets
    where name = 'staging_roundup_secret'
  $job$);
end $setup$;
