import {
  CollegeConference,
  CollegeTeam,
  CompetitionRulesetId,
  DataStatus,
  DefensiveScheme,
  GameBoxScore,
  HighSchoolTeam,
  InternationalClub,
  InternationalCountry,
  InternationalLeague,
  InternationalPlayoffState,
  LeagueType,
  MarchMadnessState,
  NBAPlayoffsState,
  NBATeam,
  NewsItem,
  Player,
  PlayerAttributes,
  Position,
  ScheduledGame,
  SeasonAwardsSummary,
  TeamLineupOverride,
  TradeRecord,
} from './basketball';
import type { LeagueOperationsState, MultiTeamTradeLeg } from './leagueOps';

export type FranchiseModeType =
  | 'NBA_FRANCHISE'
  | 'NBA_LEAGUE_MANAGER'
  | 'COLLEGE_PROGRAM'
  | 'INTL_CLUB'
  | 'EXPANSION_FRANCHISE'
  | 'FANTASY_DRAFT'
  | 'MULTI_TEAM_SANDBOX';

export type ManagerRolePreset =
  | 'FULL_CONTROL'
  | 'GM_ONLY'
  | 'HEAD_COACH'
  | 'OWNER_GOVERNOR'
  | 'ATHLETIC_DIRECTOR'
  | 'SPORTING_DIRECTOR';

export type FranchiseScenarioId =
  | 'START_TODAY'
  | 'PRESEASON'
  | 'OFFSEASON'
  | 'TRADE_DEADLINE'
  | 'REBUILD_CHALLENGE'
  | 'CONTENDER_CHALLENGE'
  | 'EXPANSION_CHALLENGE'
  | 'FANTASY_DRAFT'
  | 'HISTORICAL_ERA';

export type FranchiseDifficultyPreset =
  | 'Casual Manager'
  | 'Standard'
  | 'Realistic Front Office'
  | 'Expert / Hard Cap'
  | 'Hardcore Rebuild'
  | 'Custom';

export type FranchisePhilosophy =
  | 'Draft and Develop'
  | 'Win Now'
  | 'Youth Movement'
  | 'Star-Driven Contender'
  | 'Defensive Identity'
  | 'Pace and Space'
  | 'International Talent Pipeline'
  | 'Financial Flexibility'
  | 'Balanced Sustainable Contender';

export type OffensiveSystem =
  | 'Pace-and-Space'
  | 'Motion Offense'
  | 'Five-Out'
  | 'Four-Out One-In'
  | 'Two-Big Interior'
  | 'Spread Pick-and-Roll'
  | 'Horns Actions'
  | 'Princeton Motion'
  | 'Post-Centric'
  | 'Transition-Heavy'
  | 'Isolation-Heavy'
  | 'Drive-and-Kick'
  | 'Balanced Attack';

export type DefensiveIdentity =
  | 'Man-to-Man'
  | 'Switch-Heavy'
  | 'Drop Coverage'
  | 'Show / Hedge'
  | 'Blitz Coverage'
  | 'Ice / Down'
  | '2-3 Zone'
  | '3-2 Zone'
  | 'Matchup Zone'
  | 'Full-Court Pressure'
  | 'Pack-the-Paint'
  | 'Hybrid System';

export type PlayerOrgRole =
  | 'Franchise Player'
  | 'Star'
  | 'Starter'
  | 'Sixth Man'
  | 'Key Rotation'
  | 'Rotation'
  | 'Developmental Prospect'
  | 'Bench'
  | 'Emergency Depth'
  | 'Affiliate / Reserve';

export type DevelopmentFocus =
  | 'Balanced'
  | 'Shooting Mechanics'
  | 'Catch-and-Shoot'
  | 'Off-Dribble Shooting'
  | 'Finishing'
  | 'Strength & Conditioning'
  | 'Ball Handling'
  | 'Passing & Reads'
  | 'Perimeter Defense'
  | 'Rim Protection'
  | 'Rebounding'
  | 'Decision-Making'
  | 'Free Throws'
  | 'Conditioning & Durability';

export type PracticeFocus =
  | 'Team Tactics'
  | 'Shooting Drills'
  | 'Ball Movement'
  | 'Defensive Rotations'
  | 'Rebounding Drills'
  | 'Transition'
  | 'Strength & Conditioning'
  | 'Film Study'
  | 'Recovery'
  | 'Individual Development';

