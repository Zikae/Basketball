import {
  AttributeKey,
  CoachingStyle,
  CompetitionRulesetId,
  GameBoxScore,
  Position,
  TeamRecord,
} from './basketball';
import { DataProvenanceClass, UniversePlayer } from './universe';

// ============================================================================
// PART 6: COMPLETE PLAYER PATHWAYS & DEVELOPMENT ECOSYSTEM TYPES
// ============================================================================

export type PathwayLevel =
  | 'LOCAL_YOUTH'
  | 'HS_FRESHMAN_JV'
  | 'HS_VARSITY'
  | 'GRASSROOTS_CLUB'
  | 'PREP_SCHOOL'
  | 'POSTGRAD_PREP'
  | 'INTL_ACADEMY'
  | 'JUCO'
  | 'NCAA_D3'
  | 'NAIA'
  | 'NCAA_D2'
  | 'NCAA_D1'
  | 'NCAA_W_D1'
  | 'INTL_RESERVE'
  | 'INTL_DOMESTIC_PRO'
  | 'INTL_CONTINENTAL_PRO'
  | 'NBA_SUMMER_LEAGUE'
  | 'NBA_TRAINING_CAMP'
  | 'G_LEAGUE'
  | 'NBA'
  | 'WNBA'
  | 'NATIONAL_TEAM'
  | 'RETIRED';

export type PathwayNodeState =
  | 'completed'
  | 'current'
  | 'available'
  | 'locked'
  | 'expired'
  | 'rejected'
  | 'milestone';

export type ContractStatusType =
  | 'Amateur'
  | 'Scholarship'
  | 'WalkOn'
  | 'DraftRightsHeld'
  | 'UnsignedDraftPick'
  | 'TrainingCamp'
  | 'Exhibit10'
  | 'TwoWay'
  | 'TenDay'
  | 'GLeague'
  | 'StandardNBA'
  | 'WNBAStandard'
  | 'WNBATrainingCamp'
  | 'OverseasPro'
  | 'YouthAcademy'
  | 'Waived'
  | 'FreeAgent'
  | 'Retired';

export type GLeagueSimRole =
  | 'NBA Prospect on Assignment'
  | 'Two-Way Player'
  | 'Returning Professional'
  | 'Rookie Prospect'
  | 'Veteran Mentor'
  | 'International Prospect'
  | 'Showcase / Tryout Player'
  | 'Developmental Specialist';

export type PlayerRoleTag =
  | 'Primary Creator'
  | 'Secondary Creator'
  | 'Lead Guard'
  | 'Combo Guard'
  | 'Movement Shooter'
  | 'Spot-Up Shooter'
  | 'Slashing Wing'
  | '3-and-D Wing'
  | 'Point Forward'
  | 'Stretch Big'
  | 'Roll Big'
  | 'Post Scorer'
  | 'Rim Protector'
  | 'Switch Defender'
  | 'Rebounding Specialist'
  | 'Connector'
  | 'Sixth-Player Scorer'
  | 'Defensive Specialist';

export type TrainingFocusTemplateId =
  | 'GUARD_CREATOR'
  | 'GUARD_3D'
  | 'WING_SCORER'
  | 'WING_3D'
  | 'BIG_INTERIOR'
  | 'BIG_MODERN_STRETCH'
  | 'IQ_PLAYMAKING'
  | 'ATHLETIC_CONDITIONING';

export type DevelopmentProfileArchetype =
  | 'HIGH_FLOOR_LIMITED_CEILING'
  | 'LOW_FLOOR_HIGH_CEILING'
  | 'HIGH_FLOOR_HIGH_CEILING'
  | 'RAW_ATHLETE'
  | 'POLISHED_TECHNICIAN'
  | 'LATE_DEVELOPER'
  | 'READY_NOW_ROLE'
  | 'SPECIALIST'
  | 'VERSATILE_MULTI_POSITION';

export type PlayerGoalType =
  | 'EARN_STARTING_ROLE'
  | 'IMPROVE_SKILL'
  | 'RECRUITED_STRONGER_PROGRAM'
  | 'PLAY_CLOSER_TO_HOME'
  | 'PURSUE_PRO_OPPORTUNITY'
  | 'WIN_CHAMPIONSHIP'
  | 'EARN_LARGER_CONTRACT'
  | 'REBOUND_SEASON'
  | 'TEAM_LEADER'
  | 'BETTER_ROLE_FIT'
  | 'STAY_SUCCESSFUL_ORG';

