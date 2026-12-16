# Known Limitations & Production Handover Gaps — TRC Danfo

This document candidly lists every known limitation so Cursor and TRC engineers know exactly what works today versus what requires host backend or local asset input.

1. **Legacy FBX 6100 `Y Bot.fbx` Copies & Future GLB Compression**
   - Two copies of `Y Bot.fbx` inside the supplied gesture/locomotion zip packs use legacy binary **FBX FileVersion 6100**, which Three.js `FBXLoader` rejects (requires FBX 7000+). Both originals are preserved untouched in `/public/assets/mixamo/packs/`.
   - **Current Behavior**: Driver, conductor, seated passengers, mechanics, and bus-stop crowds prefer the Universal Animation Library mannequin when `UAL1_Standard.glb` loads. Mixamo remains the fallback if that file fails, and for market gestures (waving, yelling, beckoning) that the UAL set does not include. Ojota traders stay Mixamo.
   - **Future Optimization**: For smaller production CDN payloads, Cursor/art teams can batch-convert the preserved `.fbx` files to Draco-compressed `.glb` in Blender while keeping original `.fbx` sources intact; `mixamoPipeline.ts` already supports both `.fbx` and `.glb` seamlessly.

2. **TRC production bridge (career migration applied)**
   - `/danfo` reads the signed-in Supabase user and TRC Coin wallet (read-only). Catalog gifts go through `/api/gifts/simple`. Danfo naira stays in `trc_danfo_careers` JSON — not TRC Coins. Mint/spend is hard-rejected (`wallet_boundary`).
   - **Live proof (15 Dec 2026 evening):** `20261307_trc_danfo_career.sql` applied; `GET /api/danfo/health` → `200 READY`. Signed-in `tundeoni` opens `/danfo`; career/wallet/rankings return 200; cloud career save round-trip passes (`scripts/smoke-danfo-signed-in.mjs`).
   - **Anti-mock guard:** `TRCDanfoGame` throws if a TRC-authenticated player is injected without `platformBridge`.
   - Danfo Duel and spectator mode stay local simulations. Billboard booking is rejected until the TRC advertising service confirms payment.
   - **Turbopack vs Webpack:** `src/games/trc-danfo` is a Windows junction into `DANFO APP`; `public/assets` is an in-repo copy. `turbopack.root` is the Desktop parent. Default `npm run dev` uses Webpack; `npm run dev:turbo` works with the widened root.

3. **Custom TypeScript Vehicle Physics Instead of Rapier3D WASM**
   - Vehicle handling, suspension, potholes, flood traction, bridge elevations, and building AABB collisions are implemented in deterministic pure TypeScript (`vehiclePhysics.ts`) rather than Rapier3D WASM to keep boot instant, zero-WASM, and unit-testable.
   - Multi-body vehicle flip/rollover physics and rigid-body debris are intentionally out of scope for this v1 physics layer.

4. **Billboard Video Creatives & Analytics Verification**
   - `VideoTexture` playback for external `.mp4`/`.webm` URLs depends on CORS headers (`crossOrigin = 'anonymous'`) on the advertiser's media host; when unavailable or empty, billboards gracefully render high-contrast animated `CanvasTexture` creatives.
   - Impression and video-play counters are **client-side simulation estimates** and must not be billed directly without TRC server-side aggregation.

5. **Single-Player Local Danfo Duel & AI Spectator Targets**
   - Without a live TRC WebSocket backend, Danfo Duel pits the player against a simulated AI rival earnings ticker, and Spectator Mode follows live 3D AI commercial traffic across Lagos.

6. **Universal Animation Library uses its own skeleton**
   - `public/assets/animations/universal/glb/UAL1_Standard.glb` is Quaternius CC0. Its bones are Unreal names (`pelvis`, `upperarm_l`), not Mixamo `mixamorig`.
   - Those clips play on the UAL mannequin itself: the driver uses `Driving_Loop`, seated passengers and the hired Danfo conductor use cabin-scale sitting clips, mechanics kneel with `Fixing_Kneeling`, and bus-stop crowds walk and idle. Do not retarget these clips onto Mixamo bones without a real bone mapping.

7. **Mint Nigerian humans are static-only**
   - Mint CC0 Nigerian/African character GLBs (Agbada, Ankara, etc.) have no skeleton or skin weights, so they cannot replace Mixamo/UAL animated driver, conductor, passenger, or pedestrian roles.
   - They are placed as park atmosphere props via `suppliedWorldProps.ts` under `public/assets/characters/static/`. A rigged Mixamo-compatible Nigerian character pack would be required to upgrade animated humans.

8. **TRC platform integration (closed 15 Dec 2026 evening)**
   - `20261307_trc_danfo_career.sql` applied on the live Supabase project; `GET /api/danfo/health` → `200 READY`.
   - Signed-in `tundeoni` opens `/danfo`; career/wallet/rankings APIs return 200; cloud career save round-trip proven (`scripts/smoke-danfo-signed-in.mjs`).
   - Danfo Duel / live spectator / paid billboard booking remain local or explicitly rejected (see item 5 / advertising bridge).