export type StaffRole =
  | 'Head Coach'
  | 'Offensive Coordinator'
  | 'Defensive Coordinator'
  | 'Player Development Coach'
  | 'Shooting Coach'
  | 'Assistant GM'
  | 'Director of Scouting'
  | 'Domestic Scout'
  | 'International Scout'
  | 'Analytics Director'
  | 'Medical / Performance Director';

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  teamId: string | null; // null = available in hiring market
  league: LeagueType;
  age: number;
  nationality: string;
  salaryM: number;
  yearsRemaining: number;
  style: string;
  dataStatus: DataStatus;
  ratings: {
    offense: number;
    defense: number;
    development: number;
    scouting: number;
    adaptability: number;
    motivation: number;
    medical: number;
    analytics: number;
  };
  regionSpecialty?: 'US' | 'Europe' | 'Asia-Pacific' | 'Americas' | 'Africa';
  reputation: number; // 40..99
  chemistryWithUser: number; // 30..100
  careerWins: number;
  careerLosses: number;
  championships: number;
}

export interface CustomPlayDiagram {
  id: string;
  name: string;
  category: 'Pick-and-Roll' | 'Post-Up' | 'Off-Ball Screen' | 'Horns' | 'Isolation' | 'ATO / Clutch';
  alignment: '5-Out' | '4-Out 1-In' | 'Horns' | 'Box' | 'Stack';
  primaryOption: Position;
  secondaryOption: Position;
  actionSummary: string;
  situationalTag: 'General' | 'Need a 3' | 'Need a 2' | 'Last Shot' | 'Against Zone';
  isCustom: boolean;
}

export interface SituationalPreset {
  situation:
    | 'End of Quarter'
    | 'Last Two Minutes'
    | 'Protecting Lead'
    | 'Chasing Deficit'
    | 'Need a Three'
    | 'Need a Stop'
    | 'Overtime';
  offensiveSystem: OffensiveSystem;
  defensiveIdentity: DefensiveIdentity;
  pace: number; // 20..95
  threePointEmphasis: number; // 20..95
  intentionalFoul: boolean;
}

export interface TeamTacticalProfile {
  offensiveSystem: OffensiveSystem;
  defensiveIdentity: DefensiveIdentity;
  pace: number; // 25..95 (50 neutral)
  threePointEmphasis: number; // 20..95
  rimPressure: number; // 20..95
  midRangeFrequency: number; // 10..85
  ballMovement: number; // 20..95
  offensiveReboundPriority: number; // 20..95 (tradeoff with transition defense)
  defensivePressure: number; // 20..95 (tradeoff with fouls)
  helpDefense: number; // 20..95
  transitionDefense: number; // 20..95
  primaryCreatorId?: string | null;
  secondaryCreatorId?: string | null;
  defensiveStopperId?: string | null;
  matchupDoubleTeamTargetId?: string | null;
  activePlayId?: string | null;
  playbooks: CustomPlayDiagram[];
  situationalPresets: SituationalPreset[];
}

export interface DepthChartConfig {
  starters: Record<Position, string>;
  benchOrder: string[];
  inactiveIds: string[];
  affiliateIds: string[]; // G League / Reserve team assignments
  minuteTargets: Record<string, number>;
  playerRoles: Record<string, PlayerOrgRole>;
  rolePromises: Record<string, { promisedRole: PlayerOrgRole; promisedMinutes: number; setOnDay: number; fulfilled: boolean }>;
  situationalLineups: {
    closing: string[];
    defensive: string[];
    smallBall: string[];
    big: string[];
    shooting: string[];
    development: string[];
  };
}

export type DraftPickProtectionType =
  | 'Unprotected'
  | 'Top-3 Protected'
  | 'Top-5 Protected'
  | 'Top-10 Protected'
  | 'Lottery Protected (1-14)'
  | 'Top-20 Protected';

export interface DraftPickAsset {
  id: string;
  year: number;
  round: 1 | 2;
  originalTeamId: string;
  ownerTeamId: string;
  protection: DraftPickProtectionType;
  isSwap: boolean;
  swapPartnerTeamId?: string;
  // Part 12 permanent rollover, conveyance & provenance tracking
  rolloverProtection?: DraftPickProtectionType;
  rolloverToRound?: 1 | 2;
  conveyedSeasonYear?: number;
  conveyedPickNumber?: number;
  conditionsNote?: string;
  transferHistory?: { seasonYear: number; fromTeamId: string; toTeamId: string; note: string }[];
}

export interface PlayerDevelopmentPlan {
  playerId: string;
  focus: DevelopmentFocus;
  intensity: 'Light' | 'Moderate' | 'High';
  mentorPlayerId?: string | null;
  progressPoints: number;
  lastReviewNote: string;
}

