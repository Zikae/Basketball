import { Player, PlayerContract, Position } from '../../types/basketball';
import { FranchiseState } from '../../types/franchise';
import {
  BirdRightsType,
  CapHoldEntry,
  ContractAnnualYear,
  ContractSourceType,
  ContractStructureType,
  DeadCapEntry,
  LeagueFinancialAnalytics,
  LeagueFinancialConfig,
  LeagueOperationsState,
  LeagueTransactionRecord,
  TeamExceptionSlot,
  TeamSalaryLedger,
  TeamYearProjection,
} from '../../types/leagueOps';
import { isFreeAgentPlayer } from '../franchise/franchiseHelpers';

export function getTeamRoster(state: FranchiseState, teamId: string): Player[] {
  return Object.values(state.players).filter((p) => p.teamId === teamId);
}

/**
 * Part 12 — Configurable NBA-Inspired Financial Architecture & Salary-Cap Ledger.
 * Single source of truth for active payroll, guaranteed/non-guaranteed splits,
 * dead cap schedules, cap holds, incomplete roster charges, luxury tax,
 * 1st/2nd apron restrictions, exceptions, 4-year projections, and league analytics.
 */

export const LEAGUE_OPS_SCHEMA_VERSION = 1;

export const DEFAULT_LEAGUE_FINANCIAL_CONFIG: LeagueFinancialConfig = {
  configName: 'NBA-Inspired Simulation Model (2025–26 Baseline)',
  isModeledApproximation: true,
  seasonYear: 2026,
  annualCapGrowthRate: 0.065,
  salaryCapM: 154.6,
  luxuryTaxM: 187.9,
  firstApronM: 195.9,
  secondApronM: 207.8,
  minimumTeamSalaryPct: 0.90,
  maxContractPctByExp: {
    under7Yrs: 0.25,
    sevenToNineYrs: 0.30,
    tenPlusYrs: 0.35,
  },
  maxContractYearsBird: 5,
  maxContractYearsNonBird: 4,
  minContractYears: 1,
  veteranMinByExpM: {
    rookie: 1.2,
    exp1to2: 2.1,
    exp3to5: 2.6,
    exp6to9: 3.1,
    exp10Plus: 3.6,
  },
  twoWaySalaryM: 0.6,
  maxRosterSize: 15,
  minActiveRosterSize: 12,
  incompleteRosterChargeThreshold: 12,
  maxTwoWaySlots: 3,
  exceptions: {
    nonTaxpayerMleM: 14.1,
    taxpayerMleM: 5.7,
    roomExceptionM: 8.8,
    biAnnualExceptionM: 5.1,
  },
  salaryMatching: {
    standardPct: 1.25,
    standardCushionM: 2.5,
    firstApronPct: 1.10,
    firstApronCushionM: 0.25,
    secondApronPct: 1.00,
    secondApronCushionM: 0.10,
  },
  maxCashInTradeM: 6.5,
  tradeDeadlineDay: 112,
  waiverClaimPeriodDays: 2,
  rookieScaleFirstRoundM: [
    12.9, 11.5, 10.4, 9.4, 8.6, 7.9, 7.3, 6.7, 6.2, 5.8,
    5.4, 5.1, 4.8, 4.5, 4.3, 4.1, 3.9, 3.7, 3.5, 3.4,
    3.2, 3.1, 3.0, 2.9, 2.8, 2.7, 2.6, 2.6, 2.5, 2.5,
  ],
  rookieScaleSecondRoundM: 1.9,
  extensionMaxAnnualRaisePct: 0.08,
  birdRightsYearsRequired: 3,
  earlyBirdYearsRequired: 2,
};

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatSeasonLabelFromYear(seasonYear: number): string {
  const start = seasonYear - 1;
  const endShort = String(seasonYear).slice(-2);
  return `${start}–${endShort}`;
}

export function getVeteranMinimumSalary(exp: number, config: LeagueFinancialConfig = DEFAULT_LEAGUE_FINANCIAL_CONFIG): number {
  if (exp <= 0) return config.veteranMinByExpM.rookie;
  if (exp <= 2) return config.veteranMinByExpM.exp1to2;
  if (exp <= 5) return config.veteranMinByExpM.exp3to5;
  if (exp <= 9) return config.veteranMinByExpM.exp6to9;
  return config.veteranMinByExpM.exp10Plus;
}

export function getMaxContractSalary(
  player: Pick<Player, 'nbaExperience' | 'overall'>,
  config: LeagueFinancialConfig = DEFAULT_LEAGUE_FINANCIAL_CONFIG,
  isSupermaxEligible = false
): number {
  let pct = config.maxContractPctByExp.under7Yrs;
  if (player.nbaExperience >= 10 || (isSupermaxEligible && player.nbaExperience >= 7)) {
    pct = config.maxContractPctByExp.tenPlusYrs;
  } else if (player.nbaExperience >= 7) {
    pct = config.maxContractPctByExp.sevenToNineYrs;
  }
  return roundMoney(config.salaryCapM * pct);
}

export function getRookieScaleSalary(
  round: 1 | 2,
  pickInRound: number,
  config: LeagueFinancialConfig = DEFAULT_LEAGUE_FINANCIAL_CONFIG
): number {
  if (round === 2) return config.rookieScaleSecondRoundM;
  const idx = Math.max(0, Math.min(config.rookieScaleFirstRoundM.length - 1, pickInRound - 1));
  return config.rookieScaleFirstRoundM[idx] ?? 2.5;
}

