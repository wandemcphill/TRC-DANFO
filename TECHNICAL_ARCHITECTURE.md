# Technical Architecture — TRC Danfo

## Module Structure (`/src/games/trc-danfo/`)

```
src/games/trc-danfo/
├── index.ts                              # Public barrel export for TRC host
├── TRCDanfoGame.tsx                      # Primary mountable React game entry
├── types/index.ts                        # Domain & telemetry TypeScript types
├── bridge/
│   ├── TRCPlatformBridge.ts              # Typed host integration contract
│   └── localDevelopmentAdapter.ts        # Explicit local dev sandbox adapter
├── game/
│   ├── config/gameData.ts                # Vehicles, fuel brands, mechanics, conductors, cargo, billboards
│   ├── roads/roadGraph.ts                # 12 Lagos nodes, 16 edges, bridge elevation, Dijkstra GPS
│   ├── economy/economyService.ts         # Authoritative Naira ledger, banking & robbery protection
│   ├── encounters/encounterService.ts    # Passenger demand, all-or-nothing groups, robbery, Agbero, LASTMA
│   ├── clock/worldClock.ts               # Continuous 24h Day->Twilight->Night lighting & weather physics
│   ├── persistence/saveService.ts        # Versioned IndexedDB (v1) + localStorage fallback & migration
│   ├── assets/proceduralMaterials.ts     # Zero-404 CanvasTexture & PBR material library
│   ├── vehicles/
│   │   ├── vehicleFactory.ts             # Composite multi-part 3D commercial & AI vehicles
│   │   └── vehiclePhysics.ts             # Deterministic vehicle dynamics, suspension, potholes & AABB collisions
│   ├── world/worldBuilder.ts             # 3D Lagos Mainland, Lagoon, 3MB, Carter Bridge, Island, landmarks
│   ├── advertising/billboardSystem.ts    # Physical 3D gantries/monopoles + Canvas/VideoTexture + impressions
│   ├── characters/
│   │   ├── characterBuilder.ts           # Articulated 12-joint 3D Nigerian humanoids + animations
│   │   ├── mixamoManifest.ts             # Editable Mixamo character & animation slot manifest
│   │   └── mixamoPipeline.ts             # FBXLoader/GLTFLoader, bone normalizer, retargeter & AnimationMixer
│   ├── traffic/trafficAndPedestrians.ts  # Right-hand Lagos traffic AI + walking/boarding passengers
│   ├── audio/audioEngine.ts              # Procedural Web Audio synthesizer (engines, horns, rain, chimes)
│   └── engine/LagosEngineController.ts   # Isolated Three.js WebGL renderer, camera rig & simulation loop
├── ui/
│   ├── TitleScreen.tsx                   # Custom SVG Danfo emblem over live 3D Lagos flyover
│   ├── DriverSetupModal.tsx              # Live 3D driver customizer
│   ├── DrivingHUD.tsx                    # Low-occlusion world-matched HUD + live SVG minimap
│   ├── EncounterModal.tsx                # Agbero, Group, Robbery, LASTMA, Fuel & Mechanic modals
│   └── OperationsHub.tsx                 # Tabbed operations drawer (Garage, GPS, Ledger, Cargo, Ads, Social, Mixamo, Settings)
└── tests/core.test.ts                    # Pure logic unit tests (node:test)
```

## Key Architectural Decisions

### 1. Direct Three.js Controller vs React Three Fiber
We chose a dedicated `LagosEngineController` class over React Three Fiber so that:
- Frame-rate-critical math uses module-scoped scratch vectors (zero per-frame GC allocation).
- React state updates are throttled to ~8 Hz (`HUDTelemetrySnapshot`), never triggering 60 Hz React re-renders.
- Software WebGL renderers (SwiftShader / llvmpipe) are detected at init and paced via `gl.fenceSync` (`afterDraw`), preventing browser tab hangs in CI or low-end laptops.
- Unmounting the React component disposes every GPU buffer, texture, audio node, and observer cleanly.

### 2. Deterministic TypeScript Vehicle Physics
Instead of bundling a large WASM physics engine (e.g. Rapier3D), vehicle dynamics, gear shifting, speed-sensitive steering, pitch/roll suspension, pothole jolts, flood drag, lagoon bridge guardrails, and building AABB collisions are implemented in pure TypeScript (`vehiclePhysics.ts`). This enables instant zero-WASM boot, deterministic unit testing, and easy replacement behind the `stepVehiclePhysics()` interface if Rapier3D is ever desired later.

### 3. Zero `backdrop-filter` Over WebGL
All HUD cards and modals use opaque or alpha-composited solid backgrounds (`rgba(...)`) rather than `backdrop-blur`, avoiding GPU readback stalls over the active WebGL canvas.

### 4. Separation of Pure Simulation & 3D Rendering
All economy rules, robbery invariants, Dijkstra route planning, Island restriction enforcement, passenger demand math, clock lighting curves, Mixamo bone normalization, and save migration live in pure TypeScript modules testable in Node.js without a browser.
