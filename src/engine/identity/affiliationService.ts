import {
  AffiliationStatus,
  AffiliationType,
  CanonicalInjuryRecord,
  CourtLegacyWorldState,
  DatedAffiliation,
  DerivedPlayerAvailability,
  WorldDataProvenance,
} from '../../types/world';
import { deterministicHash } from './entityRegistry';

/**
 * Primary affiliation types where a player can only have ONE active primary team at a time
 * (unlike NATIONAL_TEAM, G_LEAGUE_AFFILIATE, TWO_WAY_NBA, or DRAFT_RIGHTS which legitimately coexist!).
 */
const EXCLUSIVE_PRIMARY_TYPES = new Set<AffiliationType>([
  'HIGH_SCHOOL',
  'PREP_ACADEMY',
  'COLLEGE',
  'PRIMARY_CLUB',
]);

export function isExclusivePrimaryAffiliation(type: AffiliationType): boolean {
  return EXCLUSIVE_PRIMARY_TYPES.has(type);
}

export function getActiveAffiliationsForPlayer(
  world: CourtLegacyWorldState,
  playerId: string,
): DatedAffiliation[] {
  return world.affiliations.filter((a) => a.playerId === playerId && a.status !== 'ENDED');
}

export function getAllAffiliationsForPlayer(
  world: CourtLegacyWorldState,
  playerId: string,
): DatedAffiliation[] {
  return world.affiliations
    .filter((a) => a.playerId === playerId)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export function getPrimaryAffiliationForPlayer(
  world: CourtLegacyWorldState,
  playerId: string,
): DatedAffiliation | null {
  const active = getActiveAffiliationsForPlayer(world, playerId);
  return (
    active.find((a) => EXCLUSIVE_PRIMARY_TYPES.has(a.affiliationType)) ??
    active.find((a) => a.affiliationType === 'TWO_WAY_NBA') ??
    active.find((a) => a.affiliationType === 'G_LEAGUE_AFFILIATE') ??
    active[0] ??
    null
  );
}

export function getActiveRosterAffiliationsForTeam(
  world: CourtLegacyWorldState,
  teamId: string,
  competitionId?: string,
): DatedAffiliation[] {
  return world.affiliations.filter(
    (a) =>
      a.teamId === teamId &&
      a.status !== 'ENDED' &&
      a.registrationStatus !== 'RELEASED' &&
      (!competitionId || a.competitionId === competitionId),
  );
}

/**
 * Opens a dated affiliation. If it is an exclusive primary type, closes any prior active exclusive primary affiliation
 * cleanly with `endDate` so historical affiliations are ALWAYS preserved and never overwritten.
 */
export function openDatedAffiliation(
  world: CourtLegacyWorldState,
  params: {
    playerId: string;
    teamId: string;
    teamName: string;
    competitionId: string;
    seasonId: string;
    affiliationType: AffiliationType;
    startDate: string;
    status?: AffiliationStatus;
    registrationStatus?: DatedAffiliation['registrationStatus'];
    roleLabel?: string;
    contractRef?: DatedAffiliation['contractRef'];
    provenance?: WorldDataProvenance;
    transactionId?: string;
  },
): DatedAffiliation {
  // Check idempotency: if identical active affiliation already exists, update in place without duplicating
  const existing = world.affiliations.find(
    (a) =>
      a.playerId === params.playerId &&
      a.teamId === params.teamId &&
      a.affiliationType === params.affiliationType &&
      a.competitionId === params.competitionId &&
      a.status !== 'ENDED',
  );
  if (existing) {
    existing.roleLabel = params.roleLabel ?? existing.roleLabel;
    existing.contractRef = params.contractRef ?? existing.contractRef;
    existing.seasonId = params.seasonId || existing.seasonId;
    if (params.status) existing.status = params.status;
    return existing;
  }

  // Close prior exclusive primary affiliation (never deletes it!)
  if (isExclusivePrimaryAffiliation(params.affiliationType)) {
    for (const a of world.affiliations) {
      if (
        a.playerId === params.playerId &&
        a.status !== 'ENDED' &&
        isExclusivePrimaryAffiliation(a.affiliationType)
      ) {
        a.status = 'ENDED';
        a.endDate = params.startDate >= a.startDate ? params.startDate : a.startDate;
        a.registrationStatus = 'RELEASED';
        a.endedByTransactionId = params.transactionId;
      }
    }
  }

  const affiliationId = `aff_${deterministicHash(
    `${params.playerId}|${params.teamId}|${params.affiliationType}|${params.startDate}|${world.affiliations.length}`,
  )}`;

  const created: DatedAffiliation = {
    affiliationId,
    playerId: params.playerId,
    teamId: params.teamId,
    teamName: params.teamName,
    competitionId: params.competitionId,
    seasonId: params.seasonId,
    affiliationType: params.affiliationType,
    startDate: params.startDate,
    status: params.status ?? 'ACTIVE',
    registrationStatus: params.registrationStatus ?? 'REGISTERED',
    roleLabel: params.roleLabel,
    contractRef: params.contractRef,
    provenance: params.provenance ?? world.entities[params.playerId]?.provenance ?? 'GENERATED_SIMULATION',
    createdByTransactionId: params.transactionId,
  };

  world.affiliations.push(created);
  return created;
}

export function closeAffiliationsForPlayer(
  world: CourtLegacyWorldState,
  playerId: string,
  endDate: string,
  filter?: {
    teamId?: string;
    affiliationType?: AffiliationType;
    competitionId?: string;
    closeAll?: boolean;
  },
  transactionId?: string,
): DatedAffiliation[] {
  const closed: DatedAffiliation[] = [];
  for (const a of world.affiliations) {
    if (a.playerId !== playerId || a.status === 'ENDED') continue;
    if (filter && !filter.closeAll) {
      if (filter.teamId && a.teamId !== filter.teamId) continue;
      if (filter.affiliationType && a.affiliationType !== filter.affiliationType) continue;
      if (filter.competitionId && a.competitionId !== filter.competitionId) continue;
    }
    a.status = 'ENDED';
    a.endDate = endDate;
    a.registrationStatus = 'RELEASED';
    a.endedByTransactionId = transactionId;
    closed.push(a);
  }
  return closed;
}

/* ========================= GLOBAL INJURIES & AVAILABILITY ========================= */

export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2025, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function recordCanonicalInjury(
  world: CourtLegacyWorldState,
  params: {
    playerId: string;
    bodyArea: string;
    description: string;
    dateIncurred: string;
    recoveryDays: number;
    competitionId: string;
    gameId?: string;
    severity: CanonicalInjuryRecord['severity'];
    provenance?: CanonicalInjuryRecord['provenance'];
  },
): CanonicalInjuryRecord {
  const estimatedRecoveryDate = addDaysISO(params.dateIncurred, Math.max(1, params.recoveryDays));
  const injuryId = `inj_${deterministicHash(
    `${params.playerId}|${params.dateIncurred}|${params.bodyArea}|${params.gameId ?? ''}`,
  )}`;

  const existing = world.injuries.find((i) => i.injuryId === injuryId);
  if (existing) return existing;

  const record: CanonicalInjuryRecord = {
    injuryId,
    playerId: params.playerId,
    bodyArea: params.bodyArea,
    description: params.description,
    dateIncurred: params.dateIncurred,
    competitionId: params.competitionId,
    gameId: params.gameId,
    estimatedRecoveryDate,
    severity: params.severity,
    status: 'ACTIVE',
    provenance: params.provenance ?? 'SIMULATION_GENERATED',
    reassessments: [
      {
        date: params.dateIncurred,
        note: `Initial evaluation: ${params.description} (est. return ${estimatedRecoveryDate}).`,
        status: 'ACTIVE',
      },
    ],
  };

  world.injuries.push(record);

  // Propagate immediately to attached Career & Franchise player records so every mode stays synchronized
  syncPlayerInjuryToAttachedModes(world, params.playerId, record);

  return record;
}

/**
 * Advances injury reassessments up to `currentDate`.
 * Guarantees a player's injury status transitions to CLEARED exactly once on/after recovery date!
 */
export function processInjuryRecoveries(
  world: CourtLegacyWorldState,
  currentDate: string,
): CanonicalInjuryRecord[] {
  const newlyCleared: CanonicalInjuryRecord[] = [];

  for (const injury of world.injuries) {
    if (injury.status === 'CLEARED') continue;
    if (currentDate >= injury.estimatedRecoveryDate) {
      injury.status = 'CLEARED';
      injury.returnToPlayDate = currentDate;
      injury.reassessments.push({
        date: currentDate,
        note: 'Cleared for full basketball activities across all competitions.',
        status: 'CLEARED',
      });
      newlyCleared.push(injury);
      syncPlayerInjuryToAttachedModes(world, injury.playerId, null);
    } else if (injury.status === 'ACTIVE') {
      const daysToGo = daysBetweenISO(currentDate, injury.estimatedRecoveryDate);
      if (daysToGo <= 3) {
        injury.status = 'RECOVERING';
      }
      syncPlayerInjuryToAttachedModes(world, injury.playerId, injury);
    }
  }

  return newlyCleared;
}

export function daysBetweenISO(startIso: string, endIso: string): number {
  const [y1, m1, d1] = startIso.split('-').map(Number);
  const [y2, m2, d2] = endIso.split('-').map(Number);
  const t1 = Date.UTC(y1 || 2025, (m1 || 1) - 1, d1 || 1);
  const t2 = Date.UTC(y2 || 2025, (m2 || 1) - 1, d2 || 1);
  return Math.round((t2 - t1) / 86400000);
}

/**
 * Single authoritative availability derivation across ALL competitions (NBA, G League, College, FIBA National Team, etc.).
 * An active injury incurred in ANY competition automatically marks the player unavailable across ALL competitions!
 */
export function derivePlayerAvailability(
  world: CourtLegacyWorldState,
  playerId: string,
  competitionId: string,
  date = world.worldClock.currentDate,
): DerivedPlayerAvailability {
  const inst = world.instances[`${world.activeBranchId}::${playerId}`];
  if (inst?.status === 'RETIRED') {
    return {
      playerId,
      competitionId,
      date,
      isAvailable: false,
      reasonCode: 'RETIRED',
      explanation: 'Player is retired from active competition.',
    };
  }

  // 1. Global active injury check (propagates across NBA, Franchise, MyPLAYER, G League, FIBA National Teams)
  const activeInjury = world.injuries.find(
    (inj) => inj.playerId === playerId && inj.status !== 'CLEARED' && date >= inj.dateIncurred && date < inj.estimatedRecoveryDate,
  );
  if (activeInjury) {
    return {
      playerId,
      competitionId,
      date,
      isAvailable: false,
      reasonCode: 'INJURED',
      explanation: `Unavailable due to ${activeInjury.description} (${activeInjury.bodyArea}); est. return ${activeInjury.estimatedRecoveryDate}.`,
      activeInjuryId: activeInjury.injuryId,
      expectedReturnDate: activeInjury.estimatedRecoveryDate,
    };
  }

  // 2. Competition affiliation / registration check
  const compAffil = world.affiliations.find(
    (a) => a.playerId === playerId && a.competitionId === competitionId && a.status !== 'ENDED',
  );
  if (!compAffil) {
    return {
      playerId,
      competitionId,
      date,
      isAvailable: false,
      reasonCode: 'NOT_REGISTERED',
      explanation: `No active registration in competition ${competitionId}.`,
    };
  }

  if (compAffil.status === 'SUSPENDED') {
    return {
      playerId,
      competitionId,
      date,
      isAvailable: false,
      reasonCode: 'SUSPENDED',
      explanation: 'Currently serving a league suspension.',
    };
  }

  if (compAffil.registrationStatus === 'INELIGIBLE') {
    return {
      playerId,
      competitionId,
      date,
      isAvailable: false,
      reasonCode: 'CONTRACT_UNAVAILABLE',
      explanation: 'Contractually or eligibility-wise unavailable for this competition window.',
    };
  }

  return {
    playerId,
    competitionId,
    date,
    isAvailable: true,
    reasonCode: 'AVAILABLE',
    explanation: `Active and registered with ${compAffil.teamName}.`,
  };
}

export function syncPlayerInjuryToAttachedModes(
  world: CourtLegacyWorldState,
  playerId: string,
  injury: CanonicalInjuryRecord | null,
): void {
  const gamesOut = injury ? Math.max(1, Math.ceil(daysBetweenISO(world.worldClock.currentDate, injury.estimatedRecoveryDate) / 2.2)) : 0;
  const syncedInjury = injury
    ? {
        type: injury.description,
        gamesRemaining: gamesOut,
        severity: (
          injury.severity === 'MINOR'
            ? 'Minor'
            : injury.severity === 'MODERATE'
            ? 'Moderate'
            : 'Major'
        ) as 'Minor' | 'Moderate' | 'Major',
        occurredOn: injury.dateIncurred,
      }
    : null;

  // Sync to attached MyPLAYER CareerState
  if (world.attachedCareer?.players[playerId]) {
    world.attachedCareer.players[playerId].injury = syncedInjury ? { ...syncedInjury } : null;
  }

  // Sync to attached FranchiseState
  if (world.attachedFranchise?.players[playerId]) {
    world.attachedFranchise.players[playerId].injury = syncedInjury ? { ...syncedInjury } : null;
  }

  // Sync to attached Living Universe FIBA National Teams
  if (world.attachedUniverse?.nationalTeamPlayers?.[playerId]) {
    world.attachedUniverse.nationalTeamPlayers[playerId].injury = syncedInjury ? { ...syncedInjury } : null;
  }

  // Sync to attached Pathways state
  if (world.attachedPathway?.players[playerId]) {
    world.attachedPathway.players[playerId].injury = syncedInjury ? { ...syncedInjury } : null;
  }
}