export type OrganizationPhilosophy =
  | 'RECRUIT_HIGH_UPSIDE'
  | 'PREFER_EXPERIENCE'
  | 'DEVELOP_LOCAL'
  | 'SIGN_INTERNATIONAL'
  | 'PRIORITIZE_DEFENSE'
  | 'PRIORITIZE_SHOOTING'
  | 'DEVELOP_YOUTH'
  | 'WIN_NOW'
  | 'REBUILD_PROSPECTS'
  | 'ACADEMY_PIPELINE'
  | 'RESERVE_PROMOTION';

export type ScoutingRegionId =
  | 'US_NORTHEAST'
  | 'US_SOUTH'
  | 'US_MIDWEST'
  | 'US_WEST'
  | 'CANADA'
  | 'LATIN_AMERICA'
  | 'EUROPE_WEST'
  | 'EUROPE_EAST'
  | 'AFRICA'
  | 'ASIA'
  | 'OCEANIA';

export type PathwayModeId =
  | 'ROAD_TO_THE_LEAGUE'
  | 'THE_LONG_ROUTE'
  | 'UNDRAFTED'
  | 'INTERNATIONAL_PROSPECT'
  | 'PLAYER_DEV_CHALLENGE'
  | 'SCOUTING_DIRECTOR'
  | 'ACADEMY_BUILDER';

export type PathwayDifficultyMode = 'Sandbox' | 'Standard' | 'Challenge' | 'Custom';

export interface PlayerAffiliation {
  id: string;
  playerId: string;
  organizationId: string;
  organizationName: string;
  level: PathwayLevel;
  competitionId: string;
  competitionName: string;
  rulesetId: CompetitionRulesetId;
  startDate: string; // YYYY-MM-DD
  endDate: string | null; // null = active
  isSecondaryConcurrent?: boolean; // e.g., summer grassroots club alongside HS or Summer League
  jerseyNumber: number;
  role: PlayerRoleTag;
  contractStatus: ContractStatusType;
  gLeagueRole?: GLeagueSimRole;
  parentNbaTeamId?: string | null;
  status: 'Active' | 'Completed' | 'Transferred' | 'Waived' | 'Recalled' | 'Loaned';
}

export interface PlayerEligibilityRecord {
  playerId: string;
  age: number;
  gender: 'M' | 'W';
  hsYearsUsed: number;
  prepPostgradUsed: boolean;
  jucoYearsUsed: number;
  collegeYearsUsed: number;
  redshirtUsed: boolean;
  academicStanding: 'Eligible' | 'TransferWindowOpen' | 'Graduated' | 'ProDeclared';
  nbaDraftEligible: boolean;
  wnbaDraftEligible: boolean;
  twoWayDaysOrGamesUsed: number; // Max 50 NBA active games in simplified ruleset
  twoWayMaxGames: number;
  serviceYearsPro: number;
  eligibilityNotes: string[];
}

export interface CompetitionSeasonStatLine {
  id: string;
  playerId: string;
  seasonLabel: string;
  competitionId: string;
  competitionName: string;
  organizationId: string;
  organizationName: string;
  level: PathwayLevel;
  rulesetId: CompetitionRulesetId;
  gamesPlayed: number;
  gamesStarted: number;
  minutesPerGame: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  tov: number;
  fgPct: number;
  threePct: number;
  ftPct: number;
  totalPoints: number;
  totalRebounds: number;
  totalAssists: number;
  isVerifiedReal: boolean;
}

export interface PathwayNode {
  id: string;
  label: string;
  organizationId: string;
  organizationName: string;
  level: PathwayLevel;
  competitionName: string;
  dateRange: string;
  state: PathwayNodeState;
  role?: PlayerRoleTag;
  contractStatus?: ContractStatusType;
  statSummary?: string;
  reason?: string; // Explains locked/ineligible/rejected/milestone status
  offerId?: string;
}

export interface PathwayEdge {
  fromNodeId: string;
  toNodeId: string;
  label: string;
  isActivePath: boolean;
}

