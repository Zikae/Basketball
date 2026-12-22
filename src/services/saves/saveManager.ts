import { CareerState, GameSettings, SaveSlotMeta } from '../../types/basketball';

const DB_NAME = 'CourtLegacyBasketballDB';
const DB_VERSION = 1;
const STORE_SAVES = 'career_saves';
const SETTINGS_KEY = 'court_legacy_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  injuriesEnabled: true,
  injuryFrequency: 'Normal',
  sandboxDirectSchoolPick: true,
  sandboxManualRole: true,
  overdriveAttributes: false,
  simDetailLevel: 'Standard',
  autoSave: true,
  darkMode: true,
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SAVES)) {
        db.createObjectStore(STORE_SAVES, { keyPath: 'slotId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveCareerToSlot(state: CareerState): Promise<void> {
  // Prune excess historical box scores if save grows very large (keep all user games + latest 200 league games)
  const userGameIds = new Set(state.myPlayer.gameLog.map((g) => g.gameId));
  const boxKeys = Object.keys(state.boxScores);
  let trimmedBoxes = state.boxScores;
  if (boxKeys.length > 350) {
    trimmedBoxes = {};
    const recentKeys = boxKeys.slice(-200);
    for (const k of boxKeys) {
      if (userGameIds.has(k) || recentKeys.includes(k) || k.startsWith('mm_') || k.startsWith('po_') || k.startsWith('asg_')) {
        trimmedBoxes[k] = state.boxScores[k];
      }
    }
  }

  const payload: CareerState = {
    ...state,
    lastSavedAt: new Date().toISOString(),
    boxScores: trimmedBoxes,
  };

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      tx.objectStore(STORE_SAVES).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Graceful localStorage fallback if IndexedDB is blocked
    try {
      localStorage.setItem(`court_legacy_slot_${state.slotId}`, JSON.stringify(payload));
    } catch {
      // ignore quota fallback failure
    }
  }
}

export async function loadCareerFromSlot(slotId: number): Promise<CareerState | null> {
  try {
    const db = await openDB();
    const record = await new Promise<CareerState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_SAVES).get(slotId);
      req.onsuccess = () => resolve(req.result as CareerState | undefined);
      req.onerror = () => reject(req.error);
    });
    if (record && record.version && record.myPlayer && record.players) {
      return record;
    }
  } catch {
    // fallback check
  }

  try {
    const raw = localStorage.getItem(`court_legacy_slot_${slotId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as CareerState;
      if (parsed?.myPlayer && parsed?.players) return parsed;
    }
  } catch {
    // ignore corrupt fallback
  }
  return null;
}

export async function deleteCareerSlot(slotId: number): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      tx.objectStore(STORE_SAVES).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(`court_legacy_slot_${slotId}`);
  } catch {
    // ignore
  }
}

export async function listSaveSlots(slotCount = 4): Promise<SaveSlotMeta[]> {
  const slots: SaveSlotMeta[] = [];
  for (let slotId = 1; slotId <= slotCount; slotId++) {
    const data = await loadCareerFromSlot(slotId);
    if (!data) {
      slots.push({ slotId, exists: false });
    } else {
      const user = data.players[data.myPlayer.playerId];
      const teamName = user
        ? user.league === 'NBA'
          ? data.nbaTeams[user.teamId]?.fullName ?? 'Free Agent'
          : data.collegeTeams[user.teamId]?.commonName ?? 'Uncommitted'
        : 'Prospect';
      slots.push({
        slotId,
        exists: true,
        saveName: data.saveName,
        playerName: user ? `${user.firstName} ${user.lastName}` : 'MyPlayer',
        position: user?.position,
        overall: user?.overall,
        teamName,
        seasonLabel: data.seasonLabel,
        stage: data.stage,
        lastSavedAt: data.lastSavedAt,
      });
    }
  }
  return slots;
}

export function exportCareerJson(state: CareerState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedCareerJson(raw: string): { state?: CareerState; error?: string } {
  try {
    const parsed = JSON.parse(raw) as CareerState;
    if (!parsed || typeof parsed !== 'object') return { error: 'Invalid JSON structure.' };
    if (!parsed.myPlayer?.playerId || !parsed.players || !parsed.nbaTeams || !parsed.collegeTeams) {
      return { error: 'Missing required career fields (myPlayer, players, nbaTeams, or collegeTeams).' };
    }
    return { state: parsed };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Failed to parse JSON file.' };
  }
}

export function loadLocalSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveLocalSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
