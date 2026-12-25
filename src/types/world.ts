import { CareerState, GameBoxScore, LeagueType, Player, Position } from './basketball';
import { FranchiseState } from './franchise';
import { PathwayEcosystemState } from './pathways';
import { UniverseSaveSlot } from './universe';

// ============================================================================
// PART 11: UNIFIED BASKETBALL UNIVERSE — CANONICAL TYPES
// ============================================================================

export type WorldDataProvenance =
  | 'VERIFIED_REAL'
  | 'ESTIMATED_SIMULATION'
  | 'GENERATED_SIMULATION'
  | 'HISTORICAL_RECONSTRUCTED'
  | 'CUSTOM_USER_CREATED'
  | 'MOD_IMPORTED';

export type CanonicalEntityType =
  | 'PLAYER'
  | 'TEAM'
  | 'COACH'
  | 'EXECUTIVE'
  | 'SCOUT'
  | 'COMPETITION';

export interface EntitySourceKey {
  source: string;
  sourceId: string;
  sourceUrl?: string;
  retrievedAt?: string;
}

export interface CanonicalEntityIdentity {
  id: string;
  entityType: CanonicalEntityType;
  displayName: string;
  legalName?: string;
  normalizedName: string;
  aliases: string[];
  jerseyName?: string;
  dateOfBirth?: string;
  nationality?: string;
  position?: Position;
  provenance: WorldDataProvenance;
  sourceKeys: EntitySourceKey[];
  createdAt: string;
  updatedAt: string;
}

export interface UniverseEntityInstance {
  universeId: string;
  entityId: string;
  branchId: string;
  entityType: CanonicalEntityType;
  firstActiveDate: string;
  lastActiveDate?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'RETIRED' | 'ARCHIVED';
  overlayVersion: number;
  notes?: string;
}

export interface IdentityResolutionCandidate {
  incomingName: string;
  incomingSource: string;
  incomingSourceId?: string;
  matchedEntityId: string | null;
  matchedDisplayName?: string;
  confidence: number; // 0.0 to 1.0
  decision: 'AUTO_LINKED' | 'REVIEW_REQUIRED' | 'CREATE_NEW';
  reasons: string[];
}

export interface IdentityReviewItem {
  reviewId: string;
  createdAt: string;
  incomingEntityType: CanonicalEntityType;
  incomingName: string;
  incomingMetadata: Record<string, string | number | undefined>;
  candidateEntityId: string;
  candidateDisplayName: string;
  confidence: number;
  reasons: string[];
  status: 'PENDING' | 'LINKED' | 'KEPT_SEPARATE';
}

export interface DuplicateEntityFinding {
  findingId: string;
  entityType: CanonicalEntityType;
  entityIds: string[];
  displayNames: string[];
  reason: string;
  confidence: number;
  recommendedAction: 'REVIEW_MERGE' | 'KEEP_SEPARATE';
}

/* ========================= AFFILIATIONS & INJURIES ========================= */

export type AffiliationType =
  | 'HIGH_SCHOOL'
  | 'GRASSROOTS_CLUB'
  | 'PREP_ACADEMY'
  | 'COLLEGE'
  | 'PRIMARY_CLUB'
  | 'G_LEAGUE_AFFILIATE'
  | 'TWO_WAY_NBA'
  | 'NATIONAL_TEAM'
  | 'INTERNATIONAL_LOAN'
  | 'SUMMER_LEAGUE'
  | 'TRAINING_CAMP'
  | 'DRAFT_RIGHTS';

export type AffiliationStatus = 'ACTIVE' | 'INACTIVE' | 'ENDED' | 'SUSPENDED' | 'ASSIGNED';

export interface DatedAffiliation {
  affiliationId: string;
  playerId: string;
  teamId: string;
  teamName: string;
  competitionId: string;
  seasonId: string;
  affiliationType: AffiliationType;
  startDate: string;
  endDate?: string;
  status: AffiliationStatus;
  registrationStatus: 'REGISTERED' | 'PENDING' | 'INELIGIBLE' | 'RELEASED';
  roleLabel?: string;
  contractRef?: {
    contractType: string;
    annualSalaryUsd?: number;
    yearsRemaining?: number;
  };
  provenance: WorldDataProvenance;
  createdByTransactionId?: string;
  endedByTransactionId?: string;
}