export interface PlayerTendencyProfile {
  rimAttackFreq: number; // 0..100
  midRangeFreq: number;
  threePointRate: number;
  catchAndShootFreq: number;
  pullUpFreq: number;
  transitionFreq: number;
  isolationFreq: number;
  pnrBallHandlerFreq: number;
  pnrScreenerFreq: number;
  postUpFreq: number;
  cutFreq: number;
  offReboundPursuit: number;
  passingRisk: number;
  defensiveGamble: number;
  switchWillingness: number;
  helpDefenseAggression: number;
  contestVsCharge: number;
  sampleGames: number;
  confidencePct: number;
}

export interface IndividualDevelopmentPlan {
  primaryFocus: TrainingFocusTemplateId;
  secondaryFocus: TrainingFocusTemplateId;
  strengths: string[];
  developmentNeeds: string[];
  shortTermObjective: string;
  longTermObjective: string;
  progressPct: number;
  staffAssessment: string;
  nextReviewDate: string;
}

export interface SkillHistoryPoint {
  date: string;
  seasonLabel: string;
  overall: number;
  shooting: number;
  playmaking: number;
  defense: number;
  athleticism: number;
  iq: number;
  note: string;
}

export interface DevelopmentReport {
  id: string;
  date: string;
  seasonLabel: string;
  improvedAreas: string[];
  plateauOrRegressed: string[];
  roleEffectiveness: 'Exceeding' | 'On Track' | 'Needs Adjustment' | 'Stagnating';
  practiceGrade: 'A' | 'B' | 'C' | 'D';
  outlook: string;
}

export interface PlayerDevelopmentProfile {
  playerId: string;
  archetype: DevelopmentProfileArchetype;
  /** Internal hidden estimate — NEVER displayed to user as guaranteed fact */
  hiddenCeilingEstimate: number;
  /** Internal volatility 0..1 */
  developmentVolatility: number;
  lateBloomerFactor: number; // 0..1
  primaryRole: PlayerRoleTag;
  secondaryRole: PlayerRoleTag;
  listedPosition: Position;
  defensiveMatchupRole: string;
  signaturePackages: string[];
  tendencies: PlayerTendencyProfile;
  plan: IndividualDevelopmentPlan;
  skillHistory: SkillHistoryPoint[];
  reports: DevelopmentReport[];
  roleFitScore: number; // 0..100
  unlimitedSandboxUpgrades: boolean;
}

export interface ScoutProfile {
  id: string;
  name: string;
  organization: string;
  regionSpecialty: ScoutingRegionId;
  secondaryRegion: ScoutingRegionId;
  experienceYears: number;
  evaluationSkill: number; // 40..99
  statAnalysisSkill: number;
  eyeTestSkill: number;
  potentialProjectionSkill: number;
  networkReach: number;
  reliability: number;
  biasStyle: 'Defensive Instincts' | 'Shooting Upside' | 'Physical Tools' | 'High-IQ Connectors' | 'Balanced';
}

export interface ScoutingReport {
  id: string;
  playerId: string;
  playerName: string;
  scoutId: string;
  scoutName: string;
  scoutBias: ScoutProfile['biasStyle'];
  organizationName: string;
  date: string;
  competitionContext: string;
  sampleGamesObserved: number;
  confidencePct: number; // 25..96
  abilityRange: [number, number]; // Uncertainty band, never falsely exact
  potentialRange: [number, number];
  projectedRole: PlayerRoleTag;
  positionalFit: string;
  strengths: string[];
  weaknesses: string[];
  notes: string;
  isHiddenGemFlag: boolean;
}

export interface ScoutAssignment {
  id: string;
  scoutId: string;
  scoutName: string;
  targetType: 'PLAYER' | 'REGION' | 'COMPETITION' | 'JUCO' | 'G_LEAGUE' | 'ACADEMY';
  targetId: string;
  targetLabel: string;
  region: ScoutingRegionId;
  assignedDate: string;
  status: 'Active' | 'Completed';
  observationsCompleted: number;
}

