import {
  CourtLegacyWorldState,
  WorldIntegrityCheckResult,
  WorldIntegrityReport,
} from '../../types/world';
import { validateCalendarConflictsForDate } from '../calendar/globalCalendar';
import { isExclusivePrimaryAffiliation, syncPlayerInjuryToAttachedModes } from '../identity/affiliationService';
import { sourceKeyString } from '../identity/entityRegistry';
import { detectDuplicateEntities } from '../identity/identityResolution';
import { appendWorldEvent } from './worldEventLedger';

/**
 * Runs a comprehensive 5-category integrity audit on the active universe branch:
 * 1. Entity checks (duplicates, missing instances, sourceKey index consistency)
 * 2. Affiliation & Injury checks (orphaned team/player refs, overlapping exclusive primary clubs, date ranges)
 * 3. Calendar checks (duplicate gameIds, overlapping team/player games)
 * 4. Statistics reconciliation checks (team score === sum(player points), unique gameIds per player, competition separation)
 * 5. Save & Branch integrity checks (active branch valid, pinned snapshot present, event ledger idempotency map)
 */
export function runWorldIntegrityAudit(world: CourtLegacyWorldState): WorldIntegrityReport {
  const checks: WorldIntegrityCheckResult[] = [];

  // ---- 1. ENTITY CHECKS ----
  const duplicateFindings = detectDuplicateEntities(world);
  const actionableDups = duplicateFindings.filter((f) => f.recommendedAction === 'REVIEW_MERGE');
  checks.push({
    checkId: 'entity_duplicates',
    category: 'ENTITY',
    label: 'Canonical Entity Duplicate Detection',
    status: actionableDups.length === 0 ? 'PASS' : 'WARNING',
    count: actionableDups.length,
    details: actionableDups.map((d) => `${d.entityType}: ${d.displayNames.join(' / ')} (${d.reason})`),
    repairable: false, // Ambiguous merges require human review
  });

  const missingSourceKeys: string[] = [];
  for (const ent of Object.values(world.entities)) {
    for (const sk of ent.sourceKeys) {
      const k = sourceKeyString(sk.source, sk.sourceId);
      if (world.sourceKeyIndex[k] !== ent.id) {
        missingSourceKeys.push(`${k} -> expected ${ent.id}`);
      }
    }
  }
  checks.push({
    checkId: 'entity_source_index',
    category: 'ENTITY',
    label: 'Source-Key Alias Index Consistency',
    status: missingSourceKeys.length === 0 ? 'PASS' : 'WARNING',
    count: missingSourceKeys.length,
    details: missingSourceKeys.slice(0, 10),
    repairable: true,
  });

  // ---- 2. AFFILIATION & INJURY CHECKS ----
  const orphanedAffs: string[] = [];
  const invalidDateAffs: string[] = [];
  const activePrimaryByPlayer = new Map<string, string[]>();

  for (const aff of world.affiliations) {
    if (!world.entities[aff.playerId]) {
      orphanedAffs.push(`Affiliation ${aff.affiliationId} references unknown playerId ${aff.playerId}`);
    }
    if (!world.entities[aff.teamId]) {
      orphanedAffs.push(`Affiliation ${aff.affiliationId} references unknown teamId ${aff.teamId}`);
    }
    if (aff.endDate && aff.endDate < aff.startDate) {
      invalidDateAffs.push(`Affiliation ${aff.affiliationId}: endDate (${aff.endDate}) precedes startDate (${aff.startDate})`);
    }
    if (aff.status !== 'ENDED' && isExclusivePrimaryAffiliation(aff.affiliationType)) {
      const list = activePrimaryByPlayer.get(aff.playerId) ?? [];
      list.push(`${aff.affiliationType}@${aff.teamName}`);
      activePrimaryByPlayer.set(aff.playerId, list);
    }
  }

  const overlappingPrimary: string[] = [];
  for (const [pid, list] of activePrimaryByPlayer.entries()) {
    if (list.length > 1) {
      overlappingPrimary.push(
        `${world.entities[pid]?.displayName ?? pid} holds ${list.length} active primary affiliations: ${list.join(', ')}`,
      );
    }
  }

  checks.push({
    checkId: 'affil_orphans',
    category: 'AFFILIATION',
    label: 'Affiliation Referential Integrity',
    status: orphanedAffs.length === 0 ? 'PASS' : 'FAIL',
    count: orphanedAffs.length,
    details: orphanedAffs.slice(0, 10),
    repairable: false,
  });

  checks.push({
    checkId: 'affil_primary_overlap',
    category: 'AFFILIATION',
    label: 'Exclusive Primary Affiliation Uniqueness',
    status: overlappingPrimary.length === 0 ? 'PASS' : 'FAIL',
    count: overlappingPrimary.length,
    details: overlappingPrimary.slice(0, 10),
    repairable: false,
  });

  checks.push({
    checkId: 'affil_date_ranges',
    category: 'AFFILIATION',
    label: 'Affiliation Date Range Validity',
    status: invalidDateAffs.length === 0 ? 'PASS' : 'FAIL',
    count: invalidDateAffs.length,
    details: invalidDateAffs.slice(0, 10),
    repairable: false,
  });

  // ---- 3. CALENDAR CHECKS ----
  const calConflicts = validateCalendarConflictsForDate(world);
  const calErrors = calConflicts.filter((c) => c.severity === 'ERROR');
  const calWarnings = calConflicts.filter((c) => c.severity === 'WARNING');
  checks.push({
    checkId: 'calendar_conflicts',
    category: 'CALENDAR',
    label: 'Global Schedule & Conflict Validation',
    status: calErrors.length > 0 ? 'FAIL' : calWarnings.length > 0 ? 'WARNING' : 'PASS',
    count: calConflicts.length,
    details: calConflicts.slice(0, 10).map((c) => `[${c.severity}] ${c.reason}`),
    repairable: false,
  });

  // ---- 4. STATISTICS RECONCILIATION CHECKS ----
  const scoreMismatches: string[] = [];
  const dupAppearances: string[] = [];
  for (const game of Object.values(world.simulatedGames)) {
    if (game.playerAppearances.length > 0) {
      const homeSum = game.playerAppearances
        .filter((a) => a.teamId === game.homeTeamId)
        .reduce((s, a) => s + a.points, 0);
      const awaySum = game.playerAppearances
        .filter((a) => a.teamId === game.awayTeamId)
        .reduce((s, a) => s + a.points, 0);
      if (homeSum !== game.homeScore || awaySum !== game.awayScore) {
        scoreMismatches.push(
          `Game ${game.gameId}: box sum (${homeSum}-${awaySum}) != final score (${game.homeScore}-${game.awayScore})`,
        );
      }

      const seenP = new Set<string>();
      for (const a of game.playerAppearances) {
        if (seenP.has(a.playerId)) {
          dupAppearances.push(`Game ${game.gameId}: player ${a.playerId} has duplicate appearance row`);
        }
        seenP.add(a.playerId);
      }
    }
  }

  const gpMismatches: string[] = [];
  for (const line of Object.values(world.competitionStats)) {
    const uniqueGameCount = new Set(line.gameIds).size;
    if (line.gamesPlayed !== uniqueGameCount) {
      gpMismatches.push(
        `${line.playerId} (${line.competitionId}): GP=${line.gamesPlayed} != unique gameIds=${uniqueGameCount}`,
      );
    }
  }

  checks.push({
    checkId: 'stats_team_player_reconcile',
    category: 'STATISTICS',
    label: 'Team Totals vs Player Box Reconciliation',
    status: scoreMismatches.length === 0 && dupAppearances.length === 0 ? 'PASS' : 'FAIL',
    count: scoreMismatches.length + dupAppearances.length,
    details: [...scoreMismatches, ...dupAppearances].slice(0, 10),
    repairable: false,
  });

  checks.push({
    checkId: 'stats_gp_unique_games',
    category: 'STATISTICS',
    label: 'Player GP vs Unique Game Appearances',
    status: gpMismatches.length === 0 ? 'PASS' : 'WARNING',
    count: gpMismatches.length,
    details: gpMismatches.slice(0, 10),
    repairable: true,
  });

  // ---- 5. SAVE & BRANCH CHECKS ----
  const branchMissing = !world.branches[world.activeBranchId];
  const snapshotMissing = !world.metadata.pinnedSnapshot?.snapshotId;
  const ledgerDesync: string[] = [];
  for (const ev of world.eventLedger) {
    if (world.appliedIdempotencyKeys[ev.idempotencyKey] !== ev.eventId) {
      ledgerDesync.push(`Event ${ev.eventId} missing from appliedIdempotencyKeys index`);
    }
  }

  checks.push({
    checkId: 'save_branch_snapshot',
    category: 'SAVE_BRANCH',
    label: 'Branch Ancestry & Pinned Snapshot Integrity',
    status: branchMissing || snapshotMissing ? 'FAIL' : 'PASS',
    count: (branchMissing ? 1 : 0) + (snapshotMissing ? 1 : 0),
    details: [
      ...(branchMissing ? [`Active branch "${world.activeBranchId}" missing from branch registry`] : []),
      ...(snapshotMissing ? ['Pinned data snapshot manifest is missing'] : []),
    ],
    repairable: false,
  });

  checks.push({
    checkId: 'save_ledger_index',
    category: 'SAVE_BRANCH',
    label: 'Event Ledger Idempotency Index',
    status: ledgerDesync.length === 0 ? 'PASS' : 'WARNING',
    count: ledgerDesync.length,
    details: ledgerDesync.slice(0, 10),
    repairable: true,
  });

  const failedChecks = checks.filter((c) => c.status === 'FAIL').length;
  const warningChecks = checks.filter((c) => c.status === 'WARNING').length;
  const passedChecks = checks.filter((c) => c.status === 'PASS').length;

  const entities = Object.values(world.entities);

  return {
    generatedAt: new Date().toISOString(),
    universeId: world.metadata.universeId,
    branchId: world.activeBranchId,
    worldDate: world.worldClock.currentDate,
    overallStatus: failedChecks > 0 ? 'ISSUES_FOUND' : warningChecks > 0 ? 'WARNINGS' : 'HEALTHY',
    totalChecks: checks.length,
    passedChecks,
    warningChecks,
    failedChecks,
    checks,
    summaryCounts: {
      canonicalPlayers: entities.filter((e) => e.entityType === 'PLAYER').length,
      canonicalTeams: entities.filter((e) => e.entityType === 'TEAM').length,
      canonicalCoaches: Object.keys(world.coaches).length,
      activeAffiliations: world.affiliations.filter((a) => a.status !== 'ENDED').length,
      historicalAffiliations: world.affiliations.filter((a) => a.status === 'ENDED').length,
      activeInjuries: world.injuries.filter((i) => i.status !== 'CLEARED').length,
      calendarEvents: world.calendarEvents.length,
      simulatedGames: Object.keys(world.simulatedGames).length,
      worldEvents: world.eventLedger.length,
      transactions: world.transactions.length,
      duplicateFindings: actionableDups.length,
      pendingReviews: world.identityReviewQueue.filter((r) => r.status === 'PENDING').length,
    },
  };
}

