export type Position = 'PG' | 'SG' | 'SF' | 'PF' | 'C';

export type HybridPosition =
  | 'None'
  | 'PG/SG'
  | 'SG/SF'
  | 'SF/PF'
  | 'PF/C'
  | 'PG/SF'
  | 'SG/PF';

export type BodyFrame = 'Lean' | 'Athletic' | 'Solid' | 'Broad' | 'Burly';
export type HandPreference = 'Right' | 'Left';

export type CoachingStyle =
  | 'Fast Pace'
  | 'Slow Pace'
  | 'Motion Offense'
  | 'Pick-and-Roll Heavy'
  | 'Perimeter Oriented'
  | 'Inside Oriented'
  | 'Defensive Pressure'
  | 'Switch-Heavy Defense'
  | 'Zone Defense'
  | 'Balanced';

export type DataProvenance =
  | 'verified_real'
  | 'derived_estimate'
  | 'generated_fictional'
  | 'simulated';

export type DataStatus =
  | 'VERIFIED_OFFICIAL'
  | 'VERIFIED_LEAGUE_SOURCE'
  | 'VERIFIED_REPUTABLE_SOURCE'
  | 'PARTIALLY_VERIFIED'
  | 'ESTIMATED'
  | 'GENERATED_SIMULATION'
  | 'UNAVAILABLE'
  | 'HISTORICAL';

export type RosterCompleteness =
  | 'COMPLETE_VERIFIED'
  | 'ROSTER_VERIFIED_PARTIAL_FIELDS'
  | 'ROSTER_LISTED_UNVERIFIED'
  | 'ROSTER_UNAVAILABLE'
  | 'HISTORICAL_ROSTER'
  | 'GENERATED_SIMULATION_ROSTER';

export type RatingContext =
  | 'HS_SIM_OVR'
  | 'COLLEGE_SIM_OVR'
  | 'INTL_SIM_OVR'
  | 'NBA_SIM_OVR'
  | 'OFFICIAL_NBA_2K26';

export type TeamEntityType =
  | 'HIGH_SCHOOL'
  | 'PREP_SCHOOL'
  | 'ACADEMY'
  | 'COLLEGE'
  | 'NBA'
  | 'INTERNATIONAL_PRO';

export type LeagueType = 'HS' | 'NCAA' | 'INTL' | 'NBA';

export type GlobalCareerPathway =
  | 'US_HIGH_SCHOOL'
  | 'US_PREP_SCHOOL'
  | 'INTL_ACADEMY'
  | 'INTL_PRO_DEV'
  | 'NCAA_DIRECT'
  | 'NBA_SANDBOX';

export type CollegeClassYear = 'FR' | 'SO' | 'JR' | 'SR';

export type CollegeRole =
  | 'Bench Player'
  | 'Deep Rotation'
  | 'Rotation Player'
  | 'Sixth Man'
  | 'Starter'
  | 'Star Player'
  | 'Team Leader';

export type NBARole =
  | 'End of Bench'
  | 'Developmental Prospect'
  | 'Rotation Player'
  | 'Sixth Man'
  | 'Starter'
  | 'All-Star'
  | 'Franchise Cornerstone'
  | 'Superstar'
  | 'League Legend';

export type CareerStage =
  | 'CREATION'
  | 'HS_SEASON'
  | 'HS_STATE_PLAYOFFS'
  | 'HS_OFFSEASON'
  | 'RECRUITING'
  | 'COMMITMENT'
  | 'COLLEGE_SEASON'
  | 'COLLEGE_CONF_TOURNAMENT'
  | 'COLLEGE_MARCH_MADNESS'
  | 'COLLEGE_OFFSEASON'
  | 'TRANSFER_PORTAL'
  | 'INTL_SEASON'
  | 'INTL_PLAYOFFS'
  | 'INTL_OFFSEASON'
  | 'NBA_DRAFT_PREP'
  | 'NBA_DRAFT'
  | 'NBA_SEASON'
  | 'NBA_PLAY_IN'
  | 'NBA_PLAYOFFS'
  | 'NBA_OFFSEASON'
  | 'NBA_FREE_AGENCY'
  | 'RETIRED';

export interface PlayerAttributes {
  // Finishing (7)
  closeShot: number;
  drivingLayup: number;
  drivingDunk: number;
  standingDunk: number;
  postControl: number;
  drawFoul: number;
  contactFinishing: number;
  // Shooting (6)
  midRangeShot: number;
  threePointShot: number;
  freeThrow: number;
  shotSelection: number;
  contestedShooting: number;
  offDribbleShooting: number;
  // Playmaking (8)
  ballHandle: number;
  speedWithBall: number;
  passAccuracy: number;
  passVision: number;
  passingIQ: number;
  courtVision: number;
  hands: number;
  ballSecurity: number;
  // Defense (8)
  interiorDefense: number;
  perimeterDefense: number;
  steal: number;
  block: number;
  defensiveAwareness: number;
  helpDefense: number;
  defensiveConsistency: number;
  lateralQuickness: number;
  // Rebounding (4)
  offensiveRebound: number;
  defensiveRebound: number;
  boxout: number;
  reboundingIQ: number;
  // Physical (7)
  speed: number;
  acceleration: number;
  strength: number;
  vertical: number;
  stamina: number;
  agility: number;
  durability: number;
  // Mental (8)
  offensiveIQ: number;
  defensiveIQ: number;
  basketballIQ: number;
  clutch: number;
  consistency: number;
  discipline: number;
  leadership: number;
  workEthic: number;
}

export type AttributeKey = keyof PlayerAttributes;

export type BadgeCategory =
  | 'Finishing'
  | 'Shooting'
  | 'Playmaking'
  | 'Defense'
  | 'Rebounding';

export type BadgeTier = 'None' | 'Bronze' | 'Silver' | 'Gold' | 'Hall of Fame';

export interface BadgeDefinition {
  id: string;
  name: string;
  category: BadgeCategory;
  description: string;
  primaryAttr: AttributeKey;
  secondaryAttr?: AttributeKey;
  positions: Position[];
  thresholds: {
    Bronze: number;
    Silver: number;
    Gold: number;
    'Hall of Fame': number;
  };
  simEffect: string;
}

export interface PlayerBadge {
  badgeId: string;
  tier: BadgeTier;
}

export interface NBA2KRatingMeta {
  officialOvr: number | null;
  edition: string;
  snapshotDate: string;
  sourceUrl: string;
  isVerified: boolean;
}

