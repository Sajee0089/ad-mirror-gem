-- Only the ad-specific receipt that created a like can remove it.
-- Lock in the same order as like_ad_once, so concurrent retries are safe.
create function public.unlike_ad_once(_ad_id uuid, _receipt uuid)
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

  delete from ad_like_private.receipts
    where ad_id = _ad_id
      and receipt_hash = sha256(uuid_send(_ad_id) || uuid_send(_receipt));

  if found then
    update public.ads set favorite_count = greatest(total - 1, 0)
      where id = _ad_id returning favorite_count into total;
  end if;

  return total;
end;
$$;

revoke all on function public.unlike_ad_once(uuid, uuid) from public, anon, authenticated;
grant execute on function public.unlike_ad_once(uuid, uuid) to anon;
