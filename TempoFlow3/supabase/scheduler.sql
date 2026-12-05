-- OPTIONAL: execute only in the Supabase SQL editor, never commit real secrets.
-- Prerequisites: deployed TempoFlow with server environment variables and the
-- schema from tempoflow.sql. Enable pg_cron and pg_net in Database Extensions.
-- 1) In Supabase Vault, create these two named secrets:
--    tf_cron_url = https://YOUR-PRODUCTION-DOMAIN/api/community?cron=1
--    tf_cron_secret = EXACT same long CRON_SECRET as in Vercel
-- 2) Run the following. No real secrets belong in this file.
select cron.schedule('tempoflow-daily-briefings','*/5 * * * *', $$
 select net.http_post(
   url := (select decrypted_secret from vault.decrypted_secrets where name='tf_cron_url' limit 1),
   headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='tf_cron_secret' limit 1)),
   body := '{}'::jsonb,
   timeout_milliseconds := 60000
 ) where exists (select 1 from public.tf_reminders where enabled and next_run_at <= now());
 delete from public.tf_reports where expires_at<now()-interval '1 day';
 delete from public.tf_report_limits where created_at<now()-interval '1 day';
$$);
-- To pause/disable the scheduler: select cron.unschedule('tempoflow-daily-briefings');
-- Check jobs and errors in Supabase Integrations > Cron, and Vercel runtime logs.
