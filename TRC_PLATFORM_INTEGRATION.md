# TRC Platform Integration Guide — `TRC Danfo`

> **Audience**: Cursor & The Remnant Clan (TRC) Platform Engineers  
> **Module Root**: `/src/games/trc-danfo/`  
> **Primary React Entry**: `TRCDanfoGame` exported from `/src/games/trc-danfo/index.ts`

---

## 1. Module Entry Point & Embedding Contract

`TRC Danfo` is built as an isolated, mountable React component with **no global authentication wall, no competing wallet, and no host CSS leakage**. All styles are scoped under `.trc-danfo-root`, and the Three.js WebGL canvas dynamically resizes to whatever container the TRC host provides via `ResizeObserver`.

```tsx
import { TRCDanfoGame, type TRCPlatformBridge, type TRCPlayerIdentity } from '@/games/trc-danfo';

export function TRCDanfoPage({
  trcBridge,
  currentUser,
}: {
  trcBridge: TRCPlatformBridge;
  currentUser: TRCPlayerIdentity;
}) {
  return (
    <div className="w-full h-[calc(100vh-64px)]">
      <TRCDanfoGame
        platformBridge={trcBridge}
        player={currentUser}
      />
    </div>
  );
}
```

## 2. Props & Initialization Options

| Prop | Type | Required | Description |
| --- | --- | --- | --- |
| `platformBridge` | `TRCPlatformBridge` | Recommended | Production TRC host bridge. If omitted, the module automatically falls back to `createVerifiedLocalDevelopmentBridge(player)` with explicit `isDevelopmentData: true` labeling. |
| `player` | `TRCPlayerIdentity` | Recommended | Authenticated TRC player identity (`playerId`, `displayName`, `handle`, `avatarUrl`, `membershipTier`). |
| `initialSettings` | `Partial<GameSettings>` | Optional | Overrides default audio/graphics/HUD/touch preferences. |
| `className` | `string` | Optional | Optional Tailwind/CSS classes on the root `.trc-danfo-root` wrapper. |

## 3. Lifecycle & Cleanup Guarantees

- Mounting `<TRCDanfoGame />` creates one `LagosEngineController` bound to its internal `canvasHostRef`.
- Unmounting `<TRCDanfoGame />` deterministically cancels `requestAnimationFrame` / `setTimeout`, disconnects `ResizeObserver`, removes all `window` and `document` event listeners, disposes Web Audio nodes, disposes Three.js geometries, textures, materials, `RoomEnvironment`, and the `WebGLRenderer`, and removes the `<canvas>` DOM element.
- Tested via `?hostTest=1` mount/unmount/resize harness in `src/App.tsx`.

## 4. `TRCPlatformBridge` Interface Overview

Defined in `/src/games/trc-danfo/bridge/TRCPlatformBridge.ts`. Every async call returns a standardized `TRCBridgeResult<T>`:

```ts
export type TRCBridgeStatus = 'success' | 'failure' | 'pending' | 'disconnected';

export interface TRCBridgeResult<T> {
  status: TRCBridgeStatus;
  data?: T;
  errorCode?: string;
  errorMessage?: string;
  /** True ONLY in local development adapters; production TRC adapters MUST return false */
  isDevelopmentData: boolean;
}
```

## 5. Identity Integration (`bridge.identity`)

- `getCurrentPlayer()` — Returns the authenticated TRC user.
- **Zero Duplicate Auth**: `TRC Danfo` never renders login/signup forms or password prompts.

## 6. TRC Wallet Separation (`bridge.wallet`)

- **Strict Currency Separation**:
  - **In-Game Economy (₦ Nigerian Naira)** lives strictly inside the simulation (`currentDayCash`, `bankedSavings`, `careerNetProfit`) and is **never** automatically converted to/from TRC Coins.
  - **TRC Platform Wallet (TRC Coins)** is accessed solely through `bridge.wallet` (`getWalletSummary`, `requestDebit`, `requestCredit`) with mandatory `idempotencyKey` strings.
- **Robbery Accounting Rule**: In-game roadside robbery only affects `currentDayCash`. It never touches `bankedSavings`, `historicalEarnings`, or the TRC Platform Wallet.

## 7. Gifting Integration (`bridge.gifting`)

- `getCatalog()`, `getEligibleRecipients()`, `sendGift({ idempotencyKey, recipientId, giftId })`, `getGiftHistory(playerId)`.
- Production TRC adapters should validate wallet balance server-side, deduct TRC Coins atomically using `idempotencyKey`, and emit recipient notifications.

## 8. Career Progression & Profit Rankings (`bridge.progression`)

- `syncCareerProgress(economy, vehicleCount)` — Syncs career net profit, completed trips, and fleet count to TRC seasonal leaderboards.
- `getProfitRankings(seasonNumber)` — Fetches seasonal net-profit rankings (net profit, not gross cash, so operating discipline matters).

## 9. Danfo Duel & Competition (`bridge.competition`)

