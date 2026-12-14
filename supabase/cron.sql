-- Jalankan SEKALI di SQL Editor Supabase setelah Edge Function `lock-days` di-deploy.
-- Ganti dua nilai di bawah sebelum menjalankan:
--   <PROJECT_REF>  : ref project Supabase Anda (bagian depan URL xxxx.supabase.co)
--   <CRON_SECRET>  : string acak yang sama dengan secret CRON_SECRET di Edge Functions

create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://<PROJECT_REF>.supabase.co', 'project_url');
select vault.create_secret('<CRON_SECRET>', 'cron_secret');

-- Kunci hari kemarin setiap jam (menit ke-5), untuk semua zona waktu user.
select cron.schedule(
  'lock-days-hourly',
  '5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/lock-days',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