export interface PlayerContract {
  teamId: string;
  annualSalaryM: number; // in millions USD
  yearsRemaining: number;
  totalYears: number;
  type: 'Rookie Scale' | 'Standard' | 'Max' | 'Minimum' | 'Two-Way';
  option: 'None' | 'Team Option' | 'Player Option';
  isEstimated: boolean;
}

export interface PlayerInjury {
  type: string;
  gamesRemaining: number;
  severity: 'Minor' | 'Moderate' | 'Major';
  occurredOn: string;
}

export interface ShotCategorySplit {
  fgm: number;
  fga: number;
}

export interface PlayerShotBreakdown {
  restrictedArea: ShotCategorySplit;
  otherPaint: ShotCategorySplit;
  shortMid: ShotCategorySplit;
  longMid: ShotCategorySplit;
  cornerThree: ShotCategorySplit;
  aboveBreakThree: ShotCategorySplit;
  catchAndShoot: ShotCategorySplit;
  pullUp: ShotCategorySplit;
  contested: ShotCategorySplit;
  transition: ShotCategorySplit;
  post: ShotCategorySplit;
  putback: ShotCategorySplit;
}

export type PlayerOffensiveRole =
  | 'Heliocentric Engine'
  | 'Lead Point Guard'
  | 'Scoring Point Guard'
  | 'Primary Ball Handler'
  | 'Primary Scoring Option'
  | 'Secondary Creator'
  | 'Point Forward'
  | 'Off-Ball Movement Shooter'
  | 'Isolation Scorer'
  | 'Pick-and-Roll Creator'
  | 'Catch-and-Shoot Specialist'
  | 'Slasher'
  | 'Post Scorer'
  | 'Post Hub'
  | 'Stretch Big'
  | 'Playmaking Center'
  | 'Rim Runner'
  | 'Connector'
  | 'Defensive Specialist'
  | 'Low-Usage Finisher'
  | 'Low-Usage Role Player';

export type TimelineMode = 'HISTORICAL_ACCURACY' | 'ALTERNATE_UNIVERSE' | 'SANDBOX';

export type CanonicalRosterStatus =
  | 'Active'
  | 'Inactive'
  | 'Injured'
  | 'Suspended'
  | 'Reserve'
  | 'Two-Way'
  | 'Developmental'
  | 'Academy'
  | 'Youth'
  | 'On Loan'
  | 'Registered Unavailable'
  | 'Released'
  | 'Waived'
  | 'Transferred'
  | 'Retired'
  | 'Unknown';

export interface HistoricalAvailabilityRecord {
  seasonLabel: string; // e.g. '2025–26'
  historicalRosterStatus: CanonicalRosterStatus;
  historicalInjuryStatus: 'HEALTHY' | 'PARTIAL_AVAILABILITY' | 'OUT_FOR_SEASON' | 'WAIVED_REHAB';
  historicalInjuryDetail?: string;
  historicalInjuryStartDate?: string;
  historicalReturnDate?: string | null;
  historicalGamesMissed?: number;
  historicalTeamAffiliation?: string;
  historicalSourceName: string;
  historicalSourceUrl: string;
  verifiedAt: string;
  alternateUniverseNote?: string;
}

export type RoleMasteryKey =
  | 'Primary Ball Handler'
  | 'Secondary Creator'
  | 'Off-Ball Shooter'
  | 'Slasher'
  | 'Pick-and-Roll Handler'
  | 'Roll Man'
  | 'Pop Big'
  | 'Post Scorer'
  | 'Wing Stopper'
  | 'Point-of-Attack Defender'
  | 'Help Defender'
  | 'Rim Protector'
  | 'Rebounder'
  | 'Connector';

export interface MultidimensionalReputation {
  basketballRep: number;
  recruitingRep: number;
  proRep: number;
  coachTrust: number;
  teammateTrust: number;
  fanPopularity: number;
  mediaVisibility: number;
  leadershipRep: number;
  reliability: number;
  marketability: number;
  internationalRep: number;
}

export type PersonalPriorityId =
  | 'Basketball Development'
  | 'Education'
  | 'Family & Personal Time'
  | 'Community Involvement'
  | 'Brand Building'
  | 'Financial Planning'
  | 'Recovery & Wellbeing';

export type RealismPresetId =
  | 'AUTHENTIC_CAREER'
  | 'BALANCED_SIMULATION'
  | 'STORY_DRIVEN'
  | 'SANDBOX'
  | 'HISTORICAL_SIMULATION'
  | 'HARDCORE_FRONT_OFFICE'
  | 'CUSTOM';

export interface SignatureMomentRecord {
  id: string;
  gameId: string;
  date: string;
  seasonLabel: string;
  competition: string;
  teamId: string;
  teamName: string;
  opponentName: string;
  playerIds: string[];
  eventType:
    | 'GAME_WINNER'
    | 'CAREER_HIGH'
    | 'THIRTY_POINT_GAME'
    | 'FORTY_POINT_GAME'
    | 'TRIPLE_DOUBLE'
    | 'MAJOR_UPSET'
    | 'RIVALRY_WIN'
    | 'CHAMPIONSHIP_CLINCHER'
    | 'BREAKOUT_PERFORMANCE'
    | 'DRAFT_NIGHT'
    | 'RECORD_MILESTONE';
  title: string;
  statContext: string;
  scoreContext: string;
  significanceReason: string;
  chapterTitle: string;
  pinned?: boolean;
}

export interface PlayerRivalryMemory {
  id: string;
  opponentPlayerId: string;
  opponentName: string;
  opponentTeamName: string;
  opponentPosition: Position;
  gamesFaced: number;
  userWins: number;
  opponentWins: number;
  playoffMeetings: number;
  intensity: number; // 0..100
  reason: string;
  memorableGameId?: string;
  memorableHeadline?: string;
  lastMeetingDate: string;
}

export interface SimPlayerTendencies {
  rimRate: number;
  paintRate: number;
  shortMidRate: number;
  longMidRate: number;
  cornerThreeRate: number;
  aboveBreakThreeRate: number;
  catchAndShootBias: number;
  pullUpBias: number;
  passFirst: number;
  isoTendency: number;
  pnrTendency: number;
  postBias: number;
  transitionBias: number;
  reboundCrash: number;
  defensiveGamble: number;
  usagePreference: number;
  riskTolerance: number;
  offBallMovement: number;
  helpDefenseTendency: number;
  contestDiscipline: number;
}