export function buildAnnualSalarySchedule(params: {
  year1SalaryM: number;
  years: number;
  startSeasonYear: number;
  structure: ContractStructureType;
  guaranteedPct?: number;
  option?: 'None' | 'Player Option' | 'Team Option' | 'Early Termination';
  hasEarlyTerminationOption?: boolean;
  incentivesPerYearM?: number;
  customSalariesM?: number[];
}): ContractAnnualYear[] {
  const years = Math.max(1, Math.min(5, Math.round(params.years)));
  const guaranteedRatio = Math.max(0, Math.min(1, (params.guaranteedPct ?? 100) / 100));
  const schedule: ContractAnnualYear[] = [];

  for (let i = 0; i < years; i++) {
    let salaryM = params.year1SalaryM;
    if (params.structure === 'Custom' && params.customSalariesM && params.customSalariesM[i] !== undefined) {
      salaryM = Math.max(0.5, params.customSalariesM[i]);
    } else if (params.structure === 'Ascending') {
      salaryM = params.year1SalaryM * (1 + 0.055 * i);
    } else if (params.structure === 'Descending') {
      salaryM = params.year1SalaryM * Math.max(0.75, 1 - 0.05 * i);
    } else if (params.structure === 'Frontloaded') {
      salaryM = i === 0 ? params.year1SalaryM * 1.08 : params.year1SalaryM * Math.max(0.72, 0.96 - 0.05 * (i - 1));
    }

    salaryM = roundMoney(Math.max(0.5, salaryM));

    // Final year carries the option if any; early years always have higher guarantee protection
    const isFinalYear = i === years - 1 && years >= 2;
    const yearOption: ContractAnnualYear['option'] = isFinalYear
      ? params.hasEarlyTerminationOption
        ? 'Early Termination'
        : params.option ?? 'None'
      : 'None';

    // Year 1 is always at least 75% guaranteed unless explicitly non-guaranteed deal (<50%)
    const yearGuaranteeRatio =
      i === 0
        ? Math.max(guaranteedRatio, guaranteedRatio >= 0.5 ? 1 : guaranteedRatio)
        : isFinalYear && guaranteedRatio < 1
          ? Math.max(0, guaranteedRatio - 0.15)
          : guaranteedRatio;

    const guaranteedM = roundMoney(salaryM * yearGuaranteeRatio);
    const nonGuaranteedM = roundMoney(Math.max(0, salaryM - guaranteedM));

    schedule.push({
      seasonYear: params.startSeasonYear + i,
      salaryM,
      guaranteedM,
      nonGuaranteedM,
      option: yearOption,
      incentivesM: params.incentivesPerYearM ? roundMoney(params.incentivesPerYearM) : undefined,
    });
  }

  return schedule;
}

export function hydratePlayerContract(
  player: Player,
  seasonYear: number,
  config: LeagueFinancialConfig
): PlayerContract | undefined {
  if (!player.contract || isFreeAgentPlayer(player)) return player.contract;
  const c = player.contract;
  const yearsRem = Math.max(1, c.yearsRemaining || 1);
  const totalYrs = Math.max(yearsRem, c.totalYears || yearsRem);
  const startYr = c.startSeasonYear ?? seasonYear - (totalYrs - yearsRem);
  const expYr = c.expirationSeasonYear ?? seasonYear + yearsRem - 1;

  // Determine Bird rights realistically from years on deal / NBA experience
  const yearsPlayedOnCurrent = Math.max(0, totalYrs - yearsRem);
  let birdRights: BirdRightsType = c.birdRights ?? 'None';
  if (!c.birdRights) {
    if (c.type === 'Rookie Scale' || yearsPlayedOnCurrent >= 2 || totalYrs >= 3) {
      birdRights = 'Full Bird';
    } else if (yearsPlayedOnCurrent === 1 || totalYrs === 2) {
      birdRights = 'Early Bird';
    } else if (c.type !== 'Two-Way') {
      birdRights = 'Non-Bird';
    }
  }

  const structure: ContractStructureType =
    c.structure ?? (c.type === 'Max' || c.type === 'Rookie Scale' ? 'Ascending' : 'Flat');

  let schedule = c.annualSalariesM;
  if (!schedule || schedule.length === 0) {
    const baseGuaranteedPct =
      c.type === 'Two-Way' ? 25 : c.type === 'Minimum' && player.overall < 74 ? 60 : 100;
    schedule = buildAnnualSalarySchedule({
      year1SalaryM: Math.max(0.5, c.annualSalaryM),
      years: yearsRem,
      startSeasonYear: seasonYear,
      structure,
      guaranteedPct: baseGuaranteedPct,
      option: c.option ?? 'None',
    });
    // Ensure current season salary matches existing annualSalaryM precisely for backwards compatibility
    if (schedule[0]) {
      schedule[0].salaryM = roundMoney(c.annualSalaryM);
      const ratio = baseGuaranteedPct / 100;
      schedule[0].guaranteedM = roundMoney(schedule[0].salaryM * ratio);
      schedule[0].nonGuaranteedM = roundMoney(Math.max(0, schedule[0].salaryM - schedule[0].guaranteedM));
    }
  }

  const guaranteedTotal = roundMoney(schedule.reduce((s, y) => s + y.guaranteedM, 0));
  const nonGuaranteedTotal = roundMoney(schedule.reduce((s, y) => s + y.nonGuaranteedM, 0));

  const status =
    c.status ??
    (yearsRem === 1 && c.option !== 'None'
      ? 'Option Pending'
      : yearsRem === 1
        ? 'Expiring'
        : 'Active');

  const contractSource: ContractSourceType =
    (c.contractSource as ContractSourceType) ??
    (c.type === 'Rookie Scale'
      ? 'Draft Rookie Scale'
      : c.type === 'Two-Way'
        ? 'Two-Way Deal'
        : c.type === 'Minimum'
          ? 'Veteran Minimum'
          : 'Existing Roster');

  const extensionEligible =
    c.extensionEligible ??
    (c.type !== 'Two-Way' &&
      ((c.type === 'Rookie Scale' && yearsRem <= 2) || (yearsRem <= 2 && totalYrs >= 2)));

  const tradeKickerPct =
    c.tradeKickerPct ?? (c.type === 'Max' && player.overall >= 88 ? 10 : c.annualSalaryM >= 25 ? 5 : 0);
  const noTradeClause =
    c.noTradeClause ?? (player.nbaExperience >= 8 && player.overall >= 88 && c.type === 'Max');

  const hydrated: PlayerContract = {
    ...c,
    id: c.id ?? `ctr_${player.id}_${startYr}`,
    startSeasonYear: startYr,
    expirationSeasonYear: expYr,
    structure,
    annualSalariesM: schedule,
    guaranteedM: c.guaranteedM ?? guaranteedTotal,
    nonGuaranteedM: c.nonGuaranteedM ?? nonGuaranteedTotal,
    signingBonusM: c.signingBonusM ?? 0,
    incentivesM: c.incentivesM ?? 0,
    hasEarlyTerminationOption: c.hasEarlyTerminationOption ?? false,
    tradeKickerPct,
    noTradeClause,
    birdRights,
    status,
    contractSource,
    originalSigningTeamId: c.originalSigningTeamId ?? c.teamId,
    extensionEligible,
    twoWayGamesRemaining: c.type === 'Two-Way' ? c.twoWayGamesRemaining ?? 50 : undefined,
  };

  // Keep config referenced so linting stays clean and bounds stay coherent
  if (hydrated.type === 'Two-Way' && hydrated.annualSalaryM <= 0) {
    hydrated.annualSalaryM = config.twoWaySalaryM;
  }

  return hydrated;
}