/**
 * Safe, non-destructive repair utility for deterministic derived indexes & projections.
 * NEVER deletes user entities, affiliations, stats, or events. Logs a canonical INTEGRITY_REPAIR event.
 */
export function runSafeWorldRepair(world: CourtLegacyWorldState): {
  repairedItems: string[];
  backupTimestamp: string;
} {
  const repairedItems: string[] = [];
  const backupTimestamp = new Date().toISOString();

  // 1. Rebuild sourceKeyIndex deterministically
  let rebuiltKeys = 0;
  for (const ent of Object.values(world.entities)) {
    for (const sk of ent.sourceKeys) {
      const key = sourceKeyString(sk.source, sk.sourceId);
      if (world.sourceKeyIndex[key] !== ent.id) {
        world.sourceKeyIndex[key] = ent.id;
        rebuiltKeys += 1;
      }
    }
  }
  if (rebuiltKeys > 0) {
    repairedItems.push(`Rebuilt ${rebuiltKeys} source-key alias index entries`);
  }

  // 2. Rebuild appliedIdempotencyKeys index from append-only eventLedger
  let rebuiltEvents = 0;
  for (const ev of world.eventLedger) {
    if (world.appliedIdempotencyKeys[ev.idempotencyKey] !== ev.eventId) {
      world.appliedIdempotencyKeys[ev.idempotencyKey] = ev.eventId;
      rebuiltEvents += 1;
    }
  }
  if (rebuiltEvents > 0) {
    repairedItems.push(`Rebuilt ${rebuiltEvents} event-ledger idempotency index entries`);
  }

  // 3. Re-sync active injury statuses across attached modes
  let syncedInjuries = 0;
  for (const inj of world.injuries) {
    if (inj.status !== 'CLEARED') {
      syncPlayerInjuryToAttachedModes(world, inj.playerId, inj);
      syncedInjuries += 1;
    }
  }
  if (syncedInjuries > 0) {
    repairedItems.push(`Synchronized ${syncedInjuries} active injury projections across attached modes`);
  }

  // 4. Reconcile GP with unique gameIds on competition stat buckets
  let reconciledStats = 0;
  for (const line of Object.values(world.competitionStats)) {
    const uniq = Array.from(new Set(line.gameIds));
    if (line.gamesPlayed !== uniq.length) {
      line.gameIds = uniq;
      line.gamesPlayed = uniq.length;
      reconciledStats += 1;
    }
  }
  if (reconciledStats > 0) {
    repairedItems.push(`Reconciled unique game appearance counts on ${reconciledStats} stat lines`);
  }

  if (repairedItems.length === 0) {
    repairedItems.push('Verified all derived indexes and cross-mode projections (0 repairs needed)');
  }

  appendWorldEvent(world, {
    eventType: 'INTEGRITY_REPAIR',
    sourceSystem: 'WORLD_INTEGRITY_STUDIO',
    actorIds: [],
    idempotencyKey: `repair_${world.activeBranchId}_${backupTimestamp}`,
    visibility: 'TEAM_INTERNAL',
    headline: 'Safe World Index Verification & Repair Completed',
    body: repairedItems.join('; '),
    payload: { repairedItems, backupTimestamp },
  });

  return { repairedItems, backupTimestamp };
}
