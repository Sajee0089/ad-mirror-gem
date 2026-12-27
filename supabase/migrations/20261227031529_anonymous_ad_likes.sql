-- One unlinked receipt per ad and tap, so retrying a lost response is safe.
-- No accounts, browser-wide identifiers, IP addresses or timestamps.
create schema if not exists ad_like_private;
revoke all on schema ad_like_private from public, anon, authenticated;

create table ad_like_private.receipts (
  ad_id uuid not null references public.ads(id) on delete cascade,
  receipt_hash bytea not null,
  primary key (ad_id, receipt_hash)
);
alter table ad_like_private.receipts enable row level security;
revoke all on ad_like_private.receipts from public, anon, authenticated;

create function public.like_ad_once(_ad_id uuid, _receipt uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  total integer;
begin
  if _receipt is null then
    return null;
  end if;

  select coalesce(a.favorite_count, 0) into total
    from public.ads a
    where a.id = _ad_id and a.status = 'approved'
    for update;
  if not found then
    return null;
  end if;

  insert into ad_like_private.receipts (ad_id, receipt_hash)
    values (_ad_id, sha256(uuid_send(_ad_id) || uuid_send(_receipt)))
    on conflict do nothing;

  if found then
    update public.ads set favorite_count = total + 1
      where id = _ad_id returning favorite_count into total;
  end if;

  return total;
end;
$$;

revoke all on function public.like_ad_once(uuid, uuid) from public, anon, authenticated;
grant execute on function public.like_ad_once(uuid, uuid) to anon;