export function createEmptyLeagueOperationsState(seasonYear: number): LeagueOperationsState {
  const cfg: LeagueFinancialConfig = {
    ...DEFAULT_LEAGUE_FINANCIAL_CONFIG,
    seasonYear,
    maxContractPctByExp: { ...DEFAULT_LEAGUE_FINANCIAL_CONFIG.maxContractPctByExp },
    veteranMinByExpM: { ...DEFAULT_LEAGUE_FINANCIAL_CONFIG.veteranMinByExpM },
    exceptions: { ...DEFAULT_LEAGUE_FINANCIAL_CONFIG.exceptions },
    salaryMatching: { ...DEFAULT_LEAGUE_FINANCIAL_CONFIG.salaryMatching },
    rookieScaleFirstRoundM: [...DEFAULT_LEAGUE_FINANCIAL_CONFIG.rookieScaleFirstRoundM],
  };

  return {
    schemaVersion: LEAGUE_OPS_SCHEMA_VERSION,
    financialConfig: cfg,
    frontOffices: {},
    deadCapByTeam: {},
    usedExceptionsByTeam: {},
    renouncedCapHoldPlayerIds: {},
    freeAgentMarket: {},
    negotiationSessions: {},
    waiverWire: [],
    transactionLog: [],
    playerContractHistory: {},
    aiDecisionLog: [],
    offseasonPhase: null,
    completedOffseasonPhases: [],
    offseasonReports: [],
    tradeDeadlinePassed: false,
    lastCapGrowthSeasonYear: seasonYear,
  };
}

/**
 * Ensures `state.leagueOps` exists, hydrates structured contracts, and syncs
 * legacy deadCapM into structured DeadCapEntry schedules. Idempotent and safe
 * for v1 save migration.
 */
export function ensureBaseLeagueOperationsState(state: FranchiseState): LeagueOperationsState {
  if (!state.leagueOps) {
    state.leagueOps = createEmptyLeagueOperationsState(state.seasonYear);
  }
  const ops = state.leagueOps;
  if (!ops.financialConfig) {
    ops.financialConfig = { ...DEFAULT_LEAGUE_FINANCIAL_CONFIG, seasonYear: state.seasonYear };
  }
  ops.frontOffices = ops.frontOffices || {};
  ops.deadCapByTeam = ops.deadCapByTeam || {};
  ops.usedExceptionsByTeam = ops.usedExceptionsByTeam || {};
  ops.renouncedCapHoldPlayerIds = ops.renouncedCapHoldPlayerIds || {};
  ops.freeAgentMarket = ops.freeAgentMarket || {};
  ops.negotiationSessions = ops.negotiationSessions || {};
  ops.waiverWire = ops.waiverWire || [];
  ops.transactionLog = ops.transactionLog || [];
  ops.playerContractHistory = ops.playerContractHistory || {};
  ops.aiDecisionLog = ops.aiDecisionLog || [];
  ops.completedOffseasonPhases = ops.completedOffseasonPhases || [];
  ops.offseasonReports = ops.offseasonReports || [];
  ops.tradeDeadlinePassed = state.currentDay > ops.financialConfig.tradeDeadlineDay && state.stage === 'REGULAR_SEASON';

  // Hydrate structured contracts & baseline contract history for NBA players
  for (const player of Object.values(state.players)) {
    if (player.league === 'NBA' && player.contract && !isFreeAgentPlayer(player)) {
      player.contract = hydratePlayerContract(player, state.seasonYear, ops.financialConfig);
      if (player.contract && (!ops.playerContractHistory[player.id] || ops.playerContractHistory[player.id].length === 0)) {
        const team = state.nbaTeams[player.teamId];
        const totalVal = roundMoney(
          (player.contract.annualSalariesM ?? []).reduce((s, y) => s + y.salaryM, 0) ||
            player.contract.annualSalaryM * player.contract.totalYears
        );
        ops.playerContractHistory[player.id] = [
          {
            contractId: player.contract.id ?? `ctr_${player.id}`,
            teamId: player.teamId,
            teamName: team ? `${team.city} ${team.name}` : player.teamId,
            startSeasonYear: player.contract.startSeasonYear ?? state.seasonYear,
            endSeasonYear: player.contract.expirationSeasonYear ?? state.seasonYear + player.contract.yearsRemaining - 1,
            totalValueM: totalVal,
            annualSalaryM: player.contract.annualSalaryM,
            type: player.contract.type,
            source: (player.contract.contractSource as ContractSourceType) ?? 'Existing Roster',
            outcome: 'Active',
          },
        ];
      }
    }
  }

  // Sync legacy TeamFinancialState.deadCapM if no structured entries exist yet
  for (const teamId of Object.keys(state.nbaTeams)) {
    const legacyDead = state.finances[teamId]?.deadCapM ?? 0;
    const entries = ops.deadCapByTeam[teamId] ?? [];
    if (legacyDead > 0 && entries.length === 0) {
      ops.deadCapByTeam[teamId] = [
        {
          id: `dead_legacy_${teamId}_${state.seasonYear}`,
          playerId: 'legacy',
          playerName: 'Prior Waived / Stretched Obligations',
          reason: 'Waived',
          createdSeasonYear: state.seasonYear,
          remainingBySeason: { [state.seasonYear]: roundMoney(legacyDead) },
        },
      ];
    }
  }

  return ops;
}

