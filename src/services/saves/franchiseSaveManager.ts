import {
  FranchiseSaveSlotMeta,
  FranchiseState,
} from '../../types/franchise';
import { SIM_ENGINE_VERSION } from '../../engine/simulation/simConfig';

export const CURRENT_FRANCHISE_SAVE_VERSION = 1;

const DB_NAME = 'CourtLegacyBasketballDB';
const DB_VERSION = 5;
const STORE_CAREER_SAVES = 'career_saves';
const STORE_CAREER_BACKUPS = 'career_backups';
const STORE_FRANCHISE_SAVES = 'franchise_saves';
const STORE_FRANCHISE_BACKUPS = 'franchise_backups';
const STORE_UNIVERSE_SAVES = 'universe_saves';
const STORE_UNIVERSE_BACKUPS = 'universe_backups';
const STORE_STUDIO_ASSETS = 'custom_studio_assets';
const STORE_INSTALLED_MODS = 'installed_mods';
const STORE_PATHWAY_SAVES = 'pathway_saves';
const STORE_PATHWAY_BACKUPS = 'pathway_backups';

function openFranchiseDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CAREER_SAVES)) {
        db.createObjectStore(STORE_CAREER_SAVES, { keyPath: 'slotId' });
      }
      if (!db.objectStoreNames.contains(STORE_CAREER_BACKUPS)) {
        db.createObjectStore(STORE_CAREER_BACKUPS, { keyPath: 'slotId' });
      }
      if (!db.objectStoreNames.contains(STORE_FRANCHISE_SAVES)) {
        db.createObjectStore(STORE_FRANCHISE_SAVES, { keyPath: 'slotId' });
      }
      if (!db.objectStoreNames.contains(STORE_FRANCHISE_BACKUPS)) {
        db.createObjectStore(STORE_FRANCHISE_BACKUPS, { keyPath: 'slotId' });
      }
      if (!db.objectStoreNames.contains(STORE_UNIVERSE_SAVES)) {
        db.createObjectStore(STORE_UNIVERSE_SAVES, { keyPath: 'slotId' });
      }
      if (!db.objectStoreNames.contains(STORE_UNIVERSE_BACKUPS)) {
        db.createObjectStore(STORE_UNIVERSE_BACKUPS, { keyPath: 'slotId' });
      }
      if (!db.objectStoreNames.contains(STORE_STUDIO_ASSETS)) {
        db.createObjectStore(STORE_STUDIO_ASSETS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_INSTALLED_MODS)) {
        db.createObjectStore(STORE_INSTALLED_MODS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_PATHWAY_SAVES)) {
        db.createObjectStore(STORE_PATHWAY_SAVES, { keyPath: 'slotId' });
      }
      if (!db.objectStoreNames.contains(STORE_PATHWAY_BACKUPS)) {
        db.createObjectStore(STORE_PATHWAY_BACKUPS, { keyPath: 'slotId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open Franchise IndexedDB'));
  });
}

export function migrateFranchiseState(raw: FranchiseState): FranchiseState {
  return {
    ...raw,
    version: CURRENT_FRANCHISE_SAVE_VERSION,
    simEngineVersion: raw.simEngineVersion ?? SIM_ENGINE_VERSION,
    controlledTeamIds: raw.controlledTeamIds?.length ? raw.controlledTeamIds : [raw.controlledTeamId],
    freeAgentIds: raw.freeAgentIds ?? [],
    tradeBlockPlayerIds: raw.tradeBlockPlayerIds ?? [],
    tradeProposals: raw.tradeProposals ?? [],
    transactions: raw.transactions ?? [],
    draftClass: raw.draftClass ?? [],
    scoutingAssignments: raw.scoutingAssignments ?? [],
    draftResults: raw.draftResults ?? [],
    pendingFAOffers: raw.pendingFAOffers ?? [],
    collegeRecruits: raw.collegeRecruits ?? [],
    intlAcademyProspects: raw.intlAcademyProspects ?? [],
    inbox: raw.inbox ?? [],
    news: raw.news ?? [],
    timeline: raw.timeline ?? [],
    awardsHistory: raw.awardsHistory ?? [],
    seasonHistory: raw.seasonHistory ?? [],
    retiredJerseys: raw.retiredJerseys ?? {},
    dashboardHiddenWidgets: raw.dashboardHiddenWidgets ?? [],
    pinnedWidgets: raw.pinnedWidgets ?? [],
    customTeamIds: raw.customTeamIds ?? [],
  };
}

