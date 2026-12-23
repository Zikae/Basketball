import {
  CoachingStyle,
  CompetitionRulesetId,
  DataStatus,
  GameBoxScore,
  Player,
  PlayerAttributes,
  Position,
  ShotEvent,
  TeamRecord,
} from './basketball';

export type DataProvenanceClass =
  | 'verified_real_world'
  | 'historical_verified'
  | 'estimated_reconstructed'
  | 'generated_simulation'
  | 'user_created'
  | 'mod_provided';

export type UniverseCategory =
  | 'MENS'
  | 'WOMENS'
  | 'NATIONAL_TEAM'
  | 'HISTORICAL'
  | 'ALTERNATE_HISTORY'
  | 'CUSTOM_LEAGUE'
  | 'CHALLENGE'
  | 'COACHING_CAREER';

export type WomensLeagueType = 'NCAAW' | 'WNBA' | 'EUROLEAGUE_W' | 'WNBL';

export type WomensRatingContext =
  | 'NCAAW_SIM_OVR'
  | 'WNBA_SIM_OVR'
  | 'FIBA_W_SIM_OVR'
  | 'FIBA_NT_SIM_OVR'
  | 'HISTORICAL_SIM_OVR'
  | 'CUSTOM_SIM_OVR';

export interface UniversePlayer extends Player {
  gender: 'M' | 'W';
  provenanceClass: DataProvenanceClass;
  universeRatingContext: WomensRatingContext;
  nationalityCode: string;
  secondaryNationalityCode?: string;
  naturalizedForCode?: string;
  eraTag?: string;
  accoladesSummary?: string[];
  overseasClubId?: string | null;
}

/* ========================= WOMEN'S BASKETBALL ========================= */

export interface WNBATeam {
  id: string;
  city: string;
  name: string;
  fullName: string;
  abbr: string;
  conference: 'Eastern' | 'Western';
  arena: string;
  capacity: number;
  foundedYear: number;
  primaryColor: string;
  secondaryColor: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  championships: number;
  commissionersCups: number;
  pace: number;
  teamOverall: number;
  offStrength: number;
  defStrength: number;
  provenanceClass: DataProvenanceClass;
  dataStatus: DataStatus;
  sourceName: string;
  record: TeamRecord;
  rosterIds: string[];
}

export interface WomensCollegeTeam {
  id: string;
  schoolName: string;
  nickname: string;
  abbr: string;
  conference: string;
  city: string;
  state: string;
  arena: string;
  primaryColor: string;
  secondaryColor: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  nationalTitles: number;
  prestige: number;
  pace: number;
  teamOverall: number;
  provenanceClass: DataProvenanceClass;
  verifiedRosterCount: number;
  generatedRosterCount: number;
  sourceName: string;
  record: TeamRecord;
  rosterIds: string[];
}

export interface WomensIntlClub {
  id: string;
  name: string;
  shortName: string;
  abbr: string;
  countryCode: string;
  countryName: string;
  city: string;
  leagueId: 'EUROLEAGUE_W' | 'WNBL';
  leagueName: string;
  primaryColor: string;
  secondaryColor: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  titles: number;
  pace: number;
  teamOverall: number;
  provenanceClass: DataProvenanceClass;
  sourceName: string;
  record: TeamRecord;
  rosterIds: string[];
}

export interface WomensBracketMatchup {
  id: string;
  round: number;
  roundName: string;
  seedA: number;
  seedB: number;
  teamAId: string;
  teamBId: string;
  scoreA?: number;
  scoreB?: number;
  winnerId: string | null;
  boxScoreId?: string;
}

export interface WomensAwardsSummary {
  seasonLabel: string;
  league: WomensLeagueType;
  mvpName: string;
  mvpTeam: string;
  dpoyName: string;
  royName: string;
  sixthWomanName?: string;
  coachOfYear: string;
  championName: string;
  finalsMvpName: string;
}

export interface WomensMyPlayerState {
  playerId: string;
  activeLeague: WomensLeagueType;
  stage: 'NCAAW_SEASON' | 'NCAAW_TOURNAMENT' | 'WNBA_DRAFT' | 'WNBA_SEASON' | 'WNBA_PLAYOFFS' | 'OVERSEAS_OFFSEASON';
  classYear: 'FR' | 'SO' | 'JR' | 'SR' | 'PRO';
  collegeTeamId: string;
  wnbaTeamId: string | null;
  overseasClubId: string | null;
  draftPick: number | null;
  careerGames: number;
  careerPoints: number;
  careerRebounds: number;
  careerAssists: number;
  titles: string[];
  awards: string[];
  seasonLog: {
    seasonLabel: string;
    league: WomensLeagueType;
    teamName: string;
    gp: number;
    ppg: number;
    rpg: number;
    apg: number;
    result: string;
  }[];
}