export interface OrganizationCulture {
  accountability: number;
  playerDevelopment: number;
  professionalism: number;
  defenseFirst: number;
  teamFirst: number;
  competitiveIntensity: number;
  stability: number;
  youthConfidence: number;
  veteranLeadership: number;
  lockerRoomTrust: number;
}

export interface TeamFinancialState {
  isEstimatedModel: true;
  cashBalanceM: number;
  payrollM: number;
  staffPayrollM: number;
  deadCapM: number;
  luxuryTaxOwedM: number;
  transferBudgetM: number; // International clubs
  wageBudgetM: number; // International clubs
  nilCollectiveBudgetM: number; // College programs (clearly labeled simulation)
  ticketPriceAvg: number; // USD
  premiumSeatPrice: number; // USD
  arenaCapacity: number;
  seasonAttendanceTotal: number;
  homeGamesPlayed: number;
  sellouts: number;
  revenue: {
    ticketsM: number;
    premiumM: number;
    sponsorshipsM: number;
    merchandiseM: number;
    broadcastShareM: number;
  };
  expenses: {
    playerPayrollM: number;
    staffPayrollM: number;
    arenaOpsM: number;
    travelM: number;
    scoutingAndAnalyticsM: number;
    facilityMaintenanceM: number;
  };
  sponsors: {
    id: string;
    name: string;
    category: 'Jersey Patch' | 'Arena Naming' | 'Local Partner' | 'Equipment' | 'Broadcast';
    annualValueM: number;
    yearsRemaining: number;
  }[];
  facilities: {
    id: string;
    name: string;
    category: 'Practice' | 'Recovery' | 'Analytics' | 'Scouting' | 'Academy' | 'Arena';
    level: number; // 1..5
    upgradeCostM: number;
    upgradingDaysRemaining: number;
    effectSummary: string;
  }[];
}

export interface OwnerObjective {
  id: string;
  title: string;
  targetType: 'WINS' | 'PLAYOFFS' | 'CHAMPIONSHIP' | 'PAYROLL_UNDER' | 'DEVELOP_YOUTH' | 'ATTENDANCE' | 'TOURNAMENT' | 'AVOID_RELEGATION';
  targetValue: number;
  currentValue: number;
  status: 'Active' | 'Completed' | 'At Risk' | 'Failed';
  importance: 'Low' | 'Medium' | 'High';
  deadlineSeasonYear: number;
}

export interface FanSentimentState {
  excitement: number; // 0..100
  managementConfidence: number;
  coachingSatisfaction: number;
  rosterDirectionTrust: number;
  ticketPriceFairness: number;
  rivalryIntensity: number;
}

export interface ManagerInboxMessage {
  id: string;
  date: string;
  day: number;
  sender: string;
  senderRole: 'Owner' | 'Coach' | 'Scout' | 'Agent' | 'GM' | 'Medical' | 'Media' | 'League Office' | 'Recruit';
  subject: string;
  body: string;
  category: 'Trade' | 'Contract' | 'Scouting' | 'Owner' | 'Player' | 'Medical' | 'Media' | 'Recruiting' | 'League';
  read: boolean;
  archived: boolean;
  relatedPlayerId?: string;
  relatedTeamId?: string;
  tradeProposalId?: string;
  actions?: {
    id: string;
    label: string;
    effectType: 'ACCEPT_TRADE' | 'DECLINE_TRADE' | 'PRESS_SUPPORT_COACH' | 'PRESS_OWN_IT' | 'PRESS_REBUILD' | 'PROMISE_MINUTES' | 'ACKNOWLEDGE';
  }[];
  resolvedChoiceLabel?: string;
}

export interface FranchiseTimelineEvent {
  id: string;
  seasonLabel: string;
  date: string;
  category: 'Hire' | 'Trade' | 'Draft' | 'Signing' | 'Championship' | 'Milestone' | 'Facility' | 'Expansion' | 'Relocation' | 'JerseyRetired';
  title: string;
  detail: string;
}

export interface TradeProposal {
  id: string;
  date: string;
  fromTeamId: string;
  toTeamId: string;
  fromPlayerIds: string[];
  toPlayerIds: string[];
  fromPickIds: string[];
  toPickIds: string[];
  fromCashM?: number;
  toCashM?: number;
  multiTeamLegs?: MultiTeamTradeLeg[];
  status: 'Pending' | 'Accepted' | 'Rejected' | 'Countered';
  aiEvaluationSummary: string;
  counterOffer?: {
    fromPlayerIds: string[];
    toPlayerIds: string[];
    fromPickIds: string[];
    toPickIds: string[];
    note: string;
  };
}

