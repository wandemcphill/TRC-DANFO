# Test & Verification Report — TRC Danfo

**Date**: 2026-12-14  
**Build Tooling**: Vite 8.3 · TypeScript (`tsc --noEmit`) · Node.js `node:test` (`tsx --test`) · Headless Chromium (`playwright-cli`, 1440×900)

---

## 1. Automated Unit Tests (`src/games/trc-danfo/tests/core.test.ts`)

Command: `npx --yes tsx --test src/games/trc-danfo/tests/core.test.ts`  
Result: **11 / 11 PASSED (0 failed)**

| # | Test Case | Result |
| --- | --- | --- |
| 1 | Career starts with ₦480,000 capital and zero free vehicles; Keke purchase (₦450k) leaves ₦30,000; Day-1 Danfo rejected | PASS |
| 2 | **Strict Robbery Protection Invariant**: 100% robbery loss touches ONLY `currentDayCash`; `bankedSavings` & `historicalEarnings` unchanged | PASS |
| 3 | Connected Lagos road graph routes Ojota → Marina via bridges, verifies Third Mainland & Carter mid-span elevations, and enforces LASTMA Yellow Danfo Island restrictions | PASS |
| 4 | Passenger demand scales with rush hour & heavy rain; all-or-nothing group pickup rejects partial seat fits; contextual robbery risk bounded `< 0.9` | PASS |
| 5 | 7 branded fuel stations ranked cheapest (`Nigerian Oil`) to highest (`Summit Petroleum`); scarcity & NPC black-market pricing scale accurately | PASS |
| 6 | Continuous Day → Twilight (17:30–19:00) → Night clock lighting & wet/flood surface traction physics | PASS |
| 7 | Mixamo bone-prefix normalization, `mixamorig9 → mixamorig` track retargeting, root `Hips.position` stripping & empty `Take 001` clip filtering | PASS |
| 8 | Local Development `TRCPlatformBridge` enforces idempotency keys & `isDevelopmentData: true` | PASS |
| 9 | Versioned save schema migration (`migrateCareerSave`) & career day rollover auto-banking + conductor wage deduction | PASS |
| 10 | All 12 Lagos road nodes & 4 progressive vehicle classes validated | PASS |
| 11 | Bundled 19-model GLB vehicle catalog & `normalizeGlbVehicleModel` scale, centering, and road grounding (`y = 0.01m`) | PASS |

---

## 2. Static Analysis & Production Build

- `npm run lint` (`tsc --noEmit`): **PASS — 0 errors**
- `npm run build` (`vite build`): **PASS — clean production bundle**

---

## 3. Live Headless Chromium E2E & Visual Verification (1440×900 & 1280×720)

Verified across six visual inspection rounds via `playwright-cli`:
- **Title Screen**: Live 3D Ojota / Ikorodu Road vista featuring the real `lagos-danfo-bus.glb` Yellow Danfo (roof rack, headlights, windows), Nigerian Oil station, Mixamo roadside characters, custom SVG TRC DANFO emblem, and crisp legibility.
- **Career Onboarding & Dealership**: Confirmed `₦480,000` starting capital, strictly 0 owned vehicles, Yellow Danfo/Korope/Transit Bus disabled until affordable, Keke Napep purchasable for `₦450,000`.
- **Live 3D Driving & Seated Mixamo Driver Inside `keke-napep.glb`**: Purchased Keke Napep spawns immediately with its real open-cabin GLB model, wheels grounded flush on asphalt, Mixamo driver seated squarely on the front yellow seat cushion inside the black canopy, instant camera snap on mode transitions, and balance updated to `₦30,000`.
- **19-Model GLB Lagos Traffic**: Visually confirmed real GLB Danfo buses, Tourist/School/Transit buses, Keke Napeps, Koropes, SUVs, sedans, Okada motocross bikes, and LAWMA green garbage trucks driving cleanly along forward `+Z` right-hand lanes across Mainland and bridges.
- **On-Foot Mixamo Driver & Lagos Street NPCs**: Visually confirmed natural standing idle pose on Ikorodu Road (zero T-pose), waving Ojota caller with cap, gesturing trader with headwrap, and workshop mechanic at Baba Ibeji Auto Clinic.
- **Twilight & Heavy Rain Atmosphere**: Switching to `06:10 PM` Twilight + `Heavy Rain` transitions sky to dusk amber, activates `LIGHTS ON` vehicle headlights over wet reflective asphalt, illuminates 3D billboards, and renders 3D rain particles.
- **IndexedDB Persistence**: Reloading the page cleanly restores `Continue Career` with `1 Vehicle` and `Banked ₦30,000`.
- **Console Errors**: **0 runtime errors, 0 warnings, 0 failed `/assets/mixamo/` or `/assets/vehicles/` requests**.

---

## 4. Supplied Asset Repository Verification (`wandemcphill/TRC-DANFO`)

- **Mixamo Assets (`/public/assets/mixamo/`)**: All 34 raw `.fbx` files and 2 `.zip` packs (62 total `.fbx` files) preserved; 1 FBX 7400+ skinned character (`Idle Transition (1).fbx`, 65 bones), 59 verified animation-only FBX files (49 `mixamorig`, 10 `mixamorig9` retargeted), and 2 preserved legacy FBX 6100 `Y Bot.fbx` copies documented.
- **GLB Vehicle Models (`/public/assets/vehicles/`)**: All 19 supplied `.glb` vehicle models preserved, inspected, normalized to Lagos real-world dimensions, and wired live into both the playable commercial fleet and Lagos AI road traffic.
