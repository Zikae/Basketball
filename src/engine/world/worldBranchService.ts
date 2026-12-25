import { SIM_ENGINE_VERSION } from '../simulation/simConfig';
import { COVERAGE_SNAPSHOT_DATE, ACTIVE_SEASON_SNAPSHOT_LABEL } from '../../data/canonicalRegistry';
import {
  CourtLegacyWorldState,
  ModeConnectionStatus,
  UniverseProfileType,
  WorldBranchRecord,
  WorldDataSnapshotManifest,
} from '../../types/world';
import { deterministicHash } from '../identity/entityRegistry';
import { appendWorldEvent } from './worldEventLedger';

export const CURRENT_WORLD_SCHEMA_VERSION = 1;

export interface CreateUniverseOptions {
  name: string;
  profileType: UniverseProfileType;
  startDate?: string;
  seasonYear?: number;
  seasonLabel?: string;
  connectionStatus?: ModeConnectionStatus;
  commissionerEnabled?: boolean;
}

export function createPinnedDataSnapshotManifest(
  seasonLabel = ACTIVE_SEASON_SNAPSHOT_LABEL,
): WorldDataSnapshotManifest {
  return {
    snapshotId: `snap_base_${COVERAGE_SNAPSHOT_DATE}`,
    version: '2025.26.11',
    createdAt: COVERAGE_SNAPSHOT_DATE,
    seasonLabel,
    simEngineVersion: SIM_ENGINE_VERSION,
    competitionsIncluded: [
      'comp_nba_2025_26',
      'comp_ncaa_d1_2025_26',
      'comp_us_hs_2025_26',
      'comp_intl_pro_2025_26',
      'comp_gleague_2025_26',
      'comp_wnba_2025_26',
      'comp_fiba_nt_2025_26',
    ],
    sourceNote: 'Pinned offline canonical snapshot; alternate-universe edits never mutate source datasets.',
    immutable: true,
  };
}

export function createUnifiedWorld(options: CreateUniverseOptions): CourtLegacyWorldState {
  const now = new Date().toISOString();
  const startDate = options.startDate ?? '2025-10-21';
  const seasonYear = options.seasonYear ?? 2026;
  const seasonLabel = options.seasonLabel ?? '2025–26';
  const universeId = `univ_${deterministicHash(`${options.name}|${options.profileType}|${now}`)}`;
  const pinnedSnapshot = createPinnedDataSnapshotManifest(seasonLabel);

  const mainBranch: WorldBranchRecord = {
    branchId: 'main',
    name: 'Main Timeline',
    parentBranchId: null,
    forkDate: startDate,
    forkEventId: null,
    pinnedSnapshotId: pinnedSnapshot.snapshotId,
    createdAt: now,
    description: `${options.name} primary connected basketball timeline.`,
    isReadOnly: false,
  };

  const connectionStatus: ModeConnectionStatus =
    options.connectionStatus ??
    (options.profileType === 'HISTORICAL_WHAT_IF' ? 'ISOLATED' : 'CONNECTED');

  const world: CourtLegacyWorldState = {
    schemaVersion: CURRENT_WORLD_SCHEMA_VERSION,
    metadata: {
      universeId,
      name: options.name,
      profileType: options.profileType,
      connectionStatus,
      createdAt: now,
      lastSavedAt: now,
      schemaVersion: CURRENT_WORLD_SCHEMA_VERSION,
      simEngineVersion: SIM_ENGINE_VERSION,
      pinnedSnapshot,
      attachedModes: {},
      authority: {
        commissionerEnabled: options.commissionerEnabled ?? options.profileType === 'CUSTOM_SANDBOX',
      },
    },
    activeBranchId: 'main',
    branches: { main: mainBranch },
    worldClock: {
      currentDate: startDate,
      seasonYear,
      seasonLabel,
      dayIndex: 1,
      defaultTimeZone: 'America/New_York',
      competitions: {
        comp_nba_2025_26: {
          competitionId: 'comp_nba_2025_26',
          seasonId: `nba_${seasonYear}`,
          seasonLabel,
          phase: 'REGULAR_SEASON',
          activeDate: startDate,
          gamesScheduled: 0,
          gamesCompleted: 0,
          defaultFidelity: 'LEVEL_B_STANDARD',
          attached: true,
        },
        comp_ncaa_d1_2025_26: {
          competitionId: 'comp_ncaa_d1_2025_26',
          seasonId: `ncaa_${seasonYear}`,
          seasonLabel,
          phase: 'REGULAR_SEASON',
          activeDate: startDate,
          gamesScheduled: 0,
          gamesCompleted: 0,
          defaultFidelity: 'LEVEL_C_BACKGROUND',
          attached: true,
        },
        comp_us_hs_2025_26: {
          competitionId: 'comp_us_hs_2025_26',
          seasonId: `hs_${seasonYear}`,
          seasonLabel,
          phase: 'REGULAR_SEASON',
          activeDate: startDate,
          gamesScheduled: 0,
          gamesCompleted: 0,
          defaultFidelity: 'LEVEL_C_BACKGROUND',
          attached: true,
        },
        comp_intl_pro_2025_26: {
          competitionId: 'comp_intl_pro_2025_26',
          seasonId: `intl_${seasonYear}`,
          seasonLabel,
          phase: 'REGULAR_SEASON',
          activeDate: startDate,
          gamesScheduled: 0,
          gamesCompleted: 0,
          defaultFidelity: 'LEVEL_C_BACKGROUND',
          attached: true,
        },
        comp_gleague_2025_26: {
          competitionId: 'comp_gleague_2025_26',
          seasonId: `gleague_${seasonYear}`,
          seasonLabel,
          phase: 'REGULAR_SEASON',
          activeDate: startDate,
          gamesScheduled: 0,
          gamesCompleted: 0,
          defaultFidelity: 'LEVEL_C_BACKGROUND',
          attached: true,
        },
        comp_fiba_nt_2025_26: {
          competitionId: 'comp_fiba_nt_2025_26',
          seasonId: `fiba_${seasonYear}`,
          seasonLabel,
          phase: 'OFFSEASON',
          activeDate: startDate,
          gamesScheduled: 0,
          gamesCompleted: 0,
          defaultFidelity: 'LEVEL_B_STANDARD',
          attached: true,
        },
      },
    },
    entities: {},
    instances: {},
    sourceKeyIndex: {},
    identityReviewQueue: [],
    affiliations: [],
    injuries: [],
    coaches: {},
    calendarEvents: [],
    simulatedGames: {},
    competitionStats: {},
    eventLedger: [],
    appliedIdempotencyKeys: {},
    transactions: [],
    inbox: [],
    rivalries: [],
    migrations: [],
    attachedCareer: null,
    attachedFranchise: null,
    attachedUniverse: null,
    attachedPathway: null,
    draftedByYear: {},
    teamBrandOverrides: {},
    failedEvents: [],
  };

  return world;
}