export interface CanonicalInjuryRecord {
  injuryId: string;
  playerId: string;
  bodyArea: string;
  description: string;
  dateIncurred: string;
  competitionId: string;
  gameId?: string;
  estimatedRecoveryDate: string;
  returnToPlayDate?: string;
  severity: 'MINOR' | 'MODERATE' | 'SEVERE' | 'SEASON_ENDING';
  status: 'ACTIVE' | 'RECOVERING' | 'CLEARED';
  provenance: 'HISTORICAL_VERIFIED' | 'SIMULATION_GENERATED' | 'USER_OVERRIDE';
  reassessments: Array<{ date: string; note: string; status: 'ACTIVE' | 'RECOVERING' | 'CLEARED' }>;
}

export interface DerivedPlayerAvailability {
  playerId: string;
  competitionId: string;
  date: string;
  isAvailable: boolean;
  reasonCode:
    | 'AVAILABLE'
    | 'INJURED'
    | 'SUSPENDED'
    | 'NOT_REGISTERED'
    | 'CONTRACT_UNAVAILABLE'
    | 'REST_FATIGUE'
    | 'RETIRED';
  explanation: string;
  activeInjuryId?: string;
  expectedReturnDate?: string;
}

/* ========================= WORLD TRANSACTIONS ========================= */

export type WorldTransactionType =
  | 'HIGH_SCHOOL_TRANSFER'
  | 'AAU_CLUB_MOVE'
  | 'ACADEMY_TRANSFER'
  | 'COLLEGE_COMMITMENT'
  | 'COLLEGE_TRANSFER'
  | 'TRANSFER_PORTAL_ENTRY'
  | 'COLLEGE_WITHDRAWAL'
  | 'DRAFT_DECLARATION'
  | 'DRAFT_SELECTION'
  | 'UNDRAFTED_FREE_AGENT_SIGNING'
  | 'G_LEAGUE_SIGNING'
  | 'SUMMER_LEAGUE_INVITATION'
  | 'TRAINING_CAMP_INVITATION'
  | 'NBA_CONTRACT_SIGNING'
  | 'TWO_WAY_CONTRACT_SIGNING'
  | 'NBA_TO_G_LEAGUE_ASSIGNMENT'
  | 'G_LEAGUE_TO_NBA_CALL_UP'
  | 'INTERNATIONAL_CLUB_SIGNING'
  | 'INTERNATIONAL_LOAN'
  | 'CONTRACT_BUYOUT'
  | 'FREE_AGENT_SIGNING'
  | 'TRADE'
  | 'WAIVER'
  | 'RELEASE'
  | 'NATIONAL_TEAM_CALL_UP'
  | 'NATIONAL_TEAM_RELEASE'
  | 'COACH_HIRED'
  | 'COACH_FIRED'
  | 'RETIREMENT'
  | 'UNRETIREMENT';

export interface WorldTransactionRecord {
  transactionId: string;
  transactionType: WorldTransactionType;
  universeId: string;
  branchId: string;
  effectiveDate: string;
  createdAt: string;
  sourceMode: 'MYPLAYER' | 'FRANCHISE' | 'PATHWAYS' | 'UNIVERSE' | 'AI_SIM' | 'WORLD_KERNEL';
  actorRole: 'PLAYER' | 'GM' | 'HEAD_COACH' | 'COMMISSIONER' | 'AI';
  playerIds: string[];
  coachIds?: string[];
  fromTeamId?: string;
  toTeamId?: string;
  competitionId: string;
  seasonId: string;
  summary: string;
  details: Record<string, unknown>;
  status: 'COMMITTED' | 'ROLLED_BACK' | 'FAILED';
  validationErrors?: string[];
  eventId?: string;
}

