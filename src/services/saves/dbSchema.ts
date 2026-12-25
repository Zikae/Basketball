/**
 * Shared IndexedDB schema for CourtLegacyBasketballDB (v6).
 * Preserves all 10 existing Part 1–10 object stores untouched and adds
 * Part 11 unified world stores with indexes for universeId and branchId.
 */
export const COURT_LEGACY_DB_NAME = 'CourtLegacyBasketballDB';
export const COURT_LEGACY_DB_VERSION = 6;

export const STORE_CAREER_SAVES = 'career_saves';
export const STORE_CAREER_BACKUPS = 'career_backups';
export const STORE_FRANCHISE_SAVES = 'franchise_saves';
export const STORE_FRANCHISE_BACKUPS = 'franchise_backups';
export const STORE_UNIVERSE_SAVES = 'universe_saves';
export const STORE_UNIVERSE_BACKUPS = 'universe_backups';
export const STORE_STUDIO_ASSETS = 'custom_studio_assets';
export const STORE_INSTALLED_MODS = 'installed_mods';
export const STORE_PATHWAY_SAVES = 'pathway_saves';
export const STORE_PATHWAY_BACKUPS = 'pathway_backups';

// Part 11 Unified World stores
export const STORE_WORLD_UNIVERSES = 'world_universes';
export const STORE_WORLD_BACKUPS = 'world_backups';
export const STORE_WORLD_BRANCH_SNAPSHOTS = 'world_branch_snapshots';
export const STORE_WORLD_MIGRATIONS = 'world_migrations';

export function openCourtLegacyDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(COURT_LEGACY_DB_NAME, COURT_LEGACY_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;

      const slotKeyStores = [
        STORE_CAREER_SAVES,
        STORE_CAREER_BACKUPS,
        STORE_FRANCHISE_SAVES,
        STORE_FRANCHISE_BACKUPS,
        STORE_UNIVERSE_SAVES,
        STORE_UNIVERSE_BACKUPS,
        STORE_PATHWAY_SAVES,
        STORE_PATHWAY_BACKUPS,
      ];
      for (const store of slotKeyStores) {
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

      // Part 11 stores
      if (!db.objectStoreNames.contains(STORE_WORLD_UNIVERSES)) {
        const store = db.createObjectStore(STORE_WORLD_UNIVERSES, { keyPath: 'universeId' });
        store.createIndex('by_branch', 'activeBranchId', { unique: false });
        store.createIndex('by_updated', 'lastSavedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_WORLD_BACKUPS)) {
        db.createObjectStore(STORE_WORLD_BACKUPS, { keyPath: 'backupKey' });
      }
      if (!db.objectStoreNames.contains(STORE_WORLD_BRANCH_SNAPSHOTS)) {
        const store = db.createObjectStore(STORE_WORLD_BRANCH_SNAPSHOTS, { keyPath: 'snapshotKey' });
        store.createIndex('by_universe', 'universeId', { unique: false });
        store.createIndex('by_branch', 'branchId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_WORLD_MIGRATIONS)) {
        const store = db.createObjectStore(STORE_WORLD_MIGRATIONS, { keyPath: 'migrationId' });
        store.createIndex('by_universe', 'universeId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open CourtLegacyBasketballDB'));
  });
}
