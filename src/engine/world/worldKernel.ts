import { CareerState } from '../../types/basketball';
import { FranchiseState } from '../../types/franchise';
import { PathwayEcosystemState } from '../../types/pathways';
import { UniverseSaveSlot } from '../../types/universe';
import {
  AtomicTradeInput,
  CanonicalInjuryRecord,
  CourtLegacyWorldState,
  DerivedPlayerAvailability,
  GlobalPlayerProfileView,
  GlobalTeamProfileView,
  UnifiedWorldSearchResult,
  WorldIntegrityReport,
} from '../../types/world';
import {
  scheduleCalendarEvent,
  ScheduleCalendarEventInput,
  validateCalendarConflictsForDate,
} from '../calendar/globalCalendar';
import {
  derivePlayerAvailability,
  openDatedAffiliation,
  recordCanonicalInjury,
} from '../identity/affiliationService';
import {
  registerCoachEntity,
  registerPlayerEntity,
  registerTeamEntity,
} from '../identity/entityRegistry';
import {
  detectDuplicateEntities,
  IncomingEntityDescriptor,
  resolveIdentityReviewItem,
  resolveIncomingEntity,
} from '../identity/identityResolution';
import {
  attachCareerToWorld,
  attachFranchiseToWorld,
  attachLivingUniverseToWorld,
  attachPathwayToWorld,
  recordUnifiedTrainingEvent,
  synchronizeCareerAndFranchiseRosters,
} from '../integration/modeWorldAdapters';
import {
  detectSaveAttachmentConflicts,
  exportUnifiedWorldJson,
  migrateLegacySaveToWorld,
  parseImportedUnifiedWorldJson,
} from '../integration/legacySaveMigration';
import {
  applyBranchTeamRebrand,
  compareWorldBranches,
  createUnifiedWorld,
  CreateUniverseOptions,
  forkWorldBranch,
} from './worldBranchService';
import {
  appendWorldEvent,
  AppendWorldEventInput,
  buildCareerDocumentaryChapters,
  buildWorldNewsFeed,
  subscribeWorldEvents,
} from './worldEventLedger';
import { runSafeWorldRepair, runWorldIntegrityAudit } from './worldIntegrityValidator';
import {
  getCrossModeIntegrationMatrix,
  queryGlobalPlayerProfile,
  queryGlobalTeamProfile,
  searchUnifiedWorld,
} from './worldQueryService';
import {
  advanceWorldDay,
  advanceWorldDaysWithCheckpoints,
  simulateScheduledWorldGame,
} from './worldSimulationCoordinator';
import {
  commitAtomicTrade,
  commitWorldTransaction,
  CommitTransactionInput,
} from './worldTransactionService';

/**
 * CourtLegacyWorldKernel — Thin, explicit, testable orchestrator facade
 * coordinating all 16 required Part 11 World Kernel responsibilities without duplicating mode engines.
 */
