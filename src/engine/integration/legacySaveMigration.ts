import { CareerState } from '../../types/basketball';
import { FranchiseState } from '../../types/franchise';
import { PathwayEcosystemState } from '../../types/pathways';
import { UniverseSaveSlot } from '../../types/universe';
import {
  CourtLegacyWorldState,
  UniverseProfileType,
  WorldMigrationRecord,
} from '../../types/world';
import { deterministicHash } from '../identity/entityRegistry';
import { createUnifiedWorld, CURRENT_WORLD_SCHEMA_VERSION } from '../world/worldBranchService';
import {
  attachCareerToWorld,
  attachFranchiseToWorld,
  attachLivingUniverseToWorld,
  attachPathwayToWorld,
} from './modeWorldAdapters';

export interface SaveAttachmentConflict {
  conflictId: string;
  playerId: string;
  playerName: string;
  careerTeamId?: string;
  careerTeamName?: string;
  franchiseTeamId?: string;
  franchiseTeamName?: string;
  suggestedResolution: 'USE_FRANCHISE_ROSTER' | 'USE_CAREER_ROSTER' | 'KEEP_SEPARATE_BRANCH';
}

export interface MigrationResult {
  success: boolean;
  world: CourtLegacyWorldState;
  record: WorldMigrationRecord;
  backupPayload: string;
  conflicts: SaveAttachmentConflict[];
  error?: string;
}

/**
 * Inspects a CareerState and a FranchiseState before attaching them into the same connected universe,
 * surfacing any conflicting player team memberships so the user can choose cleanly instead of silently overwriting!
 */
export function detectSaveAttachmentConflicts(
  career: CareerState | null,
  franchise: FranchiseState | null,
): SaveAttachmentConflict[] {
  if (!career || !franchise) return [];
  const conflicts: SaveAttachmentConflict[] = [];

  for (const fp of Object.values(franchise.players)) {
    if (fp.league !== 'NBA') continue;
    const cp = career.players[fp.id];
    if (!cp || cp.league !== 'NBA') continue;
    if (cp.teamId !== fp.teamId) {
      conflicts.push({
        conflictId: `att_conf_${fp.id}`,
        playerId: fp.id,
        playerName: `${fp.firstName} ${fp.lastName}`,
        careerTeamId: cp.teamId,
        careerTeamName: career.nbaTeams[cp.teamId]?.fullName ?? cp.teamId,
        franchiseTeamId: fp.teamId,
        franchiseTeamName: franchise.nbaTeams[fp.teamId]?.fullName ?? fp.teamId,
        suggestedResolution: 'USE_FRANCHISE_ROSTER',
      });
    }
  }

  return conflicts.slice(0, 40);
}

/**
 * Non-destructive staged migration of any legacy save (Career, Franchise, Universe, Pathway)
 * into a Unified CourtLegacyWorldState.
 * - Preserves full JSON backup of the original save before mutating.
 * - Idempotent: repeating migration for the same sourceType + sourceSlotId will NOT duplicate entities or migrations!
 * - Rolls back cleanly on error.
 */
