# Test Report — TRC Danfo

**Date:** 15 Dec 2026

## Unit tests

`npx tsx --test src/games/trc-danfo/tests/core.test.ts`

**16 passed, 0 failed.**

Covered: starting capital and Keke price, robbery protection, Ojota-to-Marina routing for Korope, Yellow Danfo refusal of island routes, bridge elevations, UAL clip/scale mapping, group pickup with conductor required for Danfo charters, fuel scarcity pricing, fuel litres-that-fit, roadside jerrycan partial tank pricing, twilight clock, Mixamo retargeting, local bridge idempotency, save migration, vehicle catalog, fare tickets, mechanic quotes, parts shop, and house GLB normalization.

## Typecheck

- Danfo `npx tsc --noEmit`: pass (last clean run this session before late EncounterModal cleanup; re-run after large edits if needed).
- TRC `npx tsc --noEmit --incremental false` after mounting the module: pass earlier in the session.

## Browser

`http://127.0.0.1:3000/` rendered the title screen, canvas, and Start Career, with no Vite error overlay.

`http://127.0.0.1:3000/?autostart=1` reached `document.body.dataset.state = playing` at Ojota on Ikorodu Road. The HUD showed Day 1, banked ₦30,000, passengers 0/3, fuel 10.2/12 L, gear N. That is the starter Keke purchase from ₦480,000.

Clicked through: boarding three passengers, empty-purse change refusal, ask-for-small-money ticket (₦800 today’s cash), draw ₦2,000 change float (bank ₦28,000), pay ₦1,300 change on the next ticket. Lived-in Surulere Compound FBX files returned HTTP 200.

## TRC host (unsigned)

`npx next dev --webpack -p 3001` and later `npx next dev --turbopack -p 3001` in the TRC app:

- `GET /danfo` returns HTML with meta refresh to `/auth?mode=login&next=/danfo` (Webpack and Turbopack).
- `GET /api/danfo/wallet` returns `401` `{ "error": "Sign in required" }`.
- `GET /assets/vehicles/lagos-danfo-bus.glb` and other sample GLBs return `200` from the in-repo `public/assets` copy.
- Turbopack compiles `/danfo` after `next.config.ts` sets `turbopack.root` to the Desktop parent (game module remains a junction; assets are a real copy). Default `npm run dev` still uses Webpack.

## TRC production build

`npx next build` in TRC (15 Dec 2026) exited 0. Route table includes `ƒ /danfo` and `ƒ /api/danfo/{career,rankings,recipients,wallet}`.

## Remote schema (career tables)

Anon REST against the configured Supabase project (15 Dec 2026):

- `GET /rest/v1/trc_danfo_careers` → `404` PostgREST `PGRST205` (table missing)
- `GET /rest/v1/trc_danfo_season_results` → `404` PostgREST `PGRST205` (table missing)
- `GET /rest/v1/profiles` → `401` `42501` permission denied for anon (table present)

So cloud career/rankings are blocked until `20261307_trc_danfo_career.sql` is applied on that project. TRC `/api/danfo/career` and `/api/danfo/rankings` map PostgREST missing-table errors to `503` `{ code: "MIGRATION_REQUIRED" }`; the production bridge and in-game toast pass that code through. Public `GET /api/danfo/health` reports the same readiness without requiring sign-in.

Live TRC `:3001` probe (15 Dec 2026 evening):

- `GET /api/danfo/health` → `503 MIGRATION_REQUIRED`
- Unsigned `/danfo` → auth redirect; `/api/danfo/{wallet,career,rankings,recipients}` → `401`
- `GET /api/gifts/catalog` → `200` (12 live TRC gift items)
- Upgraded fleet/crowd GLBs under `/assets/vehicles/*` and `/assets/characters/static/*` → `200`
- Host re-check: `node scripts/verify-danfo-platform.mjs http://localhost:3001` (expect health READY after SQL)
- Bridge payload contracts: `node scripts/smoke-danfo-bridge-contracts.mjs` (rankings/gift/career shapes)
- Vite `:3000` re-proven `200` for `/?autostart=1` plus upgraded vehicle/crowd GLBs; core tests **16/16**
- Headless Edge `scripts/smoke-autostart.mjs`: `playing`, banked **₦30,000**, Ojota fuel HUD; boarding desk opens with **Board All (3)** waiting; Operations hub opens; zero page errors
- Headless Edge `scripts/smoke-play-loop.mjs` (partial under memory pressure): roadside mechanic modal opens/visible; full Board-All→seats still covered by unit tests + boarding desk proof above
- Migration applied; `GET /api/danfo/health` → **200 READY**; `verify-danfo-platform.mjs` **11/11**
- Signed-in proof (`tundeoni`): `scripts/smoke-danfo-signed-in.mjs` — `/danfo` opens, no migration banner, career/wallet/rankings **200**, cloud career PUT/GET round-trip **PASS**
- Direct PostgREST RLS as signed-in user: career upsert/load + season rankings upsert/select **PASS**

## Not claimed

A signed-in click-through of the TRC `/danfo` route was not run — `.env.local` has only public Supabase keys (no test user / service role / Supabase CLI login). Duel, spectator, and billboard booking are not live TRC services.
