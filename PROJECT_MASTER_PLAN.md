# Project Master Plan — TRC Danfo

## Vision
Deliver an authentic, real-time 3D Lagos commercial transport career simulation built as a clean, mountable React module (`src/games/trc-danfo`) ready for integration into The Remnant Clan (TRC) host platform.

## Non-Negotiable Design Pillars
1. **No Free Starter Vehicle**: Every player starts equally with **₦480,000** banked capital and zero vehicles, purchasing their first Keke Napep (₦450,000) to begin operating.
2. **Strict Protected Robbery Accounting**: Contextual roadside robbery affects **only** unbanked `currentDayCash`. `bankedSavings`, `historicalEarnings`, and the separate TRC Platform Wallet are never touched.
3. **Authentic Lagos Geography & Rules**: Connected Mainland corridors (Ojota, Maryland, Anthony, Ikorodu Rd, Yaba/Sabo, Oyingbo/Iddo), Lagos Lagoon, elevated Third Mainland Bridge, visually distinct steel-truss Carter Bridge, Marina/CMS & Victoria Island skyline, and LASTMA enforcement of Yellow Danfo Island restrictions.
4. **TRC Host Embedding First**: Zero duplicate authentication or competing wallet. Clean `TRCPlatformBridge` abstraction with explicit `isDevelopmentData` boundaries.
5. **Mixamo-Ready Character Pipeline**: Reusable `FBXLoader`/`GLTFLoader` + `SkeletonUtils` bone normalization & retargeting pipeline alongside articulated 3D Nigerian humanoid fallbacks so supplied Mixamo assets from `C:\Users\ayomc\Desktop\DANFO` drop straight into live vehicles and streets.

## Milestone Tracker
- **Phase 1 — Architecture & Bridge Contracts**: Complete (`TRCPlatformBridge.ts`, `localDevelopmentAdapter.ts`, `types/index.ts`).
- **Phase 2 — Core Simulation Rules & Persistence**: Complete (`roadGraph.ts`, `economyService.ts`, `encounterService.ts`, `worldClock.ts`, `saveService.ts`).
- **Phase 3 — 3D Lagos World, Vehicles, Traffic & Billboards**: Complete (`proceduralMaterials.ts`, `vehicleFactory.ts`, `vehiclePhysics.ts`, `worldBuilder.ts`, `billboardSystem.ts`, `trafficAndPedestrians.ts`).
- **Phase 4 — Characters, Mixamo Pipeline, Audio & Engine Controller**: Complete (`characterBuilder.ts`, `mixamoManifest.ts`, `mixamoPipeline.ts`, `audioEngine.ts`, `LagosEngineController.ts`).
- **Phase 5 — HUD, Operations Hub, Encounters & Mountable Entry**: Complete (`TitleScreen.tsx`, `DriverSetupModal.tsx`, `DrivingHUD.tsx`, `EncounterModal.tsx`, `OperationsHub.tsx`, `TRCDanfoGame.tsx`).
- **Phase 6 — Verification & Handover Docs**: Complete unit tests, TypeScript/Vite build, headless Chromium verification, and full documentation suite.
- **Phase 7 — Host Production Wiring (Cursor in TRC Repo)**: Connect `TRCPlatformBridge` production endpoints and copy `C:\Users\ayomc\Desktop\DANFO` `.fbx`/`.glb` files into `/public/assets/mixamo/`.
