# Critical SEO Fixes — December 2026

- [ ] Add the missing Vercel renderer with unique initial HTML, canonicals, H1s, real listing links, noindex rules, and 404/410 responses
- [ ] Align homepage, category, district, and ad metadata; remove unnatural keyword phrases
- [ ] Make pagination standard crawlable links synchronized with `?page=N`
- [ ] Exclude thin, duplicate, inactive, empty, and low-value URLs from the dynamic sitemap
- [ ] Verify robots.txt, SPA rewrites, renderer output, tests, and production build
- [ ] Commit the completed critical SEO fixes

The latest request limits work to these critical SEO fixes; broader optional SEO/safety/speed/sharing phases remain outside this task.


## Current request: view counts only
- [x] Implement durable first-hour/older-ad timing, unique randomized increments, Super 3× and VIP 6×.
- [x] Reduce new increments by 80% after 24 hours; add varied draws and durable randomly selected slower Super/VIP profiles.
- [x] Keep design, authentication, ads, real-view tracking and all unrelated website behavior unchanged.
- [x] Test the SQL strategy against an isolated PostgreSQL database and check compilation.
- [ ] Activate the revised strategy in external Supabase — waits on the owner running the updated additive SQL, per the earlier manual-SQL requirement.


## Current request: simulated likes tied to views
- [x] Prepare additive manual SQL adding low-volume simulated likes from new view increments only; preserve real saved-ad records and all unrelated behavior.
- [x] Verify timing, fractional carry, preservation, retry safety and compilation (58 tests passed).
- [ ] Activate in external Supabase — waits on owner running the attached SQL.

## Current request: no approved ads left at zero likes
- [x] Add one initial simulated like to approved zero/null-like ads without changing view cadence or real saved-ad records.
- [ ] Test initial minimum, retries, existing checkpoints and unchanged real-save totals.
- [ ] Activate in external Supabase — waits on owner running the revised manual SQL.
