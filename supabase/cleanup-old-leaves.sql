-- Run in the Supabase SQL Editor after enabling the pg_cron extension.
-- Removes older rows now, then repeats the cleanup daily at 02:00 UTC.

delete from public.leaves
where leave_date < (date_trunc('month', current_date) - interval '2 months')::date;

select cron.schedule(
  'delete-old-leaves-daily',
  '0 2 * * *',
  $job$
    delete from public.leaves
    where leave_date < (date_trunc('month', current_date) - interval '2 months')::date;
  $job$
);