// Scoped ledger memoization cache for fast UI/AI queries without stale reads
interface CachedLedger {
  signature: string;
  ledger: TeamSalaryLedger;
}
const ledgerCache = new WeakMap<FranchiseState, Map<string, CachedLedger>>();

export function invalidateTeamLedgerCache(state: FranchiseState, teamId?: string): void {
  const map = ledgerCache.get(state);
  if (!map) return;
  if (teamId) map.delete(teamId);
  else map.clear();
}

function getTeamRosterSignature(state: FranchiseState, teamId: string): string {
  const team = state.nbaTeams[teamId];
  if (!team) return 'none';
  const ops = state.leagueOps;
  const deadCount = ops?.deadCapByTeam?.[teamId]?.length ?? 0;
  const deadSum = (ops?.deadCapByTeam?.[teamId] ?? []).reduce(
    (s, d) => s + (d.remainingBySeason[state.seasonYear] ?? 0),
    0
  );
  const usedExc = JSON.stringify(ops?.usedExceptionsByTeam?.[teamId] ?? {});
  const renounced = (ops?.renouncedCapHoldPlayerIds?.[teamId] ?? []).length;
  const rosterSig = getTeamRoster(state, teamId)
    .map((p) => `${p.id}:${p.contract?.annualSalaryM ?? 0}:${p.contract?.yearsRemaining ?? 0}:${p.contract?.type ?? ''}`)
    .join('|');
  return `${state.seasonYear}:${state.stage}:${ops?.financialConfig?.salaryCapM ?? 0}:${deadCount}:${deadSum.toFixed(2)}:${usedExc}:${renounced}:${rosterSig}`;
}

export function getContractSalaryForSeason(contract: PlayerContract | undefined, seasonYear: number, currentSeasonYear: number): {
  salaryM: number;
  guaranteedM: number;
  nonGuaranteedM: number;
  option: ContractAnnualYear['option'];
} {
  if (!contract) return { salaryM: 0, guaranteedM: 0, nonGuaranteedM: 0, option: 'None' };
  if (contract.annualSalariesM && contract.annualSalariesM.length > 0) {
    const exact = contract.annualSalariesM.find((y) => y.seasonYear === seasonYear);
    if (exact) {
      return {
        salaryM: exact.salaryM,
        guaranteedM: exact.guaranteedM,
        nonGuaranteedM: exact.nonGuaranteedM,
        option: exact.option,
      };
    }
    return { salaryM: 0, guaranteedM: 0, nonGuaranteedM: 0, option: 'None' };
  }
  const offset = seasonYear - currentSeasonYear;
  if (offset < 0 || offset >= contract.yearsRemaining) {
    return { salaryM: 0, guaranteedM: 0, nonGuaranteedM: 0, option: 'None' };
  }
  const isFinal = offset === contract.yearsRemaining - 1 && contract.yearsRemaining >= 2;
  return {
    salaryM: contract.annualSalaryM,
    guaranteedM: contract.annualSalaryM,
    nonGuaranteedM: 0,
    option: isFinal ? contract.option : 'None',
  };
}

export function calculateProgressiveLuxuryTax(overTaxM: number): number {
  if (overTaxM <= 0) return 0;
  // Modeled progressive brackets (inspired by NBA repeater/incremental tiers)
  let remaining = overTaxM;
  let bill = 0;
  const brackets: [number, number][] = [
    [5, 1.5],
    [5, 1.75],
    [5, 2.5],
    [5, 3.25],
    [Infinity, 3.75],
  ];
  for (const [band, rate] of brackets) {
    if (remaining <= 0) break;
    const chunk = Math.min(remaining, band);
    bill += chunk * rate;
    remaining -= chunk;
  }
  return roundMoney(bill);
}

/**
 * Single Source of Truth for a team's salary-cap ledger, exceptions, cap holds,
 * dead cap, apron restrictions, and 4-year financial projection.
 */
