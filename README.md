# TRC Danfo — Lagos 3D Commercial Transport Simulation

A mountable, real-time 3D Lagos commercial transport simulation built in React, TypeScript, and Three.js for **The Remnant Clan (TRC)** platform.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Optional Dev URL Modes
- `http://localhost:3000/?autostart=1` — Immediately boots into Lagos driving with the starter Keke Napep purchased from starting capital.
- `http://localhost:3000/?hostTest=1` — Mounts `TRCDanfoGame` inside a TRC host container harness with resize and mount/unmount buttons.

## Running Unit Tests & Build Checks

```bash
npx --yes tsx --test src/games/trc-danfo/tests/core.test.ts
npm run lint
npm run build
```

## Core Features Implemented

- **Real-Time 3D Lagos World**: Ojota Motor Park, Maryland Junction, Anthony Village, Ikorodu Road, Yaba/Sabo, Oyingbo/Iddo, **Third Mainland Bridge** (elevated viaduct over Lagos Lagoon with piers and streetlamps), distinct **Carter Bridge** (steel truss arches), Marina/CMS, and Victoria Island skyline with animated lagoon canoes.
- **4 Composite 3D Commercial Vehicles**: Keke Napep (₦450,000, 3 wheels), White Korope (₦950,000, Island-cleared), Yellow Danfo with twin black stripes & sliding passenger door (₦1,650,000), and Mass Transit Bus (₦4,200,000).
- **Authoritative Economy & Protected Robbery Accounting**: Career starts with **₦480,000** and **no free vehicle**. Banked savings and historical earnings are strictly protected during contextual robbery encounters.
- **Lagos Road Systems**: Right-hand AI traffic, physical walking/boarding/alighting passengers, all-or-nothing passenger group charters, LASTMA Yellow Danfo Island restriction enforcement, Agbero park levies, 7 branded 3D fuel stations (with fuel scarcity & NPC black-market pricing), 3 mechanic workshops, and commercial cargo delivery contracts.
- **Continuous Clock & Weather**: Seamless Day → Twilight (17:30–19:00) → Night lighting, headlights, wet reflective asphalt, flood-prone road zones, and 3D rainfall.
- **Physical 3D Advertising Billboards**: Gantry and monopole billboards supporting static, LED scrolling, and `VideoTexture` creatives with proximity/speed impression estimation.
- **Mixamo 3D Character & Animation Pipeline**: `FBXLoader` / `GLTFLoader` + `SkeletonUtils` bone validator, prefix retargeting, editable animation manifest, and live runtime Mixamo loader in **Operations (`Tab`) → Mixamo Pipeline**.
- **TRC Platform Integration**: Typed `TRCPlatformBridge` contract with clearly labeled local development adapters (`isDevelopmentData: true`).

## Documentation Index

- [`TRC_PLATFORM_INTEGRATION.md`](./TRC_PLATFORM_INTEGRATION.md) — Cursor & TRC host platform integration guide
- [`PROJECT_MASTER_PLAN.md`](./PROJECT_MASTER_PLAN.md) — Scope, design pillars & phase tracking
- [`TECHNICAL_ARCHITECTURE.md`](./TECHNICAL_ARCHITECTURE.md) — Module layout, Three.js engine & state architecture
- [`GAME_SYSTEMS.md`](./GAME_SYSTEMS.md) — Economy, encounters, traffic, clock, weather & advertising rules
- [`ASSET_MANIFEST.md`](./ASSET_MANIFEST.md) — Procedural 3D assets, Mixamo manifest & loading guide
- [`BUILD_STATUS.md`](./BUILD_STATUS.md) — Honest A–F subsystem readiness matrix
- [`TEST_REPORT.md`](./TEST_REPORT.md) — Automated unit test & headless browser verification report
- [`KNOWN_LIMITATIONS.md`](./KNOWN_LIMITATIONS.md) — Honest gaps and next production milestones