export interface TradeParticipantLeg {
  teamId: string;
  outgoingPlayerIds: string[];
  outgoingDraftPickIds?: string[];
  incomingPlayerIds: string[];
  incomingDraftPickIds?: string[];
}

export interface AtomicTradeInput {
  effectiveDate: string;
  competitionId: string;
  seasonId: string;
  sourceMode: WorldTransactionRecord['sourceMode'];
  actorRole: WorldTransactionRecord['actorRole'];
  legs: TradeParticipantLeg[];
  skipSalaryCapCheck?: boolean;
  summary?: string;
}

/* ========================= WORLD EVENTS & LEDGER ========================= */

export type WorldEventType =
  | 'PLAYER_CREATED'
  | 'PLAYER_COMMITTED'
  | 'PLAYER_TRANSFERRED'
  | 'PLAYER_DECLARED_FOR_DRAFT'
  | 'PLAYER_DRAFTED'
  | 'PLAYER_WENT_UNDRAFTED'
  | 'PLAYER_SIGNED'
  | 'PLAYER_WAIVED'
  | 'PLAYER_ASSIGNED'
  | 'PLAYER_CALLED_UP'
  | 'PLAYER_INJURED'
  | 'PLAYER_RETURNED'
  | 'PLAYER_RETIRED'
  | 'TEAM_REBRANDED'
  | 'TEAM_RELOCATED'
  | 'COACH_HIRED'
  | 'COACH_FIRED'
  | 'GAME_SCHEDULED'
  | 'GAME_COMPLETED'
  | 'RECORD_BROKEN'
  | 'AWARD_WON'
  | 'CHAMPIONSHIP_WON'
  | 'DRAFT_COMPLETED'
  | 'CONTRACT_EXTENDED'
  | 'TRADE_COMPLETED'
  | 'LEAGUE_EXPANDED'
  | 'TRAINING_COMPLETED'
  | 'NATIONAL_TEAM_CALL_UP'
  | 'BRANCH_FORKED'
  | 'INTEGRITY_REPAIR';

export interface WorldEventEnvelope {
  eventId: string;
  eventType: WorldEventType;
  universeId: string;
  branchId: string;
  worldDate: string;
  effectiveDate: string;
  sourceSystem: string;
  actorIds: string[];
  relatedEntityIds: string[];
  competitionId?: string;
  seasonId?: string;
  payloadVersion: number;
  idempotencyKey: string;
  visibility: 'PUBLIC' | 'TEAM_INTERNAL' | 'PRIVATE_USER';
  provenance: WorldDataProvenance;
  simulationSeed?: string;
  transactionId?: string;
  headline: string;
  body: string;
  payload: Record<string, unknown>;
}

export interface WorldNewsProjection {
  id: string;
  eventId: string;
  date: string;
  competitionId?: string;
  category: 'TRANSACTION' | 'INJURY' | 'DRAFT' | 'AWARD' | 'GAME' | 'COACHING' | 'CAREER' | 'LEAGUE';
  headline: string;
  summary: string;
  entityIds: string[];
}

export interface RivalryMemoryRecord {
  rivalryId: string;
  entityAId: string;
  entityBId: string;
  entityAName: string;
  entityBName: string;
  rivalryType: 'TEAM_VS_TEAM' | 'PLAYER_VS_PLAYER';
  intensity: number; // 0-100
  meetingsCount: number;
  lastEventDate: string;
  triggerEventIds: string[];
  narrativeSummary: string;
}

/* ========================= GLOBAL CALENDAR & SIMULATION ========================= */

export type CalendarEventType =
  | 'GAME'
  | 'PRACTICE'
  | 'TRAINING'
  | 'RECOVERY'
  | 'TEAM_MEETING'
  | 'COACH_MEETING'
  | 'RECRUITING_VISIT'
  | 'RECRUITING_COMMITMENT'
  | 'TRANSFER_DECISION'
  | 'DRAFT_DECLARATION'
  | 'DRAFT_COMBINE'
  | 'DRAFT_EVENT'
  | 'FREE_AGENCY_OPENING'
  | 'CONTRACT_DEADLINE'
  | 'TRADE_DEADLINE'
  | 'ROSTER_CUT_DEADLINE'
  | 'INJURY_REASSESSMENT'
  | 'NATIONAL_TEAM_CALL_UP'
  | 'NATIONAL_TEAM_CAMP'
  | 'INTERNATIONAL_COMPETITION'
  | 'AWARDS_CEREMONY'
  | 'SEASON_PHASE_TRANSITION'
  | 'RETIREMENT_ANNOUNCEMENT'
  | 'HISTORICAL_MILESTONE';

