/**
 * TRC Danfo — Versioned IndexedDB Local Persistence Service
 * Stores career saves, vehicle ownership, finances, driver customisation, ad campaigns, and settings.
 * Safely falls back to localStorage in restricted contexts (e.g. Node tests or private browsing).
 */

import type { CareerSaveData } from '../../types';
import {
  DEFAULT_DRIVER_CUSTOMIZATION,
  DEFAULT_GAME_SETTINGS,
  INITIAL_AD_CAMPAIGNS,
} from '../config/gameData';
import { createInitialEconomyState } from '../economy/economyService';
import { createInitialSparePartsInventory } from '../maintenance/autoPartsService';
import { createInitialSparePartsInventory } from '../maintenance/autoPartsService';

export const CURRENT_SAVE_SCHEMA_VERSION = 1;
const DB_NAME = 'trc_danfo_career_db';
const DB_VERSION = 1;
const STORE_NAME = 'career_saves';
const LS_FALLBACK_PREFIX = 'trc_danfo_save_v1_';

export function createFreshCareerSave(playerId: string): CareerSaveData {
  return {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    savedAtIso: new Date().toISOString(),
    playerId,
    driver: { ...DEFAULT_DRIVER_CUSTOMIZATION },
    economy: createInitialEconomyState(),
    ownedVehicles: [], // Strictly NO free vehicle at career start
    activeVehicleInstanceId: null,
    hiredConductorId: null,
    worldTimeMinutes: 8 * 60 + 15, // 08:15 AM Lagos morning rush
    weather: 'clear',
    fuelScarcityActive: false,
    adCampaigns: INITIAL_AD_CAMPAIGNS.map((c) => ({ ...c })),
    settings: { ...DEFAULT_GAME_SETTINGS },
    sparePartsInventory: createInitialSparePartsInventory(),
  };
}

/**
 * Validates and migrates older save payloads to CURRENT_SAVE_SCHEMA_VERSION safely.
 */
export function migrateCareerSave(raw: unknown, fallbackPlayerId: string): CareerSaveData {
  if (!raw || typeof raw !== 'object') {
    return createFreshCareerSave(fallbackPlayerId);
  }
  const candidate = raw as Partial<CareerSaveData>;
  const fresh = createFreshCareerSave(candidate.playerId || fallbackPlayerId);

  return {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    savedAtIso: candidate.savedAtIso || fresh.savedAtIso,
    playerId: candidate.playerId || fallbackPlayerId,
    driver: { ...fresh.driver, ...(candidate.driver || {}) },
    economy: {
      ...fresh.economy,
      ...(candidate.economy || {}),
      ledger: Array.isArray(candidate.economy?.ledger)
        ? candidate.economy.ledger
        : fresh.economy.ledger,
    },
    ownedVehicles: Array.isArray(candidate.ownedVehicles) ? candidate.ownedVehicles : [],
    activeVehicleInstanceId: candidate.activeVehicleInstanceId ?? null,
    hiredConductorId: candidate.hiredConductorId ?? null,
    worldTimeMinutes:
      typeof candidate.worldTimeMinutes === 'number'
        ? candidate.worldTimeMinutes
        : fresh.worldTimeMinutes,
    weather: candidate.weather || fresh.weather,
    fuelScarcityActive: Boolean(candidate.fuelScarcityActive),
    adCampaigns:
      Array.isArray(candidate.adCampaigns) && candidate.adCampaigns.length > 0
        ? candidate.adCampaigns
        : fresh.adCampaigns,
    settings: { ...fresh.settings, ...(candidate.settings || {}) },
    sparePartsInventory: {
      ...createInitialSparePartsInventory(),
      ...(candidate.sparePartsInventory || {}),
    },
  };
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'playerId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCareerLocal(save: CareerSaveData): Promise<boolean> {
  const payload: CareerSaveData = {
    ...save,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    savedAtIso: new Date().toISOString(),
  };

  // Always mirror to localStorage fallback for synchronous resilience
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${LS_FALLBACK_PREFIX}${payload.playerId}`, JSON.stringify(payload));
    }
  } catch {
    // Ignore quota errors
  }

  const db = await openDatabase();
  if (!db) return true;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(payload);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadCareerLocal(playerId: string): Promise<CareerSaveData | null> {
  const db = await openDatabase();
  if (db) {
    const idbResult = await new Promise<CareerSaveData | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(playerId);
        req.onsuccess = () => {
          db.close();
          resolve(req.result ? migrateCareerSave(req.result, playerId) : null);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      } catch {
        db.close();
        resolve(null);
      }
    });
    if (idbResult) return idbResult;
  }

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(`${LS_FALLBACK_PREFIX}${playerId}`);
      if (raw) {
        return migrateCareerSave(JSON.parse(raw), playerId);
      }
    }
  } catch {
    // Ignore parse failure
  }

  return null;
}

export async function clearCareerLocal(playerId: string): Promise<void> {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(`${LS_FALLBACK_PREFIX}${playerId}`);
    }
  } catch {
    // Ignore
  }
  const db = await openDatabase();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(playerId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
