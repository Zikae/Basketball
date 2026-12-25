import { Position } from './basketball';
import { FranchisePhilosophy, PlayerOrgRole } from './franchise';

/**
 * Part 12 — League Operations, Front Office Intelligence, Contracts,
 * Trades, Free Agency & the NBA Economic Ecosystem.
 *
 * All financial rules are configurable (NBA-inspired simulation model;
 * clearly labeled as modeled approximation rather than official NBA CBA legal text).
 */

export type ContractStructureType = 'Flat' | 'Ascending' | 'Descending' | 'Frontloaded' | 'Custom';
export type BirdRightsType = 'Full Bird' | 'Early Bird' | 'Non-Bird' | 'None';
export type ContractStatusType = 'Active' | 'Expiring' | 'Option Pending' | 'RFA Qualifying' | 'Waived' | 'Bought Out' | 'Expired';
export type ContractSourceType =
  | 'Draft Rookie Scale'
  | 'Cap Space Signing'
  | 'Bird Rights Re-Sign'
  | 'Non-Taxpayer MLE'
  | 'Taxpayer MLE'
  | 'Room Exception'
  | 'Bi-Annual Exception'
  | 'Veteran Minimum'
  | 'Two-Way Deal'
  | 'Extension'
  | 'RFA Matched Offer Sheet'
  | 'Waiver Claim'
  | 'Existing Roster';

export interface ContractAnnualYear {
  seasonYear: number;
  salaryM: number;
  guaranteedM: number;
  nonGuaranteedM: number;
  option: 'None' | 'Player Option' | 'Team Option' | 'Early Termination';
  incentivesM?: number;
}

export interface PlayerContractHistoryEntry {
  contractId: string;
  teamId: string;
  teamName: string;
  startSeasonYear: number;
  endSeasonYear: number;
  totalValueM: number;
  annualSalaryM: number;
  type: 'Rookie Scale' | 'Standard' | 'Max' | 'Minimum' | 'Two-Way';
  source: ContractSourceType;
  outcome: 'Completed' | 'Extended' | 'Traded' | 'Waived' | 'Bought Out' | 'Option Declined' | 'Active';
}

export interface LeagueFinancialConfig {
  configName: string;
  isModeledApproximation: true;
  seasonYear: number;
  annualCapGrowthRate: number; // e.g., 0.065 (6.5% yearly growth)
  salaryCapM: number;
  luxuryTaxM: number;
  firstApronM: number;
  secondApronM: number;
  minimumTeamSalaryPct: number; // e.g., 0.90 (90% of cap)
  maxContractPctByExp: {
    under7Yrs: number; // 0.25
    sevenToNineYrs: number; // 0.30
    tenPlusYrs: number; // 0.35
  };
  maxContractYearsBird: number; // 5
  maxContractYearsNonBird: number; // 4
  minContractYears: number; // 1
  veteranMinByExpM: {
    rookie: number;
    exp1to2: number;
    exp3to5: number;
    exp6to9: number;
    exp10Plus: number;
  };
  twoWaySalaryM: number;
  maxRosterSize: number; // 15
  minActiveRosterSize: number; // 12 (hard floor 9 in relaxed scenarios)
  incompleteRosterChargeThreshold: number; // 12 players
  maxTwoWaySlots: number; // 3
  exceptions: {
    nonTaxpayerMleM: number;
    taxpayerMleM: number;
    roomExceptionM: number;
    biAnnualExceptionM: number;
  };
  salaryMatching: {
    standardPct: number; // 1.25
    standardCushionM: number; // 2.5
    firstApronPct: number; // 1.10
    firstApronCushionM: number; // 0.25
    secondApronPct: number; // 1.00
    secondApronCushionM: number; // 0.10
  };
  maxCashInTradeM: number; // 6.5
  tradeDeadlineDay: number; // e.g., Day 112 (~early Feb)
  waiverClaimPeriodDays: number; // 2 days
  rookieScaleFirstRoundM: number[]; // 30 slots (pick #1..#30 Year 1 salary in $M)
  rookieScaleSecondRoundM: number;
  extensionMaxAnnualRaisePct: number; // 0.08
  birdRightsYearsRequired: number; // 3
  earlyBirdYearsRequired: number; // 2
}

export interface DeadCapEntry {
  id: string;
  playerId: string;
  playerName: string;
  reason: 'Waived' | 'Stretch Waive' | 'Buyout';
  createdSeasonYear: number;
  remainingBySeason: Record<number, number>; // seasonYear -> $M hit
}

