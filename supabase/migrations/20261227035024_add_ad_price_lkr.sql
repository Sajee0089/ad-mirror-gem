-- Existing listings have no verified price. Keep those values null.
alter table public.ads add column price_lkr numeric
  constraint ads_price_lkr_valid check (
    price_lkr between 0.01 and 999999999.99 and price_lkr = round(price_lkr, 2)
  );
comment on column public.ads.price_lkr is 'Advertiser-supplied amount in LKR. Null only for legacy listings.';
notify pgrst, 'reload schema';