export type CompetitionStatBucket =
  | 'NBA_REGULAR'
  | 'NBA_CUP'
  | 'NBA_PLAY_IN'
  | 'NBA_PLAYOFFS'
  | 'ALL_STAR'
  | 'NCAA_REGULAR'
  | 'NCAA_CONF_TOURNAMENT'
  | 'NCAA_TOURNAMENT'
  | 'HS_REGULAR'
  | 'HS_PLAYOFFS'
  | 'INTL_DOMESTIC'
  | 'INTL_CONTINENTAL'
  | 'INTL_PLAYOFFS'
  | 'G_LEAGUE_REGULAR'
  | 'WNBA_REGULAR'
  | 'NATIONAL_TEAM';

export interface PlayerSeasonStats {
  gamesPlayed: number;
  gamesStarted: number;
  minutes: number;
  points: number;
  rebounds: number;
  offensiveRebounds: number;
  defensiveRebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  fouls: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  plusMinus: number;
  doubleDoubles: number;
  tripleDoubles: number;
  // Granular Simulation Engine v2.0 tracking
  reboundChances?: number;
  contestedRebounds?: number;
  boxouts?: number;
  potentialAssists?: number;
  secondaryAssists?: number;
  passesLeadingToFoul?: number;
  onBallSteals?: number;
  passingLaneSteals?: number;
  looseBallSteals?: number;
  badPassTurnovers?: number;
  lostBallTurnovers?: number;
  offensiveFoulTurnovers?: number;
  violationTurnovers?: number;
  opponentFgm?: number;
  opponentFga?: number;
  opponentTpm?: number;
  opponentTpa?: number;
  contests?: number;
  turnoversForced?: number;
  possessionsOnCourt?: number;
  teamPointsWhileOn?: number;
  oppPointsWhileOn?: number;
  teamReboundsWhileOn?: number;
  oppReboundsWhileOn?: number;
  teamFgmWhileOn?: number;
  // Granular v2.1 playmaking & defensive event separation
  assistOpportunities?: number;
  passesLeadingToShots?: number;
  touches?: number;
  timeOfPossessionSec?: number;
  deflections?: number;
  alteredShots?: number;
  rimContests?: number;
  shotBreakdown?: PlayerShotBreakdown;
  playedGameIds?: string[];
}

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  nickname?: string;
  position: Position;
  secondaryPosition?: Position | null;
  jerseyNumber: number;
  age: number;
  heightInches: number; // e.g., 78 = 6'6"
  weightLbs: number;
  wingspanInches: number;
  standingReachInches: number;
  bodyFrame: BodyFrame;
  preferredHand: HandPreference;
  nationality: string;
  college?: string;
  classYear?: CollegeClassYear;
  nbaExperience: number;
  teamId: string;
  league: LeagueType;
  overall: number;
  potential: number;
  archetype: string;
  attributes: PlayerAttributes;
  badges: PlayerBadge[];
  nba2kMeta?: NBA2KRatingMeta;
  contract?: PlayerContract;
  portraitUrl?: string;
  dataProvenance: DataProvenance;
  attributesProvenance: DataProvenance;
  dataStatus?: DataStatus;
  ratingContext?: RatingContext;
  sourceUrl?: string;
  lastVerifiedAt?: string;
  highSchoolClassYear?: number; // e.g., 2026, 2027, 2028
  heightDisplayOverride?: string; // e.g., "Not Listed" when unverified
  isUser?: boolean;
  fatigue: number; // 0..100
  recentForm: number; // -5..+5 bounded temporary form adjustment (never mutates base attributes)
  injury: PlayerInjury | null;
  seasonStats: PlayerSeasonStats;
  careerStats: PlayerSeasonStats;
  competitionStats?: Partial<Record<CompetitionStatBucket, PlayerSeasonStats>>;
  teamSplits?: Record<string, PlayerSeasonStats>;
  simRole?: PlayerOffensiveRole;
  simTendencies?: Partial<SimPlayerTendencies>;
  rosterStatus?: CanonicalRosterStatus;
  historicalAvailability?: HistoricalAvailabilityRecord;
  roleMastery?: Partial<Record<RoleMasteryKey, number>>;
  tendencyProvenance?: 'verified_real_world' | 'estimated_baseline' | 'generated_fictional' | 'evolved_simulated';
}

export interface RecruitingOffer {
  schoolId: string;
  tier: 'Elite' | 'Major' | 'Mid-Major' | 'Small D1';
  interestScore: number; // 0..100
  projectedRole: CollegeRole;
  projectedMinutes: number;
  scholarshipOffered: boolean;
  pitch: string;
}

export interface RecruitingProfile {
  stars: 2 | 3 | 4 | 5;
  nationalRank: number;
  positionRank: number;
  regionalRank: number;
  grade: number;
  potentialGrade: string;
  scoutingSummary: string;
  strengths: string[];
  weaknesses: string[];
  offers: RecruitingOffer[];
}

export interface CareerSeasonLog {
  seasonLabel: string;
  seasonYear: number;
  league: LeagueType;
  teamId: string;
  teamName: string;
  teamAbbr: string;
  classYear?: CollegeClassYear;
  role: string;
  overallAtEnd: number;
  stats: PlayerSeasonStats;
  awards: string[];
  teamRecord: string;
  postseasonResult: string;
  simEngineVersion?: string;
}

export interface MilestoneEntry {
  id: string;
  title: string;
  description: string;
  date: string;
  seasonLabel: string;
  league: LeagueType;
}

export interface DraftInfo {
  year: number;
  round: number; // 0 if undrafted
  pick: number; // 0 if undrafted
  draftedByTeamId: string;
  draftedByTeamName: string;
  draftGrade: string;
  agentName: string;
  combineScore: number;
}

export interface MyPlayerCareerMeta {
  playerId: string;
  dateOfBirth: string;
  country: string;
  hometown: string;
  stateOrRegion: string;
  highSchool: string;
  secondaryHand: HandPreference;
  shoeSize: number;
  playStyle: string;
  overdriveEnabled: boolean;
  experienceXp: number;
  reputation: number; // 0..100
  coachTrust: number; // 0..100
  fanPopularity: number; // 0..100
  collegeRole: CollegeRole;
  nbaRole: NBARole;
  manualRoleOverride: string | null;
  collegeYearsCompleted: number;
  redshirtUsed: boolean;
  commitmentDate: string | null;
  commitmentCoachQuote: string | null;
  recruitingProfile: RecruitingProfile | null;
  draftInfo: DraftInfo | null;
  careerSeasons: CareerSeasonLog[];
  gameLog: GameLogEntry[];
  milestones: MilestoneEntry[];
  awards: { season: string; league: LeagueType; award: string }[];
  championships: { season: string; league: LeagueType; teamName: string }[];
  allStarSelections: number;
  allNbaSelections: number;
  retiredJerseys: { teamId: string; teamName: string; number: number; year: number }[];
  hallOfFameInducted: boolean;
  legacyScore: number;
  pathway?: GlobalCareerPathway;
  hsYearsCompleted?: number;
  intlYearsCompleted?: number;
  memberships?: PlayerTeamMembership[];
}

