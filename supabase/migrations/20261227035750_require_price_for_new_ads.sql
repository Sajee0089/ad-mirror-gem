-- Installed after the price-aware forms are live. Legacy approvals, likes,
-- view counts and scheduled publication must not require a backfill.
create function public.require_ad_price()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.price_lkr is null and (tg_op = 'INSERT' or old.price_lkr is not null
      or (new.status = 'pending' and (new.title, new.description, new.category, new.status)
        is distinct from (old.title, old.description, old.category, old.status))) then
    raise exception 'Enter an ad price in LKR.' using errcode = '23502';
  end if;
  return new;
end;
$$;

revoke all on function public.require_ad_price() from public, anon, authenticated;
create trigger ads_require_price before insert or update of price_lkr, title, description, category, status
  on public.ads for each row execute function public.require_ad_price();
