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

export type LeagueType = 'NCAA' | 'NBA';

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
  | 'RECRUITING'
  | 'COMMITMENT'
  | 'COLLEGE_SEASON'
  | 'COLLEGE_CONF_TOURNAMENT'
  | 'COLLEGE_MARCH_MADNESS'
  | 'COLLEGE_OFFSEASON'
  | 'TRANSFER_PORTAL'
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
  isUser?: boolean;
  fatigue: number; // 0..100
  recentForm: number; // -5..+5 bounded form adjustment
  injury: PlayerInjury | null;
  seasonStats: PlayerSeasonStats;
  careerStats: PlayerSeasonStats;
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
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  fouls: number;
  pointsInPaint: number;
  fastBreakPoints: number;
  secondChancePoints: number;
  possessions: number;
  players: PlayerBoxScore[];
}

export interface GameBoxScore {
  gameId: string;
  date: string;
  seasonLabel: string;
  league: LeagueType;
  competitionType:
    | 'Nonconference'
    | 'Conference'
    | 'Conference Tournament'
    | 'NCAA Tournament'
    | 'NBA Regular Season'
    | 'NBA Cup'
    | 'NBA Play-In'
    | 'NBA Playoffs'
    | 'NBA Finals'
    | 'All-Star Game';
  neutralSite: boolean;
  overtimePeriods: number;
  home: TeamBoxScore;
  away: TeamBoxScore;
  mvpPlayerId: string;
  mvpPlayerName: string;
  summary: string;
}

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
    | 'NCAA'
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
  players: Record<string, Player>;
  collegeConferences: CollegeConference[];
  collegeTeams: Record<string, CollegeTeam>;
  nbaTeams: Record<string, NBATeam>;
  collegeSchedule: ScheduledGame[];
  nbaSchedule: ScheduledGame[];
  boxScores: Record<string, GameBoxScore>;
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