export interface WomensUniverseState {
  seasonLabel: string;
  wnbaTeams: Record<string, WNBATeam>;
  collegeTeams: Record<string, WomensCollegeTeam>;
  intlClubs: Record<string, WomensIntlClub>;
  players: Record<string, UniversePlayer>;
  wnbaPlayoffs: WomensBracketMatchup[];
  wnbaChampionId: string | null;
  commissionersCupWinnerId: string | null;
  ncaawTournament: WomensBracketMatchup[];
  ncaawChampionId: string | null;
  euroLeagueWChampionId: string | null;
  awardsHistory: WomensAwardsSummary[];
  myPlayer: WomensMyPlayerState | null;
  recentBoxes: GameBoxScore[];
}

/* ========================= NATIONAL TEAMS & FIBA ========================= */

export type EligibilityStatus =
  | 'CITIZEN_ELIGIBLE'
  | 'NATURALIZED_SLOT'
  | 'DUAL_ELIGIBLE'
  | 'INELIGIBLE';

export type InternationalTournamentType =
  | 'OLYMPICS'
  | 'FIBA_WORLD_CUP'
  | 'EUROBASKET'
  | 'AMERICUP'
  | 'ASIACUP'
  | 'AFROBASKET'
  | 'U19_WORLD_CUP';

export interface NationalTeam {
  id: string;
  countryCode: string;
  countryName: string;
  federationName: string;
  fibaZone: 'FIBA Americas' | 'FIBA Europe' | 'FIBA Asia' | 'FIBA Oceania' | 'FIBA Africa';
  gender: 'M' | 'W';
  fibaRank: number;
  primaryColor: string;
  secondaryColor: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  pace: number;
  teamOverall: number;
  olympicGolds: number;
  worldCupGolds: number;
  continentalTitles: number;
  rosterIds: string[];
  naturalizedPlayerId: string | null;
  provenanceClass: DataProvenanceClass;
  sourceName: string;
}

export interface CallupDecision {
  playerId: string;
  playerName: string;
  countryCode: string;
  gender: 'M' | 'W';
  selected: boolean;
  eligibility: EligibilityStatus;
  reason: string;
  roleProjection: string;
  clubWindowConflictChecked: boolean;
}

export interface GroupStandingRow {
  teamId: string;
  countryName: string;
  group: string;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  fibaPoints: number;
}

export interface InternationalTournamentResult {
  id: string;
  name: string;
  type: InternationalTournamentType;
  gender: 'M' | 'W';
  year: number;
  hostCity: string;
  calendarWindow: string; // e.g., "July 26 – Aug 11 (Offseason Window — Zero Club Conflict)"
  groupStandings: GroupStandingRow[];
  knockoutMatchups: WomensBracketMatchup[];
  goldTeamId: string;
  silverTeamId: string;
  bronzeTeamId: string;
  mvpPlayerId: string;
  mvpPlayerName: string;
  allTournamentFive: { playerId: string; playerName: string; countryCode: string; ppg: number; rpg: number; apg: number }[];
  boxScores: GameBoxScore[];
}

export interface MedalTableRow {
  countryCode: string;
  countryName: string;
  gender: 'M' | 'W';
  gold: number;
  silver: number;
  bronze: number;
}

/* ========================= HISTORICAL ERAS & WHAT-IF ========================= */

export type HistoricalEraId =
  | '1976_77_PRE3PT'
  | '1985_86_GOLDEN'
  | '1995_96_PHYSICAL'
  | '2003_04_DEADBALL'
  | '2015_16_PACE_SPACE'
  | 'ALL_TIME_LEGENDS';

export interface HistoricalTeamSnapshot {
  id: string;
  eraId: HistoricalEraId;
  seasonLabel: string;
  city: string;
  name: string;
  fullName: string;
  abbr: string;
  conference: 'Eastern' | 'Western';
  primaryColor: string;
  secondaryColor: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  pace: number;
  historicalWins: number;
  historicalLosses: number;
  historicalResult: string;
  teamOverall: number;
  provenanceClass: DataProvenanceClass;
  rosterIds: string[];
  simRecord: TeamRecord;
}