export interface CapHoldEntry {
  id: string;
  playerId: string;
  playerName: string;
  holdType: 'Bird Rights' | 'Early Bird' | 'Non-Bird' | 'RFA Qualifying Offer' | 'First Round Pick' | 'Incomplete Roster Charge';
  amountM: number;
  renounceable: boolean;
}

export interface TeamExceptionSlot {
  id: string;
  name: 'Cap Space' | 'Non-Taxpayer MLE' | 'Taxpayer MLE' | 'Room Exception' | 'Bi-Annual Exception' | 'Veteran Minimum' | 'Trade Exception';
  totalAmountM: number;
  remainingAmountM: number;
  available: boolean;
  blockedReason?: string;
}

export interface TeamYearProjection {
  seasonYear: number;
  seasonLabel: string;
  projectedCapM: number;
  projectedTaxM: number;
  guaranteedM: number;
  nonGuaranteedM: number;
  playerOptionM: number;
  teamOptionM: number;
  deadCapM: number;
  totalCommittedM: number;
  projectedCapSpaceM: number;
  activeContractsCount: number;
}

export interface TeamSalaryLedger {
  teamId: string;
  seasonYear: number;
  guaranteedSalaryM: number;
  nonGuaranteedSalaryM: number;
  activePayrollM: number;
  deadCapM: number;
  capHoldsM: number;
  incompleteRosterChargeM: number;
  totalCapObligationsM: number; // active + dead + holds + incomplete charges (used for true cap space)
  taxPayrollM: number; // active + dead (used for luxury tax & apron thresholds)
  availableCapSpaceM: number;
  floorShortfallM: number;
  luxuryTaxSpaceM: number;
  firstApronSpaceM: number;
  secondApronSpaceM: number;
  estimatedTaxBillM: number;
  isOverCap: boolean;
  isTaxpayer: boolean;
  isFirstApron: boolean;
  isSecondApron: boolean;
  apronStatusLabel: 'Under Cap' | 'Over Cap' | 'Luxury Tax' | 'First Apron' | 'Second Apron';
  activeRestrictions: string[];
  activeRosterCount: number;
  twoWayCount: number;
  remainingRosterSpots: number;
  remainingTwoWaySpots: number;
  expiringTotalM: number;
  capHolds: CapHoldEntry[];
  deadCapEntries: DeadCapEntry[];
  exceptions: TeamExceptionSlot[];
  projections: TeamYearProjection[]; // 4 seasons (current + 3 future)
  flexibilityScore: number; // 0..100
}

export interface MarketComparableContract {
  playerId: string;
  playerName: string;
  position: Position;
  age: number;
  overall: number;
  teamAbbr: string;
  annualSalaryM: number;
  totalYears: number;
  totalValueM: number;
  ppg: number;
  similarityScore: number; // 0..100
}

export interface PlayerMarketValuation {
  playerId: string;
  expectedAnnualSalaryM: number;
  minAcceptableSalaryM: number;
  preferredYears: number;
  minAcceptableYears: number;
  maxAcceptableYears: number;
  tierLabel: 'Supermax / Franchise' | 'All-Star Max' | 'High-End Starter' | 'Quality Starter' | 'Key Rotation / MLE' | 'Role / Bench' | 'Minimum / Two-Way';
  demandScore: number; // 0..100
  surplusValueM: number; // expected - actual current salary
  efficiencyGrade: 'A+' | 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D' | 'F';
  efficiencyTag: 'Elite Bargain' | 'Valuable Rookie Deal' | 'Surplus Value' | 'Fair Market' | 'Slight Overpay' | 'Heavy Commitment';
  preferenceWeights: {
    money: number;
    winning: number;
    role: number;
    loyalty: number;
    development: number;
  };
  factors: string[];
  comparables: MarketComparableContract[];
}

export type NegotiationOutcome = 'Accepted' | 'Counteroffer' | 'Rejected';
export type NegotiationReasonCode =
  | 'ACCEPTED'
  | 'NEEDS_MORE_MONEY'
  | 'WANTS_LONGER_TERM'
  | 'WANTS_SHORTER_TERM'
  | 'NEEDS_CLEARER_ROLE'
  | 'PREFERS_CONTENDER'
  | 'LOW_GUARANTEED_MONEY'
  | 'PREFERS_OTHER_OFFERS'
  | 'CAP_ILLEGAL'
  | 'NOT_ELIGIBLE';

export interface StructuredContractOffer {
  teamId: string;
  playerId: string;
  annualSalaryM: number;
  years: number;
  structure: ContractStructureType;
  guaranteedPct: number; // 0..100
  option: 'None' | 'Player Option' | 'Team Option';
  tradeKickerPct?: number; // 0..15
  noTradeClause?: boolean;
  promisedRole: PlayerOrgRole;
  isOfferSheet?: boolean; // for Restricted Free Agents
  exceptionUsed?: TeamExceptionSlot['name'];
}