export interface TeamRecord {
  wins: number;
  losses: number;
  confWins: number;
  confLosses: number;
  homeWins: number;
  homeLosses: number;
  awayWins: number;
  awayLosses: number;
  neutralWins: number;
  neutralLosses: number;
  pointsFor: number;
  pointsAgainst: number;
  streak: number; // positive = W streak, negative = L streak
  last10: ('W' | 'L')[];
  offRating: number;
  defRating: number;
  netRating: number;
}

export interface CollegeConference {
  id: string;
  name: string;
  shortName: string;
  tier: 'Power' | 'Multi-Bid' | 'Mid-Major' | 'One-Bid';
  tournamentFormat: string;
  logoUrl?: string;
  primaryColor: string;
}

export interface CollegeTeam {
  id: string;
  officialName: string;
  commonName: string;
  mascot: string;
  abbr: string;
  city: string;
  state: string;
  conferenceId: string;
  primaryColor: string;
  secondaryColor: string;
  espnId?: number;
  logoUrl: string;
  logoSourceUrl: string;
  arena: string;
  arenaCapacity?: number;
  headCoach: string;
  coachVerified: boolean;
  coachingStyle: CoachingStyle;
  prestige: number; // 1..99
  pace: number; // 62..76
  nationalChampionships: number;
  rivals: string[];
  teamOverall: number;
  offStrength: number;
  defStrength: number;
  record: TeamRecord;
}

export interface NBATeam {
  id: string;
  name: string;
  city: string;
  fullName: string;
  abbr: string;
  conference: 'Eastern' | 'Western';
  division:
    | 'Atlantic'
    | 'Central'
    | 'Southeast'
    | 'Northwest'
    | 'Pacific'
    | 'Southwest';
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string;
  logoSourceUrl: string;
  arena: string;
  arenaCity: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  championships: number;
  pace: number;
  teamOverall: number;
  offStrength: number;
  defStrength: number;
  rivals: string[];
  record: TeamRecord;
  cupGroup: string;
  cupWins: number;
  cupLosses: number;
  cupPointDiff: number;
}

export interface PlayerBoxScore {
  playerId: string;
  playerName: string;
  position: Position;
  started: boolean;
  minutes: number;
  points: number;
  rebounds: number;
  offensiveRebounds: number;
  defensiveRebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  fouls: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  plusMinus: number;
  usagePct: number;
  gameScore: number;
  // Granular v2.0 tracking
  reboundChances?: number;
  contestedRebounds?: number;
  boxouts?: number;
  potentialAssists?: number;
  secondaryAssists?: number;
  passesLeadingToFoul?: number;
  onBallSteals?: number;
  passingLaneSteals?: number;
  looseBallSteals?: number;
  badPassTurnovers?: number;
  lostBallTurnovers?: number;
  offensiveFoulTurnovers?: number;
  violationTurnovers?: number;
  opponentFgm?: number;
  opponentFga?: number;
  opponentTpm?: number;
  opponentTpa?: number;
  contests?: number;
  turnoversForced?: number;
  possessionsOnCourt?: number;
  teamPointsWhileOn?: number;
  oppPointsWhileOn?: number;
  teamReboundsWhileOn?: number;
  oppReboundsWhileOn?: number;
  teamFgmWhileOn?: number;
  assistOpportunities?: number;
  passesLeadingToShots?: number;
  touches?: number;
  timeOfPossessionSec?: number;
  deflections?: number;
  alteredShots?: number;
  rimContests?: number;
  shotBreakdown?: PlayerShotBreakdown;
}

export interface TeamBoxScore {
  teamId: string;
  teamName: string;
  teamAbbr: string;
  points: number;
  quarterScores: number[];
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  offensiveRebounds: number;
  defensiveRebounds: number;
  rebounds: number;
  teamRebounds?: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  teamTurnovers?: number;
  fouls: number;
  pointsInPaint: number;
  fastBreakPoints: number;
  secondChancePoints: number;
  possessions: number;
  players: PlayerBoxScore[];
}

export interface GameBoxScore {
  gameId: string;
  seed?: number;
  date: string;
  seasonLabel: string;
  league: LeagueType;
  competitionType:
    | 'HS Regular Season'
    | 'HS District/Regional'
    | 'HS State Playoffs'
    | 'HS National Showcase'
    | 'Nonconference'
    | 'Conference'
    | 'Conference Tournament'
    | 'NCAA Tournament'
    | 'International Domestic'
    | 'EuroLeague'
    | 'Continental Cup'
    | 'International Playoffs'
    | 'NBA Regular Season'
    | 'NBA Cup'
    | 'NBA Play-In'
    | 'NBA Playoffs'
    | 'NBA Finals'
    | 'All-Star Game';
  rulesetId?: CompetitionRulesetId;
  competitionId?: string;
  neutralSite: boolean;
  overtimePeriods: number;
  home: TeamBoxScore;
  away: TeamBoxScore;
  mvpPlayerId: string;
  mvpPlayerName: string;
  summary: string;
  playByPlay?: PlayByPlayEvent[];
  shots?: ShotEvent[];
  highlights?: GameHighlight[];
  filmRoomNotes?: string[];
  homeScheme?: DefensiveScheme;
  awayScheme?: DefensiveScheme;
  largestLeadHome?: number;
  largestLeadAway?: number;
  leadChanges?: number;
  simEngineVersion?: string;
}

export type OffensiveActionType =
  | 'High Pick-and-Roll'
  | 'Side Pick-and-Roll'
  | 'Pick-and-Pop'
  | 'Pick-and-Slip'
  | 'Isolation'
  | 'Post-Up'
  | 'Dribble Handoff'
  | 'Off-Ball Screen'
  | 'Flare Screen'
  | 'Pin-Down'
  | 'Backdoor Cut'
  | 'Basket Cut'
  | 'Spot-Up'
  | 'Transition Attack'
  | 'Early Offense'
  | 'Drive-and-Kick'
  | 'Swing-Swing Motion'
  | 'Offensive Putback'
  | 'Mismatch Hunt'
  | 'Late-Clock Bailout';