export type OpportunityCategory =
  | 'CLUB_INVITE'
  | 'SHOWCASE_INVITE'
  | 'PREP_TRANSFER'
  | 'JUCO_OFFER'
  | 'COLLEGE_OFFER'
  | 'TRANSFER_PORTAL'
  | 'G_LEAGUE_OFFER'
  | 'SUMMER_LEAGUE_INVITE'
  | 'TRAINING_CAMP_INVITE'
  | 'TWO_WAY_CONTRACT'
  | 'TEN_DAY_CONTRACT'
  | 'NBA_STANDARD_CONTRACT'
  | 'WNBA_CONTRACT'
  | 'OVERSEAS_CONTRACT'
  | 'ACADEMY_PROMOTION'
  | 'NATIONAL_TEAM_CALLUP';

export type OfferStatus =
  | 'New'
  | 'Viewed'
  | 'Interested'
  | 'Negotiating'
  | 'Accepted'
  | 'Rejected'
  | 'Expired'
  | 'Withdrawn'
  | 'Ineligible';

export interface OpportunityOffer {
  id: string;
  playerId: string;
  category: OpportunityCategory;
  organizationId: string;
  organizationName: string;
  level: PathwayLevel;
  competitionId: string;
  competitionName: string;
  rulesetId: CompetitionRulesetId;
  contractStatus: ContractStatusType;
  issuedDate: string;
  expiresDate: string;
  status: OfferStatus;
  expectedRole: PlayerRoleTag;
  projectedMinutes: number;
  compensationLabel: string; // e.g. "Full Scholarship", "No Athletic Aid (D3)", "$578K Two-Way", "€420K/yr Est."
  lengthLabel: string;
  coachingQuality: number;
  developmentQuality: number;
  competitionQuality: number;
  rosterCompetitionRisk: 'Low' | 'Moderate' | 'High';
  promotionProbabilityPct: number;
  locationLabel: string;
  advantages: string[];
  risks: string[];
  eligibilityConsequence: string;
  requiredMinAge?: number;
  ineligibleReason?: string;
}

export interface CareerTimelineEvent {
  id: string;
  date: string;
  seasonLabel: string;
  playerId: string;
  type:
    | 'ORIGIN'
    | 'CLUB'
    | 'SHOWCASE'
    | 'TRANSFER'
    | 'OFFER_ACCEPTED'
    | 'OFFER_REJECTED'
    | 'DRAFT'
    | 'CONTRACT'
    | 'ASSIGNMENT'
    | 'RECALL'
    | 'WAIVED'
    | 'PROMOTION'
    | 'DEVELOPMENT'
    | 'AWARD'
    | 'RETIREMENT';
  title: string;
  detail: string;
  organizationName: string;
  level: PathwayLevel;
}

export interface PathwayMilestone {
  id: string;
  title: string;
  category: 'Grassroots' | 'Scholastic' | 'College' | 'Pro Bridge' | 'International' | 'Legacy';
  achieved: boolean;
  achievedDate?: string;
  description: string;
}

export interface PathwayHonorRecord {
  id: string;
  seasonLabel: string;
  awardTitle: string;
  playerId: string;
  playerName: string;
  organizationName: string;
  level: PathwayLevel;
  summary: string;
  isGameCreatedAward: true; // Always explicitly distinguished from official league awards
}

// ============================================================================
// GRASSROOTS, SHOWCASES, EXPANDED COLLEGE, G LEAGUE & ACADEMIES
// ============================================================================

export interface GrassrootsClub {
  id: string;
  name: string;
  circuit: 'Nike EYBL' | 'Adidas 3SSB' | 'Under Armour Association' | 'Girls EYBL' | 'Regional Travel Circuit';
  gender: 'M' | 'W';
  ageGroup: '15U' | '16U' | '17U';
  city: string;
  stateOrRegion: string;
  primaryColor: string;
  secondaryColor: string;
  directorOrCoach: string;
  competitiveLevel: number; // 60..98
  coachingQuality: number;
  devReputation: number;
  recruitingVisibility: number;
  provenanceClass: DataProvenanceClass;
  logoIsPlaceholder: boolean;
  record: TeamRecord;
  rosterIds: string[];
}

export interface ShowcaseEventDef {
  id: string;
  name: string;
  category:
    | 'Regional Showcase'
    | 'National Showcase'
    | 'Position Camp'
    | 'Elite Invitation Camp'
    | 'JUCO Showcase'
    | 'G League Open Tryout'
    | 'Draft Combine'
    | 'Pro Team Workout';
  gender: 'M' | 'W';
  monthLabel: string;
  minVisibility: number;
  allowedLevels: PathwayLevel[];
  location: string;
  provenanceClass: DataProvenanceClass;
  description: string;
}