/**
 * Forks an isolated branch from `sourceWorld` at its current date/event point.
 * Deep-clones all mutable state so trades, team rebrands, draft picks, and advancing years in the
 * forked branch NEVER mutate the parent branch or immutable source datasets!
 */
export function forkWorldBranch(
  sourceWorld: CourtLegacyWorldState,
  branchName: string,
  description = 'Alternate universe timeline branch.',
): { forkedWorld: CourtLegacyWorldState; branch: WorldBranchRecord } {
  const cloned = structuredClone(sourceWorld);
  const now = new Date().toISOString();
  const lastEventId =
    sourceWorld.eventLedger.length > 0
      ? sourceWorld.eventLedger[sourceWorld.eventLedger.length - 1].eventId
      : null;

  const branchId = `branch_${deterministicHash(
    `${sourceWorld.metadata.universeId}|${sourceWorld.activeBranchId}|${branchName}|${now}|${Object.keys(sourceWorld.branches).length}`,
  )}`;

  const branch: WorldBranchRecord = {
    branchId,
    name: branchName,
    parentBranchId: sourceWorld.activeBranchId,
    forkDate: sourceWorld.worldClock.currentDate,
    forkEventId: lastEventId,
    pinnedSnapshotId: sourceWorld.metadata.pinnedSnapshot.snapshotId,
    createdAt: now,
    description,
    isReadOnly: false,
  };

  // Remap universe entity instances to the new branch key while preserving canonical IDs
  const remappedInstances: CourtLegacyWorldState['instances'] = {};
  for (const inst of Object.values(cloned.instances)) {
    if (inst.branchId === sourceWorld.activeBranchId) {
      remappedInstances[`${branchId}::${inst.entityId}`] = {
        ...inst,
        branchId,
      };
    } else {
      remappedInstances[`${inst.branchId}::${inst.entityId}`] = inst;
    }
  }

  cloned.activeBranchId = branchId;
  cloned.branches[branchId] = branch;
  cloned.instances = remappedInstances;
  cloned.metadata.lastSavedAt = now;

  // Also register branch metadata on the parent universe's branch directory (without mutating parent's live state!)
  sourceWorld.branches[branchId] = branch;

  appendWorldEvent(cloned, {
    eventType: 'BRANCH_FORKED',
    sourceSystem: 'WORLD_KERNEL',
    actorIds: [],
    idempotencyKey: `fork_${branchId}`,
    headline: `Timeline Forked: ${branchName}`,
    body: `Created isolated branch "${branchName}" from ${sourceWorld.activeBranchId} on ${sourceWorld.worldClock.currentDate}.`,
    payload: {
      parentBranchId: sourceWorld.activeBranchId,
      forkDate: sourceWorld.worldClock.currentDate,
      forkEventId: lastEventId,
    },
  });

  return { forkedWorld: cloned, branch };
}