export type DefensiveScheme =
  | 'Man-to-Man'
  | 'Switch-Heavy'
  | 'Drop Coverage'
  | 'Blitz Ball Handler'
  | 'Zone 2-3'
  | 'Pack the Paint'
  | 'Perimeter Denial'
  | 'Full-Court Press';

export type ShotZone =
  | 'Restricted Area'
  | 'In The Paint'
  | 'Short Midrange'
  | 'Long Midrange'
  | 'Left Corner 3'
  | 'Right Corner 3'
  | 'Left Wing 3'
  | 'Right Wing 3'
  | 'Top of Key 3'
  | 'Deep 3';

export interface ShotEvent {
  id: string;
  period: number;
  clock: string;
  teamId: string;
  playerId: string;
  playerName: string;
  defenderName: string;
  zone: ShotZone;
  action: OffensiveActionType;
  x: number; // 0..100 court width
  y: number; // 0..94 half-court depth (0 = baseline, 50 = halfcourt)
  made: boolean;
  points: 0 | 2 | 3;
  shotQuality: number; // 0..100 expected quality
  assistedBy?: string;
  assistEventId?: string;
  madeShotEventId?: string;
}

export interface PlayByPlayEvent {
  id: string;
  possessionIndex: number;
  period: number;
  clock: string;
  teamId: string;
  teamAbbr: string;
  type: 'score' | 'miss' | 'turnover' | 'foul' | 'block' | 'timeout' | 'sub' | 'period' | 'highlight';
  action?: OffensiveActionType;
  text: string;
  homeScore: number;
  awayScore: number;
  actorId?: string;
  isKeyMoment?: boolean;
  pointsScored?: number;
}

export interface GameHighlight {
  id: string;
  period: number;
  clock: string;
  label: string;
  description: string;
  playerId?: string;
}

export interface PregamePlan {
  offensiveRole:
    | 'Balanced'
    | 'Run the Offense'
    | 'Prioritize Scoring'
    | 'Create for Teammates'
    | 'Attack Mismatches'
    | 'Space the Floor'
    | 'Establish the Post';
  gameApproach: 'Balanced' | 'Aggressive' | 'Patient' | 'Push Tempo' | 'Protect Possessions';
  defensiveAssignment:
    | 'Team Defense'
    | 'Guard Primary Creator'
    | 'Deny Best Shooter'
    | 'Protect the Paint'
    | 'Switch Everything';
  personalFocus:
    | 'Balanced'
    | 'Attack the Basket'
    | 'Catch-and-Shoot'
    | 'Limit Turnovers'
    | 'Crash the Glass'
    | 'Set Defensive Tone';
  defensiveScheme?: DefensiveScheme;
}

export type PersonalityArchetype =
  | 'Humble & Team-First'
  | 'Confident & Outspoken'
  | 'Quiet Professional'
  | 'Competitive Leader'
  | 'Media-Friendly';

export type TrainingFocus =
  | 'Balanced'
  | 'Shooting Specialist'
  | 'Finishing Craft'
  | 'Playmaking IQ'
  | 'Defensive Lockdown'
  | 'Physical Conditioning'
  | 'Recovery First';

export interface PlayerTendencies {
  rimRate: number;
  midRate: number;
  threeRate: number;
  catchAndShootBias: number;
  passFirst: number;
  dunkBias: number;
  postBias: number;
  defensiveGamble: number;
  reboundCrash: number;
  clutchWillingness: number;
  isEstimated: boolean;
}

export interface RelationshipEntry {
  personId: string;
  name: string;
  roleLabel: string; // e.g. "Head Coach", "Team Captain", "Veteran Mentor", "Backcourt Partner"
  teamId: string;
  trust: number; // 0..100
  chemistry: number; // 0..100
  isMentor?: boolean;
  lastInteractionDate?: string;
}

export interface CareerGoal {
  id: string;
  scope: 'Short-Term' | 'Season';
  title: string;
  description: string;
  metric: 'ppg' | 'apg' | 'rpg' | 'fgPct' | 'wins' | 'coachTrust' | 'starter' | 'cleanGames' | 'training';
  targetValue: number;
  currentValue: number;
  completed: boolean;
  rewardText: string;
}

export interface StorylineEntry {
  id: string;
  title: string;
  category: 'Role' | 'Rivalry' | 'Media' | 'Locker Room' | 'Draft' | 'Legacy' | 'College Life';
  status: 'Active' | 'Resolved';
  summary: string;
  startedDate: string;
  resolvedDate?: string;
  outcomeNote?: string;
  pendingPrompt?: {
    question: string;
    choices: {
      id: string;
      label: string;
      tone: string;
      trustDelta: number;
      chemistryDelta: number;
      popularityDelta: number;
      confidenceDelta: number;
      resultSummary: string;
    }[];
  };
}

export interface BrandDeal {
  id: string;
  type: 'NIL' | 'Endorsement';
  brandName: string;
  category: string;
  annualValueK: number; // thousands USD (fictionalized in-game value)
  seasonsRemaining: number;
  active: boolean;
  requirement: string;
  pitch: string;
}

export interface AgentProfile {
  name: string;
  negotiation: number; // 1..99
  brandNetwork: number;
  marketInsight: number;
  style: string;
}

export interface AcademicStatus {
  gpa: number; // 2.0..4.0
  standing: 'Honor Roll' | 'Good Standing' | 'Academic Watch';
  studySessionsCompleted: number;
  nextMilestone: string;
}

export interface WeeklyCalendarActivity {
  id: string;
  dayOffset: number;
  date: string;
  type: 'Game' | 'Practice' | 'Training' | 'Recovery' | 'Film Study' | 'Coach Meeting' | 'Media' | 'Academics' | 'NIL / Brand';
  title: string;
  completed: boolean;
  fatigueDelta: number;
  summary: string;
}

export interface CareerTimelineEvent {
  id: string;
  date: string;
  seasonLabel: string;
  league: LeagueType;
  category: 'Recruiting' | 'Debut' | 'Breakout' | 'Award' | 'Draft' | 'Transaction' | 'Championship' | 'Milestone' | 'Storyline';
  title: string;
  description: string;
  boxScoreId?: string;
}

export interface TeamLineupOverride {
  starterIds: string[]; // up to 5
  minutesTargets: Record<string, number>;
  paceOverride?: number;
  coachingStyleOverride?: CoachingStyle;
  defensiveScheme?: DefensiveScheme;
}

export type FrontOfficeStrategy = 'Contending' | 'Win-Now' | 'Retooling' | 'Rebuilding';

