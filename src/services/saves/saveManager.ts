import {
  CareerState,
  GameSettings,
  Player,
  SaveSlotMeta,
  TeamLineupOverride,
} from '../../types/basketball';
import { LEGACY_SIM_ENGINE_VERSION, SIM_ENGINE_VERSION } from '../../engine/simulation/simConfig';

export const CURRENT_SAVE_VERSION = 3;

const DB_NAME = 'CourtLegacyBasketballDB';
const DB_VERSION = 5;
const STORE_SAVES = 'career_saves';
const STORE_BACKUPS = 'career_backups';
const STORE_FRANCHISE_SAVES = 'franchise_saves';
const STORE_FRANCHISE_BACKUPS = 'franchise_backups';
const STORE_UNIVERSE_SAVES = 'universe_saves';
const STORE_UNIVERSE_BACKUPS = 'universe_backups';
const STORE_STUDIO_ASSETS = 'custom_studio_assets';
const STORE_INSTALLED_MODS = 'installed_mods';
const STORE_PATHWAY_SAVES = 'pathway_saves';
const STORE_PATHWAY_BACKUPS = 'pathway_backups';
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
  careerPreset: 'Sandbox',
  fatigueImpact: 'Normal',
  tradeFrequency: 'Normal',
  coachStrictness: 'Balanced',
  storylineFrequency: 'Normal',
  audioEnabled: false,
};

