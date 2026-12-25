import { CourtLegacyWorldState, UniverseProfileType, ModeConnectionStatus } from '../../types/world';
import {
  openCourtLegacyDB,
  STORE_WORLD_BACKUPS,
  STORE_WORLD_BRANCH_SNAPSHOTS,
  STORE_WORLD_MIGRATIONS,
  STORE_WORLD_UNIVERSES,
} from './dbSchema';

const LS_WORLD_PREFIX = 'court_legacy_unified_world_';
const LS_WORLD_INDEX = 'court_legacy_unified_world_index_v1';

export interface UnifiedWorldSummaryMeta {
  universeId: string;
  name: string;
  profileType: UniverseProfileType;
  connectionStatus: ModeConnectionStatus;
  activeBranchId: string;
  branchCount: number;
  currentDate: string;
  seasonLabel: string;
  entityCount: number;
  eventCount: number;
  lastSavedAt: string;
  hasCareer: boolean;
  hasFranchise: boolean;
  hasPathway: boolean;
  hasLivingUniverse: boolean;
}

interface StoredWorldEnvelope {
  universeId: string;
  activeBranchId: string;
  lastSavedAt: string;
  state: CourtLegacyWorldState;
}

export async function saveUnifiedWorld(world: CourtLegacyWorldState): Promise<{ ok: boolean; error?: string }> {
  const now = new Date().toISOString();
  const payload: CourtLegacyWorldState = {
    ...world,
    metadata: {
      ...world.metadata,
      lastSavedAt: now,
    },
  };

  const envelope: StoredWorldEnvelope = {
    universeId: payload.metadata.universeId,
    activeBranchId: payload.activeBranchId,
    lastSavedAt: now,
    state: payload,
  };

  try {
    const db = await openCourtLegacyDB();
    // Atomic backup of existing universe before overwrite
    const existing = await new Promise<StoredWorldEnvelope | undefined>((resolve) => {
      const tx = db.transaction(STORE_WORLD_UNIVERSES, 'readonly');
      const req = tx.objectStore(STORE_WORLD_UNIVERSES).get(payload.metadata.universeId);
      req.onsuccess = () => resolve(req.result as StoredWorldEnvelope | undefined);
      req.onerror = () => resolve(undefined);
    });

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(
        [STORE_WORLD_UNIVERSES, STORE_WORLD_BACKUPS, STORE_WORLD_BRANCH_SNAPSHOTS, STORE_WORLD_MIGRATIONS],
        'readwrite',
      );
      if (existing) {
        tx.objectStore(STORE_WORLD_BACKUPS).put({
          backupKey: `${existing.universeId}_latest_backup`,
          universeId: existing.universeId,
          savedAt: existing.lastSavedAt,
          state: existing.state,
        });
      }
      tx.objectStore(STORE_WORLD_UNIVERSES).put(envelope);
      tx.objectStore(STORE_WORLD_BRANCH_SNAPSHOTS).put({
        snapshotKey: `${payload.metadata.universeId}::${payload.activeBranchId}`,
        universeId: payload.metadata.universeId,
        branchId: payload.activeBranchId,
        savedAt: now,
        state: payload,
      });
      for (const mig of payload.migrations) {
        tx.objectStore(STORE_WORLD_MIGRATIONS).put({
          ...mig,
          universeId: payload.metadata.universeId,
        });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    });

    return { ok: true };
  } catch (err) {
    // Graceful localStorage fallback (handles private browsing or IndexedDB quota limits)
    try {
      localStorage.setItem(`${LS_WORLD_PREFIX}${payload.metadata.universeId}`, JSON.stringify(payload));
      const idxRaw = localStorage.getItem(LS_WORLD_INDEX);
      const ids: string[] = idxRaw ? JSON.parse(idxRaw) : [];
      if (!ids.includes(payload.metadata.universeId)) {
        ids.push(payload.metadata.universeId);
        localStorage.setItem(LS_WORLD_INDEX, JSON.stringify(ids));
      }
      return { ok: true };
    } catch (lsErr) {
      const msg =
        lsErr instanceof Error
          ? `Storage quota exceeded — export Unified World JSON to preserve your timeline (${lsErr.message}).`
          : err instanceof Error
          ? err.message
          : 'Unable to persist Unified World locally.';
      return { ok: false, error: msg };
    }
  }
}