export interface ShowcaseEventReport {
  id: string;
  eventId: string;
  eventName: string;
  playerId: string;
  playerName: string;
  date: string;
  // Separate athletic testing vs actual game scrimmage!
  athleticTesting: {
    laneAgilitySec: number;
    maxVerticalIn: number;
    threeQuarterSprintSec: number;
    shootingDrillPct: number;
  };
  scrimmageStats: {
    points: number;
    rebounds: number;
    assists: number;
    steals: number;
    blocks: number;
    fgPct: number;
    decisionMakingGrade: 'A' | 'B' | 'C' | 'D';
    defensiveMovementGrade: 'A' | 'B' | 'C' | 'D';
    coachabilityNote: string;
  };
  bestSkills: string[];
  weaknessesExposed: string[];
  peerPercentile: number;
  scoutInterestDelta: number;
  summary: string;
}

export interface ExpandedCollegeProgram {
  id: string;
  name: string;
  shortName: string;
  abbr: string;
  governingBody: 'PREP_NATIONAL' | 'NJCAA' | 'CCCAA' | 'NCAA_D2' | 'NCAA_D3' | 'NAIA' | 'INTL_ACADEMY';
  level: PathwayLevel;
  gender: 'M' | 'W';
  conference: string;
  city: string;
  stateOrCountry: string;
  arena: string;
  primaryColor: string;
  secondaryColor: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  philosophy: OrganizationPhilosophy;
  offersPostgrad?: boolean;
  athleticScholarshipsAllowed: boolean; // FALSE for NCAA D3!
  scholarshipLimitNote: string;
  facilitiesRating: number;
  coachingRating: number;
  travelBudgetTier: 'Local' | 'Regional' | 'National' | 'Continental';
  mediaExposure: number; // 20..95
  pace: number;
  teamOverall: number;
  linkedSeniorClubId?: string | null;
  linkedSeniorClubName?: string | null;
  postseasonFormat: string;
  provenanceClass: DataProvenanceClass;
  sourceNote: string;
  retrievedAt: string;
  record: TeamRecord;
  rosterIds: string[];
}

export interface GLeagueTeam {
  id: string;
  name: string;
  abbr: string;
  city: string;
  arena: string;
  conference: 'Eastern' | 'Western';
  nbaAffiliateId: string | null; // null only for Mexico City Capitanes
  nbaAffiliateName: string;
  primaryColor: string;
  secondaryColor: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  philosophy: OrganizationPhilosophy;
  pace: number;
  teamOverall: number;
  provenanceClass: DataProvenanceClass;
  sourceNote: string;
  record: TeamRecord;
  rosterIds: string[];
  assignedNbaPlayerIds: string[];
  twoWayPlayerIds: string[];
}

export interface GLeagueAssignmentRecord {
  id: string;
  playerId: string;
  playerName: string;
  nbaTeamId: string;
  nbaTeamName: string;
  gLeagueTeamId: string;
  gLeagueTeamName: string;
  action: 'ASSIGNED_TO_AFFILIATE' | 'RECALLED_TO_NBA' | 'TWO_WAY_ACTIVATED' | 'CALL_UP_SIGNED';
  date: string;
  reason: string;
}

export interface SummerLeagueResult {
  seasonLabel: string;
  championTeamName: string;
  mvpPlayerName: string;
  userStats?: {
    games: number;
    ppg: number;
    rpg: number;
    apg: number;
    fgPct: number;
    evaluation: string;
  };
  standings: { teamName: string; wins: number; losses: number; pointDiff: number }[];
  boxScores: GameBoxScore[];
}

export interface TrainingCampOutcome {
  date: string;
  teamName: string;
  decision: 'MADE_ACTIVE_ROSTER' | 'OFFERED_TWO_WAY' | 'WAIVED_G_LEAGUE_RIGHTS' | 'CUT_FREE_AGENT';
  contractStatusAfter: ContractStatusType;
  rotationProjection: string;
  coachingFeedback: string;
  rosterFactors: string[];
  orgStillInterested: boolean;
  nextBranchOptions: string[];
}