export interface ScheduledGame {
  id: string;
  day: number; // season day index
  date: string;
  league: LeagueType;
  homeTeamId: string;
  awayTeamId: string;
  isConferenceGame?: boolean;
  isCupGame?: boolean;
  neutralSite?: boolean;
  competitionType: GameBoxScore['competitionType'];
  competitionId?: string;
  rulesetId?: CompetitionRulesetId;
  played: boolean;
  homeScore?: number;
  awayScore?: number;
  boxScoreId?: string;
}

export interface GameLogEntry {
  gameId: string;
  date: string;
  seasonLabel: string;
  league: LeagueType;
  competitionType: GameBoxScore['competitionType'];
  teamId: string;
  opponentId: string;
  opponentAbbr: string;
  opponentName: string;
  isHome: boolean;
  result: 'W' | 'L';
  teamScore: number;
  opponentScore: number;
  stats: PlayerBoxScore;
  grade: string;
}

export interface TournamentMatchup {
  id: string;
  round: number;
  roundName: string;
  region?: 'East' | 'West' | 'South' | 'Midwest' | 'First Four' | 'Final Four';
  slot: number;
  seedA?: number;
  seedB?: number;
  teamAId: string | null;
  teamBId: string | null;
  scoreA?: number;
  scoreB?: number;
  winnerId: string | null;
  boxScoreId?: string;
  nextMatchupId?: string;
  nextSlot?: 'A' | 'B';
}

export interface ConferenceTournament {
  conferenceId: string;
  conferenceName: string;
  format: string;
  participants: { seed: number; teamId: string }[];
  matchups: TournamentMatchup[];
  championId: string | null;
  mvpPlayerId: string | null;
  completed: boolean;
}

export interface MarchMadnessSelection {
  autoQualifiers: { conferenceId: string; teamId: string; seed: number }[];
  atLarge: { teamId: string; seed: number; resumeScore: number }[];
  lastFourIn: string[];
  firstFourOut: string[];
  seeds: Record<string, { seed: number; region: 'East' | 'West' | 'South' | 'Midwest' }>;
}

export interface MarchMadnessState {
  seasonLabel: string;
  selection: MarchMadnessSelection;
  matchups: TournamentMatchup[];
  championId: string | null;
  mopPlayerId: string | null;
  completed: boolean;
}

export interface PlayoffSeries {
  id: string;
  round: 1 | 2 | 3 | 4; // 1=R1, 2=Conf Semi, 3=Conf Finals, 4=Finals
  conference: 'Eastern' | 'Western' | 'Finals';
  highSeed: number;
  lowSeed: number;
  highTeamId: string;
  lowTeamId: string;
  highWins: number;
  lowWins: number;
  winnerId: string | null;
  games: { gameNumber: number; homeTeamId: string; homeScore: number; awayScore: number; boxScoreId: string }[];
}

export interface NBACupState {
  seasonLabel: string;
  groups: Record<string, string[]>; // East A/B/C, West A/B/C
  knockoutMatchups: TournamentMatchup[];
  championId: string | null;
  mvpPlayerId: string | null;
  completed: boolean;
}

export interface AllStarWeekendState {
  seasonLabel: string;
  completed: boolean;
  eastStarters: string[];
  eastReserves: string[];
  westStarters: string[];
  westReserves: string[];
  userFanVotes: number;
  gameScore?: { east: number; west: number };
  allStarMvpId?: string;
  threePointWinnerId?: string;
  threePointScore?: number;
  dunkWinnerId?: string;
  dunkScore?: number;
}

export interface PlayInMatchup {
  id: string;
  conference: 'Eastern' | 'Western';
  label: string;
  teamAId: string | null;
  teamBId: string | null;
  scoreA?: number;
  scoreB?: number;
  winnerId: string | null;
  loserId: string | null;
  boxScoreId?: string;
}

export interface NBAPlayoffsState {
  seasonLabel: string;
  playInCompleted: boolean;
  playInMatchups: PlayInMatchup[];
  eastSeeds: string[]; // 1..8
  westSeeds: string[]; // 1..8
  series: PlayoffSeries[];
  championId: string | null;
  finalsMvpId: string | null;
  completed: boolean;
}

export interface DraftProspect {
  playerId: string;
  name: string;
  position: Position;
  age: number;
  collegeName: string;
  overall: number;
  potential: number;
  archetype: string;
  projectedRange: string;
  tier: 'Lottery' | 'First Round' | 'Second Round' | 'Undrafted';
  collegePpg: number;
  collegeRpg: number;
  collegeApg: number;
  scoutingReport: string;
  isUser?: boolean;
}

export interface DraftPickResult {
  round: 1 | 2;
  pick: number;
  teamId: string;
  teamAbbr: string;
  prospect: DraftProspect;
  grade: string;
}

export interface NBADraftState {
  year: number;
  lotteryOrder: string[]; // 30 team IDs in draft order
  prospects: DraftProspect[];
  picks: DraftPickResult[];
  currentPickIndex: number;
  userDeclared: boolean;
  userAgent: string | null;
  userInterviewsCompleted: string[];
  combineScore: number | null;
  completed: boolean;
}

export interface TradeRecord {
  id: string;
  date: string;
  seasonLabel: string;
  teamAId: string;
  teamBId: string;
  teamASentPlayerIds: string[];
  teamBSentPlayerIds: string[];
  summary: string;
  involvedUser: boolean;
}

export interface FreeAgentOffer {
  id: string;
  teamId: string;
  teamName: string;
  annualSalaryM: number;
  years: number;
  option: 'None' | 'Team Option' | 'Player Option';
  projectedRole: NBARole;
  pitch: string;
}

export interface NewsItem {
  id: string;
  date: string;
  seasonLabel: string;
  category:
    | 'High School'
    | 'NCAA'
    | 'International'
    | 'NBA'
    | 'Recruiting'
    | 'Draft'
    | 'Transactions'
    | 'Awards'
    | 'Career';
  headline: string;
  summary: string;
  author: string;
  relatedTeamId?: string;
  relatedPlayerId?: string;
  isSimulatedEvent?: boolean;
}

export interface SeasonAwardWinner {
  awardName: string;
  playerId: string;
  playerName: string;
  teamId: string;
  teamAbbr: string;
  statLine: string;
  isOfficialRealAward: boolean;
}

export interface SeasonAwardsSummary {
  seasonLabel: string;
  league: LeagueType;
  individual: SeasonAwardWinner[];
  allTeams: { teamName: string; playerIds: string[] }[];
  statLeaders: { category: string; playerId: string; playerName: string; teamAbbr: string; value: string }[];
}