export async function loadUnifiedWorld(universeId: string): Promise<CourtLegacyWorldState | null> {
  try {
    const db = await openCourtLegacyDB();
    const record = await new Promise<StoredWorldEnvelope | undefined>((resolve) => {
      const tx = db.transaction(STORE_WORLD_UNIVERSES, 'readonly');
      const req = tx.objectStore(STORE_WORLD_UNIVERSES).get(universeId);
      req.onsuccess = () => resolve(req.result as StoredWorldEnvelope | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (record?.state?.metadata?.universeId) return record.state;
  } catch {
    // fallback
  }

  try {
    const raw = localStorage.getItem(`${LS_WORLD_PREFIX}${universeId}`);
    if (raw) return JSON.parse(raw) as CourtLegacyWorldState;
  } catch {
    // ignore
  }
  return null;
}

export async function loadWorldBranchSnapshot(
  universeId: string,
  branchId: string,
): Promise<CourtLegacyWorldState | null> {
  try {
    const db = await openCourtLegacyDB();
    const record = await new Promise<{ state: CourtLegacyWorldState } | undefined>((resolve) => {
      const tx = db.transaction(STORE_WORLD_BRANCH_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(STORE_WORLD_BRANCH_SNAPSHOTS).get(`${universeId}::${branchId}`);
      req.onsuccess = () => resolve(req.result as { state: CourtLegacyWorldState } | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (record?.state) return record.state;
  } catch {
    // ignore
  }
  return null;
}

export async function listUnifiedWorlds(): Promise<UnifiedWorldSummaryMeta[]> {
  const worlds: CourtLegacyWorldState[] = [];
  try {
    const db = await openCourtLegacyDB();
    const rows = await new Promise<StoredWorldEnvelope[]>((resolve) => {
      const tx = db.transaction(STORE_WORLD_UNIVERSES, 'readonly');
      const req = tx.objectStore(STORE_WORLD_UNIVERSES).getAll();
      req.onsuccess = () => resolve((req.result as StoredWorldEnvelope[]) ?? []);
      req.onerror = () => resolve([]);
    });
    for (const row of rows) {
      if (row?.state?.metadata?.universeId) worlds.push(row.state);
    }
  } catch {
    try {
      const idxRaw = localStorage.getItem(LS_WORLD_INDEX);
      const ids: string[] = idxRaw ? JSON.parse(idxRaw) : [];
      for (const id of ids) {
        const raw = localStorage.getItem(`${LS_WORLD_PREFIX}${id}`);
        if (raw) worlds.push(JSON.parse(raw) as CourtLegacyWorldState);
      }
    } catch {
      // ignore
    }
  }

  return worlds
    .map((w) => ({
      universeId: w.metadata.universeId,
      name: w.metadata.name,
      profileType: w.metadata.profileType,
      connectionStatus: w.metadata.connectionStatus,
      activeBranchId: w.activeBranchId,
      branchCount: Object.keys(w.branches).length,
      currentDate: w.worldClock.currentDate,
      seasonLabel: w.worldClock.seasonLabel,
      entityCount: Object.keys(w.entities).length,
      eventCount: w.eventLedger.length,
      lastSavedAt: w.metadata.lastSavedAt,
      hasCareer: Boolean(w.attachedCareer),
      hasFranchise: Boolean(w.attachedFranchise),
      hasPathway: Boolean(w.attachedPathway),
      hasLivingUniverse: Boolean(w.attachedUniverse),
    }))
    .sort((a, b) => b.lastSavedAt.localeCompare(a.lastSavedAt));
}

export async function deleteUnifiedWorld(universeId: string): Promise<void> {
  try {
    const db = await openCourtLegacyDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction([STORE_WORLD_UNIVERSES, STORE_WORLD_BACKUPS], 'readwrite');
      tx.objectStore(STORE_WORLD_UNIVERSES).delete(universeId);
      tx.objectStore(STORE_WORLD_BACKUPS).delete(`${universeId}_latest_backup`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(`${LS_WORLD_PREFIX}${universeId}`);
    const idxRaw = localStorage.getItem(LS_WORLD_INDEX);
    if (idxRaw) {
      const ids: string[] = JSON.parse(idxRaw).filter((id: string) => id !== universeId);
      localStorage.setItem(LS_WORLD_INDEX, JSON.stringify(ids));
    }
  } catch {
    // ignore
  }
}