export interface CustomRosterPackage {
  packageVersion: number;
  createdAt: string;
  label: string;
  customPlayers: Player[];
  lineupOverrides: Record<string, TeamLineupOverride>;
}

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
      if (!db.objectStoreNames.contains(STORE_BACKUPS)) {
        db.createObjectStore(STORE_BACKUPS, { keyPath: 'slotId' });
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
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export function createDefaultCareerLife(state: CareerState) {
  const user = state.players[state.myPlayer.playerId];
  return {
    confidence: 72,
    composure: user ? Math.round((user.attributes.clutch + user.attributes.discipline) / 2) : 72,
    teamChemistry: 74,
    readiness: 82,
    personality: 'Competitive Leader' as const,
    trainingFocus: 'Balanced' as const,
    weeklyActionsRemaining: 3,
    lastActivityDay: state.currentDay,
    defaultGamePlan: {
      offensiveRole: 'Balanced' as const,
      gameApproach: 'Balanced' as const,
      defensiveAssignment: 'Team Defense' as const,
      personalFocus: 'Balanced' as const,
      defensiveScheme: 'Man-to-Man' as const,
    },
    academics: {
      gpa: 3.4,
      standing: 'Good Standing' as const,
      studySessionsCompleted: 0,
      nextMilestone: 'Midterm Academic Check-In',
    },
    agent: null,
    brandDeals: [],
    relationships: [],
    goals: [],
    storylines: [],
    timeline: [],
    weeklyLog: [],
    userShotHistory: [],
    trainingSessionsTotal: 0,
    coachPromise: null,
  };
}

/**
 * Safely migrates v1 or v2 saves (or partial saves) to Save Schema v3 without discarding existing data.
 */
export function migrateCareerState(raw: CareerState): CareerState {
  const mergedSettings: GameSettings = {
    ...DEFAULT_SETTINGS,
    ...(raw.settings ?? {}),
  };

  const hadEngineVersion = Boolean(raw.simEngineVersion);
  const migratedHistory = (raw.history ?? []).map((h) => ({
    ...h,
    simEngineVersion: h.simEngineVersion ?? (hadEngineVersion ? raw.simEngineVersion : LEGACY_SIM_ENGINE_VERSION),
  }));

  const migrated: CareerState = {
    ...raw,
    version: CURRENT_SAVE_VERSION,
    simEngineVersion: SIM_ENGINE_VERSION,
    history: migratedHistory,
    settings: mergedSettings,
    lineupOverrides: raw.lineupOverrides ?? {},
    nbaStrategies: raw.nbaStrategies ?? {},
    highSchoolTeams: raw.highSchoolTeams ?? {},
    intlCountries: raw.intlCountries ?? [],
    intlLeagues: raw.intlLeagues ?? [],
    intlClubs: raw.intlClubs ?? {},
    highSchoolSchedule: raw.highSchoolSchedule ?? [],
    intlSchedule: raw.intlSchedule ?? [],
    hsPlayoffs: raw.hsPlayoffs ?? null,
    intlPlayoffs: raw.intlPlayoffs ?? null,
    intlOffers: raw.intlOffers ?? [],
    hsAwards: raw.hsAwards ?? [],
    intlAwards: raw.intlAwards ?? [],
    myPlayer: {
      ...raw.myPlayer,
      pathway: raw.myPlayer.pathway ?? 'NCAA_DIRECT',
      hsYearsCompleted: raw.myPlayer.hsYearsCompleted ?? 0,
      intlYearsCompleted: raw.myPlayer.intlYearsCompleted ?? 0,
      memberships: raw.myPlayer.memberships ?? [],
    },
    careerLife: raw.careerLife
      ? {
          ...createDefaultCareerLife(raw),
          ...raw.careerLife,
          userShotHistory: (() => {
            const seen = new Set<string>();
            return (raw.careerLife.userShotHistory ?? []).map((shot, idx) => {
              if (!seen.has(shot.id)) {
                seen.add(shot.id);
                return shot;
              }
              const uniqueId = `${shot.id}_m${idx}`;
              seen.add(uniqueId);
              return { ...shot, id: uniqueId };
            });
          })(),
          defaultGamePlan: {
            ...createDefaultCareerLife(raw).defaultGamePlan,
            ...(raw.careerLife.defaultGamePlan ?? {}),
          },
          academics: {
            ...createDefaultCareerLife(raw).academics,
            ...(raw.careerLife.academics ?? {}),
          },
        }
      : createDefaultCareerLife(raw),
  };

  return migrated;
}

export async function saveCareerToSlot(state: CareerState): Promise<void> {
  // Prune excess historical box scores if save grows very large (keep all user games + latest 180 league games)
  const userGameIds = new Set(state.myPlayer.gameLog.map((g) => g.gameId));
  const boxKeys = Object.keys(state.boxScores);
  let trimmedBoxes = state.boxScores;
  if (boxKeys.length > 320) {
    trimmedBoxes = {};
    const recentKeys = boxKeys.slice(-180);
    for (const k of boxKeys) {
      if (
        userGameIds.has(k) ||
        recentKeys.includes(k) ||
        k.startsWith('mm_') ||
        k.startsWith('po_') ||
        k.startsWith('asg_')
      ) {
        trimmedBoxes[k] = state.boxScores[k];
      }
    }
  }

  const payload: CareerState = {
    ...state,
    version: CURRENT_SAVE_VERSION,
    simEngineVersion: state.simEngineVersion ?? SIM_ENGINE_VERSION,
    lastSavedAt: new Date().toISOString(),
    boxScores: trimmedBoxes,
  };

  try {
    const db = await openDB();
    // Save prior slot as automatic recovery checkpoint before overwriting
    const existing = await new Promise<CareerState | undefined>((resolve) => {
      const tx = db.transaction(STORE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_SAVES).get(state.slotId);
      req.onsuccess = () => resolve(req.result as CareerState | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (existing && existing.myPlayer) {
      await new Promise<void>((resolve) => {
        const btx = db.transaction(STORE_BACKUPS, 'readwrite');
        btx.objectStore(STORE_BACKUPS).put(existing);
        btx.oncomplete = () => resolve();
        btx.onerror = () => resolve();
      });
    }

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readwrite');
      tx.objectStore(STORE_SAVES).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const prev = localStorage.getItem(`court_legacy_slot_${state.slotId}`);
      if (prev) localStorage.setItem(`court_legacy_backup_${state.slotId}`, prev);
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
    if (record && record.myPlayer && record.players) {
      return migrateCareerState(record);
    }
  } catch {
    // fallback check
  }

  try {
    const raw = localStorage.getItem(`court_legacy_slot_${slotId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as CareerState;
      if (parsed?.myPlayer && parsed?.players) return migrateCareerState(parsed);
    }
  } catch {
    // ignore corrupt fallback
  }
  return null;
}

export async function restoreBackupSlot(slotId: number): Promise<CareerState | null> {
  try {
    const db = await openDB();
    const backup = await new Promise<CareerState | undefined>((resolve) => {
      const tx = db.transaction(STORE_BACKUPS, 'readonly');
      const req = tx.objectStore(STORE_BACKUPS).get(slotId);
      req.onsuccess = () => resolve(req.result as CareerState | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (backup && backup.myPlayer && backup.players) {
      const restored = migrateCareerState(backup);
      await saveCareerToSlot(restored);
      return restored;
    }
  } catch {
    // fallback check
  }
  try {
    const raw = localStorage.getItem(`court_legacy_backup_${slotId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as CareerState;
      if (parsed?.myPlayer && parsed?.players) {
        const restored = migrateCareerState(parsed);
        await saveCareerToSlot(restored);
        return restored;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export async function deleteCareerSlot(slotId: number): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_SAVES, STORE_BACKUPS], 'readwrite');
      tx.objectStore(STORE_SAVES).delete(slotId);
      tx.objectStore(STORE_BACKUPS).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(`court_legacy_slot_${slotId}`);
    localStorage.removeItem(`court_legacy_backup_${slotId}`);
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
          : user.league === 'HS'
          ? data.highSchoolTeams?.[user.teamId]?.commonName ?? 'High School'
          : user.league === 'INTL'
          ? data.intlClubs?.[user.teamId]?.shortName ?? 'Overseas Free Agent'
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
      return {
        error: 'Missing required career fields (myPlayer, players, nbaTeams, or collegeTeams).',
      };
    }
    return { state: migrateCareerState(parsed) };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Failed to parse JSON file.' };
  }
}

export function exportCustomPackageJson(state: CareerState, label = 'Custom Roster & Lineups'): string {
  const customPlayers = Object.values(state.players).filter((p) => p.id.startsWith('custom_'));
  const pkg: CustomRosterPackage = {
    packageVersion: 1,
    createdAt: new Date().toISOString(),
    label,
    customPlayers,
    lineupOverrides: state.lineupOverrides ?? {},
  };
  return JSON.stringify(pkg, null, 2);
}

export function validateAndParseCustomPackage(
  raw: string,
  state: CareerState,
): { pkg?: CustomRosterPackage; error?: string } {
  try {
    const parsed = JSON.parse(raw) as CustomRosterPackage;
    if (!parsed || typeof parsed !== 'object' || parsed.packageVersion !== 1) {
      return { error: 'Unsupported or invalid custom package version (expected packageVersion: 1).' };
    }
    const validPositions = new Set(['PG', 'SG', 'SF', 'PF', 'C']);
    const seenIds = new Set<string>();
    const players = Array.isArray(parsed.customPlayers) ? parsed.customPlayers : [];
    for (const p of players) {
      if (!p.id || !p.firstName || !p.lastName || !validPositions.has(p.position)) {
        return { error: `Invalid custom player definition: ${p?.id ?? 'unknown'}.` };
      }
      if (seenIds.has(p.id)) {
        return { error: `Duplicate player ID detected in package: ${p.id}.` };
      }
      seenIds.add(p.id);
      const teamExists =
        p.league === 'NBA'
          ? Boolean(state.nbaTeams[p.teamId])
          : p.league === 'HS'
          ? Boolean(state.highSchoolTeams?.[p.teamId])
          : p.league === 'INTL'
          ? Boolean(state.intlClubs?.[p.teamId])
          : Boolean(state.collegeTeams[p.teamId]);
      if (!teamExists) {
        return { error: `Custom player ${p.firstName} ${p.lastName} references unknown team ${p.teamId}.` };
      }
    }
    return {
      pkg: {
        packageVersion: 1,
        createdAt: parsed.createdAt ?? new Date().toISOString(),
        label: parsed.label ?? 'Imported Package',
        customPlayers: players,
        lineupOverrides: parsed.lineupOverrides && typeof parsed.lineupOverrides === 'object' ? parsed.lineupOverrides : {},
      },
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Failed to parse JSON package.' };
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