export function calculateTeamSalaryLedger(state: FranchiseState, teamId: string): TeamSalaryLedger {
  const ops = ensureBaseLeagueOperationsState(state);
  const sig = getTeamRosterSignature(state, teamId);
  let stateCache = ledgerCache.get(state);
  if (!stateCache) {
    stateCache = new Map<string, CachedLedger>();
    ledgerCache.set(state, stateCache);
  }
  const cached = stateCache.get(teamId);
  if (cached && cached.signature === sig) {
    return cached.ledger;
  }

  const cfg = ops.financialConfig;
  const rosterPlayers = getTeamRoster(state, teamId);

  const standardPlayers = rosterPlayers.filter((p) => p.contract?.type !== 'Two-Way');
  const twoWayPlayers = rosterPlayers.filter((p) => p.contract?.type === 'Two-Way');

  let guaranteedSalaryM = 0;
  let nonGuaranteedSalaryM = 0;
  let expiringTotalM = 0;

  for (const p of standardPlayers) {
    const cur = getContractSalaryForSeason(p.contract, state.seasonYear, state.seasonYear);
    guaranteedSalaryM += cur.guaranteedM;
    nonGuaranteedSalaryM += cur.nonGuaranteedM;
    if ((p.contract?.yearsRemaining ?? 1) <= 1) {
      expiringTotalM += cur.salaryM;
    }
  }

  guaranteedSalaryM = roundMoney(guaranteedSalaryM);
  nonGuaranteedSalaryM = roundMoney(nonGuaranteedSalaryM);
  const activePayrollM = roundMoney(guaranteedSalaryM + nonGuaranteedSalaryM);

  const deadCapEntries = (ops.deadCapByTeam[teamId] ?? []).filter(
    (d) => (d.remainingBySeason[state.seasonYear] ?? 0) > 0.01
  );
  const deadCapM = roundMoney(
    deadCapEntries.reduce((s, d) => s + (d.remainingBySeason[state.seasonYear] ?? 0), 0)
  );

  // Cap holds: unsigned free agents with Bird/RFA rights to this team (during offseason) + incomplete roster charges
  const renouncedSet = new Set(ops.renouncedCapHoldPlayerIds[teamId] ?? []);
  const capHolds: CapHoldEntry[] = [];

  if (state.stage === 'OFFSEASON_FREE_AGENCY' || state.stage === 'OFFSEASON_DRAFT' || state.stage === 'OFFSEASON_LOTTERY') {
    for (const listing of Object.values(ops.freeAgentMarket)) {
      if (listing.negotiationStatus === 'Signed') continue;
      if (listing.birdRightsTeamId !== teamId && listing.previousTeamId !== teamId) continue;
      if (renouncedSet.has(listing.playerId)) continue;
      const faPlayer = state.players[listing.playerId];
      if (!faPlayer || !isFreeAgentPlayer(faPlayer)) continue;

      const priorSal = Math.max(cfg.veteranMinByExpM.rookie, faPlayer.contract?.annualSalaryM ?? 4);
      const isRfa = listing.classification === 'RFA';
      const holdMultiplier = isRfa ? 2.5 : priorSal < 10 ? 1.9 : 1.5;
      const holdAmount = roundMoney(Math.min(getMaxContractSalary(faPlayer, cfg), priorSal * holdMultiplier));

      capHolds.push({
        id: `hold_${teamId}_${faPlayer.id}`,
        playerId: faPlayer.id,
        playerName: `${faPlayer.firstName} ${faPlayer.lastName}`,
        holdType: isRfa ? 'RFA Qualifying Offer' : 'Bird Rights',
        amountM: holdAmount,
        renounceable: true,
      });
    }
  }

  const missingSlots = Math.max(0, cfg.incompleteRosterChargeThreshold - standardPlayers.length);
  const incompleteRosterChargeM = roundMoney(missingSlots * cfg.veteranMinByExpM.rookie);
  if (missingSlots > 0) {
    capHolds.push({
      id: `hold_incomplete_${teamId}`,
      playerId: 'incomplete_roster',
      playerName: `Incomplete Roster Charge (${missingSlots} empty slot${missingSlots > 1 ? 's' : ''})`,
      holdType: 'Incomplete Roster Charge',
      amountM: incompleteRosterChargeM,
      renounceable: false,
    });
  }

  const faCapHoldsM = roundMoney(
    capHolds.filter((h) => h.holdType !== 'Incomplete Roster Charge').reduce((s, h) => s + h.amountM, 0)
  );
  const totalCapObligationsM = roundMoney(activePayrollM + deadCapM + faCapHoldsM + incompleteRosterChargeM);
  const taxPayrollM = roundMoney(activePayrollM + deadCapM);

  const availableCapSpaceM = roundMoney(Math.max(0, cfg.salaryCapM - totalCapObligationsM));
  const salaryFloorM = roundMoney(cfg.salaryCapM * cfg.minimumTeamSalaryPct);
  const floorShortfallM = roundMoney(Math.max(0, salaryFloorM - taxPayrollM));
  const luxuryTaxSpaceM = roundMoney(cfg.luxuryTaxM - taxPayrollM);
  const firstApronSpaceM = roundMoney(cfg.firstApronM - taxPayrollM);
  const secondApronSpaceM = roundMoney(cfg.secondApronM - taxPayrollM);
  const estimatedTaxBillM = calculateProgressiveLuxuryTax(Math.max(0, taxPayrollM - cfg.luxuryTaxM));

  const isOverCap = totalCapObligationsM > cfg.salaryCapM;
  const isTaxpayer = taxPayrollM > cfg.luxuryTaxM;
  const isFirstApron = taxPayrollM > cfg.firstApronM;
  const isSecondApron = taxPayrollM > cfg.secondApronM;

  const apronStatusLabel: TeamSalaryLedger['apronStatusLabel'] = isSecondApron
    ? 'Second Apron'
    : isFirstApron
      ? 'First Apron'
      : isTaxpayer
        ? 'Luxury Tax'
        : isOverCap
          ? 'Over Cap'
          : 'Under Cap';

  const activeRestrictions: string[] = [];
  if (isSecondApron) {
    activeRestrictions.push(
      'Second Apron: Cannot use Taxpayer MLE or Non-Taxpayer MLE',
      'Second Apron: Cannot send cash in trades or aggregate salaries in outgoing trades',
      'Second Apron: Incoming trade salary cannot exceed 100% of outgoing salary (+0.1M cushion)',
      'Second Apron: Cannot sign waived buyout players earning above MLE'
    );
  } else if (isFirstApron) {
    activeRestrictions.push(
      'First Apron: Non-Taxpayer MLE and Bi-Annual Exception unavailable (Taxpayer MLE only)',
      'First Apron: Incoming trade salary capped at 110% of outgoing salary (+0.25M cushion)'
    );
  } else if (isTaxpayer) {
    activeRestrictions.push('Luxury Tax: Progressive luxury tax penalties apply to payroll above tax line');
  } else if (floorShortfallM > 0) {
    activeRestrictions.push(`Salary Floor: $${floorShortfallM.toFixed(1)}M below the ${(cfg.minimumTeamSalaryPct * 100).toFixed(0)}% league floor`);
  }

  // Available exceptions based on cap/apron status and usage this season
  const usedMap = ops.usedExceptionsByTeam[teamId] ?? {};
  const exceptions: TeamExceptionSlot[] = [
    {
      id: 'cap_space',
      name: 'Cap Space',
      totalAmountM: availableCapSpaceM,
      remainingAmountM: availableCapSpaceM,
      available: availableCapSpaceM >= cfg.veteranMinByExpM.rookie,
      blockedReason: availableCapSpaceM < cfg.veteranMinByExpM.rookie ? 'Team is at or above the salary cap' : undefined,
    },
    {
      id: 'room_exception',
      name: 'Room Exception',
      totalAmountM: cfg.exceptions.roomExceptionM,
      remainingAmountM: roundMoney(Math.max(0, cfg.exceptions.roomExceptionM - (usedMap['Room Exception'] ?? 0))),
      available: !isOverCap && cfg.exceptions.roomExceptionM - (usedMap['Room Exception'] ?? 0) > 0.2,
      blockedReason: isOverCap ? 'Only available to under-cap teams' : undefined,
    },
    {
      id: 'nt_mle',
      name: 'Non-Taxpayer MLE',
      totalAmountM: cfg.exceptions.nonTaxpayerMleM,
      remainingAmountM: roundMoney(Math.max(0, cfg.exceptions.nonTaxpayerMleM - (usedMap['Non-Taxpayer MLE'] ?? 0))),
      available: isOverCap && !isFirstApron && cfg.exceptions.nonTaxpayerMleM - (usedMap['Non-Taxpayer MLE'] ?? 0) > 0.2,
      blockedReason: !isOverCap
        ? 'Use Cap Space or Room Exception while under cap'
        : isFirstApron
          ? 'Blocked above First Apron threshold'
          : undefined,
    },
    {
      id: 'tax_mle',
      name: 'Taxpayer MLE',
      totalAmountM: cfg.exceptions.taxpayerMleM,
      remainingAmountM: roundMoney(Math.max(0, cfg.exceptions.taxpayerMleM - (usedMap['Taxpayer MLE'] ?? 0))),
      available: isFirstApron && !isSecondApron && cfg.exceptions.taxpayerMleM - (usedMap['Taxpayer MLE'] ?? 0) > 0.2,
      blockedReason: isSecondApron
        ? 'Blocked above Second Apron threshold'
        : !isFirstApron
          ? 'Non-Taxpayer MLE or Cap Space available instead'
          : undefined,
    },
    {
      id: 'bae',
      name: 'Bi-Annual Exception',
      totalAmountM: cfg.exceptions.biAnnualExceptionM,
      remainingAmountM: roundMoney(Math.max(0, cfg.exceptions.biAnnualExceptionM - (usedMap['Bi-Annual Exception'] ?? 0))),
      available: isOverCap && !isFirstApron && cfg.exceptions.biAnnualExceptionM - (usedMap['Bi-Annual Exception'] ?? 0) > 0.2,
      blockedReason: isFirstApron ? 'Blocked above First Apron threshold' : !isOverCap ? 'Use Cap Space while under cap' : undefined,
    },
    {
      id: 'vet_min',
      name: 'Veteran Minimum',
      totalAmountM: cfg.veteranMinByExpM.exp10Plus,
      remainingAmountM: cfg.veteranMinByExpM.exp10Plus,
      available: standardPlayers.length < cfg.maxRosterSize,
      blockedReason: standardPlayers.length >= cfg.maxRosterSize ? 'Active roster full (15/15)' : undefined,
    },
  ];

  // Multi-year salary projection (current season + 3 future seasons)
  const projections: TeamYearProjection[] = [];
  for (let offset = 0; offset < 4; offset++) {
    const yr = state.seasonYear + offset;
    const growthFactor = Math.pow(1 + cfg.annualCapGrowthRate, offset);
    const projCap = roundMoney(cfg.salaryCapM * growthFactor);
    const projTax = roundMoney(cfg.luxuryTaxM * growthFactor);
    let yrGuar = 0;
    let yrNonGuar = 0;
    let yrPO = 0;
    let yrTO = 0;
    let activeCount = 0;

    for (const p of standardPlayers) {
      const slot = getContractSalaryForSeason(p.contract, yr, state.seasonYear);
      if (slot.salaryM > 0) {
        activeCount++;
        yrGuar += slot.guaranteedM;
        yrNonGuar += slot.nonGuaranteedM;
        if (slot.option === 'Player Option' || slot.option === 'Early Termination') yrPO += slot.salaryM;
        if (slot.option === 'Team Option') yrTO += slot.salaryM;
      }
    }

    const yrDead = roundMoney(
      (ops.deadCapByTeam[teamId] ?? []).reduce((s, d) => s + (d.remainingBySeason[yr] ?? 0), 0)
    );
    const totalCommitted = roundMoney(yrGuar + yrNonGuar + yrDead);
    projections.push({
      seasonYear: yr,
      seasonLabel: formatSeasonLabelFromYear(yr),
      projectedCapM: projCap,
      projectedTaxM: projTax,
      guaranteedM: roundMoney(yrGuar),
      nonGuaranteedM: roundMoney(yrNonGuar),
      playerOptionM: roundMoney(yrPO),
      teamOptionM: roundMoney(yrTO),
      deadCapM: yrDead,
      totalCommittedM: totalCommitted,
      projectedCapSpaceM: roundMoney(Math.max(0, projCap - totalCommitted)),
      activeContractsCount: activeCount,
    });
  }

  // Flexibility score (0..100): blends current cap space, next-year cap space, expiring money, dead cap penalty, apron tier
  const nextYearSpace = projections[1]?.projectedCapSpaceM ?? 0;
  const flexibilityScore = Math.max(
    5,
    Math.min(
      100,
      Math.round(
        48 +
          Math.min(28, availableCapSpaceM * 0.7) +
          Math.min(18, nextYearSpace * 0.35) +
          Math.min(10, expiringTotalM * 0.18) -
          Math.min(20, deadCapM * 1.4) -
          (isSecondApron ? 28 : isFirstApron ? 16 : isTaxpayer ? 8 : 0)
      )
    )
  );

  const ledger: TeamSalaryLedger = {
    teamId,
    seasonYear: state.seasonYear,
    guaranteedSalaryM,
    nonGuaranteedSalaryM,
    activePayrollM,
    deadCapM,
    capHoldsM: faCapHoldsM,
    incompleteRosterChargeM,
    totalCapObligationsM,
    taxPayrollM,
    availableCapSpaceM,
    floorShortfallM,
    luxuryTaxSpaceM,
    firstApronSpaceM,
    secondApronSpaceM,
    estimatedTaxBillM,
    isOverCap,
    isTaxpayer,
    isFirstApron,
    isSecondApron,
    apronStatusLabel,
    activeRestrictions,
    activeRosterCount: standardPlayers.length,
    twoWayCount: twoWayPlayers.length,
    remainingRosterSpots: Math.max(0, cfg.maxRosterSize - standardPlayers.length),
    remainingTwoWaySpots: Math.max(0, cfg.maxTwoWaySlots - twoWayPlayers.length),
    expiringTotalM: roundMoney(expiringTotalM),
    capHolds,
    deadCapEntries,
    exceptions,
    projections,
    flexibilityScore,
  };

  // Keep TeamFinancialState summary fields synchronized so overview/business tabs stay exact
  if (state.finances[teamId]) {
    state.finances[teamId].payrollM = activePayrollM;
    state.finances[teamId].expenses.playerPayrollM = activePayrollM;
    state.finances[teamId].deadCapM = deadCapM;
    state.finances[teamId].luxuryTaxOwedM = estimatedTaxBillM;
  }

  stateCache.set(teamId, { signature: sig, ledger });
  return ledger;
}

