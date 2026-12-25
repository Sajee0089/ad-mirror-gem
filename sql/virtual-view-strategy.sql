-- Ads SL: simulated views and low-volume simulated likes. Run the complete file once in your Supabase SQL Editor.
-- Generated increments are simulated activity, not actual visitor counts.
-- No existing ads, authentication rules, UI, or real-view RPCs are replaced.
-- The named job runs 96 times/day. First-hour milestones: 15/30/45/60 minutes;
-- later milestones: 120/180/240/... minutes after approval.
-- Each milestone is processed on the next tick, with up to 15 minutes delay.
-- After 24 hours only NEW increments use 20% of the previous range.
-- Randomly selected 20% of Super/VIP ads use a durable 25–65% performance
-- factor. These are simulated promotional counts, not genuine visitor activity.
-- Simulated likes use 0.05–0.25% of each NEW simulated-view increment,
-- with a 40% zero-like draw and fractional carry. Approved ads with zero likes
-- receive one simulated initial like on the next tick; no historical ratio backfill.
-- They add to favorite_count, but never create ad_favorites or user actions.
-- Badge multipliers and aging are already in views; do not apply them twice.
BEGIN;

CREATE TABLE IF NOT EXISTS public.ad_virtual_view_state (
  ad_id uuid PRIMARY KEY REFERENCES public.ads(id) ON DELETE CASCADE,
  approved_at timestamptz NOT NULL,
  last_slot integer NOT NULL DEFAULT 0,
  last_increment integer NOT NULL DEFAULT 0,
  last_boosted_at timestamptz,
  simulated_views bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.ad_virtual_view_state TO service_role;
ALTER TABLE public.ad_virtual_view_state ENABLE ROW LEVEL SECURITY;
-- Intentionally no public policies: only the scheduler/service role may access
-- bookkeeping. Real visits continue through the existing increment_view_count.
ALTER TABLE public.ad_virtual_view_state
  ADD COLUMN IF NOT EXISTS performance_factor numeric,
  ADD COLUMN IF NOT EXISTS simulated_likes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS like_fraction numeric NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.apply_virtual_view_strategy()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_now timestamptz := statement_timestamp();
  v_ad record;
  v_state public.ad_virtual_view_state%ROWTYPE;
  v_approval timestamptz;
  v_age numeric;
  v_slot integer;
  v_multiplier integer;
  v_low integer;
  v_high integer;
  v_scale numeric;
  v_draw numeric;
  v_target integer;
  v_increment integer;
  v_like_rate numeric;
  v_like_credit numeric;
  v_like_increment integer;
  v_likes_added bigint := 0;
  v_used integer[] := ARRAY[]::integer[];
  v_boosted integer := 0;
  v_deferred integer := 0;
BEGIN
  -- The complete batch, state checkpoints and atomic additions are one
  -- transaction. Concurrent/retried invocations cannot double-count a slot.
  IF NOT pg_catalog.pg_try_advisory_xact_lock(610253, 1) THEN
    RETURN jsonb_build_object('boosted', 0, 'deferred', 0, 'busy', true);
  END IF;

  -- Keep approved ads from remaining at zero, independently of view milestones.
  -- This is a simulated counter only: never create a real saved-ad record.
  FOR v_ad IN
    SELECT a.id, coalesce(a.approved_at, a.created_at) AS approval
      FROM public.ads a
     WHERE a.status = 'approved' AND coalesce(a.favorite_count, 0) = 0
       AND coalesce(a.approved_at, a.created_at) <= v_now
     FOR UPDATE OF a SKIP LOCKED
  LOOP
    INSERT INTO public.ad_virtual_view_state (ad_id, approved_at)
    VALUES (v_ad.id, v_ad.approval)
    ON CONFLICT (ad_id) DO NOTHING;
    UPDATE public.ads SET favorite_count = 1
     WHERE id = v_ad.id AND status = 'approved' AND coalesce(favorite_count, 0) = 0;
    IF NOT FOUND THEN CONTINUE; END IF;
    UPDATE public.ad_virtual_view_state
       SET simulated_likes = simulated_likes + 1, updated_at = v_now
     WHERE ad_id = v_ad.id;
    v_likes_added := v_likes_added + 1;
  END LOOP;

  FOR v_ad IN
    SELECT a.id, a.badge, a.view_count, a.favorite_count,
           coalesce(a.approved_at, a.created_at) AS approval
      FROM public.ads a
     WHERE a.status = 'approved'
       AND coalesce(a.approved_at, a.created_at) <= v_now - interval '15 minutes'
     ORDER BY random()
     FOR UPDATE OF a SKIP LOCKED
  LOOP
    v_approval := v_ad.approval;
    v_age := extract(epoch FROM (v_now - v_approval));
    v_slot := CASE WHEN v_age <= 3600 THEN floor(v_age / 900)::integer
                   ELSE 4 + floor((v_age - 3600) / 3600)::integer END;

    INSERT INTO public.ad_virtual_view_state (ad_id, approved_at)
    VALUES (v_ad.id, v_approval)
    ON CONFLICT (ad_id) DO NOTHING;

    SELECT * INTO v_state FROM public.ad_virtual_view_state
     WHERE ad_id = v_ad.id FOR UPDATE;

    -- Reapproval starts a fresh cadence, without resetting the existing total.
    IF v_state.approved_at IS DISTINCT FROM v_approval THEN
      UPDATE public.ad_virtual_view_state
         SET approved_at = v_approval, last_slot = 0, updated_at = v_now
       WHERE ad_id = v_ad.id;
      v_state.last_slot := 0;
    END IF;
    IF v_slot <= v_state.last_slot OR v_slot < 1 THEN CONTINUE; END IF;

    v_multiplier := CASE lower(coalesce(v_ad.badge, 'nra'))
                      WHEN 'super' THEN 3 WHEN 'vip' THEN 6 ELSE 1 END;
    -- Assign a stable per-ad profile once; never reset totals or checkpoints
    -- on installation. Normal ads keep their original first-day ranges.
    IF v_state.performance_factor IS NULL THEN
      v_state.performance_factor := CASE
        WHEN v_multiplier > 1 AND random() < 0.20
          THEN 0.25 + random() * 0.40 ELSE 1 END;
      UPDATE public.ad_virtual_view_state
         SET performance_factor = v_state.performance_factor, updated_at = v_now
       WHERE ad_id = v_ad.id;
    END IF;
    v_scale := v_state.performance_factor * CASE WHEN v_age > 86400 THEN 0.20 ELSE 1 END;
    v_low := greatest(1, ceil((CASE WHEN v_slot <= 4 THEN 33 ELSE 1200 END) * v_scale)::integer);
    v_high := greatest(v_low, floor((CASE WHEN v_slot <= 4 THEN 216 ELSE 8000 END) * v_scale)::integer);

    -- Independent uniform, low-biased, high-biased and centre-weighted draws
    -- vary each update; no fixed sequence or shared random seed across ads.
    v_draw := random();
    v_target := v_low + floor((v_high - v_low + 1) *
      CASE WHEN v_draw < 0.40 THEN random()
           WHEN v_draw < 0.65 THEN random() * random()
           WHEN v_draw < 0.90 THEN 1 - random() * random()
           ELSE (random() + random() + random()) / 3 END)::integer;
    v_target := least(v_high, v_target);
    v_increment := NULL;
    SELECT candidate.base * v_multiplier INTO v_increment
      FROM generate_series(v_low, v_high) AS candidate(base)
     WHERE NOT (candidate.base * v_multiplier = ANY(v_used))
       AND candidate.base * v_multiplier <> v_state.last_increment
     ORDER BY abs(candidate.base - v_target), random()
     LIMIT 1;

    -- The original first-hour range has 184 amounts; slower profiles have fewer.
    -- If the available distinct amounts are exhausted, defer
    -- an ad rather than duplicate another increment or exceed the agreed range.
    -- Missed ticks never cause a lump-sum backlog burst.
    IF v_increment IS NULL OR coalesce(v_ad.view_count, 0)::bigint + v_increment > 2147483647 THEN
      v_deferred := v_deferred + 1;
      CONTINUE;
    END IF;

    -- Low-volume independent draws: small counters can legitimately coincide.
    -- Fractions carry forward; the initial minimum is separate from this rate.
    v_like_rate := CASE WHEN random() < 0.40 THEN 0
                       ELSE 0.0005 + random() * 0.002 END;
    v_like_credit := v_state.like_fraction + v_increment * v_like_rate;
    v_like_increment := least(floor(v_like_credit)::integer,
      greatest(0, 2147483647::bigint - coalesce(v_ad.favorite_count, 0))::integer);

    UPDATE public.ads
       SET view_count = coalesce(view_count, 0) + v_increment,
           favorite_count = coalesce(favorite_count, 0) + v_like_increment
     WHERE id = v_ad.id AND status = 'approved';
    IF NOT FOUND THEN CONTINUE; END IF;
    UPDATE public.ad_virtual_view_state
       SET last_slot = v_slot, last_increment = v_increment,
           last_boosted_at = v_now,
           simulated_views = simulated_views + v_increment,
           simulated_likes = simulated_likes + v_like_increment,
           like_fraction = v_like_credit - floor(v_like_credit), updated_at = v_now
     WHERE ad_id = v_ad.id;
    v_used := array_append(v_used, v_increment);
    v_boosted := v_boosted + 1;
    v_likes_added := v_likes_added + v_like_increment;
  END LOOP;

  RETURN jsonb_build_object('boosted', v_boosted, 'deferred', v_deferred, 'likes_added', v_likes_added, 'busy', false);
END;
$function$;
REVOKE ALL ON FUNCTION public.apply_virtual_view_strategy() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_virtual_view_strategy() TO service_role;

-- Replace ONLY legacy view-boost jobs, leaving scheduled publication untouched.
-- SQL execution removes HTTP calls, caller-token handling, and service-key setup.
CREATE EXTENSION IF NOT EXISTS pg_cron;
DO $schedule$
DECLARE v_job record;
BEGIN
  FOR v_job IN
    SELECT jobid FROM cron.job
     WHERE jobname IN ('boost-views', 'boost-views-quarter-hourly',
                       'boost-views-every-30-minutes', 'ads-sl-virtual-views')
        OR command ILIKE '%/functions/v1/boost-views%'
  LOOP
    PERFORM cron.unschedule(v_job.jobid);
  END LOOP;
  PERFORM cron.schedule('ads-sl-virtual-views', '2-59/15 * * * *',
                       'SELECT public.apply_virtual_view_strategy();');
END;
$schedule$;
COMMIT;

-- Read-only checks after installation:
SELECT jobname, schedule, active FROM cron.job WHERE jobname = 'ads-sl-virtual-views';
SELECT count(*) AS tracked_ads, coalesce(sum(simulated_views), 0) AS simulated_views
  FROM public.ad_virtual_view_state;