export type SimulationFidelityTier =
  | 'LEVEL_A_FEATURED'
  | 'LEVEL_B_STANDARD'
  | 'LEVEL_C_BACKGROUND';

export interface WorldCalendarEvent {
  calendarEventId: string;
  eventType: CalendarEventType;
  date: string; // Canonical ISO YYYY-MM-DD (venue/competition date)
  timeZone: string; // e.g. 'America/Los_Angeles', 'America/New_York', 'Europe/Madrid'
  competitionId: string;
  seasonId: string;
  entityIds: string[];
  teamIds: string[];
  gameId?: string;
  title: string;
  status: 'SCHEDULED' | 'PROCESSED' | 'CANCELLED' | 'POSTPONED';
  idempotencyKey: string;
  fidelityTier?: SimulationFidelityTier;
}

export interface CalendarConflict {
  conflictId: string;
  severity: 'ERROR' | 'WARNING';
  date: string;
  entityId: string;
  eventIds: string[];
  reason: string;
  permittedByRule?: string;
}

export interface CompetitionSeasonStatus {
  competitionId: string;
  seasonId: string;
  seasonLabel: string;
  phase: 'PRESEASON' | 'REGULAR_SEASON' | 'CUP_WINDOW' | 'POSTSEASON' | 'DRAFT' | 'OFFSEASON';
  activeDate: string;
  gamesScheduled: number;
  gamesCompleted: number;
  defaultFidelity: SimulationFidelityTier;
  attached: boolean;
}

export interface WorldClockState {
  currentDate: string; // Canonical ISO YYYY-MM-DD
  seasonYear: number;
  seasonLabel: string;
  dayIndex: number;
  defaultTimeZone: string;
  competitions: Record<string, CompetitionSeasonStatus>;
}

export interface SimulatedGameRecord {
  gameId: string;
  date: string;
  competitionId: string;
  seasonId: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  winnerTeamId: string;
  fidelityTier: SimulationFidelityTier;
  deterministicSeed: string;
  simConfigVersion: string;
  playerAppearances: Array<{
    playerId: string;
    teamId: string;
    minutes: number;
    points: number;
    rebounds: number;
    assists: number;
    steals: number;
    blocks: number;
    turnovers: number;
    fgm: number;
    fga: number;
    tpm: number;
    tpa: number;
    ftm: number;
    fta: number;
  }>;
  boxScoreRef?: GameBoxScore;
}

export interface CompetitionScopedStatLine {
  playerId: string;
  competitionId: string;
  competitionName: string;
  seasonId: string;
  seasonLabel: string;
  teamId: string;
  teamName: string;
  phase: 'REGULAR_SEASON' | 'PLAYOFFS' | 'TOURNAMENT' | 'CUP' | 'NATIONAL_TEAM';
  gamesPlayed: number;
  minutes: number;
  points: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  gameIds: string[];
  simVersion: string;
  provenance: WorldDataProvenance;
}

/* ========================= UNIVERSE, BRANCHING & INBOX ========================= */

export type UniverseProfileType =
  | 'CONNECTED_UNIVERSE'
  | 'CAREER_FOCUSED'
  | 'FRANCHISE_UNIVERSE'
  | 'HISTORICAL_WHAT_IF'
  | 'CUSTOM_SANDBOX';

export type ModeConnectionStatus = 'CONNECTED' | 'ISOLATED' | 'READ_ONLY_SNAPSHOT';