export interface LeagueRecordEntry {
  id: string;
  scope: 'NCAA' | 'NBA';
  category: 'Single Game' | 'Single Season' | 'Career';
  metric: string;
  value: number;
  displayValue: string;
  holderId: string;
  holderName: string;
  teamAbbr: string;
  seasonLabel: string;
  date?: string;
  isHistoricalBaseline?: boolean;
}

export interface HistoricalSeasonRecord {
  seasonLabel: string;
  seasonYear: number;
  ncaaChampionId: string;
  ncaaChampionName: string;
  ncaaMopName: string;
  ncaaPoyName: string;
  nbaChampionId: string;
  nbaChampionName: string;
  nbaFinalsMvpName: string;
  nbaMvpName: string;
  nbaCupChampionName: string;
  draftNumberOnePick: string;
  simEngineVersion?: string;
}

export interface GameSettings {
  injuriesEnabled: boolean;
  injuryFrequency: 'Low' | 'Normal' | 'High';
  sandboxDirectSchoolPick: boolean;
  sandboxManualRole: boolean;
  overdriveAttributes: boolean;
  simDetailLevel: 'Standard' | 'Detailed';
  autoSave: boolean;
  darkMode: boolean;
  careerPreset?: 'Sandbox' | 'Balanced Career' | 'Authentic Simulation';
  fatigueImpact?: 'Low' | 'Normal' | 'High';
  tradeFrequency?: 'Low' | 'Normal' | 'High';
  coachStrictness?: 'Relaxed' | 'Balanced' | 'Demanding';
  storylineFrequency?: 'Low' | 'Normal' | 'High';
  audioEnabled?: boolean;
  realismPreset?: RealismPresetId;
  timelineMode?: TimelineMode;
}

export interface CareerLifeState {
  confidence: number; // 0..100
  composure: number; // 0..100
  teamChemistry: number; // 0..100
  readiness: number; // 0..100 (boosted by practice/film/recovery)
  personality: PersonalityArchetype;
  trainingFocus: TrainingFocus;
  weeklyActionsRemaining: number; // e.g. 3 actions before next game
  lastActivityDay: number;
  defaultGamePlan: PregamePlan;
  academics: AcademicStatus;
  agent: AgentProfile | null;
  brandDeals: BrandDeal[];
  relationships: RelationshipEntry[];
  goals: CareerGoal[];
  storylines: StorylineEntry[];
  timeline: CareerTimelineEvent[];
  weeklyLog: WeeklyCalendarActivity[];
  userShotHistory: ShotEvent[];
  trainingSessionsTotal: number;
  coachPromise: { description: string; targetDate: string; fulfilled: boolean | null } | null;
}

export type CompetitionRulesetId =
  | 'HS_NFHS'
  | 'HS_PREP'
  | 'GRASSROOTS_CLUB'
  | 'JUCO_NJCAA'
  | 'NCAA_D1'
  | 'NCAA_D2'
  | 'NCAA_D3'
  | 'NAIA_COLLEGE'
  | 'FIBA_PRO'
  | 'INTL_ACADEMY'
  | 'G_LEAGUE_PRO'
  | 'NBA_SUMMER_LEAGUE'
  | 'NBA_PRO'
  | 'NCAA_W_D1'
  | 'WNBA_PRO'
  | 'FIBA_WOMEN_PRO'
  | 'FIBA_NATIONAL_TEAM'
  | 'ERA_1970S_PRE3PT'
  | 'ERA_1980S_NBA'
  | 'ERA_1990S_PHYSICAL'
  | 'ERA_2000S_DEADBALL'
  | 'ERA_2010S_PACE_SPACE'
  | 'ERA_2020S_MODERN';

export interface CompetitionRuleset {
  id: CompetitionRulesetId;
  name: string;
  leagueType: LeagueType;
  periods: number;
  periodMinutes: number;
  overtimeMinutes: number;
  shotClockSeconds: number | null;
  foulLimit: number;
  threePointDistanceFeet: string;
  teamMinutesRegulation: number;
  avgPossessionsPerTeam: number;
  paceBaseline: number;
  scoringMultiplier: number;
  threePointEnabled?: boolean;
  threePointVolumeMultiplier?: number;
  foulRateMultiplier?: number;
  description: string;
}

export interface SourceRecord {
  id: string;
  name: string;
  url: string;
  retrievedAt: string;
  tier: 'Official' | 'League' | 'Reputable' | 'Internal Model';
  notes: string;
}

export interface LogoAssetMeta {
  logoUrl: string | null;
  status: 'VERIFIED_OFFICIAL_CDN' | 'FALLBACK_MONOGRAM';
  sourceUrl?: string;
}

export interface StateAssociation {
  stateCode: string; // 'AL'..'WY' + 'DC'
  stateName: string;
  associationAbbr: string;
  associationName: string;
  websiteUrl: string;
  classifications: string[];
  shotClockAdopted: boolean;
  shotClockSeconds: number | null;
  region: 'Northeast' | 'Midwest' | 'South' | 'West';
}

export interface HighSchoolTeam {
  id: string;
  officialName: string;
  commonName: string;
  mascot: string;
  abbr: string;
  city: string;
  stateCode: string;
  stateName: string;
  schoolType: 'Public' | 'Private' | 'Catholic' | 'Independent' | 'Prep' | 'Academy';
  entityType: 'HIGH_SCHOOL' | 'PREP_SCHOOL' | 'ACADEMY';
  associationAbbr: string;
  classification: string;
  conferenceOrCircuit: string;
  primaryColor: string;
  secondaryColor: string;
  logoMeta: LogoAssetMeta;
  arenaOrGym: string;
  headCoach: string;
  coachStatus: DataStatus;
  coachingStyle: CoachingStyle;
  prestige: number; // 1..99
  pace: number; // 58..74
  stateTitles: number;
  nationalRankSeed?: number;
  notableAlumni: string[];
  teamOverall: number;
  offStrength: number;
  defStrength: number;
  dataStatus: DataStatus;
  rosterCompleteness: RosterCompleteness;
  verifiedRosterCount: number;
  sourceName: string;
  sourceUrl: string;
  lastVerifiedAt: string;
  record: TeamRecord;
}

export interface InternationalCountry {
  code: string; // ISO-2 or FIBA code e.g. 'ES', 'GR', 'FR', 'AU', 'JP'
  name: string;
  region: 'Europe' | 'Asia-Pacific' | 'Africa' | 'Americas';
  fibaZone: 'FIBA Europe' | 'FIBA Asia' | 'FIBA Oceania' | 'FIBA Africa' | 'FIBA Americas';
  federationName: string;
  flagCode: string;
  primaryLeagueIds: string[];
}

