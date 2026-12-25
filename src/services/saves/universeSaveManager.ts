import {
  InstalledContentPack,
  StudioAssetsStore,
  UniverseSaveSlot,
  UniverseSlotMeta,
} from '../../types/universe';

import {
  openCourtLegacyDB,
  STORE_INSTALLED_MODS,
  STORE_STUDIO_ASSETS,
  STORE_UNIVERSE_BACKUPS,
  STORE_UNIVERSE_SAVES,
} from './dbSchema';

const LS_UNIVERSE_PREFIX = 'court_legacy_universe_slot_';
const LS_UNIVERSE_LIST = 'court_legacy_universe_index';
const LS_STUDIO_KEY = 'court_legacy_studio_assets_v1';
const LS_MODS_KEY = 'court_legacy_installed_mods_v1';

function openUniverseDB(): Promise<IDBDatabase> {
  return openCourtLegacyDB();
}

export function cloneUniverseSlot(source: UniverseSaveSlot, newSlotId: string, newName: string): UniverseSaveSlot {
  const deepCopy = JSON.parse(JSON.stringify(source)) as UniverseSaveSlot;
  const now = new Date().toISOString();
  return {
    ...deepCopy,
    slotId: newSlotId,
    name: newName,
    createdAt: now,
    lastSavedAt: now,
  };
}