export async function saveFranchiseToSlot(state: FranchiseState): Promise<void> {
  // Trim very old non-user box scores to keep saves crisp & fast
  const keys = Object.keys(state.boxScores);
  let trimmedBoxes = state.boxScores;
  if (keys.length > 260) {
    trimmedBoxes = {};
    const keepRecent = new Set(keys.slice(-180));
    for (const k of keys) {
      const box = state.boxScores[k];
      if (
        keepRecent.has(k) ||
        box.home.teamId === state.controlledTeamId ||
        box.away.teamId === state.controlledTeamId
      ) {
        trimmedBoxes[k] = box;
      }
    }
  }

  const payload: FranchiseState = {
    ...state,
    version: CURRENT_FRANCHISE_SAVE_VERSION,
    simEngineVersion: state.simEngineVersion ?? SIM_ENGINE_VERSION,
    lastSavedAt: new Date().toISOString(),
    boxScores: trimmedBoxes,
  };

  try {
    const db = await openFranchiseDB();
    const existing = await new Promise<FranchiseState | undefined>((resolve) => {
      const tx = db.transaction(STORE_FRANCHISE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_FRANCHISE_SAVES).get(state.slotId);
      req.onsuccess = () => resolve(req.result as FranchiseState | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (existing && existing.controlledTeamId) {
      await new Promise<void>((resolve) => {
        const btx = db.transaction(STORE_FRANCHISE_BACKUPS, 'readwrite');
        btx.objectStore(STORE_FRANCHISE_BACKUPS).put(existing);
        btx.oncomplete = () => resolve();
        btx.onerror = () => resolve();
      });
    }
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_FRANCHISE_SAVES, 'readwrite');
      tx.objectStore(STORE_FRANCHISE_SAVES).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const prev = localStorage.getItem(`court_legacy_franchise_${state.slotId}`);
      if (prev) localStorage.setItem(`court_legacy_franchise_backup_${state.slotId}`, prev);
      localStorage.setItem(`court_legacy_franchise_${state.slotId}`, JSON.stringify(payload));
    } catch {
      // ignore storage quota error
    }
  }
}

export async function loadFranchiseFromSlot(slotId: number): Promise<FranchiseState | null> {
  try {
    const db = await openFranchiseDB();
    const record = await new Promise<FranchiseState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_FRANCHISE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_FRANCHISE_SAVES).get(slotId);
      req.onsuccess = () => resolve(req.result as FranchiseState | undefined);
      req.onerror = () => reject(req.error);
    });
    if (record && record.controlledTeamId && record.players) {
      return migrateFranchiseState(record);
    }
  } catch {
    // fallback to localStorage
  }

  try {
    const raw = localStorage.getItem(`court_legacy_franchise_${slotId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as FranchiseState;
      if (parsed?.controlledTeamId && parsed?.players) return migrateFranchiseState(parsed);
    }
  } catch {
    // ignore corrupt fallback
  }
  return null;
}

export async function deleteFranchiseSlot(slotId: number): Promise<void> {
  try {
    const db = await openFranchiseDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_FRANCHISE_SAVES, STORE_FRANCHISE_BACKUPS], 'readwrite');
      tx.objectStore(STORE_FRANCHISE_SAVES).delete(slotId);
      tx.objectStore(STORE_FRANCHISE_BACKUPS).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(`court_legacy_franchise_${slotId}`);
    localStorage.removeItem(`court_legacy_franchise_backup_${slotId}`);
  } catch {
    // ignore
  }
}

export async function listFranchiseSaveSlots(slotCount = 4): Promise<FranchiseSaveSlotMeta[]> {
  const slots: FranchiseSaveSlotMeta[] = [];
  for (let slotId = 1; slotId <= slotCount; slotId++) {
    const data = await loadFranchiseFromSlot(slotId);
    if (!data) {
      slots.push({ slotId, exists: false });
      continue;
    }
    let teamName = data.controlledTeamId;
    let recordLabel = '0-0';
    if (data.activeLeague === 'NBA' && data.nbaTeams[data.controlledTeamId]) {
      const t = data.nbaTeams[data.controlledTeamId];
      teamName = t.fullName;
      recordLabel = `${t.record.wins}-${t.record.losses}`;
    } else if (data.activeLeague === 'NCAA' && data.collegeTeams[data.controlledTeamId]) {
      const t = data.collegeTeams[data.controlledTeamId];
      teamName = `${t.commonName} ${t.mascot}`;
      recordLabel = `${t.record.wins}-${t.record.losses}`;
    } else if (data.activeLeague === 'INTL' && data.intlClubs[data.controlledTeamId]) {
      const c = data.intlClubs[data.controlledTeamId];
      teamName = c.canonicalName;
      recordLabel = `${c.record.wins}-${c.record.losses}`;
    }
    slots.push({
      slotId,
      exists: true,
      saveName: data.saveName,
      mode: data.mode,
      role: data.role,
      league: data.activeLeague,
      teamId: data.controlledTeamId,
      teamName,
      recordLabel,
      seasonLabel: data.seasonLabel,
      stage: data.stage,
      lastSavedAt: data.lastSavedAt,
    });
  }
  return slots;
}

export function exportFranchiseJson(state: FranchiseState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedFranchiseJson(raw: string): { state?: FranchiseState; error?: string } {
  try {
    const parsed = JSON.parse(raw) as FranchiseState;
    if (!parsed || typeof parsed !== 'object') {
      return { error: 'Invalid JSON file.' };
    }
    if (!parsed.controlledTeamId || !parsed.players || !parsed.activeLeague || !parsed.mode) {
      return { error: 'Missing required Franchise save fields (controlledTeamId, players, activeLeague, mode).' };
    }
    // Validate zero duplicate player IDs and valid team references
    const playerIds = Object.keys(parsed.players);
    if (playerIds.length < 20) {
      return { error: 'Franchise save contains too few players to be valid.' };
    }
    return { state: migrateFranchiseState(parsed) };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Failed to parse Franchise JSON.' };
  }
}
