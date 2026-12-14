# Known Limitations & Production Handover Gaps — TRC Danfo

This document candidly lists every known limitation so Cursor and TRC engineers know exactly what works today versus what requires host backend or local asset input.

1. **Legacy FBX 6100 `Y Bot.fbx` Copies & Future GLB Compression**
   - Two copies of `Y Bot.fbx` inside the supplied gesture/locomotion zip packs use legacy binary **FBX FileVersion 6100**, which Three.js `FBXLoader` rejects (requires FBX 7000+). Both originals are preserved untouched in `/public/assets/mixamo/packs/`.
   - **Current Behavior**: All in-game characters (Player Driver, Conductors, Passengers, Traders, Mechanics, and LASTMA Officials) run on the verified FBX 7400+ skinned Mixamo rig (`/assets/mixamo/raw/Idle Transition (1).fbx`, 65 bones) with 16 retargeted FBX clips and modular non-destructive clothing/skin/accessory variations.
   - **Future Optimization**: For smaller production CDN payloads, Cursor/art teams can batch-convert the preserved `.fbx` files to Draco-compressed `.glb` in Blender while keeping original `.fbx` sources intact; `mixamoPipeline.ts` already supports both `.fbx` and `.glb` seamlessly.

2. **Local Development Bridge vs Live TRC Production Backend**
   - Wallet balances (TRC Coins), gifting transactions, seasonal profit rankings, Danfo Duel matchmaking, spectator streams, cloud saves, and ad billing currently execute against `localDevelopmentAdapter.ts` (`isDevelopmentData: true`).
   - **Production Requirement**: Cursor must inject a real `TRCPlatformBridge` implementation backed by TRC's production APIs.

3. **Custom TypeScript Vehicle Physics Instead of Rapier3D WASM**
   - Vehicle handling, suspension, potholes, flood traction, bridge elevations, and building AABB collisions are implemented in deterministic pure TypeScript (`vehiclePhysics.ts`) rather than Rapier3D WASM to keep boot instant, zero-WASM, and unit-testable.
   - Multi-body vehicle flip/rollover physics and rigid-body debris are intentionally out of scope for this v1 physics layer.

4. **Billboard Video Creatives & Analytics Verification**
   - `VideoTexture` playback for external `.mp4`/`.webm` URLs depends on CORS headers (`crossOrigin = 'anonymous'`) on the advertiser's media host; when unavailable or empty, billboards gracefully render high-contrast animated `CanvasTexture` creatives.
   - Impression and video-play counters are **client-side simulation estimates** and must not be billed directly without TRC server-side aggregation.

5. **Single-Player Local Danfo Duel & AI Spectator Targets**
   - Without a live TRC WebSocket backend, Danfo Duel pits the player against a simulated AI rival earnings ticker, and Spectator Mode follows live 3D AI commercial traffic across Lagos.