export interface ContractNegotiationSession {
  id: string;
  playerId: string;
  teamId: string;
  kind: 'Extension' | 'FreeAgency' | 'RFAOfferSheet' | 'Buyout';
  round: number;
  maxRounds: number;
  status: 'Active' | 'Accepted' | 'Rejected' | 'Withdrawn';
  playerAsk: {
    annualSalaryM: number;
    years: number;
    minGuaranteedPct: number;
    preferredOption: 'None' | 'Player Option' | 'Team Option';
    preferredRole: PlayerOrgRole;
  };
  lastOffer?: StructuredContractOffer;
  lastResponseCode?: NegotiationReasonCode;
  lastResponseText: string;
  counterTerms?: {
    annualSalaryM: number;
    years: number;
    guaranteedPct: number;
    option: 'None' | 'Player Option' | 'Team Option';
  };
  createdDate: string;
  updatedDate: string;
}

export type FreeAgentClassification = 'UFA' | 'RFA' | 'Waived' | 'Two-Way Eligible' | 'Option Pending';

export interface FreeAgentMarketListing {
  playerId: string;
  classification: FreeAgentClassification;
  previousTeamId: string | null;
  qualifyingOfferM?: number;
  birdRightsTeamId?: string | null;
  interestedTeamIds: string[];
  competingOffers: {
    id: string;
    teamId: string;
    annualSalaryM: number;
    years: number;
    role: PlayerOrgRole;
    isOfferSheet: boolean;
    submittedDate: string;
  }[];
  pendingOfferSheet?: {
    id: string;
    offeringTeamId: string;
    originalTeamId: string;
    annualSalaryM: number;
    years: number;
    structure: ContractStructureType;
    option: 'None' | 'Player Option' | 'Team Option';
    matchDeadlineDay: number;
    status: 'Pending Match' | 'Matched' | 'Declined';
  };
  negotiationStatus: 'Open' | 'Negotiating' | 'Offer Sheet Pending' | 'Signed';
}

export interface WaiverWireEntry {
  id: string;
  playerId: string;
  waivingTeamId: string;
  waivedDate: string;
  waivedDay: number;
  clearsOnDay: number;
  remainingSalaryM: number;
  remainingYears: number;
  guaranteedRemainingM: number;
  claimingTeamIds: string[];
  status: 'On Waivers' | 'Claimed' | 'Cleared';
  claimedByTeamId?: string;
}

export type OrganizationalStrategy =
  | 'Championship Push'
  | 'Competitive Maintenance'
  | 'Contention Development'
  | 'Short-Term Playoff Pursuit'
  | 'Financial Reset'
  | 'Youth Development'
  | 'Rebuild'
  | 'Full Rebuild';

export interface OwnerProfile {
  name: string;
  competitiveExpectation: number; // 0..100
  financialPriority: number; // 0..100 (higher = profit/cost-conscious)
  patience: number; // 0..100
  luxuryTaxWillingness: number; // 0..100
  rebuildWillingness: number; // 0..100
  starAcquisitionPreference: number; // 0..100
  stabilityPreference: number; // 0..100
}

export interface GeneralManagerProfile {
  name: string;
  age: number;
  tenureSeasons: number;
  reputation: number; // 40..99
  jobSecurity: number; // 0..100
  ownerSatisfaction: number; // 0..100
  transactionScore: number; // 0..100
  draftScore: number; // 0..100
  financialScore: number; // 0..100
  developmentScore: number; // 0..100
  personalityArchetype: 'Aggressive Deal-Maker' | 'Analytics Architect' | 'Draft & Develop Purist' | 'Star Hunter' | 'Cap Strategist' | 'Balanced Builder';
}

export interface TeamFrontOfficeProfile {
  teamId: string;
  gm: GeneralManagerProfile;
  owner: OwnerProfile;
  strategy: OrganizationalStrategy;
  philosophy: FranchisePhilosophy;
  riskTolerance: number; // 0..100
  preferredRosterAge: number; // 22..31
  youthDevelopmentFocus: number; // 0..100
  tradeAggressiveness: number; // 0..100
  freeAgencyAggressiveness: number; // 0..100
  contractConservatism: number; // 0..100
  draftFocus: number; // 0..100
  financialConservatism: number; // 0..100
  starPreference: number; // 0..100
  veteranPreference: number; // 0..100
  organizationalPatience: number; // 0..100
  lastStrategyUpdateSeason: number;
  strategyRationale: string;
}