- `submitMatchResult({ matchId, opponentName, playerEarningsNaira, opponentEarningsNaira, outcome })`
- `getHistory(playerId)`
- Currently backed by a local 90-second AI rival sprint in standalone mode; Cursor can wire WebSocket/realtime TRC matchmaking into this contract.

## 10. Spectator Mode (`bridge.spectator`)

- `listAvailableSessions()` — Returns active drivers/sessions to spectate.
- In standalone mode, Spectator Mode follows live 3D AI commercial traffic across Lagos (`LagosEngineController` spectator camera). When TRC multiplayer telemetry exists, feed live vehicle coordinates into `spectator` camera targeting.

## 11. Career Cloud Persistence (`bridge.persistence`)

- `saveCareer(save: CareerSaveData)` & `loadCareer(playerId)`
- Local IndexedDB (`trc_danfo_career_db`, v1) + `localStorage` fallback always operates offline-first via `/src/games/trc-danfo/game/persistence/saveService.ts` with schema migration (`migrateCareerSave`).
- Production TRC adapters should store `CareerSaveData` keyed by `(playerId, schemaVersion)` and resolve conflicts using `savedAtIso`.

## 12. Physical 3D Outdoor Advertising (`bridge.advertising`)

- `listActiveCampaigns()`, `bookCampaign(input)`, `reportImpressionEstimate(payload)`.
- Physical 3D gantries and monopoles in Lagos (`billboardSystem.ts`) dynamically render live `CanvasTexture` and `VideoTexture` (`.mp4`/`.webm`) creatives and compute proximity/speed/time-of-day **simulation impression estimates**.
- Cursor should connect `bookCampaign` to TRC's advertiser checkout/approval pipeline and ingest impression payloads as **client-side telemetry estimates** subject to server verification.

## 13. Mixamo 3D Character & Animation Asset Pipeline

- Runtime loader: `/src/games/trc-danfo/game/characters/mixamoPipeline.ts` (`FBXLoader`, `GLTFLoader`, `SkeletonUtils.clone`, `normalizeMixamoBoneName`, `retargetClipToPrefix`).
- Editable manifest: `/src/games/trc-danfo/game/characters/mixamoManifest.ts`.
- To ship pre-bundled Mixamo assets inside the TRC repo:
  1. Copy `.fbx` / optimized `.glb` files from `C:\Users\ayomc\Desktop\DANFO` into `/public/assets/mixamo/characters/` and `/public/assets/mixamo/animations/`.
  2. Update `assetPath` entries in `mixamoManifest.ts`.
  3. Or test immediately at runtime via **Operations (`Tab`) → Mixamo Pipeline → Inspect / Load Mixamo (.fbx / .glb)** which inspects bones, validates Mixamo compatibility, and mounts skinned characters directly onto the live 3D Driver rig with procedural steering IK.

## 14. Styling & CSS Isolation

- Host global CSS should keep Tailwind v4 (`@import "tailwindcss";`) and include the `.trc-danfo-root` font/token classes from `/src/index.css`.
- No CSS `backdrop-filter` is used anywhere over the WebGL canvas, preventing GPU compositor slowdowns in embedded iframes and TRC layouts.

## 15. Query Parameters & QA Hooks

- `?autostart=1` — Skips Title screen, purchases the starter Keke Napep using the ₦480,000 capital, and boots directly into active driving for automated E2E QA.
- `?hostTest=1` — Launches the host-container resize & mount/unmount verification wrapper in `src/App.tsx`.
- `document.body.dataset.state` — Always mirrors `'title' | 'playing' | 'paused'`.

## 16. What Cursor Needs to Replace for Production TRC Launch

| Subsystem | Current Standalone Implementation | Production TRC Replacement |
| --- | --- | --- |
| Auth & Identity | `DEFAULT_LOCAL_DEV_PLAYER` | Pass authenticated TRC user into `player` prop |
| Wallet & Gifting | `localDevelopmentAdapter.ts` (in-memory test ledger) | Implement `TRCPlatformBridge.wallet` & `.gifting` against TRC Wallet API |
| Rankings & Duels | Local test leaderboard & 90s AI rival sprint | Wire `progression` & `competition` to TRC backend / realtime matchmaker |
| Cloud Saves | IndexedDB + `localStorage` | Wire `persistence.saveCareer/loadCareer` to TRC user-data API |
| Ad Billing | Local preview booking + client impression estimates | Connect `advertising` to TRC Ad Manager & billing server |

## 17. Recommended Cursor Verification Checklist

1. Mount `<TRCDanfoGame platformBridge={prodBridge} player={user} />` inside TRC routing shell.
2. Verify mounting, navigating away, and remounting leaks zero WebGL contexts (`?hostTest=1` pattern).
3. Run `npx --yes tsx --test src/games/trc-danfo/tests/core.test.ts` in CI to protect robbery accounting, starting capital, and road-graph invariants.
4. Confirm `isDevelopmentData === false` on all production bridge responses.