/**
 * Applies a branch-isolated team branding/relocation override without mutating immutable source datasets.
 */
export function applyBranchTeamRebrand(
  world: CourtLegacyWorldState,
  teamId: string,
  override: { displayName?: string; city?: string; primaryColor?: string; secondaryColor?: string },
): void {
  world.teamBrandOverrides[teamId] = {
    ...(world.teamBrandOverrides[teamId] ?? {}),
    ...override,
  };

  if (override.displayName && world.entities[teamId]) {
    const oldName = world.entities[teamId].displayName;
    if (oldName !== override.displayName && !world.entities[teamId].aliases.includes(oldName)) {
      world.entities[teamId].aliases.push(oldName);
    }
    world.entities[teamId].displayName = override.displayName;
  }

  if (world.attachedFranchise?.nbaTeams[teamId] && override.displayName) {
    world.attachedFranchise.nbaTeams[teamId].fullName = override.displayName;
    if (override.city) world.attachedFranchise.nbaTeams[teamId].city = override.city;
    if (override.primaryColor) world.attachedFranchise.nbaTeams[teamId].primaryColor = override.primaryColor;
  }
  if (world.attachedCareer?.nbaTeams[teamId] && override.displayName) {
    world.attachedCareer.nbaTeams[teamId].fullName = override.displayName;
    if (override.city) world.attachedCareer.nbaTeams[teamId].city = override.city;
    if (override.primaryColor) world.attachedCareer.nbaTeams[teamId].primaryColor = override.primaryColor;
  }

  appendWorldEvent(world, {
    eventType: override.city ? 'TEAM_RELOCATED' : 'TEAM_REBRANDED',
    sourceSystem: 'WORLD_KERNEL',
    actorIds: [teamId],
    idempotencyKey: `rebrand_${world.activeBranchId}_${teamId}_${world.worldClock.currentDate}_${override.displayName ?? ''}`,
    headline: `Organization Brand Update: ${override.displayName ?? teamId}`,
    body: `Updated team branding in branch "${world.activeBranchId}" without modifying source datasets.`,
    payload: override,
  });
}

export interface BranchDiffSummary {
  branchAId: string;
  branchBId: string;
  dateDiff: { branchADate: string; branchBDate: string };
  eventCountDiff: { branchA: number; branchB: number };
  transactionCountDiff: { branchA: number; branchB: number };
  differingPlayerTeams: Array<{ playerId: string; playerName: string; branchATeam: string; branchBTeam: string }>;
  brandOverrideDiffs: string[];
}

export function compareWorldBranches(
  branchA: CourtLegacyWorldState,
  branchB: CourtLegacyWorldState,
): BranchDiffSummary {
  const differingPlayerTeams: BranchDiffSummary['differingPlayerTeams'] = [];
  const allPlayerIds = new Set([
    ...Object.values(branchA.entities).filter((e) => e.entityType === 'PLAYER').map((e) => e.id),
    ...Object.values(branchB.entities).filter((e) => e.entityType === 'PLAYER').map((e) => e.id),
  ]);

  const activePrimaryTeam = (w: CourtLegacyWorldState, pid: string): string => {
    const aff = w.affiliations.find(
      (a) => a.playerId === pid && a.status !== 'ENDED' && a.affiliationType === 'PRIMARY_CLUB',
    );
    return aff?.teamName ?? 'None';
  };

  for (const pid of allPlayerIds) {
    const teamA = activePrimaryTeam(branchA, pid);
    const teamB = activePrimaryTeam(branchB, pid);
    if (teamA !== teamB) {
      differingPlayerTeams.push({
        playerId: pid,
        playerName: branchA.entities[pid]?.displayName ?? branchB.entities[pid]?.displayName ?? pid,
        branchATeam: teamA,
        branchBTeam: teamB,
      });
    }
  }

  const allBrandIds = new Set([
    ...Object.keys(branchA.teamBrandOverrides),
    ...Object.keys(branchB.teamBrandOverrides),
  ]);
  const brandOverrideDiffs: string[] = [];
  for (const tid of allBrandIds) {
    if (JSON.stringify(branchA.teamBrandOverrides[tid]) !== JSON.stringify(branchB.teamBrandOverrides[tid])) {
      brandOverrideDiffs.push(tid);
    }
  }

  return {
    branchAId: branchA.activeBranchId,
    branchBId: branchB.activeBranchId,
    dateDiff: {
      branchADate: branchA.worldClock.currentDate,
      branchBDate: branchB.worldClock.currentDate,
    },
    eventCountDiff: {
      branchA: branchA.eventLedger.length,
      branchB: branchB.eventLedger.length,
    },
    transactionCountDiff: {
      branchA: branchA.transactions.length,
      branchB: branchB.transactions.length,
    },
    differingPlayerTeams: differingPlayerTeams.slice(0, 50),
    brandOverrideDiffs,
  };
}