export interface UserRoleAuthority {
  myPlayerId?: string;
  franchiseTeamId?: string;
  headCoachTeamId?: string;
  commissionerEnabled: boolean;
}

export interface WorldBranchRecord {
  branchId: string;
  name: string;
  parentBranchId: string | null;
  forkDate: string;
  forkEventId: string | null;
  pinnedSnapshotId: string;
  createdAt: string;
  description: string;
  isReadOnly?: boolean;
}

export interface WorldDataSnapshotManifest {
  snapshotId: string;
  version: string;
  createdAt: string;
  seasonLabel: string;
  simEngineVersion: string;
  competitionsIncluded: string[];
  sourceNote: string;
  immutable: boolean;
}

export interface WorldInboxItem {
  inboxId: string;
  eventId: string;
  date: string;
  category:
    | 'MYPLAYER'
    | 'RECRUITING'
    | 'TRANSFER'
    | 'DRAFT'
    | 'CONTRACT'
    | 'TRADE'
    | 'FRANCHISE'
    | 'COACHING'
    | 'INJURY'
    | 'NATIONAL_TEAM'
    | 'MILESTONE'
    | 'AWARD'
    | 'SCHEDULE'
    | 'SAVE_MIGRATION';
  title: string;
  body: string;
  deadlineDate?: string;
  affectsWholeWorld: boolean;
  read: boolean;
  resolved: boolean;
  resolutionNote?: string;
  availableActions: Array<{
    actionId: string;
    label: string;
    consequence: string;
  }>;
}

export interface WorldIntegrityCheckResult {
  checkId: string;
  category: 'ENTITY' | 'AFFILIATION' | 'CALENDAR' | 'STATISTICS' | 'SAVE_BRANCH';
  label: string;
  status: 'PASS' | 'WARNING' | 'FAIL';
  count: number;
  details: string[];
  repairable: boolean;
}

export interface WorldIntegrityReport {
  generatedAt: string;
  universeId: string;
  branchId: string;
  worldDate: string;
  overallStatus: 'HEALTHY' | 'WARNINGS' | 'ISSUES_FOUND';
  totalChecks: number;
  passedChecks: number;
  warningChecks: number;
  failedChecks: number;
  checks: WorldIntegrityCheckResult[];
  summaryCounts: {
    canonicalPlayers: number;
    canonicalTeams: number;
    canonicalCoaches: number;
    activeAffiliations: number;
    historicalAffiliations: number;
    activeInjuries: number;
    calendarEvents: number;
    simulatedGames: number;
    worldEvents: number;
    transactions: number;
    duplicateFindings: number;
    pendingReviews: number;
  };
}

export interface WorldMigrationRecord {
  migrationId: string;
  sourceType: 'CAREER' | 'FRANCHISE' | 'UNIVERSE' | 'PATHWAY';
  sourceSlotId: string;
  migratedAt: string;
  backupKey: string;
  status: 'COMPLETED' | 'ROLLED_BACK' | 'FAILED';
  entitiesLinked: number;
  entitiesCreated: number;
  conflictsDetected: number;
  notes: string;
}

export interface WorldSaveMetadata {
  universeId: string;
  name: string;
  profileType: UniverseProfileType;
  connectionStatus: ModeConnectionStatus;
  createdAt: string;
  lastSavedAt: string;
  schemaVersion: number;
  simEngineVersion: string;
  pinnedSnapshot: WorldDataSnapshotManifest;
  attachedModes: {
    careerSlotId?: number;
    franchiseSlotId?: number;
    universeSlotId?: string;
    pathwaySlotId?: string;
  };
  authority: UserRoleAuthority;
}

export interface CoachCanonicalRecord {
  coachId: string;
  name: string;
  currentTeamId: string | null;
  currentCompetitionId: string | null;
  careerWins: number;
  careerLosses: number;
  championships: number;
  history: Array<{
    teamId: string;
    teamName: string;
    competitionId: string;
    startDate: string;
    endDate?: string;
    role: string;
  }>;
  provenance: WorldDataProvenance;
}