export const WorldKernel = {
  // 1. Universe creation & branching
  createUniverse: (options: CreateUniverseOptions): CourtLegacyWorldState =>
    createUnifiedWorld(options),
  forkBranch: forkWorldBranch,
  compareBranches: compareWorldBranches,
  applyBranchTeamRebrand,

  // 2. Canonical Identity & Resolution
  registerPlayer: registerPlayerEntity,
  registerTeam: registerTeamEntity,
  registerCoach: registerCoachEntity,
  resolveIncomingEntity,
  resolveIdentityReviewItem,
  detectDuplicateEntities,

  // 3. Affiliations & Global Injuries
  openAffiliation: openDatedAffiliation,
  recordInjury: (
    world: CourtLegacyWorldState,
    params: Parameters<typeof recordCanonicalInjury>[1],
  ): CanonicalInjuryRecord => {
    const inj = recordCanonicalInjury(world, params);
    const playerName = world.entities[params.playerId]?.displayName ?? params.playerId;
    appendWorldEvent(world, {
      eventType: 'PLAYER_INJURED',
      effectiveDate: params.dateIncurred,
      sourceSystem: 'INJURY_ENGINE',
      actorIds: [params.playerId],
      competitionId: params.competitionId,
      idempotencyKey: `inj_ev_${inj.injuryId}`,
      headline: `${playerName} sidelined with ${params.description}`,
      body: `${playerName} suffered a ${params.severity.toLowerCase()} ${params.bodyArea} injury (${params.description}). Est. return: ${inj.estimatedRecoveryDate}.`,
      inboxCategory: 'INJURY',
    });
    return inj;
  },
  deriveAvailability: (
    world: CourtLegacyWorldState,
    playerId: string,
    competitionId: string,
    date?: string,
  ): DerivedPlayerAvailability => derivePlayerAvailability(world, playerId, competitionId, date),

  // 4. Transactions (Single-Entity & Atomic Trades)
  commitTransaction: (world: CourtLegacyWorldState, input: CommitTransactionInput) =>
    commitWorldTransaction(world, input),
  commitTrade: (world: CourtLegacyWorldState, trade: AtomicTradeInput) =>
    commitAtomicTrade(world, trade),

  // 5. Event Ledger, Bus, News & Documentary
  appendEvent: (world: CourtLegacyWorldState, input: AppendWorldEventInput) =>
    appendWorldEvent(world, input),
  subscribeEvents: subscribeWorldEvents,
  getNewsFeed: buildWorldNewsFeed,
  getDocumentaryChapters: buildCareerDocumentaryChapters,

  // 6. Global Calendar & 3-Tier Simulation Coordinator
  scheduleEvent: (world: CourtLegacyWorldState, input: ScheduleCalendarEventInput) =>
    scheduleCalendarEvent(world, input),
  validateCalendar: validateCalendarConflictsForDate,
  simulateGame: simulateScheduledWorldGame,
  advanceDay: advanceWorldDay,
  advanceDays: advanceWorldDaysWithCheckpoints,

  // 7. Cross-Mode Adapters & Synchronization
  attachCareer: (world: CourtLegacyWorldState, career: CareerState) =>
    attachCareerToWorld(world, career),
  attachFranchise: (world: CourtLegacyWorldState, franchise: FranchiseState) =>
    attachFranchiseToWorld(world, franchise),
  attachPathway: (world: CourtLegacyWorldState, pathway: PathwayEcosystemState) =>
    attachPathwayToWorld(world, pathway),
  attachLivingUniverse: (world: CourtLegacyWorldState, slot: UniverseSaveSlot) =>
    attachLivingUniverseToWorld(world, slot),
  syncCareerAndFranchise: synchronizeCareerAndFranchiseRosters,
  recordTraining: recordUnifiedTrainingEvent,

  // 8. Global Read Models & Search
  queryPlayer: (world: CourtLegacyWorldState, playerId: string): GlobalPlayerProfileView | null =>
    queryGlobalPlayerProfile(world, playerId),
  queryTeam: (world: CourtLegacyWorldState, teamId: string): GlobalTeamProfileView | null =>
    queryGlobalTeamProfile(world, teamId),
  search: (world: CourtLegacyWorldState, query: string, limit?: number): UnifiedWorldSearchResult[] =>
    searchUnifiedWorld(world, query, limit),
  getIntegrationMatrix: getCrossModeIntegrationMatrix,

  // 9. Integrity Validation & Safe Repairs
  validateIntegrity: (world: CourtLegacyWorldState): WorldIntegrityReport =>
    runWorldIntegrityAudit(world),
  runSafeRepair: runSafeWorldRepair,

  // 10. Non-Destructive Legacy Save Migration & Export/Import
  detectAttachmentConflicts: detectSaveAttachmentConflicts,
  migrateLegacySave: migrateLegacySaveToWorld,
  exportWorldJson: exportUnifiedWorldJson,
  parseImportedWorldJson: parseImportedUnifiedWorldJson,
};

export type { IncomingEntityDescriptor };