export interface HistoricalEraDefinition {
  id: HistoricalEraId;
  label: string;
  seasonLabel: string;
  rulesetId: CompetitionRulesetId;
  headline: string;
  rulesSummary: string;
  threePointLineActive: boolean;
  targetAvgPpg: number;
  targetThreeRatePct: number;
  historicalChampion: string;
  historicalMvp: string;
  provenanceNotes: string;
}

export interface HistoricalSeasonSimResult {
  eraId: HistoricalEraId;
  branchId: string;
  branchName: string;
  seasonLabel: string;
  rulesetId: CompetitionRulesetId;
  standings: {
    teamId: string;
    teamName: string;
    abbr: string;
    conference: 'Eastern' | 'Western';
    wins: number;
    losses: number;
    historicalWins: number;
    winDelta: number;
    ppg: number;
    oppPpg: number;
  }[];
  championTeamId: string;
  championTeamName: string;
  finalsMvpName: string;
  mvpName: string;
  mvpStats: string;
  leagueAvgPpg: number;
  leagueAvg3pa: number;
  leagueAvgFga: number;
  leagueThreeRatePct: number;
  playoffs: WomensBracketMatchup[];
  sampleBoxes: GameBoxScore[];
}

export interface WhatIfScenarioTemplate {
  id: string;
  title: string;
  eraId: HistoricalEraId;
  summary: string;
  divergenceNote: string;
  mutations: {
    type: 'MOVE_PLAYER' | 'BOOST_HEALTH' | 'CHANGE_RULESET' | 'KEEP_FRANCHISE' | 'RATING_SHIFT';
    description: string;
    playerId?: string;
    targetTeamId?: string;
    rulesetId?: CompetitionRulesetId;
    ratingDelta?: number;
  }[];
}

export interface UniverseBranch {
  id: string;
  parentBranchId: string | null;
  name: string;
  eraId: HistoricalEraId;
  scenarioId?: string;
  createdAt: string;
  rulesetId: CompetitionRulesetId;
  divergenceLog: string[];
  teams: Record<string, HistoricalTeamSnapshot>;
  players: Record<string, UniversePlayer>;
  lastSimResult: HistoricalSeasonSimResult | null;
}

export interface TimelineDivergenceReport {
  baseBranchName: string;
  altBranchName: string;
  championChanged: boolean;
  baseChampion: string;
  altChampion: string;
  mvpChanged: boolean;
  baseMvp: string;
  altMvp: string;
  avgPpgDelta: number;
  threeRateDeltaPct: number;
  teamDeltas: {
    teamId: string;
    teamName: string;
    baseWins: number;
    altWins: number;
    delta: number;
  }[];
  narrativePoints: string[];
}

/* ========================= CREATION STUDIO ========================= */

export type LogoShape = 'shield' | 'circle' | 'hexagon' | 'diamond' | 'crest' | 'basketball';
export type LogoPattern = 'solid' | 'split' | 'stripes' | 'ring' | 'chevron';
export type UniformPattern = 'classic' | 'side_panels' | 'pinstripes' | 'chest_band' | 'sash';
export type WoodTone = 'maple_light' | 'oak_classic' | 'walnut_dark' | 'blonde_modern' | 'parquet';

export interface VectorLogoDesign {
  shape: LogoShape;
  pattern: LogoPattern;
  monogram: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  outlineWidth: number; // 2..10
  scale: number; // 0.7..1.2
  rotation: number; // -20..20
}

export interface UniformKit {
  label: 'Home' | 'Away' | 'Alternate';
  baseColor: string;
  trimColor: string;
  numberColor: string;
  wordmarkColor: string;
  pattern: UniformPattern;
  wordmark: string;
  sampleNumber: string;
}

export interface UniformContrastReport {
  kitLabel: 'Home' | 'Away' | 'Alternate';
  contrastRatio: number;
  wcagPass: boolean;
  warning: string | null;
}

export interface CourtArenaDesign {
  arenaName: string;
  capacity: number;
  woodTone: WoodTone;
  paintColor: string;
  borderColor: string;
  lineColor: string;
  threePointFillColor: string;
  baselineText: string;
  centerLogoScale: number;
  lightingMood: 'Bright Broadcast' | 'Theater Spotlight' | 'Classic Warm';
}

export interface CustomTeamDesign {
  id: string;
  city: string;
  name: string;
  fullName: string;
  abbr: string;
  conference: string;
  coachingStyle: CoachingStyle;
  pace: number;
  logo: VectorLogoDesign;
  uniforms: {
    home: UniformKit;
    away: UniformKit;
    alternate: UniformKit;
  };
  court: CourtArenaDesign;
  rosterIds: string[];
  provenanceClass: 'user_created' | 'mod_provided';
  createdAt: string;
}