export type LeagueTransactionCategory =
  | 'Trade'
  | 'Free Agent Signing'
  | 'Extension'
  | 'Contract Renegotiation'
  | 'Release'
  | 'Waiver Placement'
  | 'Waiver Claim'
  | 'Buyout'
  | 'Option Exercised'
  | 'Option Declined'
  | 'Draft Pick Transfer'
  | 'Two-Way Conversion'
  | 'Contract Expiration'
  | 'RFA Offer Sheet'
  | 'RFA Matched'
  | 'Strategy Pivot';

export interface LeagueTransactionRecord {
  id: string;
  date: string;
  seasonYear: number;
  seasonLabel: string;
  category: LeagueTransactionCategory;
  involvedTeamIds: string[];
  involvedPlayerIds: string[];
  involvedPickIds: string[];
  financialImpactSummary: string;
  rosterBeforeAfterSummary: string;
  description: string;
  aiReasoning?: string;
  decisionScore?: number;
  involvedUser: boolean;
}

export interface AIDecisionRecord {
  id: string;
  date: string;
  seasonYear: number;
  teamId: string;
  actionType: 'Trade' | 'Signing' | 'Extension' | 'Waiver' | 'StrategyPivot' | 'Pass';
  decisionScore: number;
  threshold: number;
  executed: boolean;
  explanation: string;
}

export type OffseasonPhaseId =
  | 'REGULAR_SEASON_COMPLETE'
  | 'PLAYOFFS_COMPLETE'
  | 'AWARDS_RESOLVED'
  | 'CONTRACT_OPTIONS'
  | 'EARLY_EXTENSIONS'
  | 'DRAFT_PREP'
  | 'ANNUAL_DRAFT'
  | 'FREE_AGENCY_OPENING'
  | 'FREE_AGENCY_NEGOTIATIONS'
  | 'FREE_AGENCY_SIGNINGS'
  | 'ROSTER_FINALIZATION'
  | 'TRAINING_CAMP_PREP';

export interface OffseasonSummaryReport {
  seasonYear: number;
  seasonLabel: string;
  majorSignings: string[];
  majorTrades: string[];
  topDraftPicks: string[];
  notableReleasesAndBuyouts: string[];
  majorExtensions: string[];
  biggestImprovers: { teamId: string; teamName: string; deltaNote: string }[];
  biggestDepartures: { teamId: string; teamName: string; deltaNote: string }[];
  majorFinancialShifts: string[];
  strategyPivots: string[];
}

export interface LeagueFinancialAnalytics {
  seasonYear: number;
  salaryCapM: number;
  luxuryTaxM: number;
  averageSalaryM: number;
  medianSalaryM: number;
  maxContractM: number;
  minContractM: number;
  averageStarterSalaryM: number;
  averageBenchSalaryM: number;
  averageRookieSalaryM: number;
  averageByPositionM: Record<Position, number>;
  teamsUnderCap: number;
  teamsOverCap: number;
  teamsInLuxuryTax: number;
  teamsAboveFirstApron: number;
  teamsAboveSecondApron: number;
  totalLeaguePayrollM: number;
  totalLuxuryTaxBillM: number;
  teamPayrolls: {
    teamId: string;
    teamName: string;
    abbr: string;
    strategy: OrganizationalStrategy;
    payrollM: number;
    deadCapM: number;
    capSpaceM: number;
    taxBillM: number;
    apronStatus: TeamSalaryLedger['apronStatusLabel'];
    flexibilityScore: number;
  }[];
}

export interface MultiTeamTradeLeg {
  fromTeamId: string;
  toTeamId: string;
  playerIds: string[];
  pickIds: string[];
  cashM?: number;
}

export interface LeagueOperationsState {
  schemaVersion: number;
  financialConfig: LeagueFinancialConfig;
  frontOffices: Record<string, TeamFrontOfficeProfile>;
  deadCapByTeam: Record<string, DeadCapEntry[]>;
  usedExceptionsByTeam: Record<string, Record<string, number>>; // teamId -> exceptionName -> usedM this season
  renouncedCapHoldPlayerIds: Record<string, string[]>; // teamId -> playerIds renounced
  freeAgentMarket: Record<string, FreeAgentMarketListing>;
  negotiationSessions: Record<string, ContractNegotiationSession>;
  waiverWire: WaiverWireEntry[];
  transactionLog: LeagueTransactionRecord[];
  playerContractHistory: Record<string, PlayerContractHistoryEntry[]>;
  aiDecisionLog: AIDecisionRecord[];
  offseasonPhase: OffseasonPhaseId | null;
  completedOffseasonPhases: OffseasonPhaseId[];
  offseasonReports: OffseasonSummaryReport[];
  tradeDeadlinePassed: boolean;
  lastCapGrowthSeasonYear: number;
}
