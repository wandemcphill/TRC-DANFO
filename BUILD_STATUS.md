# Build Status Matrix — TRC Danfo

Ratings are from the 15 Dec 2026 run: `tsc --noEmit` clean, 16/16 unit tests, and a browser session at `http://127.0.0.1:3000/?autostart=1`.

| Subsystem | Rating | Evidence |
| --- | --- | --- |
| Dev boot | A | Duplicate exports removed. `npm install` resolves. Vite serves the game. |
| Title screen and Keke drive | A | Browser showed the title, then `playing` at Ojota with banked ₦30,000, 0/3 seats, fuel, and gear. |
| Career economy and robbery rule | A | Unit tests: ₦480,000 start, no free vehicle, robbery touches only current-day cash. Change float and empty-purse change refusal verified in browser. |
| Road graph and Yellow Danfo island block | A | Korope can route Ojota to Marina. Yellow Danfo cannot. A prohibited vehicle that reaches the island zone is pushed back to z=346. |
| Houses, Surulere, fuel, industrial, garage | A | Surulere compounds, fuel/garage/stadium props, plus Mint CC0 industrial pack (`world/industrial/*`) via `suppliedWorldProps.ts`. Keke → Nigerian Keke; Korope → Passenger Minibus; 4 everyday Mint cars replaced exotics; static Nigerian crowd props at parks. Mixamo stays the animated human pipeline (Mint humans are unrigged). UAL for driver/conductor/passengers/mechanics/crowds. |
| Passengers, conductor, groups, fuel, repairs | A | Boarding, fare tickets, change float, pump/jerrycan litres-that-fit, and conductor-required charter are unit-tested; boarding and fare desk were clicked in browser. Bay repairs use `RoadsideMechanicModal`. |
| Clock, weather, traffic | B | Day, twilight, night, and wet traction are unit-tested. Traffic and rain run in the engine. Density settings are not a separate quality menu. |
| TRC host embed | A | Junction game module + in-repo `public/assets`. Unsigned `/danfo` → login. Migration `20261307_trc_danfo_career.sql` applied; `GET /api/danfo/health` → **200 READY**. Signed-in `tundeoni` opens `/danfo` (no migration banner); career/wallet/rankings **200**; cloud career save round-trip proven. Gift catalog live; Coin mint/spend hard-rejected. |
| Danfo Duel, spectator, ad billing | E | Local or explicitly rejected. They are not reported as live TRC multiplayer or paid campaigns. |

## Objective evidence matrix (15 Dec 2026)

| Requirement | Status | Evidence |
| --- | --- | --- |
| Embedded in TRC `/danfo` | Proven | Unsigned auth gate + signed-in game shell (`tundeoni`); Webpack/Turbopack; `ƒ /danfo` |
| Signed-in, no second account | Proven | Headless Edge as `tundeoni` lands on `/danfo` with TRC session cookies; profile `Tunde Oni` |
| Customize driver | Proven | `DriverSetupModal.tsx` + `character_setup` phase |
| ₦480k, no free vehicle; buy/drive Keke | Proven | Unit test + headless Edge `smoke-autostart.mjs` (`playing`, banked ₦30,000 at Ojota, 0/3). Mesh: Mint Nigerian Keke Tricycle |
| Mainland ↔ Island via Third Mainland + Carter | Proven | `roadGraph.ts` + elevation unit test |
| Passengers, fares, Danfo + conductor | Proven | Unit tests + headless Edge boarding desk at Ojota (`Board All (3)`, conductor desk, 0/3 seats) |
| Fuel and repairs | Proven | Litres-that-fit + roadside mechanic tests/UI |
| Robbery = current-day cash only | Proven | Dedicated unit test |
| Career save | Proven | Local IndexedDB + cloud upsert/load as signed-in `tundeoni` (`/api/danfo/career` PUT/GET 200; RLS via PostgREST also proven) |
| TRC identity / wallet / gifts / rankings | Proven | Signed-in identity; wallet read-only **200** (balance 0); gift catalog **200**; rankings **200** (season rows); Coin mint/spend hard-rejected |
| Naira ≠ TRC Coins | Proven | Wallet note + `wallet_boundary` + migration comments + live wallet returns TRC Coins only |

**Platform integration:** career migration applied; health READY; signed-in `/danfo` + cloud career/rankings/wallet proven via `scripts/smoke-danfo-signed-in.mjs`.
