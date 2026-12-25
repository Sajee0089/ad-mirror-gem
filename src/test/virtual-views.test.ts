import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Uses a disposable local PostgreSQL cluster, never the connected live project.
// No npm dependency is needed. PostgreSQL's CLI tools must be on PATH.
let dir: string;
let started = false;
const asRoot = process.getuid?.() === 0;
const invoke = (binary: string, args: string[]) => {
  // Resolve packaged CLI symlinks so PostgreSQL finds its matching libraries.
  const executable = realpathSync(execFileSync('which', [binary], { encoding: 'utf8' }).trim());
  return execFileSync(
    asRoot ? 'runuser' : executable,
    asRoot ? ['-u', 'nobody', '--', executable, ...args] : args,
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
};
const sql = (query: string) => invoke('psql', [
  '-h', dir, '-p', '55439', '-U', 'test_owner', '-d', 'postgres',
  '-X', '-A', '-t', '-q', '-v', 'ON_ERROR_STOP=1', '-c', query,
]).trim();
const result = () => JSON.parse(sql('SELECT public.apply_virtual_view_strategy()'));
const ad = (badge: string, minutes: number, count = 10, status = 'approved') => sql(`
  WITH inserted AS (INSERT INTO public.ads(badge,approved_at,created_at,view_count,status)
  VALUES ('${badge}', now() - interval '${minutes} minutes', now(), ${count}, '${status}')
  RETURNING id,approved_at)
  INSERT INTO public.ad_virtual_view_state(ad_id,approved_at,performance_factor)
  SELECT id,approved_at,1 FROM inserted RETURNING ad_id;
`);

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'ads-sl-view-tests-'));
  if (asRoot) execFileSync('chown', ['nobody:nogroup', dir]);
  invoke('initdb', ['-D', join(dir, 'data'), '-A', 'trust', '-U', 'test_owner', '--no-locale']);
  invoke('pg_ctl', ['-D', join(dir, 'data'), '-l', join(dir, 'postgres.log'), '-o',
    `-F -h '' -k ${dir} -p 55439`, '-w', 'start']);
  started = true;
  sql(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE public.ads (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), badge text, status text,
      approved_at timestamptz, created_at timestamptz, view_count integer DEFAULT 0,
      favorite_count integer DEFAULT 5
    );
    CREATE SCHEMA cron;
    CREATE TABLE cron.job (jobid serial PRIMARY KEY, jobname text UNIQUE,
      schedule text, active boolean DEFAULT true, command text);
    CREATE FUNCTION cron.unschedule(integer) RETURNS boolean LANGUAGE sql AS
      'WITH d AS (DELETE FROM cron.job WHERE jobid=$1 RETURNING *) SELECT count(*)>0 FROM d';
    CREATE FUNCTION cron.schedule(text,text,text) RETURNS integer LANGUAGE sql AS
      'INSERT INTO cron.job(jobname,schedule,command) VALUES ($1,$2,$3)
       ON CONFLICT(jobname) DO UPDATE SET schedule=$2,command=$3 RETURNING jobid';
    INSERT INTO cron.job(jobname,schedule,command) VALUES
      ('boost-views-quarter-hourly','*/15 * * * *','legacy /functions/v1/boost-views'),
      ('ads-sl-publish-scheduled','* * * * *','publication');
  `);
  // Only pg_cron's installation/transport is stubbed; the strategy is real SQL.
  const migration = readFileSync(join(process.cwd(), 'sql/virtual-view-strategy.sql'), 'utf8')
    .replace('CREATE EXTENSION IF NOT EXISTS pg_cron;', '');
  sql(migration);
  sql(migration); // Replay safely, without duplicate jobs or reset state.
}, 30000);

beforeEach(() => sql('TRUNCATE public.ads CASCADE;'));
afterAll(() => {
  if (started) invoke('pg_ctl', ['-D', join(dir, 'data'), '-m', 'immediate', '-w', 'stop']);
  if (dir) rmSync(dir, { recursive: true, force: true });
});

it('uses 33–216 first-hour base views, Super 3× and VIP 6×, preserving existing views', () => {
  for (const badge of ['nra', 'super', 'vip']) ad(badge, 15);
  expect(result().boosted).toBe(3);
  const rows = JSON.parse(sql(`SELECT json_agg(t) FROM (
    SELECT badge, view_count, last_increment FROM public.ads
    JOIN public.ad_virtual_view_state ON ad_id=id) t`));
  for (const row of rows) {
    const multiplier = row.badge === 'vip' ? 6 : row.badge === 'super' ? 3 : 1;
    expect(row.last_increment % multiplier).toBe(0);
    expect(row.last_increment / multiplier).toBeGreaterThanOrEqual(33);
    expect(row.last_increment / multiplier).toBeLessThanOrEqual(216);
    expect(row.view_count).toBe(10 + row.last_increment);
  }
  expect(new Set(rows.map(row => row.last_increment)).size).toBe(3);
});

it('waits for 15 minutes, includes the 60-minute milestone, then waits until 120 minutes', () => {
  const id = ad('nra', 14);
  expect(result().boosted).toBe(0);
  for (const minutes of [15, 30, 45, 60]) {
    sql(`UPDATE public.ads SET approved_at=now()-interval '${minutes} minutes' WHERE id='${id}';
         UPDATE public.ad_virtual_view_state SET approved_at=(SELECT approved_at FROM public.ads WHERE id='${id}') WHERE ad_id='${id}';`);
    expect(result().boosted).toBe(1);
    expect(Number(sql(`SELECT last_slot FROM public.ad_virtual_view_state WHERE ad_id='${id}'`))).toBe(minutes / 15);
    expect(result().boosted).toBe(0);
  }
  for (const minutes of [90, 119, 120, 179, 180]) {
    sql(`UPDATE public.ads SET approved_at=now()-interval '${minutes} minutes' WHERE id='${id}';
         UPDATE public.ad_virtual_view_state SET approved_at=(SELECT approved_at FROM public.ads WHERE id='${id}') WHERE ad_id='${id}';`);
    expect(result().boosted).toBe(minutes === 120 || minutes === 180 ? 1 : 0);
  }
});

it('uses 1200–8000 hourly base views with exact badge multipliers', () => {
  for (const badge of ['nra', 'super', 'vip']) ad(badge, 120);
  expect(result().boosted).toBe(3);
  expect(Number(sql(`SELECT count(*) FROM public.ad_virtual_view_state s JOIN public.ads a ON a.id=s.ad_id
    WHERE last_increment / CASE badge WHEN 'super' THEN 3 WHEN 'vip' THEN 6 ELSE 1 END BETWEEN 1200 AND 8000`))).toBe(3);
  expect(result().boosted).toBe(0);
});

it('gives 100 ads distinct final increments and does not repeat their previous increments', () => {
  sql(`INSERT INTO public.ads(badge,status,created_at,approved_at,view_count)
    SELECT CASE WHEN i%3=0 THEN 'vip' WHEN i%3=1 THEN 'super' ELSE 'nra' END,
      'approved',now(),now()-interval '15 minutes',0 FROM generate_series(1,100) i;`);
  sql(`INSERT INTO public.ad_virtual_view_state(ad_id,approved_at,performance_factor)
       SELECT id,approved_at,1 FROM public.ads;`);
  expect(result().boosted).toBe(100);
  sql(`UPDATE public.ads SET approved_at=approved_at-interval '15 minutes';
    UPDATE public.ad_virtual_view_state SET approved_at=approved_at-interval '15 minutes';`);
  sql('CREATE TABLE previous_round AS SELECT ad_id,last_increment FROM public.ad_virtual_view_state;');
  expect(result().boosted).toBe(100);
  expect(Number(sql('SELECT count(DISTINCT last_increment) FROM public.ad_virtual_view_state'))).toBe(100);
  expect(Number(sql(`SELECT count(*) FROM public.ad_virtual_view_state s JOIN previous_round p USING(ad_id)
                    WHERE s.last_increment=p.last_increment`))).toBe(0);
  sql('DROP TABLE previous_round;');
});

it('defers excess first-hour ads rather than repeating amounts or exceeding the range', () => {
  sql(`INSERT INTO public.ads(badge,status,created_at,approved_at,view_count)
    SELECT 'nra','approved',now(),now()-interval '20 minutes',0 FROM generate_series(1,200);`);
  const batch = result();
  expect(batch.boosted).toBe(184);
  expect(batch.deferred).toBe(16);
  expect(Number(sql('SELECT count(DISTINCT last_increment) FROM public.ad_virtual_view_state WHERE last_increment>0'))).toBe(184);
});

it('skips non-approved and future ads and leaves their favorites unchanged', () => {
  for (const status of ['pending', 'rejected', 'scheduled']) ad('vip', 120, 10, status);
  ad('vip', -30);
  ad('super', 120);
  expect(result().boosted).toBe(1);
  expect(Number(sql("SELECT count(*) FROM public.ads WHERE status<>'approved' AND view_count<>10"))).toBe(0);
  expect(Number(sql("SELECT count(*) FROM public.ads WHERE (status<>'approved' OR approved_at>now()) AND favorite_count<>5"))).toBe(0);
});

it('adds to real views atomically and starts a new cadence after reapproval without resetting totals', () => {
  const id = ad('vip', 20);
  result();
  const old = Number(sql(`SELECT view_count FROM public.ads WHERE id='${id}'`));
  sql(`UPDATE public.ads SET view_count=view_count+1,approved_at=now()-interval '15 minutes' WHERE id='${id}';`);
  expect(result().boosted).toBe(1);
  expect(Number(sql(`SELECT view_count-last_increment FROM public.ads JOIN public.ad_virtual_view_state ON ad_id=id WHERE id='${id}'`))).toBe(old + 1);
});

it('does not create backlog bursts or overflow the integer counter', () => {
  ad('nra', 10000);
  ad('vip', 120, 2147483640);
  expect(result()).toMatchObject({ boosted: 1, deferred: 1 });
  expect(result().boosted).toBe(0);
  expect(Number(sql('SELECT max(view_count) FROM public.ads'))).toBe(2147483640);
});

it('rolls back count additions and checkpoints together if an update fails', () => {
  ad('super', 20);
  sql(`CREATE FUNCTION public.fail_view_checkpoint() RETURNS trigger LANGUAGE plpgsql AS
    $$ BEGIN IF NEW.last_slot>0 THEN RAISE EXCEPTION 'test rollback'; END IF; RETURN NEW; END $$;
    CREATE TRIGGER fail_checkpoint BEFORE UPDATE ON public.ad_virtual_view_state
      FOR EACH ROW EXECUTE FUNCTION public.fail_view_checkpoint();`);
  try {
    expect(() => result()).toThrow('test rollback');
    expect(Number(sql('SELECT view_count FROM public.ads'))).toBe(10);
    expect(Number(sql('SELECT last_slot FROM public.ad_virtual_view_state'))).toBe(0);
    expect(Number(sql('SELECT favorite_count FROM public.ads'))).toBe(5);
    expect(Number(sql('SELECT simulated_likes FROM public.ad_virtual_view_state'))).toBe(0);
  } finally {
    sql('DROP TRIGGER fail_checkpoint ON public.ad_virtual_view_state; DROP FUNCTION public.fail_view_checkpoint();');
  }
  expect(result().boosted).toBe(1);
});

it('does not run a second batch while another transaction holds the strategy lock', async () => {
  ad('nra', 20);
  const executable = realpathSync(execFileSync('which', ['psql'], { encoding: 'utf8' }).trim());
  const args = ['-h', dir, '-p', '55439', '-U', 'test_owner', '-d', 'postgres',
    '-X', '-A', '-t', '-q', '-v', 'ON_ERROR_STOP=1'];
  const holder = spawn(asRoot ? 'runuser' : executable,
    asRoot ? ['-u', 'nobody', '--', executable, ...args] : args);
  const closed = new Promise<void>((resolve, reject) => {
    holder.on('error', reject);
    holder.on('close', code => code === 0 ? resolve() : reject(new Error(`Lock holder exited ${code}`)));
  });
  const ready = new Promise<void>((resolve, reject) => {
    let output = '';
    holder.stdout.on('data', data => { output += data.toString(); if (output.includes('LOCK_HELD')) resolve(); });
    holder.on('error', reject);
    holder.stderr.on('data', data => reject(new Error(data.toString())));
  });
  holder.stdin.write("BEGIN; SELECT pg_advisory_xact_lock(610253,1); SELECT 'LOCK_HELD';\n");
  try {
    await ready;
    expect(result()).toMatchObject({ boosted: 0, busy: true });
    expect(Number(sql('SELECT view_count FROM public.ads'))).toBe(10);
  } finally {
    holder.stdin.end('ROLLBACK;\n\\q\n');
    await closed;
  }
  expect(result().boosted).toBe(1);
});

it('replaces only boost cron jobs and denies public mutation of bookkeeping', () => {
  expect(sql("SELECT schedule FROM cron.job WHERE jobname='ads-sl-virtual-views'")).toBe('2-59/15 * * * *');
  expect(sql("SELECT command FROM cron.job WHERE jobname='ads-sl-publish-scheduled'")).toBe('publication');
  expect(Number(sql("SELECT count(*) FROM cron.job WHERE jobname='boost-views-quarter-hourly'"))).toBe(0);
  expect(sql("SELECT has_function_privilege('anon','public.apply_virtual_view_strategy()','EXECUTE')")).toBe('f');
  expect(sql("SELECT has_function_privilege('authenticated','public.apply_virtual_view_strategy()','EXECUTE')")).toBe('f');
  expect(sql("SELECT relrowsecurity FROM pg_class WHERE oid='public.ad_virtual_view_state'::regclass")).toBe('t');
});

it('preserves first-day hourly ranges and reduces only NEW increments by 80% after 24 hours', () => {
  for (const badge of ['nra', 'super', 'vip']) {
    ad(badge, 1439, 500000);
    ad(badge, 1441, 500000);
  }
  expect(result().boosted).toBe(6);
  const rows = JSON.parse(sql(`SELECT json_agg(t) FROM (
    SELECT badge,view_count,last_increment,extract(epoch FROM (now()-a.approved_at)) AS age
    FROM public.ads a JOIN public.ad_virtual_view_state s ON s.ad_id=a.id) t`));
  for (const row of rows) {
    const multiplier = row.badge === 'vip' ? 6 : row.badge === 'super' ? 3 : 1;
    const base = row.last_increment / multiplier;
    expect(base).toBeGreaterThanOrEqual(row.age > 86400 ? 240 : 1200);
    expect(base).toBeLessThanOrEqual(row.age > 86400 ? 1600 : 8000);
    expect(row.view_count).toBe(500000 + row.last_increment);
  }
});

it('retains hourly cadence and distinct increments for older ads with slower badge profiles', () => {
  for (const badge of ['nra', 'super', 'vip']) ad(badge, 1501, 900000);
  sql(`UPDATE public.ad_virtual_view_state SET performance_factor=0.4
       WHERE ad_id IN (SELECT id FROM public.ads WHERE badge<>'nra');`);
  expect(result().boosted).toBe(3);
  expect(result().boosted).toBe(0);
  expect(Number(sql('SELECT count(DISTINCT last_increment) FROM public.ad_virtual_view_state'))).toBe(3);
  expect(Number(sql(`SELECT count(*) FROM public.ad_virtual_view_state s JOIN public.ads a ON a.id=s.ad_id
    WHERE badge IN ('super','vip') AND last_increment / CASE badge WHEN 'vip' THEN 6 ELSE 3 END
      BETWEEN 96 AND 640 AND view_count=900000+last_increment`))).toBe(2);
});

it('randomly assigns some but not all Super/VIP ads durable slower profiles, never normal ads', () => {
  sql(`INSERT INTO public.ads(badge,status,created_at,approved_at)
    SELECT CASE WHEN i%3=0 THEN 'nra' WHEN i%3=1 THEN 'super' ELSE 'vip' END,
      'approved',now(),now()-interval '120 minutes' FROM generate_series(1,300) i;`);
  sql('SELECT setseed(0.42); SELECT public.apply_virtual_view_strategy();');
  const slow = Number(sql('SELECT count(*) FROM public.ad_virtual_view_state WHERE performance_factor<1'));
  expect(slow).toBeGreaterThan(0);
  expect(slow).toBeLessThan(200);
  expect(Number(sql(`SELECT count(*) FROM public.ad_virtual_view_state s JOIN public.ads a ON a.id=s.ad_id
    WHERE (badge='nra' AND performance_factor<>1)
       OR (performance_factor<>1 AND performance_factor NOT BETWEEN 0.25 AND 0.65)`))).toBe(0);
  const profiles = sql('SELECT ad_id,performance_factor FROM public.ad_virtual_view_state ORDER BY ad_id');
  sql(`UPDATE public.ads SET approved_at=approved_at-interval '1 hour';
       UPDATE public.ad_virtual_view_state SET approved_at=approved_at-interval '1 hour';`);
  result();
  expect(sql('SELECT ad_id,performance_factor FROM public.ad_virtual_view_state ORDER BY ad_id')).toBe(profiles);
});

it('reinstallation preserves accumulated totals and private checkpoints', () => {
  ad('vip', 1501, 700000);
  result();
  const before = sql('SELECT view_count,last_slot,simulated_views,performance_factor FROM public.ads JOIN public.ad_virtual_view_state ON ad_id=id');
  sql(readFileSync(join(process.cwd(), 'sql/virtual-view-strategy.sql'), 'utf8')
    .replace('CREATE EXTENSION IF NOT EXISTS pg_cron;', ''));
  expect(sql('SELECT view_count,last_slot,simulated_views,performance_factor FROM public.ads JOIN public.ad_virtual_view_state ON ad_id=id')).toBe(before);
  expect(result().boosted).toBe(0);
});

it('adds small simulated likes from new view increments without ratio backfill for existing positive totals', () => {
  for (const badge of ['nra', 'super', 'vip']) ad(badge, 1501, 900000);
  result();
  const rows = JSON.parse(sql(`SELECT json_agg(t) FROM (
    SELECT favorite_count,simulated_likes,last_increment,like_fraction
    FROM public.ads JOIN public.ad_virtual_view_state ON ad_id=id) t`));
  for (const row of rows) {
    expect(row.simulated_likes).toBeGreaterThanOrEqual(0);
    expect(row.simulated_likes).toBeLessThanOrEqual(Math.floor(row.last_increment * 0.0025));
    expect(row.favorite_count).toBe(5 + row.simulated_likes);
    expect(Number(row.like_fraction)).toBeGreaterThanOrEqual(0);
    expect(Number(row.like_fraction)).toBeLessThan(1);
  }
  const before = sql('SELECT favorite_count,simulated_likes,like_fraction FROM public.ads JOIN public.ad_virtual_view_state ON ad_id=id ORDER BY id');
  expect(result().boosted).toBe(0);
  expect(sql('SELECT favorite_count,simulated_likes,like_fraction FROM public.ads JOIN public.ad_virtual_view_state ON ad_id=id ORDER BY id')).toBe(before);
});

it('allows zero-like rounds, carries fractions and preserves real saves and existing totals', () => {
  const id = ad('nra', 15);
  result();
  expect(Number(sql('SELECT favorite_count FROM public.ads'))).toBe(5);
  sql(`UPDATE public.ads SET favorite_count=favorite_count+1,
    approved_at=approved_at-interval '15 minutes' WHERE id='${id}';
    UPDATE public.ad_virtual_view_state SET approved_at=approved_at-interval '15 minutes',like_fraction=0.99;`);
  sql('SELECT setseed(0.123); SELECT public.apply_virtual_view_strategy();');
  expect(Number(sql('SELECT favorite_count-simulated_likes FROM public.ads JOIN public.ad_virtual_view_state ON ad_id=id'))).toBe(6);
  expect(Number(sql('SELECT like_fraction FROM public.ad_virtual_view_state'))).toBeLessThan(1);
});

it('caps simulated likes at integer capacity without blocking view updates', () => {
  ad('vip',120);
  sql('UPDATE public.ads SET favorite_count=2147483647');
  expect(result().boosted).toBe(1);
  expect(Number(sql('SELECT favorite_count FROM public.ads'))).toBe(2147483647);
  expect(Number(sql('SELECT simulated_likes FROM public.ad_virtual_view_state'))).toBe(0);
});

it('gives zero and null-like approved ads one simulated like before the first view milestone, without changing views', () => {
  ad('nra', 1, 900000);
  ad('super', 1, 900000);
  sql(`UPDATE public.ads SET favorite_count=CASE WHEN badge='nra' THEN 0 ELSE NULL END;`);
  expect(result()).toMatchObject({ boosted: 0, likes_added: 2 });
  expect(Number(sql('SELECT count(*) FROM public.ads WHERE favorite_count=1 AND view_count=900000'))).toBe(2);
  expect(Number(sql('SELECT count(*) FROM public.ad_virtual_view_state WHERE simulated_likes=1 AND last_slot=0 AND simulated_views=0'))).toBe(2);
  expect(result()).toMatchObject({ boosted: 0, likes_added: 0 });
  expect(Number(sql('SELECT sum(simulated_likes) FROM public.ad_virtual_view_state'))).toBe(2);
});

it('does not seed likes for unapproved or future ads and preserves positive existing counts', () => {
  for (const status of ['pending', 'rejected', 'scheduled']) ad('vip', 1, 10, status);
  ad('vip', -30);
  sql('UPDATE public.ads SET favorite_count=0;');
  ad('nra', 1);
  expect(result()).toMatchObject({ boosted: 0, likes_added: 0 });
  expect(Number(sql('SELECT count(*) FROM public.ads WHERE favorite_count=0'))).toBe(4);
  expect(Number(sql("SELECT favorite_count FROM public.ads WHERE badge='nra'"))).toBe(5);
});

it('seeds older checkpointed ads only once and preserves their view cadence and real-save totals', () => {
  ad('vip', 120, 800000);
  result();
  sql('UPDATE public.ads SET favorite_count=0; UPDATE public.ad_virtual_view_state SET simulated_likes=0;');
  const before = sql('SELECT view_count,last_slot,simulated_views,last_increment FROM public.ads JOIN public.ad_virtual_view_state ON ad_id=id');
  expect(result()).toMatchObject({ boosted: 0, likes_added: 1 });
  expect(sql('SELECT view_count,last_slot,simulated_views,last_increment FROM public.ads JOIN public.ad_virtual_view_state ON ad_id=id')).toBe(before);
  sql('UPDATE public.ads SET favorite_count=favorite_count+1;');
  expect(result()).toMatchObject({ boosted: 0, likes_added: 0 });
  expect(Number(sql('SELECT favorite_count-simulated_likes FROM public.ads JOIN public.ad_virtual_view_state ON ad_id=id'))).toBe(1);
});


it('distributes hourly simulated likes with zero rounds and different positive amounts', () => {
  sql(`INSERT INTO public.ads(badge,status,created_at,approved_at)
    SELECT 'vip','approved',now(),now()-interval '120 minutes' FROM generate_series(1,60);
    INSERT INTO public.ad_virtual_view_state(ad_id,approved_at,performance_factor)
    SELECT id,approved_at,1 FROM public.ads;`);
  sql('SELECT setseed(0.42); SELECT public.apply_virtual_view_strategy();');
  expect(Number(sql('SELECT count(*) FROM public.ad_virtual_view_state WHERE simulated_likes=0'))).toBeGreaterThan(0);
  expect(Number(sql('SELECT count(DISTINCT simulated_likes) FROM public.ad_virtual_view_state WHERE simulated_likes>0'))).toBeGreaterThan(1);
  const before = sql('SELECT favorite_count,simulated_likes,like_fraction FROM public.ads JOIN public.ad_virtual_view_state ON ad_id=id ORDER BY id');
  sql(readFileSync(join(process.cwd(), 'sql/virtual-view-strategy.sql'), 'utf8')
    .replace('CREATE EXTENSION IF NOT EXISTS pg_cron;', ''));
  expect(sql('SELECT favorite_count,simulated_likes,like_fraction FROM public.ads JOIN public.ad_virtual_view_state ON ad_id=id ORDER BY id')).toBe(before);
});