export function migrateLegacySaveToWorld(
  targetWorld: CourtLegacyWorldState | null,
  source:
    | { type: 'CAREER'; slotId: string; data: CareerState }
    | { type: 'FRANCHISE'; slotId: string; data: FranchiseState }
    | { type: 'UNIVERSE'; slotId: string; data: UniverseSaveSlot }
    | { type: 'PATHWAY'; slotId: string; data: PathwayEcosystemState },
  options?: {
    importAsCopy?: boolean;
    universeName?: string;
    profileType?: UniverseProfileType;
    conflictPolicy?: 'USE_FRANCHISE_ROSTER' | 'USE_CAREER_ROSTER';
  },
): MigrationResult {
  const backupPayload = JSON.stringify(source.data);
  const backupKey = `backup_${source.type.toLowerCase()}_${source.slotId}_${Date.now()}`;
  const migrationId = `mig_${deterministicHash(`${source.type}|${source.slotId}|${targetWorld?.metadata.universeId ?? 'new'}`)}`;

  const world = targetWorld
    ? structuredClone(targetWorld)
    : createUnifiedWorld({
        name:
          options?.universeName ??
          (source.type === 'CAREER'
            ? `${source.data.saveName} Universe`
            : source.type === 'FRANCHISE'
            ? `${source.data.saveName} Universe`
            : source.type === 'UNIVERSE'
            ? source.data.name
            : `${source.data.name} Universe`),
        profileType:
          options?.profileType ??
          (source.type === 'FRANCHISE' ? 'FRANCHISE_UNIVERSE' : 'CONNECTED_UNIVERSE'),
      });

  // Repeat-migration idempotency guard
  const alreadyMigrated = world.migrations.find(
    (m) => m.sourceType === source.type && m.sourceSlotId === source.slotId && m.status === 'COMPLETED',
  );
  if (alreadyMigrated) {
    return {
      success: true,
      world,
      record: alreadyMigrated,
      backupPayload,
      conflicts: [],
    };
  }

  const snapshotBefore = structuredClone(world);
  const preEntityCount = Object.keys(world.entities).length;
  const payloadCopy = options?.importAsCopy ? structuredClone(source.data) : source.data;

  try {
    let conflicts: SaveAttachmentConflict[] = [];
    let entitiesLinked = 0;

    if (source.type === 'CAREER') {
      const c = payloadCopy as CareerState;
      if (!c.myPlayer?.playerId || !c.players) {
        throw new Error('Legacy Career save is missing required myPlayer or players records.');
      }
      conflicts = detectSaveAttachmentConflicts(c, world.attachedFranchise);
      const res = attachCareerToWorld(world, c);
      entitiesLinked = res.playersRegistered + res.teamsRegistered;
    } else if (source.type === 'FRANCHISE') {
      const f = payloadCopy as FranchiseState;
      if (!f.controlledTeamId || !f.players) {
        throw new Error('Legacy Franchise save is missing required controlledTeamId or players records.');
      }
      conflicts = detectSaveAttachmentConflicts(world.attachedCareer, f);
      if (options?.conflictPolicy === 'USE_CAREER_ROSTER' && world.attachedCareer) {
        for (const conf of conflicts) {
          if (conf.careerTeamId && f.players[conf.playerId]) {
            f.players[conf.playerId].teamId = conf.careerTeamId;
          }
        }
      }
      const res = attachFranchiseToWorld(world, f);
      entitiesLinked = res.playersRegistered + res.teamsRegistered;
    } else if (source.type === 'UNIVERSE') {
      const u = payloadCopy as UniverseSaveSlot;
      if (!u.slotId || !u.nationalTeams) {
        throw new Error('Legacy Universe save is missing required slotId or nationalTeams.');
      }
      const res = attachLivingUniverseToWorld(world, u);
      entitiesLinked = res.nationalTeamsRegistered + res.playersLinked;
    } else if (source.type === 'PATHWAY') {
      const p = payloadCopy as PathwayEcosystemState;
      if (!p.userPlayerId || !p.players) {
        throw new Error('Legacy Pathway save is missing required userPlayerId or players.');
      }
      const res = attachPathwayToWorld(world, p);
      entitiesLinked = res.affiliationsLinked + 1;
    }

    const postEntityCount = Object.keys(world.entities).length;
    const record: WorldMigrationRecord = {
      migrationId,
      sourceType: source.type,
      sourceSlotId: source.slotId,
      migratedAt: new Date().toISOString(),
      backupKey,
      status: 'COMPLETED',
      entitiesLinked,
      entitiesCreated: Math.max(0, postEntityCount - preEntityCount),
      conflictsDetected: conflicts.length,
      notes: `Non-destructively attached ${source.type} slot ${source.slotId}${options?.importAsCopy ? ' (as isolated copy)' : ''}.`,
    };

    world.migrations.push(record);
    return { success: true, world, record, backupPayload, conflicts };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Migration error';
    const failedRecord: WorldMigrationRecord = {
      migrationId,
      sourceType: source.type,
      sourceSlotId: source.slotId,
      migratedAt: new Date().toISOString(),
      backupKey,
      status: 'ROLLED_BACK',
      entitiesLinked: 0,
      entitiesCreated: 0,
      conflictsDetected: 0,
      notes: `Migration rolled back safely: ${msg}`,
    };
    return {
      success: false,
      world: snapshotBefore,
      record: failedRecord,
      backupPayload,
      conflicts: [],
      error: msg,
    };
  }
}

export interface UnifiedWorldExportPackage {
  exportFormat: 'court_legacy_unified_world_v1';
  schemaVersion: number;
  exportedAt: string;
  manifest: {
    universeId: string;
    universeName: string;
    activeBranchId: string;
    simEngineVersion: string;
    pinnedSnapshotId: string;
    entityCount: number;
    affiliationCount: number;
    eventCount: number;
  };
  world: CourtLegacyWorldState;
}

export function exportUnifiedWorldJson(world: CourtLegacyWorldState): string {
  const pkg: UnifiedWorldExportPackage = {
    exportFormat: 'court_legacy_unified_world_v1',
    schemaVersion: CURRENT_WORLD_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    manifest: {
      universeId: world.metadata.universeId,
      universeName: world.metadata.name,
      activeBranchId: world.activeBranchId,
      simEngineVersion: world.metadata.simEngineVersion,
      pinnedSnapshotId: world.metadata.pinnedSnapshot.snapshotId,
      entityCount: Object.keys(world.entities).length,
      affiliationCount: world.affiliations.length,
      eventCount: world.eventLedger.length,
    },
    world,
  };
  return JSON.stringify(pkg, null, 2);
}

export function parseImportedUnifiedWorldJson(raw: string): {
  world?: CourtLegacyWorldState;
  manifest?: UnifiedWorldExportPackage['manifest'];
  error?: string;
} {
  try {
    const parsed = JSON.parse(raw) as Partial<UnifiedWorldExportPackage>;
    if (!parsed || parsed.exportFormat !== 'court_legacy_unified_world_v1' || !parsed.world) {
      return { error: 'Unrecognized Unified World export format (expected court_legacy_unified_world_v1).' };
    }
    const w = parsed.world;
    if (!w.metadata?.universeId || !w.activeBranchId || !w.worldClock || !w.entities) {
      return { error: 'Imported Unified World JSON is missing required metadata, worldClock, or entities.' };
    }
    return { world: w, manifest: parsed.manifest };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Failed to parse Unified World JSON.' };
  }
}