export interface CareerOriginPreset {
  id: string;
  title: string;
  shortSubtitle: string;
  genderDefault: 'M' | 'W';
  startingAge: number;
  startingLevel: PathwayLevel;
  startingOverall: number;
  visibilityScore: number; // 10..98
  contractStatus: ContractStatusType;
  archetype: DevelopmentProfileArchetype;
  modeTag: PathwayModeId;
  description: string;
  startingOrgId: string;
  startingClubId?: string;
}

export interface AIProspectLifecycle {
  playerId: string;
  playerName: string;
  gender: 'M' | 'W';
  age: number;
  position: Position;
  region: ScoutingRegionId;
  currentOrgId: string;
  currentOrgName: string;
  currentLevel: PathwayLevel;
  contractStatus: ContractStatusType;
  overall: number;
  startingOverall: number;
  goal: PlayerGoalType;
  arcTag:
    | 'Blue-Chip Star'
    | 'Stagnating Prospect'
    | 'Late Bloomer'
    | 'JUCO / Lower-Div Sleeper'
    | 'Undrafted Grinder'
    | 'G League Veteran'
    | 'International Risers'
    | 'Overseas Veteran'
    | 'Retired Staff';
  visibilityScore: number; // < 45 qualifies as Unknown/Hidden Prospect
  discoveredByUser: boolean;
  careerMoves: string[];
  postPlayingRole?: 'Assistant Coach' | 'Pro Scout' | 'Player Development Coach' | 'Front Office Analyst' | 'Broadcast Analyst' | null;
  retired: boolean;
}

export interface DataCoverageEntry {
  id: string;
  organizationOrCompetition: string;
  seasonLabel: string;
  datasetType: string;
  expectedRecordsLabel: string;
  verifiedRecords: number;
  estimatedOrSimRecords: number;
  coverageStatus: 'Verified Complete' | 'Verified Partial' | 'Estimated' | 'Historical Archive';
  retrievedAt: string;
  sourceNote: string;
  knownGaps: string;
}

export interface CalendarConflictCheck {
  hasConflict: boolean;
  code?:
    | 'INCOMPATIBLE_AFFILIATION'
    | 'EXPIRED_OFFER'
    | 'INELIGIBLE_COMPETITION'
    | 'DUPLICATE_PLAYER_ID'
    | 'CLUB_WINDOW_OVERLAP';
  message: string;
}

export interface DataImportPreview {
  valid: boolean;
  sourceLabel: string;
  newPlayers: number;
  matchedExistingPlayers: number;
  potentialDuplicates: string[];
  warnings: string[];
  errors: string[];
}

export interface PathwayEcosystemState {
  saveVersion: 5;
  slotId: string;
  name: string;
  mode: PathwayModeId;
  difficultyMode: PathwayDifficultyMode;
  gender: 'M' | 'W';
  originPresetId: string;
  currentDate: string; // YYYY-MM-DD
  seasonLabel: string;
  seasonIndex: number;
  userPlayerId: string;
  players: Record<string, UniversePlayer>;
  affiliations: Record<string, PlayerAffiliation[]>; // keyed by permanent playerId
  eligibility: Record<string, PlayerEligibilityRecord>;
  seasonStats: Record<string, CompetitionSeasonStatLine[]>; // keyed by permanent playerId (strictly separate per competition)
  development: Record<string, PlayerDevelopmentProfile>;
  scouts: ScoutProfile[];
  scoutAssignments: ScoutAssignment[];
  scoutingReports: ScoutingReport[];
  watchlistPlayerIds: string[]; // permanent playerIds — survives transfers!
  offers: OpportunityOffer[];
  timeline: CareerTimelineEvent[];
  milestones: PathwayMilestone[];
  pathwayHonors: PathwayHonorRecord[];
  grassrootsClubs: Record<string, GrassrootsClub>;
  collegePrograms: Record<string, ExpandedCollegeProgram>;
  gLeagueTeams: Record<string, GLeagueTeam>;
  gLeagueAssignments: GLeagueAssignmentRecord[];
  showcaseReports: ShowcaseEventReport[];
  lastSummerLeague: SummerLeagueResult | null;
  lastTrainingCamp: TrainingCampOutcome | null;
  aiLifecycles: Record<string, AIProspectLifecycle>;
  dataCoverageRegistry: DataCoverageEntry[];
  recentBoxes: GameBoxScore[];
  lastSavedAt: string;
}