/**
 * Computes maximum legal first-year salary a team can offer a specific player
 * given its cap space, Bird rights, and remaining exceptions.
 */
export function getMaxLegalOfferForPlayer(
  state: FranchiseState,
  teamId: string,
  player: Player
): { maxSalaryM: number; maxYears: number; bestMechanism: TeamExceptionSlot['name'] | 'Bird Rights' } {
  const ops = ensureBaseLeagueOperationsState(state);
  const cfg = ops.financialConfig;
  const ledger = calculateTeamSalaryLedger(state, teamId);
  const playerMax = getMaxContractSalary(player, cfg, player.overall >= 90);
  const vetMin = getVeteranMinimumSalary(player.nbaExperience, cfg);

  const hasBirdRights =
    player.teamId === teamId ||
    ops.freeAgentMarket[player.id]?.birdRightsTeamId === teamId ||
    (player.contract?.originalSigningTeamId === teamId && player.contract?.birdRights === 'Full Bird');

  if (hasBirdRights && !ops.renouncedCapHoldPlayerIds[teamId]?.includes(player.id)) {
    return {
      maxSalaryM: playerMax,
      maxYears: cfg.maxContractYearsBird,
      bestMechanism: 'Bird Rights',
    };
  }

  if (!state.settings.strictSalaryCap) {
    return {
      maxSalaryM: playerMax,
      maxYears: cfg.maxContractYearsNonBird,
      bestMechanism: 'Cap Space',
    };
  }

  let bestM = vetMin;
  let bestMech: TeamExceptionSlot['name'] | 'Bird Rights' = 'Veteran Minimum';
  let maxYears = 2;

  if (ledger.availableCapSpaceM > bestM) {
    bestM = Math.min(playerMax, ledger.availableCapSpaceM);
    bestMech = 'Cap Space';
    maxYears = cfg.maxContractYearsNonBird;
  }

  for (const exc of ledger.exceptions) {
    if (!exc.available || exc.name === 'Cap Space' || exc.name === 'Veteran Minimum') continue;
    if (exc.remainingAmountM > bestM) {
      bestM = Math.min(playerMax, exc.remainingAmountM);
      bestMech = exc.name;
      maxYears = exc.name === 'Non-Taxpayer MLE' ? 4 : exc.name === 'Taxpayer MLE' || exc.name === 'Room Exception' ? 3 : 2;
    }
  }

  return {
    maxSalaryM: roundMoney(bestM),
    maxYears,
    bestMechanism: bestMech,
  };
}