export async function saveUniverseSlot(slot: UniverseSaveSlot): Promise<void> {
  const payload: UniverseSaveSlot = {
    ...slot,
    lastSavedAt: new Date().toISOString(),
    auditBoxes: slot.auditBoxes.slice(-40),
    auditShots: slot.auditShots.slice(-600),
  };

  try {
    const db = await openUniverseDB();
    const existing = await new Promise<UniverseSaveSlot | undefined>((resolve) => {
      const tx = db.transaction(STORE_UNIVERSE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_UNIVERSE_SAVES).get(slot.slotId);
      req.onsuccess = () => resolve(req.result as UniverseSaveSlot | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (existing) {
      await new Promise<void>((resolve) => {
        const btx = db.transaction(STORE_UNIVERSE_BACKUPS, 'readwrite');
        btx.objectStore(STORE_UNIVERSE_BACKUPS).put(existing);
        btx.oncomplete = () => resolve();
        btx.onerror = () => resolve();
      });
    }
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_UNIVERSE_SAVES, 'readwrite');
      tx.objectStore(STORE_UNIVERSE_SAVES).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return;
  } catch {
    // localStorage fallback
  }

  try {
    localStorage.setItem(`${LS_UNIVERSE_PREFIX}${slot.slotId}`, JSON.stringify(payload));
    const idxRaw = localStorage.getItem(LS_UNIVERSE_LIST);
    const ids: string[] = idxRaw ? JSON.parse(idxRaw) : [];
    if (!ids.includes(slot.slotId)) {
      ids.push(slot.slotId);
      localStorage.setItem(LS_UNIVERSE_LIST, JSON.stringify(ids));
    }
  } catch {
    // ignore storage quota failure
  }
}

export async function loadUniverseSlot(slotId: string): Promise<UniverseSaveSlot | null> {
  try {
    const db = await openUniverseDB();
    const found = await new Promise<UniverseSaveSlot | undefined>((resolve) => {
      const tx = db.transaction(STORE_UNIVERSE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_UNIVERSE_SAVES).get(slotId);
      req.onsuccess = () => resolve(req.result as UniverseSaveSlot | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (found?.slotId) return found;
  } catch {
    // fallback
  }

  try {
    const raw = localStorage.getItem(`${LS_UNIVERSE_PREFIX}${slotId}`);
    if (raw) return JSON.parse(raw) as UniverseSaveSlot;
  } catch {
    // ignore
  }
  return null;
}

export async function listUniverseSlots(): Promise<UniverseSlotMeta[]> {
  const results: UniverseSaveSlot[] = [];
  try {
    const db = await openUniverseDB();
    const all = await new Promise<UniverseSaveSlot[]>((resolve) => {
      const tx = db.transaction(STORE_UNIVERSE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_UNIVERSE_SAVES).getAll();
      req.onsuccess = () => resolve((req.result as UniverseSaveSlot[]) ?? []);
      req.onerror = () => resolve([]);
    });
    results.push(...all);
  } catch {
    try {
      const idxRaw = localStorage.getItem(LS_UNIVERSE_LIST);
      const ids: string[] = idxRaw ? JSON.parse(idxRaw) : [];
      for (const id of ids) {
        const raw = localStorage.getItem(`${LS_UNIVERSE_PREFIX}${id}`);
        if (raw) results.push(JSON.parse(raw) as UniverseSaveSlot);
      }
    } catch {
      // ignore
    }
  }

  return results
    .map((s) => ({
      slotId: s.slotId,
      name: s.name,
      category: s.category,
      seasonLabel: s.seasonLabel,
      lastSavedAt: s.lastSavedAt,
      branchCount: s.historicalBranches?.length ?? 0,
      tournamentsCompleted: s.tournamentHistory?.length ?? 0,
      challengesCompleted: s.challengeRuns?.length ?? 0,
    }))
    .sort((a, b) => b.lastSavedAt.localeCompare(a.lastSavedAt));
}

export async function deleteUniverseSlot(slotId: string): Promise<void> {
  try {
    const db = await openUniverseDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction([STORE_UNIVERSE_SAVES, STORE_UNIVERSE_BACKUPS], 'readwrite');
      tx.objectStore(STORE_UNIVERSE_SAVES).delete(slotId);
      tx.objectStore(STORE_UNIVERSE_BACKUPS).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(`${LS_UNIVERSE_PREFIX}${slotId}`);
    const idxRaw = localStorage.getItem(LS_UNIVERSE_LIST);
    if (idxRaw) {
      const ids: string[] = JSON.parse(idxRaw).filter((id: string) => id !== slotId);
      localStorage.setItem(LS_UNIVERSE_LIST, JSON.stringify(ids));
    }
  } catch {
    // ignore
  }
}

export function exportUniverseJson(slot: UniverseSaveSlot): string {
  return JSON.stringify(slot, null, 2);
}

export function parseImportedUniverseJson(raw: string): { slot?: UniverseSaveSlot; error?: string } {
  try {
    const parsed = JSON.parse(raw) as UniverseSaveSlot;
    if (!parsed || typeof parsed !== 'object' || !parsed.slotId || !parsed.womens || !parsed.nationalTeams) {
      return { error: 'Invalid Universe JSON: missing required fields (slotId, womens, or nationalTeams).' };
    }
    return { slot: parsed };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Unable to parse Universe JSON.' };
  }
}

export async function saveStudioAssets(assets: StudioAssetsStore): Promise<void> {
  const payload = { key: 'studio_primary', ...assets, updatedAt: new Date().toISOString() };
  try {
    const db = await openUniverseDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_STUDIO_ASSETS, 'readwrite');
      tx.objectStore(STORE_STUDIO_ASSETS).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return;
  } catch {
    // fallback
  }
  try {
    localStorage.setItem(LS_STUDIO_KEY, JSON.stringify(assets));
  } catch {
    // ignore
  }
}

export async function loadStudioAssets(): Promise<StudioAssetsStore | null> {
  try {
    const db = await openUniverseDB();
    const record = await new Promise<(StudioAssetsStore & { key: string }) | undefined>((resolve) => {
      const tx = db.transaction(STORE_STUDIO_ASSETS, 'readonly');
      const req = tx.objectStore(STORE_STUDIO_ASSETS).get('studio_primary');
      req.onsuccess = () => resolve(req.result as (StudioAssetsStore & { key: string }) | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (record) {
      return {
        teams: record.teams ?? [],
        players: record.players ?? [],
        leagues: record.leagues ?? [],
        updatedAt: record.updatedAt ?? new Date().toISOString(),
      };
    }
  } catch {
    // fallback
  }
  try {
    const raw = localStorage.getItem(LS_STUDIO_KEY);
    if (raw) return JSON.parse(raw) as StudioAssetsStore;
  } catch {
    // ignore
  }
  return null;
}

export async function saveInstalledMods(mods: InstalledContentPack[]): Promise<void> {
  const payload = { key: 'mods_primary', mods, updatedAt: new Date().toISOString() };
  try {
    const db = await openUniverseDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_INSTALLED_MODS, 'readwrite');
      tx.objectStore(STORE_INSTALLED_MODS).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return;
  } catch {
    // fallback
  }
  try {
    localStorage.setItem(LS_MODS_KEY, JSON.stringify(mods));
  } catch {
    // ignore
  }
}

export async function loadInstalledMods(): Promise<InstalledContentPack[]> {
  try {
    const db = await openUniverseDB();
    const record = await new Promise<{ key: string; mods: InstalledContentPack[] } | undefined>((resolve) => {
      const tx = db.transaction(STORE_INSTALLED_MODS, 'readonly');
      const req = tx.objectStore(STORE_INSTALLED_MODS).get('mods_primary');
      req.onsuccess = () => resolve(req.result as { key: string; mods: InstalledContentPack[] } | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (record?.mods) return record.mods;
  } catch {
    // fallback
  }
  try {
    const raw = localStorage.getItem(LS_MODS_KEY);
    if (raw) return JSON.parse(raw) as InstalledContentPack[];
  } catch {
    // ignore
  }
  return [];
}
