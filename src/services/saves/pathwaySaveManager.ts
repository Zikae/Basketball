import { PathwayEcosystemState } from '../../types/pathways';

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

const LS_PATHWAY_PREFIX = 'court_legacy_pathway_slot_';

function openPathwayDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      const keyPathStores = [
        STORE_CAREER_SAVES,
        STORE_CAREER_BACKUPS,
        STORE_FRANCHISE_SAVES,
        STORE_FRANCHISE_BACKUPS,
        STORE_UNIVERSE_SAVES,
        STORE_UNIVERSE_BACKUPS,
        STORE_PATHWAY_SAVES,
        STORE_PATHWAY_BACKUPS,
      ];
      for (const store of keyPathStores) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: 'slotId' });
        }
      }
      if (!db.objectStoreNames.contains(STORE_STUDIO_ASSETS)) {
        db.createObjectStore(STORE_STUDIO_ASSETS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_INSTALLED_MODS)) {
        db.createObjectStore(STORE_INSTALLED_MODS, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open Pathway IndexedDB'));
  });
}

export function migratePathwayState(raw: Partial<PathwayEcosystemState>): PathwayEcosystemState | null {
  if (!raw || !raw.slotId || !raw.userPlayerId || !raw.players) return null;
  return {
    ...(raw as PathwayEcosystemState),
    saveVersion: 5,
    affiliations: raw.affiliations ?? {},
    eligibility: raw.eligibility ?? {},
    seasonStats: raw.seasonStats ?? {},
    development: raw.development ?? {},
    scouts: raw.scouts ?? [],
    scoutAssignments: raw.scoutAssignments ?? [],
    scoutingReports: raw.scoutingReports ?? [],
    watchlistPlayerIds: raw.watchlistPlayerIds ?? [],
    offers: raw.offers ?? [],
    timeline: raw.timeline ?? [],
    milestones: raw.milestones ?? [],
    pathwayHonors: raw.pathwayHonors ?? [],
    gLeagueAssignments: raw.gLeagueAssignments ?? [],
    showcaseReports: raw.showcaseReports ?? [],
    aiLifecycles: raw.aiLifecycles ?? {},
    dataCoverageRegistry: raw.dataCoverageRegistry ?? [],
    recentBoxes: (raw.recentBoxes ?? []).slice(-25),
    lastSavedAt: raw.lastSavedAt ?? new Date().toISOString(),
  };
}