export interface InternationalLeague {
  id: string;
  name: string;
  shortName: string;
  countryCode: string | 'CONTINENTAL';
  region: 'Europe' | 'Asia-Pacific' | 'Africa' | 'Americas';
  tier: 'Tier A Continental' | 'Tier B Major Domestic' | 'Tier C Regional Pro';
  competitionFormat: 'Domestic League' | 'Continental League' | 'Continental Cup';
  rulesetId: CompetitionRulesetId;
  seasonFormat: string;
  playoffFormat: string;
  hasPromotionRelegation: boolean;
  primaryColor: string;
  sourceUrl: string;
  lastVerifiedAt: string;
  dataStatus: DataStatus;
}

export interface InternationalClub {
  id: string;
  canonicalName: string;
  shortName: string;
  abbr: string;
  city: string;
  countryCode: string;
  countryName: string;
  region: 'Europe' | 'Asia-Pacific' | 'Africa' | 'Americas';
  domesticLeagueId: string;
  continentalLeagueIds: string[]; // Canonical club competes in domestic + continental simultaneously
  primaryColor: string;
  secondaryColor: string;
  logoMeta: LogoAssetMeta;
  arena: string;
  arenaCapacity?: number;
  headCoach: string;
  coachStatus: DataStatus;
  coachingStyle: CoachingStyle;
  prestige: number; // 1..99
  pace: number; // 64..78
  domesticTitles: number;
  continentalTitles: number;
  teamOverall: number;
  offStrength: number;
  defStrength: number;
  dataStatus: DataStatus;
  rosterCompleteness: RosterCompleteness;
  verifiedRosterCount: number;
  sourceName: string;
  sourceUrl: string;
  lastVerifiedAt: string;
  record: TeamRecord; // Domestic season record
  continentalRecord: TeamRecord; // EuroLeague / Continental record
}

export interface PlayerTeamMembership {
  id: string;
  playerId: string;
  teamId: string;
  teamName: string;
  league: LeagueType;
  competitionName: string;
  seasonLabel: string;
  startDate: string;
  endDate?: string;
  role: string;
  status: 'Active' | 'Completed' | 'Transferred' | 'Loaned' | 'Drafted';
}

export interface HighSchoolPlayoffBracket {
  seasonLabel: string;
  title: string;
  stateOrCircuit: string;
  participants: { seed: number; teamId: string }[];
  matchups: TournamentMatchup[];
  championId: string | null;
  mvpPlayerId: string | null;
  completed: boolean;
}

export interface InternationalPlayoffState {
  seasonLabel: string;
  continentalTitle: string;
  continentalMatchups: TournamentMatchup[];
  continentalChampionId: string | null;
  continentalMvpId: string | null;
  domesticChampions: Record<string, { teamId: string; teamName: string; mvpName: string }>;
  userPlayoffMatchups: TournamentMatchup[];
  userPlayoffTitle: string;
  userPlayoffChampionId: string | null;
  completed: boolean;
}

export interface InternationalContractOffer {
  id: string;
  clubId: string;
  clubName: string;
  countryName: string;
  leagueName: string;
  annualSalaryUsdK: number; // e.g., 450 = $450K/yr (estimated simulation salary)
  years: number;
  projectedRole: string;
  hasNbaOutClause: boolean;
  pitch: string;
}

export interface DataReviewQueueItem {
  id: string;
  entityType: TeamEntityType;
  entityId: string;
  entityName: string;
  issueType: 'ROSTER_UNAVAILABLE' | 'PARTIAL_ROSTER' | 'UNVERIFIED_COACH' | 'FALLBACK_LOGO';
  severity: 'Info' | 'Review';
  details: string;
}

export interface CareerState {
  version: number;
  slotId: number;
  saveName: string;
  lastSavedAt: string;
  seasonYear: number; // 2026 => "2025-26"
  seasonLabel: string; // e.g. "2025–26"
  currentDay: number;
  currentDate: string;
  stage: CareerStage;
  myPlayer: MyPlayerCareerMeta;
  careerLife?: CareerLifeState;
  lineupOverrides?: Record<string, TeamLineupOverride>;
  nbaStrategies?: Record<string, FrontOfficeStrategy>;
  players: Record<string, Player>;
  collegeConferences: CollegeConference[];
  collegeTeams: Record<string, CollegeTeam>;
  nbaTeams: Record<string, NBATeam>;
  highSchoolTeams?: Record<string, HighSchoolTeam>;
  intlCountries?: InternationalCountry[];
  intlLeagues?: InternationalLeague[];
  intlClubs?: Record<string, InternationalClub>;
  highSchoolSchedule?: ScheduledGame[];
  intlSchedule?: ScheduledGame[];
  collegeSchedule: ScheduledGame[];
  nbaSchedule: ScheduledGame[];
  boxScores: Record<string, GameBoxScore>;
  hsPlayoffs?: HighSchoolPlayoffBracket | null;
  intlPlayoffs?: InternationalPlayoffState | null;
  intlOffers?: InternationalContractOffer[];
  hsAwards?: SeasonAwardsSummary[];
  intlAwards?: SeasonAwardsSummary[];
  conferenceTournaments: Record<string, ConferenceTournament>;
  marchMadness: MarchMadnessState | null;
  nbaCup: NBACupState | null;
  allStarWeekend: AllStarWeekendState | null;
  nbaPlayoffs: NBAPlayoffsState | null;
  nbaDraft: NBADraftState | null;
  freeAgentOffers: FreeAgentOffer[];
  transferOffers: RecruitingOffer[];
  trades: TradeRecord[];
  news: NewsItem[];
  collegeAwards: SeasonAwardsSummary[];
  nbaAwards: SeasonAwardsSummary[];
  records: LeagueRecordEntry[];
  history: HistoricalSeasonRecord[];
  settings: GameSettings;
  simEngineVersion?: string;
  timelineMode?: TimelineMode;
  realismPreset?: RealismPresetId;
  dataSnapshotDate?: string;
  personalPriorities?: PersonalPriorityId[];
  pinnedMomentIds?: string[];
  favoritePlayerIds?: string[];
  favoriteTeamIds?: string[];
  signatureMoments?: SignatureMomentRecord[];
  playerRivalries?: PlayerRivalryMemory[];
}

export interface SaveSlotMeta {
  slotId: number;
  exists: boolean;
  saveName?: string;
  playerName?: string;
  position?: Position;
  overall?: number;
  teamName?: string;
  seasonLabel?: string;
  stage?: CareerStage;
  lastSavedAt?: string;
}