export interface ScoutedProspect {
  playerId: string;
  name: string;
  position: Position;
  age: number;
  originLeague: 'NCAA' | 'INTL' | 'HS';
  originTeamName: string;
  nationality: string;
  heightInches: number;
  weightLbs: number;
  archetype: string;
  scoutingProgress: number; // 0..100
  estimatedOvrMin: number;
  estimatedOvrMax: number;
  estimatedPotMin: number;
  estimatedPotMax: number;
  trueOverall: number; // hidden unless scoutingProgress >= 95 or casual mode
  truePotential: number;
  attributes: PlayerAttributes;
  tier: 'Lottery' | 'First Round' | 'Second Round' | 'Undrafted';
  userBoardRank: number;
  watchlisted: boolean;
  workoutCompleted: boolean;
  combineAthleticGrade?: string;
  scoutNotes: string[];
  riskLevel: 'Low' | 'Moderate' | 'High';
}

export interface ScoutingAssignment {
  id: string;
  scoutId: string;
  targetType: 'REGION' | 'PROSPECT';
  targetId: string;
  targetLabel: string;
  daysRemaining: number;
}

export interface CollegeRecruitTarget {
  id: string;
  name: string;
  position: Position;
  stars: 3 | 4 | 5;
  stateCode: string;
  highSchoolName: string;
  heightInches: number;
  weightLbs: number;
  projectedOvr: number;
  potential: number;
  archetype: string;
  interestInUser: number; // 0..100
  competingSchoolIds: string[];
  scholarshipOffered: boolean;
  visitScheduled: boolean;
  committedSchoolId: string | null;
  isTransferPortal: boolean;
  previousSchoolName?: string;
  nilExpectationK: number; // simulated thousands USD
  priorityFactor: 'Playing Time' | 'Prestige' | 'NIL Opportunity' | 'Proximity' | 'Coach Trust';
}

export interface IntlAcademyProspect {
  id: string;
  clubId: string;
  name: string;
  position: Position;
  age: number;
  nationality: string;
  heightInches: number;
  overall: number;
  potential: number;
  archetype: string;
  promoted: boolean;
}

export interface FranchiseSettings {
  difficulty: FranchiseDifficultyPreset;
  strictSalaryCap: boolean;
  strictRosterRules: boolean;
  injuriesEnabled: boolean;
  moraleEnabled: boolean;
  aiTradeFrequency: 'Low' | 'Normal' | 'High';
  aiFreeAgencyAggression: 'Low' | 'Normal' | 'High';
  scoutingFogOfWar: boolean;
  allowSandboxRelocationExpansion: boolean;
  delegation: {
    autoRotations: boolean;
    autoTraining: boolean;
    autoScouting: boolean;
    autoFinances: boolean;
  };
}

export interface RetiredJerseyRecord {
  number: number;
  playerName: string;
  playerId?: string;
  retiredSeason: string;
  honorsSummary: string;
}

export interface FranchiseHistorySummary {
  seasonLabel: string;
  seasonYear: number;
  teamId: string;
  teamName: string;
  wins: number;
  losses: number;
  playoffResult: string;
  championName: string;
  executiveOfYear?: string;
  coachOfYear?: string;
  mvpName?: string;
}

export interface ManagerLegacyProfile {
  managerName: string;
  seasonsManaged: number;
  totalWins: number;
  totalLosses: number;
  playoffAppearances: number;
  championships: number;
  executiveAwards: number;
  coachAwards: number;
  tradesCompleted: number;
  draftPicksMade: number;
  reputation: {
    talentEvaluator: number;
    negotiator: number;
    developer: number;
    cultureBuilder: number;
    financialManager: number;
  };
}

export interface ExpansionDraftState {
  active: boolean;
  expansionTeamId: string;
  protectedByTeam: Record<string, string[]>;
  exposedPlayerIds: string[];
  selectedPlayerIds: string[];
  picksRequired: number;
  completed: boolean;
}

export interface FantasyDraftState {
  active: boolean;
  totalRounds: number;
  currentRound: number;
  currentPickOverall: number;
  draftOrderTeamIds: string[];
  availablePlayerIds: string[];
  picksLog: { pickOverall: number; round: number; teamId: string; playerId: string; playerName: string; overall: number }[];
  completed: boolean;
}

export interface FranchiseSaveSlotMeta {
  slotId: number;
  exists: boolean;
  saveName?: string;
  mode?: FranchiseModeType;
  role?: ManagerRolePreset;
  league?: LeagueType;
  teamId?: string;
  teamName?: string;
  recordLabel?: string;
  seasonLabel?: string;
  stage?: FranchiseState['stage'];
  lastSavedAt?: string;
}