export function recordExceptionUsage(
  state: FranchiseState,
  teamId: string,
  exceptionName: TeamExceptionSlot['name'] | 'Bird Rights',
  amountM: number
): void {
  const ops = ensureBaseLeagueOperationsState(state);
  if (exceptionName === 'Cap Space' || exceptionName === 'Veteran Minimum' || exceptionName === 'Bird Rights') return;
  if (!ops.usedExceptionsByTeam[teamId]) ops.usedExceptionsByTeam[teamId] = {};
  ops.usedExceptionsByTeam[teamId][exceptionName] = roundMoney(
    (ops.usedExceptionsByTeam[teamId][exceptionName] ?? 0) + amountM
  );
  invalidateTeamLedgerCache(state, teamId);
}

export function renounceCapHoldAction(
  state: FranchiseState,
  teamId: string,
  playerId: string
): { ok: boolean; message: string } {
  const ops = ensureBaseLeagueOperationsState(state);
  if (!ops.renouncedCapHoldPlayerIds[teamId]) ops.renouncedCapHoldPlayerIds[teamId] = [];
  if (ops.renouncedCapHoldPlayerIds[teamId].includes(playerId)) {
    return { ok: false, message: 'Cap hold already renounced.' };
  }
  ops.renouncedCapHoldPlayerIds[teamId].push(playerId);
  const listing = ops.freeAgentMarket[playerId];
  if (listing && listing.birdRightsTeamId === teamId) {
    listing.birdRightsTeamId = null;
    if (listing.classification === 'RFA' && listing.previousTeamId === teamId) {
      listing.classification = 'UFA';
      listing.qualifyingOfferM = undefined;
    }
  }
  invalidateTeamLedgerCache(state, teamId);
  const p = state.players[playerId];
  return {
    ok: true,
    message: `Renounced cap hold for ${p ? `${p.firstName} ${p.lastName}` : playerId}; Bird rights forfeited and cap space updated.`,
  };
}

export function addDeadCapEntry(state: FranchiseState, teamId: string, entry: DeadCapEntry): void {
  const ops = ensureBaseLeagueOperationsState(state);
  if (!ops.deadCapByTeam[teamId]) ops.deadCapByTeam[teamId] = [];
  ops.deadCapByTeam[teamId].push(entry);
  invalidateTeamLedgerCache(state, teamId);
  calculateTeamSalaryLedger(state, teamId);
}