export type CustomLeagueTemplate =
  | 'NBA_STYLE'
  | 'WNBA_STYLE'
  | 'COLLEGE_CONFERENCE'
  | 'EURO_PRO'
  | 'PROMO_RELEGATION'
  | 'KNOCKOUT_CUP';

export interface CustomLeagueConfig {
  id: string;
  name: string;
  shortName: string;
  template: CustomLeagueTemplate;
  rulesetId: CompetitionRulesetId;
  teamIds: string[];
  gamesPerTeam: number;
  playoffTeams: number;
  seriesLength: 1 | 3 | 5 | 7;
  salaryCapEnabled: boolean;
  salaryCapM: number;
  promotionSlots: number;
  createdAt: string;
  lastSeasonResult?: {
    seasonLabel: string;
    standings: { teamId: string; teamName: string; abbr: string; wins: number; losses: number; ppg: number; oppPpg: number }[];
    championTeamId: string;
    championTeamName: string;
    mvpName: string;
    promotedTeamNames: string[];
    relegatedTeamNames: string[];
    playoffs: WomensBracketMatchup[];
  } | null;
}

export interface StudioAssetsStore {
  teams: CustomTeamDesign[];
  players: UniversePlayer[];
  leagues: CustomLeagueConfig[];
  updatedAt: string;
}

/* ========================= MOD MANAGER & CONTENT PACKS ========================= */

export type ContentPackCategory =
  | 'ROSTER_PACK'
  | 'TEAM_BRANDING'
  | 'HISTORICAL_PACK'
  | 'RULESET_PACK'
  | 'CUSTOM_LEAGUE_PACK'
  | 'DRAFT_CLASS_PACK';

export interface ContentPackManifest {
  packId: string;
  name: string;
  author: string;
  version: string;
  supportedGameVersion: string;
  description: string;
  categories: ContentPackCategory[];
  dependencies: string[];
  priority: number; // higher wins on conflict
  createdAt: string;
}

export interface ContentPackPayload {
  manifest: ContentPackManifest;
  customTeams?: CustomTeamDesign[];
  customPlayers?: UniversePlayer[];
  playerRatingOverrides?: Record<string, { overall?: number; teamId?: string; attributes?: Partial<PlayerAttributes> }>;
  teamNameOverrides?: Record<string, { fullName?: string; abbr?: string; primaryColor?: string }>;
  customLeagues?: CustomLeagueConfig[];
}

export interface InstalledContentPack {
  pack: ContentPackPayload;
  enabled: boolean;
  installedAt: string;
  checksum: string;
  validationStatus: 'VALID' | 'WARNING';
  validationNotes: string[];
}

export interface ModConflictItem {
  targetType: 'PLAYER' | 'TEAM' | 'LEAGUE';
  targetId: string;
  packIds: string[];
  winningPackId: string;
  resolution: 'HIGHER_PRIORITY' | 'KEEP_BASE' | 'MERGE_FIELDS';
}

/* ========================= CHALLENGES, COACHING & ANALYTICS ========================= */

export type ChallengeCategory =
  | 'NBA_REBUILD'
  | 'MARCH_MADNESS_CINDERELLA'
  | 'SALARY_CAP_TITLE'
  | 'WNBA_EXPANSION'
  | 'OLYMPIC_GOLD'
  | 'HISTORICAL_DYNASTY'
  | 'EUROLEAGUE_DOUBLE'
  | 'CUSTOM';

export interface ChallengeObjective {
  id: string;
  label: string;
  metric: 'WINS' | 'CHAMPIONSHIP' | 'PLAYOFFS' | 'NET_RATING' | 'UNDER_CAP' | 'MEDAL';
  targetValue: number;
  weight: number; // contributes to rubric score 0..100
}

export interface ChallengeDefinition {
  id: string;
  title: string;
  category: ChallengeCategory;
  difficulty: 'Pro' | 'All-Star' | 'Hall of Fame' | 'Legend';
  summary: string;
  startingContext: string;
  rulesetId: CompetitionRulesetId;
  seasonLimit: number;
  objectives: ChallengeObjective[];
  provenanceClass: DataProvenanceClass;
}

export interface ChallengeRunRecord {
  id: string;
  challengeId: string;
  challengeTitle: string;
  completedAt: string;
  passed: boolean;
  rubricScore: number; // 0..100
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  winsAchieved: number;
  wonChampionship: boolean;
  netRating: number;
  objectiveResults: { label: string; achieved: boolean; detail: string }[];
  narrativeRecap: string;
}