export interface FranchiseState {
  version: number;
  simEngineVersion?: string;
  slotId: number;
  saveName: string;
  createdAt: string;
  lastSavedAt: string;
  seed: number;

  mode: FranchiseModeType;
  role: ManagerRolePreset;
  scenario: FranchiseScenarioId;
  activeLeague: LeagueType; // 'NBA' | 'NCAA' | 'INTL'
  controlledTeamId: string;
  controlledTeamIds: string[]; // supports multi-team sandbox

  seasonYear: number;
  seasonLabel: string;
  currentDay: number;
  currentDate: string;
  stage:
    | 'EXPANSION_DRAFT'
    | 'FANTASY_DRAFT'
    | 'TRAINING_CAMP'
    | 'REGULAR_SEASON'
    | 'PLAYOFFS'
    | 'OFFSEASON_LOTTERY'
    | 'OFFSEASON_DRAFT'
    | 'OFFSEASON_FREE_AGENCY'
    | 'OFFSEASON_RECRUITING';

  settings: FranchiseSettings;
  rulesetId: CompetitionRulesetId;

  // Canonical shared universe (identical types to MyPLAYER)
  nbaTeams: Record<string, NBATeam>;
  collegeConferences: CollegeConference[];
  collegeTeams: Record<string, CollegeTeam>;
  highSchoolTeams: Record<string, HighSchoolTeam>;
  intlCountries: InternationalCountry[];
  intlLeagues: InternationalLeague[];
  intlClubs: Record<string, InternationalClub>;
  players: Record<string, Player>;
  freeAgentIds: string[];

  // Schedules, box scores, postseason
  schedule: ScheduledGame[];
  boxScores: Record<string, GameBoxScore>;
  nbaPlayoffs: NBAPlayoffsState | null;
  marchMadness: MarchMadnessState | null;
  intlPlayoffs: InternationalPlayoffState | null;

  // Front Office, Coaching & Operations State
  philosophy: FranchisePhilosophy;
  aiPhilosophies: Record<string, FranchisePhilosophy>;
  culture: OrganizationCulture;
  tactics: Record<string, TeamTacticalProfile>;
  depthCharts: Record<string, DepthChartConfig>;
  lineupOverrides: Record<string, TeamLineupOverride>;
  trainingCampDone: boolean;
  weeklyPracticeFocus: PracticeFocus;
  weeklyPracticeIntensity: 'Light' | 'Moderate' | 'Hard';
  developmentPlans: Record<string, PlayerDevelopmentPlan>;
  staff: Record<string, StaffMember>;
  draftPicks: DraftPickAsset[];
  tradeBlockPlayerIds: string[];
  tradeProposals: TradeProposal[];
  transactions: TradeRecord[];

  // Scouting, Draft & Free Agency
  draftClass: ScoutedProspect[];
  scoutingAssignments: ScoutingAssignment[];
  draftOrder: string[];
  draftCurrentPick: number;
  draftResults: { round: 1 | 2; pick: number; teamId: string; prospectName: string; playerId: string; position: Position; overall: number; grade: string }[];
  pendingFAOffers: { id: string; playerId: string; teamId: string; annualSalaryM: number; years: number; role: PlayerOrgRole; status: 'Pending' | 'Accepted' | 'Declined'; reason?: string }[];

  // College & International Specific Operations
  collegeRecruits: CollegeRecruitTarget[];
  collegeNilStrategy: 'Retention First' | 'Star Recruits' | 'Transfer Portal Heavy' | 'Balanced Roster';
  intlAcademyProspects: IntlAcademyProspect[];
  intlTransferWindowOpen: boolean;

  // Business, Finances, Ownership, Media & Legacy
  finances: Record<string, TeamFinancialState>;
  ownerObjectives: OwnerObjective[];
  ownerPatience: number; // 0..100
  fanSentiment: FanSentimentState;
  inbox: ManagerInboxMessage[];
  news: NewsItem[];
  timeline: FranchiseTimelineEvent[];
  awardsHistory: SeasonAwardsSummary[];
  seasonHistory: FranchiseHistorySummary[];
  retiredJerseys: Record<string, RetiredJerseyRecord[]>;
  managerLegacy: ManagerLegacyProfile;

  // Sandbox Wizards
  expansionDraft: ExpansionDraftState | null;
  fantasyDraft: FantasyDraftState | null;
  dashboardHiddenWidgets: string[];
  pinnedWidgets: string[];
  customTeamIds: string[];

  // Part 12 — League Operations, Cap Ledger, Structured Contracts, Front Office AI & Free Agency Ecosystem
  leagueOps?: LeagueOperationsState;
}