export function applyAnnualCapGrowth(state: FranchiseState, newSeasonYear: number): void {
  const ops = ensureBaseLeagueOperationsState(state);
  if (ops.lastCapGrowthSeasonYear >= newSeasonYear) return;
  const yearsElapsed = Math.max(1, newSeasonYear - ops.lastCapGrowthSeasonYear);
  const factor = Math.pow(1 + ops.financialConfig.annualCapGrowthRate, yearsElapsed);

  const cfg = ops.financialConfig;
  cfg.seasonYear = newSeasonYear;
  cfg.salaryCapM = roundMoney(cfg.salaryCapM * factor);
  cfg.luxuryTaxM = roundMoney(cfg.luxuryTaxM * factor);
  cfg.firstApronM = roundMoney(cfg.firstApronM * factor);
  cfg.secondApronM = roundMoney(cfg.secondApronM * factor);
  cfg.exceptions.nonTaxpayerMleM = roundMoney(cfg.exceptions.nonTaxpayerMleM * factor);
  cfg.exceptions.taxpayerMleM = roundMoney(cfg.exceptions.taxpayerMleM * factor);
  cfg.exceptions.roomExceptionM = roundMoney(cfg.exceptions.roomExceptionM * factor);
  cfg.exceptions.biAnnualExceptionM = roundMoney(cfg.exceptions.biAnnualExceptionM * factor);
  cfg.rookieScaleFirstRoundM = cfg.rookieScaleFirstRoundM.map((v) => roundMoney(v * factor));
  cfg.rookieScaleSecondRoundM = roundMoney(cfg.rookieScaleSecondRoundM * factor);

  // Reset per-season exceptions & renounced holds for the new league year
  ops.usedExceptionsByTeam = {};
  ops.renouncedCapHoldPlayerIds = {};
  ops.tradeDeadlinePassed = false;
  ops.lastCapGrowthSeasonYear = newSeasonYear;

  // Prune expired dead cap entries whose remaining seasons are all < newSeasonYear
  for (const teamId of Object.keys(ops.deadCapByTeam)) {
    ops.deadCapByTeam[teamId] = (ops.deadCapByTeam[teamId] ?? []).filter((entry) =>
      Object.entries(entry.remainingBySeason).some(([yr, amt]) => Number(yr) >= newSeasonYear && amt > 0.01)
    );
  }
  invalidateTeamLedgerCache(state);
}

export function appendLeagueTransaction(
  state: FranchiseState,
  record: Omit<LeagueTransactionRecord, 'id' | 'date' | 'seasonYear' | 'seasonLabel'>
): LeagueTransactionRecord {
  const ops = ensureBaseLeagueOperationsState(state);
  const full: LeagueTransactionRecord = {
    id: `ltx_${state.seasonYear}_${state.currentDay}_${ops.transactionLog.length + 1}`,
    date: state.currentDate,
    seasonYear: state.seasonYear,
    seasonLabel: state.seasonLabel,
    ...record,
  };
  ops.transactionLog.unshift(full);
  return full;
}

export function computeLeagueFinancialAnalytics(state: FranchiseState): LeagueFinancialAnalytics {
  const ops = ensureBaseLeagueOperationsState(state);
  const cfg = ops.financialConfig;
  const teams = Object.values(state.nbaTeams);

  const allSalaries: number[] = [];
  const starterSalaries: number[] = [];
  const benchSalaries: number[] = [];
  const rookieSalaries: number[] = [];
  const byPos: Record<Position, number[]> = { PG: [], SG: [], SF: [], PF: [], C: [] };

  let teamsUnderCap = 0;
  let teamsOverCap = 0;
  let teamsInLuxuryTax = 0;
  let teamsAboveFirstApron = 0;
  let teamsAboveSecondApron = 0;
  let totalLeaguePayrollM = 0;
  let totalLuxuryTaxBillM = 0;

  const teamPayrolls: LeagueFinancialAnalytics['teamPayrolls'] = [];

  for (const team of teams) {
    const ledger = calculateTeamSalaryLedger(state, team.id);
    if (ledger.isOverCap) teamsOverCap++;
    else teamsUnderCap++;
    if (ledger.isTaxpayer) teamsInLuxuryTax++;
    if (ledger.isFirstApron) teamsAboveFirstApron++;
    if (ledger.isSecondApron) teamsAboveSecondApron++;

    totalLeaguePayrollM += ledger.taxPayrollM;
    totalLuxuryTaxBillM += ledger.estimatedTaxBillM;

    const strategy = ops.frontOffices[team.id]?.strategy ?? 'Competitive Maintenance';
    teamPayrolls.push({
      teamId: team.id,
      teamName: `${team.city} ${team.name}`,
      abbr: team.abbr,
      strategy,
      payrollM: ledger.activePayrollM,
      deadCapM: ledger.deadCapM,
      capSpaceM: ledger.availableCapSpaceM,
      taxBillM: ledger.estimatedTaxBillM,
      apronStatus: ledger.apronStatusLabel,
      flexibilityScore: ledger.flexibilityScore,
    });

    const roster = getTeamRoster(state, team.id)
      .filter((p) => Boolean(p.contract && p.contract.type !== 'Two-Way'))
      .sort((a, b) => b.overall - a.overall);

    roster.forEach((p, idx) => {
      const sal = p.contract!.annualSalaryM;
      allSalaries.push(sal);
      byPos[p.position].push(sal);
      if (idx < 5) starterSalaries.push(sal);
      else benchSalaries.push(sal);
      if (p.contract!.type === 'Rookie Scale') rookieSalaries.push(sal);
    });
  }

  allSalaries.sort((a, b) => a - b);
  const avg = (arr: number[]) => (arr.length ? roundMoney(arr.reduce((s, v) => s + v, 0) / arr.length) : 0);
  const median = allSalaries.length
    ? roundMoney(allSalaries[Math.floor(allSalaries.length / 2)])
    : 0;

  teamPayrolls.sort((a, b) => b.payrollM - a.payrollM);

  return {
    seasonYear: state.seasonYear,
    salaryCapM: cfg.salaryCapM,
    luxuryTaxM: cfg.luxuryTaxM,
    averageSalaryM: avg(allSalaries),
    medianSalaryM: median,
    maxContractM: allSalaries.length ? roundMoney(allSalaries[allSalaries.length - 1]) : 0,
    minContractM: allSalaries.length ? roundMoney(allSalaries[0]) : 0,
    averageStarterSalaryM: avg(starterSalaries),
    averageBenchSalaryM: avg(benchSalaries),
    averageRookieSalaryM: avg(rookieSalaries),
    averageByPositionM: {
      PG: avg(byPos.PG),
      SG: avg(byPos.SG),
      SF: avg(byPos.SF),
      PF: avg(byPos.PF),
      C: avg(byPos.C),
    },
    teamsUnderCap,
    teamsOverCap,
    teamsInLuxuryTax,
    teamsAboveFirstApron,
    teamsAboveSecondApron,
    totalLeaguePayrollM: roundMoney(totalLeaguePayrollM),
    totalLuxuryTaxBillM: roundMoney(totalLuxuryTaxBillM),
    teamPayrolls,
  };
}