export interface CourtLegacyWorldState {
  schemaVersion: number;
  metadata: WorldSaveMetadata;
  activeBranchId: string;
  branches: Record<string, WorldBranchRecord>;
  worldClock: WorldClockState;
  entities: Record<string, CanonicalEntityIdentity>;
  instances: Record<string, UniverseEntityInstance>;
  sourceKeyIndex: Record<string, string>; // `${source}:${sourceId}` -> canonical entityId
  identityReviewQueue: IdentityReviewItem[];
  affiliations: DatedAffiliation[];
  injuries: CanonicalInjuryRecord[];
  coaches: Record<string, CoachCanonicalRecord>;
  calendarEvents: WorldCalendarEvent[];
  simulatedGames: Record<string, SimulatedGameRecord>;
  competitionStats: Record<string, CompetitionScopedStatLine>; // `${playerId}__${competitionId}__${seasonId}__${teamId}__${phase}`
  eventLedger: WorldEventEnvelope[];
  appliedIdempotencyKeys: Record<string, string>; // idempotencyKey -> eventId
  transactions: WorldTransactionRecord[];
  inbox: WorldInboxItem[];
  rivalries: RivalryMemoryRecord[];
  migrations: WorldMigrationRecord[];
  /** Live mode projections attached to this universe branch */
  attachedCareer: CareerState | null;
  attachedFranchise: FranchiseState | null;
  attachedUniverse: UniverseSaveSlot | null;
  attachedPathway: PathwayEcosystemState | null;
  /** Drafted player IDs per draftYear in this branch (prevents cross-mode double-drafting) */
  draftedByYear: Record<number, Record<string, { teamId: string; pick: number; round: number }>>;
  /** Branch-isolated branding overrides (never mutates immutable source snapshots) */
  teamBrandOverrides: Record<string, { displayName?: string; city?: string; primaryColor?: string; secondaryColor?: string }>;
  /** Checkpoint cursor for safe resumable batch simulation */
  lastCommittedBatchDate?: string;
  failedEvents: Array<{ eventId: string; error: string; date: string }>;
}

/* ========================= GLOBAL READ MODELS ========================= */

export interface GlobalPlayerProfileView {
  identity: CanonicalEntityIdentity;
  instance: UniverseEntityInstance | null;
  currentAffiliations: DatedAffiliation[];
  historicalAffiliations: DatedAffiliation[];
  availabilityByCompetition: DerivedPlayerAvailability[];
  activeInjuries: CanonicalInjuryRecord[];
  injuryHistory: CanonicalInjuryRecord[];
  livePlayerSnapshot: Player | null;
  statsByCompetition: CompetitionScopedStatLine[];
  careerTotalsByCompetition: Array<{
    competitionId: string;
    competitionName: string;
    seasons: number;
    gamesPlayed: number;
    points: number;
    rebounds: number;
    assists: number;
    ppg: number;
    rpg: number;
    apg: number;
  }>;
  transactions: WorldTransactionRecord[];
  timelineEvents: WorldEventEnvelope[];
  documentaryChapters: Array<{
    chapterId: string;
    title: string;
    date: string;
    summary: string;
    eventId: string;
  }>;
  rivalries: RivalryMemoryRecord[];
}

export interface GlobalTeamProfileView {
  identity: CanonicalEntityIdentity;
  brandOverride?: { displayName?: string; city?: string; primaryColor?: string; secondaryColor?: string };
  activeRosterAffiliations: DatedAffiliation[];
  historicalAffiliations: DatedAffiliation[];
  activeCoach: CoachCanonicalRecord | null;
  recentGames: SimulatedGameRecord[];
  transactions: WorldTransactionRecord[];
  timelineEvents: WorldEventEnvelope[];
  rivalries: RivalryMemoryRecord[];
}

export interface UnifiedWorldSearchResult {
  id: string;
  kind: 'PLAYER' | 'TEAM' | 'COACH' | 'COMPETITION' | 'TRANSACTION' | 'EVENT';
  title: string;
  subtitle: string;
  competitionId?: string;
  provenance?: WorldDataProvenance;
  league?: LeagueType;
}