export async function savePathwaySlot(state: PathwayEcosystemState): Promise<void> {
  const payload: PathwayEcosystemState = {
    ...state,
    saveVersion: 5,
    lastSavedAt: new Date().toISOString(),
    recentBoxes: state.recentBoxes.slice(-25),
  };

  try {
    const db = await openPathwayDB();
    // Backup previous state before overwriting
    const existing = await new Promise<PathwayEcosystemState | undefined>((resolve) => {
      const tx = db.transaction(STORE_PATHWAY_SAVES, 'readonly');
      const req = tx.objectStore(STORE_PATHWAY_SAVES).get(state.slotId);
      req.onsuccess = () => resolve(req.result as PathwayEcosystemState | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (existing) {
      await new Promise<void>((resolve) => {
        const btx = db.transaction(STORE_PATHWAY_BACKUPS, 'readwrite');
        btx.objectStore(STORE_PATHWAY_BACKUPS).put(existing);
        btx.oncomplete = () => resolve();
        btx.onerror = () => resolve();
      });
    }
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PATHWAY_SAVES, 'readwrite');
      tx.objectStore(STORE_PATHWAY_SAVES).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return;
  } catch {
    // localStorage fallback
  }

  try {
    localStorage.setItem(`${LS_PATHWAY_PREFIX}${state.slotId}`, JSON.stringify(payload));
  } catch {
    // ignore quota error
  }
}

export async function loadPathwaySlot(slotId: string): Promise<PathwayEcosystemState | null> {
  try {
    const db = await openPathwayDB();
    const found = await new Promise<PathwayEcosystemState | undefined>((resolve) => {
      const tx = db.transaction(STORE_PATHWAY_SAVES, 'readonly');
      const req = tx.objectStore(STORE_PATHWAY_SAVES).get(slotId);
      req.onsuccess = () => resolve(req.result as PathwayEcosystemState | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (found) return migratePathwayState(found);
  } catch {
    // fallback
  }

  try {
    const raw = localStorage.getItem(`${LS_PATHWAY_PREFIX}${slotId}`);
    if (raw) return migratePathwayState(JSON.parse(raw) as Partial<PathwayEcosystemState>);
  } catch {
    // ignore
  }
  return null;
}

export async function restorePathwayBackup(slotId: string): Promise<PathwayEcosystemState | null> {
  try {
    const db = await openPathwayDB();
    const backup = await new Promise<PathwayEcosystemState | undefined>((resolve) => {
      const tx = db.transaction(STORE_PATHWAY_BACKUPS, 'readonly');
      const req = tx.objectStore(STORE_PATHWAY_BACKUPS).get(slotId);
      req.onsuccess = () => resolve(req.result as PathwayEcosystemState | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (backup) return migratePathwayState(backup);
  } catch {
    // ignore
  }
  return null;
}

/**
 * Lean personal-career export that omits large static coverage catalogs
 * so career backups remain compact and fast while preserving every permanent player ID,
 * affiliation, stat line, scouting report, and timeline event.
 */
export function exportPathwayPersonalJson(state: PathwayEcosystemState): string {
  const leanSnapshot = {
    exportFormat: 'court_legacy_pathway_v5',
    exportedAt: new Date().toISOString(),
    slotId: state.slotId,
    name: state.name,
    mode: state.mode,
    difficultyMode: state.difficultyMode,
    gender: state.gender,
    originPresetId: state.originPresetId,
    currentDate: state.currentDate,
    seasonLabel: state.seasonLabel,
    seasonIndex: state.seasonIndex,
    userPlayerId: state.userPlayerId,
    userPlayer: state.players[state.userPlayerId],
    affiliations: state.affiliations[state.userPlayerId] ?? [],
    eligibility: state.eligibility[state.userPlayerId],
    seasonStats: state.seasonStats[state.userPlayerId] ?? [],
    development: state.development[state.userPlayerId],
    watchlistPlayerIds: state.watchlistPlayerIds,
    offers: state.offers,
    timeline: state.timeline,
    milestones: state.milestones,
    pathwayHonors: state.pathwayHonors,
    showcaseReports: state.showcaseReports,
    gLeagueAssignments: state.gLeagueAssignments,
  };
  return JSON.stringify(leanSnapshot, null, 2);
}

export function parseImportedPathwayJson(
  raw: string,
  baseState: PathwayEcosystemState,
): { state?: PathwayEcosystemState; error?: string } {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { error: 'Invalid JSON payload.' };
    }
    if (parsed.exportFormat === 'court_legacy_pathway_v5' && parsed.userPlayer && parsed.userPlayerId) {
      const merged: PathwayEcosystemState = {
        ...baseState,
        slotId: parsed.slotId ?? baseState.slotId,
        name: parsed.name ?? baseState.name,
        mode: parsed.mode ?? baseState.mode,
        difficultyMode: parsed.difficultyMode ?? baseState.difficultyMode,
        gender: parsed.gender ?? baseState.gender,
        originPresetId: parsed.originPresetId ?? baseState.originPresetId,
        currentDate: parsed.currentDate ?? baseState.currentDate,
        seasonLabel: parsed.seasonLabel ?? baseState.seasonLabel,
        seasonIndex: parsed.seasonIndex ?? baseState.seasonIndex,
        userPlayerId: parsed.userPlayerId,
        players: {
          ...baseState.players,
          [parsed.userPlayerId]: parsed.userPlayer,
        },
        affiliations: {
          ...baseState.affiliations,
          [parsed.userPlayerId]: parsed.affiliations ?? [],
        },
        eligibility: {
          ...baseState.eligibility,
          ...(parsed.eligibility ? { [parsed.userPlayerId]: parsed.eligibility } : {}),
        },
        seasonStats: {
          ...baseState.seasonStats,
          [parsed.userPlayerId]: parsed.seasonStats ?? [],
        },
        development: {
          ...baseState.development,
          ...(parsed.development ? { [parsed.userPlayerId]: parsed.development } : {}),
        },
        watchlistPlayerIds: parsed.watchlistPlayerIds ?? [],
        offers: parsed.offers ?? [],
        timeline: parsed.timeline ?? [],
        milestones: parsed.milestones ?? baseState.milestones,
        pathwayHonors: parsed.pathwayHonors ?? [],
        showcaseReports: parsed.showcaseReports ?? [],
        gLeagueAssignments: parsed.gLeagueAssignments ?? [],
      };
      return { state: merged };
    }
    const migrated = migratePathwayState(parsed as Partial<PathwayEcosystemState>);
    if (!migrated) return { error: 'Unrecognized Pathway save format.' };
    return { state: migrated };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Unable to parse Pathway JSON.' };
  }
}
