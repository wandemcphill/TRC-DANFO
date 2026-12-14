/**
 * Standalone Development Preview Harness for TRC Danfo
 *
 * Mounts `<TRCDanfoGame />` inside a full-viewport container.
 * Supports `?hostTest=1` to simulate TRC Host Platform container mounting,
 * resizing, and clean unmount/remount lifecycle verification.
 */

import React, { useMemo, useState } from 'react';
import {
  TRCDanfoGame,
  createVerifiedLocalDevelopmentBridge,
  DEFAULT_LOCAL_DEV_PLAYER,
} from './games/trc-danfo';

export default function App() {
  const isHostTest =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('hostTest') === '1';

  const [mounted, setMounted] = useState(true);
  const [compactHost, setCompactHost] = useState(false);

  const devBridge = useMemo(
    () => createVerifiedLocalDevelopmentBridge(DEFAULT_LOCAL_DEV_PLAYER),
    [],
  );

  if (isHostTest) {
    return (
      <div className="w-screen h-screen bg-neutral-950 text-neutral-100 flex flex-col">
        <header className="px-4 py-2 bg-neutral-900 border-b border-white/10 flex items-center justify-between text-xs">
          <span className="font-bold text-[#f4b806]">
            TRC Host Embedding Test Harness (`?hostTest=1`)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCompactHost((v) => !v)}
              className="px-3 py-1 rounded bg-neutral-800 hover:bg-neutral-700 cursor-pointer"
            >
              {compactHost ? 'Expand Host Container' : 'Resize to Nested Card'}
            </button>
            <button
              type="button"
              onClick={() => setMounted((v) => !v)}
              className="px-3 py-1 rounded bg-[#f4b806] text-neutral-950 font-bold cursor-pointer"
            >
              {mounted ? 'Unmount Game Module' : 'Remount Game Module'}
            </button>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-4 overflow-hidden">
          {mounted ? (
            <div
              className={
                compactHost
                  ? 'w-[960px] h-[580px] rounded overflow-hidden border border-white/20'
                  : 'w-full h-full rounded overflow-hidden border border-white/15'
              }
            >
              <TRCDanfoGame platformBridge={devBridge} player={DEFAULT_LOCAL_DEV_PLAYER} />
            </div>
          ) : (
            <div className="text-sm text-neutral-400">
              TRC Danfo unmounted cleanly — WebGL context, ResizeObserver, audio & timers disposed.
            </div>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#0d1117]">
      <TRCDanfoGame platformBridge={devBridge} player={DEFAULT_LOCAL_DEV_PLAYER} />
    </div>
  );
}