export type CoachingLevel =
  | 'HIGH_SCHOOL'
  | 'NCAA_ASSISTANT'
  | 'NCAA_HEAD_COACH'
  | 'WNBA_HEAD_COACH'
  | 'INTL_HEAD_COACH'
  | 'NBA_ASSISTANT'
  | 'NBA_HEAD_COACH'
  | 'NATIONAL_TEAM';

export interface CoachJobOffer {
  id: string;
  teamId: string;
  teamName: string;
  level: CoachingLevel;
  leagueLabel: string;
  annualSalaryK: number;
  years: number;
  expectations: string;
  teamOverall: number;
}

export interface CoachingTreeMember {
  id: string;
  name: string;
  relation: 'Mentor' | 'Protege' | 'Peer';
  currentRole: string;
  philosophy: CoachingStyle;
  titles: number;
}

export interface CoachingCareerState {
  id: string;
  coachName: string;
  age: number;
  philosophy: CoachingStyle;
  reputation: number; // 1..99
  tacticalIQ: number;
  playerDevSkill: number;
  recruitingSkill: number;
  currentLevel: CoachingLevel;
  currentTeamId: string;
  currentTeamName: string;
  currentLeagueLabel: string;
  seasonsCoached: number;
  careerWins: number;
  careerLosses: number;
  championships: number;
  coachOfYearAwards: number;
  olympicMedals: number;
  jobOffers: CoachJobOffer[];
  coachingTree: CoachingTreeMember[];
  history: {
    seasonLabel: string;
    teamName: string;
    level: CoachingLevel;
    wins: number;
    losses: number;
    postseason: string;
  }[];
}

export interface PlayerAdvancedMetrics {
  playerId: string;
  playerName: string;
  teamAbbr: string;
  position: Position;
  gp: number;
  mpg: number;
  ppg: number;
  rpg: number;
  apg: number;
  tsPct: number;
  efgPct: number;
  usgPct: number;
  astPct: number;
  tovPct: number;
  rebPct: number;
  ortg: number;
  drtg: number;
  netRtg: number;
  provenanceClass: DataProvenanceClass;
}

export interface CalibrationBenchmarkResult {
  rulesetId: CompetitionRulesetId;
  rulesetName: string;
  gamesSimulated: number;
  avgPpg: number;
  targetPpgRange: [number, number];
  avgFgPct: number;
  avg3pPct: number;
  avg3paPerGame: number;
  threePointRatePct: number;
  avgFtaPerGame: number;
  avgPossessions: number;
  status: 'CALIBRATED' | 'WATCH' | 'OUT_OF_BAND';
}

export interface AchievementRecord {
  id: string;
  title: string;
  category: 'Womens' | 'National Team' | 'Historical' | 'Creation' | 'Challenges' | 'Coaching';
  description: string;
  unlocked: boolean;
  unlockedAt?: string;
}

export interface UniversalSearchResult {
  id: string;
  entityType: 'Player' | 'WNBA Team' | 'NCAAW Team' | 'Intl Club' | 'National Team' | 'Historical Team' | 'Custom Team' | 'Mod Pack';
  title: string;
  subtitle: string;
  ratingOrMetric: string;
  provenanceClass: DataProvenanceClass;
  targetTab: UniverseTabId;
}

export type UniverseTabId =
  | 'overview'
  | 'pathways'
  | 'womens'
  | 'national_teams'
  | 'historical'
  | 'studio'
  | 'mods'
  | 'challenges_coaching'
  | 'analytics_search';

export interface UniverseSaveSlot {
  slotId: string;
  name: string;
  category: UniverseCategory;
  createdAt: string;
  lastSavedAt: string;
  seasonLabel: string;
  womens: WomensUniverseState;
  nationalTeams: Record<string, NationalTeam>;
  nationalTeamPlayers: Record<string, UniversePlayer>;
  tournamentHistory: InternationalTournamentResult[];
  medalTable: MedalTableRow[];
  historicalBranches: UniverseBranch[];
  activeBranchId: string;
  challengeRuns: ChallengeRunRecord[];
  customChallenges: ChallengeDefinition[];
  coachingCareer: CoachingCareerState;
  achievements: AchievementRecord[];
  auditBoxes: GameBoxScore[];
  auditShots: ShotEvent[];
}

export interface UniverseSlotMeta {
  slotId: string;
  name: string;
  category: UniverseCategory;
  seasonLabel: string;
  lastSavedAt: string;
  branchCount: number;
  tournamentsCompleted: number;
  challengesCompleted: number;
}
