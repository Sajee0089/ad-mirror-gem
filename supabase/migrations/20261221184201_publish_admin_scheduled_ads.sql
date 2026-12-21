-- The admin picker uses whole minutes. A database job continues even when no
-- browser is open. All comparisons are between absolute instants (timestamptz).
create extension if not exists pg_cron;

create index if not exists ads_due_for_publication_idx
  on public.ads (scheduled_at)
  where status = 'scheduled';

-- RLS already limits transitions to scheduled to admins. Validate on the
-- server too, including when a browser's clock is behind the database.
create or replace function public.check_ad_schedule()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.status = 'scheduled' then
    if new.scheduled_at is null or not isfinite(new.scheduled_at)
       or new.scheduled_at <= clock_timestamp() then
      raise exception 'Schedule time must be in the future' using errcode = '22023';
    end if;
    new.approved_at := null;
    new.rejection_reason := null;
  elsif tg_op = 'UPDATE' and old.status = 'scheduled' then
    new.scheduled_at := null;
  end if;
  return new;
end;
$$;

revoke all on function public.check_ad_schedule() from public, anon, authenticated;
drop trigger if exists ads_check_schedule on public.ads;
create trigger ads_check_schedule
before insert or update of status, scheduled_at on public.ads
for each row execute function public.check_ad_schedule();

-- A named cron job is upserted on replay. The guarded UPDATE rechecks a row
-- after a concurrent reschedule. Missed ticks catch up on the next run.
select cron.schedule(
  'ads-sl-publish-scheduled',
  '* * * * *',
  $job$
    update public.ads
       set status = 'approved',
           approved_at = scheduled_at,
           scheduled_at = null,
           rejection_reason = null
     where status = 'scheduled'
       and scheduled_at <= statement_timestamp();
  $job$
);
