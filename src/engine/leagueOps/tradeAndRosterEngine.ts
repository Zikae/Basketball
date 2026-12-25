import { Player } from '../../types/basketball';
import { DraftPickAsset, DraftPickProtectionType, FranchiseState } from '../../types/franchise';
import {
  MultiTeamTradeLeg,
  WaiverWireEntry,
} from '../../types/leagueOps';
import { analyzeRosterNeeds, evaluateMultiFactorPlayerValue } from '../franchise/franchiseTacticsAndRoster';
import { buildDepthChartForTeam } from '../franchise/franchiseInitializer';
import {
  addDeadCapEntry,
  appendLeagueTransaction,
  calculateTeamSalaryLedger,
  ensureBaseLeagueOperationsState,
  getTeamRoster,
  getVeteranMinimumSalary,
  invalidateTeamLedgerCache,
  roundMoney,
} from './financialEngine';
import { evaluatePlayerMarketValue } from './contractEngine';
import {
  ensureFrontOfficeProfiles,
  recordAIDecision,
} from './frontOfficeAI';
import { FREE_AGENT_TEAM_ID, isFreeAgentPlayer } from '../franchise/franchiseHelpers';

/**
 * Part 12 — Advanced Trade Engine (2-Team & 3-Team, Protected Picks, Swaps, Cash),
 * Permanent Draft-Pick Protection/Swap/Rollover Resolution,
 * Waivers (30-Team Reverse-Standings Priority), Releases & Contract Buyouts,
 * plus Autonomous Confidence-Scored Midseason/Deadline AI Trades.
 */

export interface TradeValidationResult {
  valid: boolean;
  reasons: string[];
  teamSummaries: Record<
    string,
    {
      teamId: string;
      outgoingSalaryM: number;
      incomingSalaryM: number;
      tradeKickerImpactM: number;
      maxAllowedIncomingM: number;
      rosterBefore: number;
      rosterAfter: number;
      apronStatus: string;
    }
  >;
}

export function getProtectionRankThreshold(protection: DraftPickProtectionType): number {
  switch (protection) {
    case 'Top-3 Protected':
      return 3;
    case 'Top-5 Protected':
      return 5;
    case 'Top-10 Protected':
      return 10;
    case 'Lottery Protected (1-14)':
      return 14;
    case 'Top-20 Protected':
      return 20;
    default:
      return 0;
  }
}

export function getNextRolloverProtection(current: DraftPickProtectionType): {
  nextProtection: DraftPickProtectionType;
  nextRound: 1 | 2;
} {
  switch (current) {
    case 'Top-20 Protected':
      return { nextProtection: 'Lottery Protected (1-14)', nextRound: 1 };
    case 'Lottery Protected (1-14)':
      return { nextProtection: 'Top-10 Protected', nextRound: 1 };
    case 'Top-10 Protected':
      return { nextProtection: 'Top-5 Protected', nextRound: 1 };
    case 'Top-5 Protected':
      return { nextProtection: 'Top-3 Protected', nextRound: 1 };
    case 'Top-3 Protected':
      return { nextProtection: 'Unprotected', nextRound: 2 };
    default:
      return { nextProtection: 'Unprotected', nextRound: 1 };
  }
}

/**
 * Validates any 2-team or 3-team structured trade:
 * - Trade deadline guard (unless offseason or relaxed mode)
 * - Salary matching by apron tier (Standard 125%+2.5M, 1st Apron 110%+0.25M, 2nd Apron 100%+0.10M)
 * - Trade kicker cap impact on incoming salary
 * - No-Trade Clause check
 * - Cash consideration limits (max $6.5M, blocked for 2nd Apron teams)
 * - Stepien Rule (cannot leave a team without a 1st-round pick in consecutive future drafts)
 * - Pick ownership & uniqueness validation
 * - Roster min/max limits
 */
export function validateStructuredTrade(
  state: FranchiseState,
  legs: MultiTeamTradeLeg[]
): TradeValidationResult {
  const ops = ensureBaseLeagueOperationsState(state);
  const cfg = ops.financialConfig;
  const reasons: string[] = [];
  const teamSummaries: TradeValidationResult['teamSummaries'] = {};

  if (!legs || legs.length === 0) {
    return { valid: false, reasons: ['Trade must include at least one asset transfer leg.'], teamSummaries };
  }

  if (state.stage === 'REGULAR_SEASON' && state.currentDay > cfg.tradeDeadlineDay && state.settings.strictRosterRules) {
    reasons.push(`NBA Trade Deadline (Day ${cfg.tradeDeadlineDay}) has passed for the ${state.seasonLabel} season.`);
  }

  // Track unique asset usage to prevent double-trading a player or pick
  const movedPlayerIds = new Set<string>();
  const movedPickIds = new Set<string>();
  const involvedTeamIds = new Set<string>();

  for (const leg of legs) {
    if (leg.fromTeamId === leg.toTeamId) {
      reasons.push(`Invalid leg: team ${leg.fromTeamId} cannot trade assets to itself.`);
      continue;
    }
    if (!state.nbaTeams[leg.fromTeamId] || !state.nbaTeams[leg.toTeamId]) {
      reasons.push(`Unknown team in trade leg (${leg.fromTeamId} -> ${leg.toTeamId}).`);
      continue;
    }
    involvedTeamIds.add(leg.fromTeamId);
    involvedTeamIds.add(leg.toTeamId);

    for (const pid of leg.playerIds) {
      if (movedPlayerIds.has(pid)) {
        reasons.push(`Duplicate player asset ${pid} listed in multiple trade legs.`);
      }
      movedPlayerIds.add(pid);
      const p = state.players[pid];
      if (!p || p.teamId !== leg.fromTeamId) {
        reasons.push(`Player ${p ? `${p.firstName} ${p.lastName}` : pid} is not owned by ${state.nbaTeams[leg.fromTeamId]?.abbr ?? leg.fromTeamId}.`);
      } else {
        if (p.contract?.noTradeClause) {
          reasons.push(`${p.firstName} ${p.lastName} holds a No-Trade Clause and declined to waive it for this deal.`);
        }
        if (
          state.settings.strictRosterRules &&
          p.contract?.signedOnDay !== undefined &&
          state.currentDay - p.contract.signedOnDay < 45 &&
          state.stage === 'REGULAR_SEASON' &&
          p.contract.contractSource !== 'Existing Roster'
        ) {
          reasons.push(`${p.firstName} ${p.lastName} was recently signed and is trade-restricted for 45 days.`);
        }
      }
    }

    for (const pkId of leg.pickIds) {
      if (movedPickIds.has(pkId)) {
        reasons.push(`Duplicate draft pick asset ${pkId} listed in multiple trade legs.`);
      }
      movedPickIds.add(pkId);
      const pick = state.draftPicks.find((pk) => pk.id === pkId);
      if (!pick || pick.ownerTeamId !== leg.fromTeamId) {
        reasons.push(`Draft pick ${pkId} is not owned by ${state.nbaTeams[leg.fromTeamId]?.abbr ?? leg.fromTeamId}.`);
      } else if (pick.conveyedSeasonYear) {
        reasons.push(`Draft pick ${pkId} has already conveyed in ${pick.conveyedSeasonYear}.`);
      }
    }

    const cashM = leg.cashM ?? 0;
    if (cashM < 0 || cashM > cfg.maxCashInTradeM) {
      reasons.push(`Cash considerations ($${cashM.toFixed(1)}M) must be between $0M and $${cfg.maxCashInTradeM.toFixed(1)}M.`);
    }
    if (cashM > 0) {
      const fromLedger = calculateTeamSalaryLedger(state, leg.fromTeamId);
      if (fromLedger.isSecondApron && state.settings.strictSalaryCap) {
        reasons.push(`${state.nbaTeams[leg.fromTeamId].abbr} is above the Second Apron and cannot send cash in trades.`);
      }
    }
  }

  // Per-team legality checks: salary matching, roster bounds, Stepien rule
  for (const tid of involvedTeamIds) {
    const team = state.nbaTeams[tid];
    const ledger = calculateTeamSalaryLedger(state, tid);
    const outLegs = legs.filter((l) => l.fromTeamId === tid);
    const inLegs = legs.filter((l) => l.toTeamId === tid);

    const outPlayers = outLegs.flatMap((l) => l.playerIds).map((id) => state.players[id]).filter((p): p is Player => Boolean(p));
    const inPlayers = inLegs.flatMap((l) => l.playerIds).map((id) => state.players[id]).filter((p): p is Player => Boolean(p));

    const outSal = roundMoney(outPlayers.reduce((s, p) => s + (p.contract?.annualSalaryM ?? 0), 0));
    let tradeKickerImpactM = 0;
    const inSalBase = inPlayers.reduce((s, p) => {
      const sal = p.contract?.annualSalaryM ?? 0;
      const kickerPct = p.contract?.tradeKickerPct ?? 0;
      if (kickerPct > 0) {
        tradeKickerImpactM += sal * (kickerPct / 100);
      }
      return s + sal;
    }, 0);
    tradeKickerImpactM = roundMoney(tradeKickerImpactM);
    const inSalTotal = roundMoney(inSalBase + tradeKickerImpactM);

    // Second-apron outgoing aggregation ban
    if (ledger.isSecondApron && outPlayers.length > 1 && inPlayers.length > 0 && state.settings.strictSalaryCap) {
      const largestOut = Math.max(...outPlayers.map((p) => p.contract?.annualSalaryM ?? 0));
      const largestIn = Math.max(...inPlayers.map((p) => p.contract?.annualSalaryM ?? 0));
      if (largestIn > largestOut + cfg.salaryMatching.secondApronCushionM) {
        reasons.push(`${team.abbr} (Second Apron) cannot aggregate multiple outgoing contracts to acquire a higher-salaried player ($${largestIn.toFixed(1)}M > $${largestOut.toFixed(1)}M).`);
      }
    }

    // Cap-space absorption vs apron-tiered salary matching
    const postTaxPayroll = ledger.taxPayrollM - outSal + inSalTotal;
    let maxAllowedIncomingM: number;
    if (postTaxPayroll <= cfg.salaryCapM) {
      maxAllowedIncomingM = roundMoney(outSal + Math.max(0, cfg.salaryCapM - (ledger.taxPayrollM - outSal)));
    } else if (ledger.isSecondApron || postTaxPayroll > cfg.secondApronM) {
      maxAllowedIncomingM = roundMoney(outSal * cfg.salaryMatching.secondApronPct + cfg.salaryMatching.secondApronCushionM);
    } else if (ledger.isFirstApron || postTaxPayroll > cfg.firstApronM) {
      maxAllowedIncomingM = roundMoney(outSal * cfg.salaryMatching.firstApronPct + cfg.salaryMatching.firstApronCushionM);
    } else {
      maxAllowedIncomingM = roundMoney(outSal * cfg.salaryMatching.standardPct + cfg.salaryMatching.standardCushionM);
    }

    if (state.settings.strictSalaryCap && inPlayers.length > 0 && inSalTotal > maxAllowedIncomingM + 0.05) {
      reasons.push(
        `${team.abbr} (${ledger.apronStatusLabel}) salary matching failed: incoming $${inSalTotal.toFixed(1)}M${tradeKickerImpactM > 0 ? ` (incl. $${tradeKickerImpactM.toFixed(1)}M trade kicker)` : ''} exceeds max allowed $${maxAllowedIncomingM.toFixed(1)}M.`
      );
    }

    // Roster count min/max bounds (standard contracts)
    const outStd = outPlayers.filter((p) => p.contract?.type !== 'Two-Way').length;
    const inStd = inPlayers.filter((p) => p.contract?.type !== 'Two-Way').length;
    const rosterAfter = ledger.activeRosterCount - outStd + inStd;
    if (state.settings.strictRosterRules) {
      if (rosterAfter > cfg.maxRosterSize) {
        reasons.push(`${team.abbr} would exceed max roster size (${rosterAfter}/${cfg.maxRosterSize}).`);
      }
      if (rosterAfter < 9) {
        reasons.push(`${team.abbr} would fall below legal minimum active roster size (${rosterAfter} < 9).`);
      }
    }

    // Stepien Rule check: cannot leave team without a 1st-round pick in two consecutive future drafts
    const outPickIds = new Set(outLegs.flatMap((l) => l.pickIds));
    const inPickIds = new Set(inLegs.flatMap((l) => l.pickIds));
    if (outPickIds.size > 0 && state.settings.strictRosterRules) {
      const futureFirstYears = new Set<number>();
      for (const pk of state.draftPicks) {
        if (pk.round !== 1 || pk.year < state.seasonYear || pk.conveyedSeasonYear) continue;
        const willOwn = (pk.ownerTeamId === tid && !outPickIds.has(pk.id)) || inPickIds.has(pk.id);
        if (willOwn) futureFirstYears.add(pk.year);
      }
      // Check consecutive years within the next 4 upcoming drafts that we traded out of
      const tradedOutFirstYears = state.draftPicks
        .filter((pk) => outPickIds.has(pk.id) && pk.round === 1 && pk.year >= state.seasonYear)
        .map((pk) => pk.year);
      for (const yr of tradedOutFirstYears) {
        if (!futureFirstYears.has(yr) && !futureFirstYears.has(yr + 1)) {
          reasons.push(`Stepien Rule violation for ${team.abbr}: trading away ${yr} 1st leaves no 1st-round pick in consecutive drafts (${yr} and ${yr + 1}).`);
          break;
        }
        if (yr > state.seasonYear && !futureFirstYears.has(yr) && !futureFirstYears.has(yr - 1)) {
          reasons.push(`Stepien Rule violation for ${team.abbr}: trading away ${yr} 1st leaves no 1st-round pick in consecutive drafts (${yr - 1} and ${yr}).`);
          break;
        }
      }
    }

    teamSummaries[tid] = {
      teamId: tid,
      outgoingSalaryM: outSal,
      incomingSalaryM: inSalTotal,
      tradeKickerImpactM,
      maxAllowedIncomingM,
      rosterBefore: ledger.activeRosterCount,
      rosterAfter,
      apronStatus: ledger.apronStatusLabel,
    };
  }

  return {
    valid: reasons.length === 0,
    reasons,
    teamSummaries,
  };
}

export function evaluateDraftPickTradeValue(state: FranchiseState, pick: DraftPickAsset, evaluatingTeamId: string): number {
  const ops = ensureBaseLeagueOperationsState(state);
  const fo = ops.frontOffices[evaluatingTeamId];
  const origTeam = state.nbaTeams[pick.originalTeamId];
  const gp = origTeam ? origTeam.record.wins + origTeam.record.losses : 0;
  const winPct = origTeam && gp >= 8 ? origTeam.record.wins / gp : 0.48;

  // Expected pick slot (lottery teams' picks worth far more than contenders')
  const lotteryBoost = winPct < 0.36 ? 26 : winPct < 0.46 ? 15 : winPct > 0.62 ? -10 : 0;
  let base = pick.round === 1 ? 52 + lotteryBoost : 16 + Math.round(lotteryBoost * 0.25);

  // Protection discount (heavier protection reduces expected conveyance value to acquiring team)
  const protDiscount =
    pick.protection === 'Top-20 Protected'
      ? 18
      : pick.protection === 'Lottery Protected (1-14)'
        ? 13
        : pick.protection === 'Top-10 Protected'
          ? 9
          : pick.protection === 'Top-5 Protected'
            ? 5
            : pick.protection === 'Top-3 Protected'
              ? 2
              : 0;
  if (pick.round === 1) base = Math.max(20, base - protDiscount);
  if (pick.isSwap) base = Math.round(base * 0.45);

  // Far-future slight discount
  const yearsOut = Math.max(0, pick.year - state.seasonYear);
  base = Math.round(base * Math.max(0.84, 1 - yearsOut * 0.03));

  // Strategy weighting: rebuilders value picks +22%, all-in contenders value picks -14%
  const strat = fo?.strategy ?? 'Competitive Maintenance';
  if (strat === 'Rebuild' || strat === 'Full Rebuild' || strat === 'Youth Development') {
    base = Math.round(base * 1.22);
  } else if (strat === 'Championship Push') {
    base = Math.round(base * 0.86);
  }
  return Math.max(8, base);
}

export function evaluatePlayerForTeamTrade(state: FranchiseState, player: Player, teamId: string): number {
  const ops = ensureBaseLeagueOperationsState(state);
  ensureFrontOfficeProfiles(state);
  const fo = ops.frontOffices[teamId];
  const strat = fo?.strategy ?? 'Competitive Maintenance';
  const baseVal = evaluateMultiFactorPlayerValue(player);
  const market = evaluatePlayerMarketValue(state, player);

  let score = baseVal.tradeMarketValue;

  // Contract surplus/efficiency adjustment
  score += Math.max(-16, Math.min(14, market.surplusValueM * 0.85));

  // Expiring contract relief value for Financial Reset / Rebuilding teams
  const isExpiring = (player.contract?.yearsRemaining ?? 1) <= 1;
  if (strat === 'Financial Reset' && isExpiring) score += 10;
  if (strat === 'Financial Reset' && (player.contract?.yearsRemaining ?? 1) >= 3 && market.surplusValueM < -4) score -= 14;

  // Strategy-specific age/impact lens
  if (strat === 'Championship Push' || strat === 'Short-Term Playoff Pursuit') {
    score += player.overall >= 82 ? 12 : player.overall >= 77 ? 5 : -5;
    if (player.age <= 21 && player.overall < 74) score -= 8;
  } else if (strat === 'Rebuild' || strat === 'Full Rebuild' || strat === 'Youth Development') {
    if (player.age <= 24 && player.potential >= 82) score += 14;
    if (player.age >= 30) score -= 14;
  }

  // Roster need alignment
  const team = state.nbaTeams[teamId];
  if (team) {
    const roster = getTeamRoster(state, teamId);
    const needs = analyzeRosterNeeds(roster);
    if ((needs.positionCounts[player.position] ?? 0) <= 1) score += 6;
    if (needs.needs.some((n) => n.title.includes('Rim Protector')) && player.attributes.interiorDefense >= 78 && player.attributes.block >= 72) score += 7;
    if (needs.needs.some((n) => n.title.includes('Floor Spacing')) && player.attributes.threePointShot >= 80) score += 6;
  }

  return Math.max(8, Math.round(score));
}

/**
 * Evaluates a structured trade from an AI team's perspective, factoring in:
 * contextual asset value, contract efficiency, team strategy, trade deadline urgency,
 * and franchise-cornerstone protection (prevents irrational star dumps).
 */
export function evaluateTradeForAITeam(
  state: FranchiseState,
  teamId: string,
  legs: MultiTeamTradeLeg[]
): {
  decision: 'Accepted' | 'Countered' | 'Rejected';
  score: number;
  incomingValue: number;
  outgoingValue: number;
  summary: string;
} {
  const ops = ensureBaseLeagueOperationsState(state);
  ensureFrontOfficeProfiles(state);
  const fo = ops.frontOffices[teamId];
  const team = state.nbaTeams[teamId];
  const strat = fo?.strategy ?? 'Competitive Maintenance';

  const inLegs = legs.filter((l) => l.toTeamId === teamId);
  const outLegs = legs.filter((l) => l.fromTeamId === teamId);

  const inPlayers = inLegs.flatMap((l) => l.playerIds).map((id) => state.players[id]).filter((p): p is Player => Boolean(p));
  const outPlayers = outLegs.flatMap((l) => l.playerIds).map((id) => state.players[id]).filter((p): p is Player => Boolean(p));
  const inPicks = inLegs.flatMap((l) => l.pickIds).map((id) => state.draftPicks.find((pk) => pk.id === id)).filter((pk): pk is DraftPickAsset => Boolean(pk));
  const outPicks = outLegs.flatMap((l) => l.pickIds).map((id) => state.draftPicks.find((pk) => pk.id === id)).filter((pk): pk is DraftPickAsset => Boolean(pk));
  const inCash = inLegs.reduce((s, l) => s + (l.cashM ?? 0), 0);
  const outCash = outLegs.reduce((s, l) => s + (l.cashM ?? 0), 0);

  // Cornerstone protection: never trade away a young 89+ franchise star without a massive haul
  const givingYoungCornerstone = outPlayers.some((p) => p.overall >= 88 && p.age <= 27);
  const receivingStarOrMultipleFirsts =
    inPlayers.some((p) => p.overall >= 86) || inPicks.filter((pk) => pk.round === 1).length >= 3;
  if (givingYoungCornerstone && !receivingStarOrMultipleFirsts) {
    return {
      decision: 'Rejected',
      score: 18,
      incomingValue: 0,
      outgoingValue: 100,
      summary: `${team?.abbr ?? teamId} (${strat}) refuses to move a young franchise cornerstone without either an All-NBA return or 3+ first-round picks.`,
    };
  }

  // Contenders refuse to sell their best veteran starter for pure distant picks unless rebuilding
  const isContender = strat === 'Championship Push' || strat === 'Competitive Maintenance';
  const sellingBestStarter = outPlayers.some((p) => p.overall >= 83) && inPlayers.every((p) => p.overall < 78);
  if (isContender && sellingBestStarter) {
    return {
      decision: 'Rejected',
      score: 26,
      incomingValue: 0,
      outgoingValue: 100,
      summary: `${team?.abbr ?? teamId} is in ${strat} mode and will not downgrade immediate rotation talent for pure future draft assets.`,
    };
  }

  const incomingValue =
    inPlayers.reduce((s, p) => s + evaluatePlayerForTeamTrade(state, p, teamId), 0) +
    inPicks.reduce((s, pk) => s + evaluateDraftPickTradeValue(state, pk, teamId), 0) +
    Math.round(inCash * 2.2);

  const outgoingValue =
    outPlayers.reduce((s, p) => s + evaluatePlayerForTeamTrade(state, p, teamId), 0) +
    outPicks.reduce((s, pk) => s + evaluateDraftPickTradeValue(state, pk, teamId), 0) +
    Math.round(outCash * 2.2);

  // Trade deadline urgency slight discount for sellers/buyers within 18 days of deadline
  const nearDeadline =
    state.stage === 'REGULAR_SEASON' &&
    state.currentDay >= ops.financialConfig.tradeDeadlineDay - 18 &&
    state.currentDay <= ops.financialConfig.tradeDeadlineDay;
  const urgencyDiscount = nearDeadline ? 4 : 0;

  // Star consolidation tax: trading 1 elite player for 3 mediocre pieces gets penalized
  const consolidationTax =
    outPlayers.length === 1 && inPlayers.length >= 2 && (outPlayers[0]?.overall ?? 0) >= 84 && inPlayers.every((p) => p.overall < 80)
      ? 14
      : 0;

  const net = incomingValue - outgoingValue - consolidationTax + urgencyDiscount;
  const score = Math.max(5, Math.min(99, Math.round(62 + net * 1.15)));

  if (net >= -2) {
    return {
      decision: 'Accepted',
      score,
      incomingValue,
      outgoingValue,
      summary: `${team?.abbr ?? teamId} (${strat}) values incoming package (${incomingValue}) vs outgoing (${outgoingValue}) as aligned with roster direction${nearDeadline ? ' ahead of the trade deadline' : ''}.`,
    };
  }
  if (net >= -22) {
    return {
      decision: 'Countered',
      score,
      incomingValue,
      outgoingValue,
      summary: `${team?.abbr ?? teamId} (${strat}) sees a value gap (${incomingValue} vs ${outgoingValue}) and wants additional draft equity or a stronger contributor.`,
    };
  }
  return {
    decision: 'Rejected',
    score,
    incomingValue,
    outgoingValue,
    summary: `${team?.abbr ?? teamId} (${strat}) declined: incoming return (${incomingValue}) falls well short of outgoing value (${outgoingValue}).`,
  };
}

/**
 * Strictly atomic trade execution: validates everything first, then commits all
 * player transfers, trade kickers, draft pick transfers/provenance, cash adjustments,
 * contract history, depth charts, cap ledgers, and permanent transaction logs together.
 * If validation fails, ZERO mutations occur.
 */
export function executeAtomicStructuredTrade(
  state: FranchiseState,
  legs: MultiTeamTradeLeg[],
  aiReasoning?: string,
  decisionScore?: number
): { ok: boolean; message: string; validation: TradeValidationResult } {
  const validation = validateStructuredTrade(state, legs);
  if (!validation.valid) {
    return {
      ok: false,
      message: validation.reasons[0] ?? 'Trade failed legality validation.',
      validation,
    };
  }

  const ops = ensureBaseLeagueOperationsState(state);
  const involvedTeams = new Set<string>();
  const involvedPlayers: string[] = [];
  const involvedPicks: string[] = [];
  const legSummaries: string[] = [];
  const beforeCounts: Record<string, number> = {};

  for (const leg of legs) {
    involvedTeams.add(leg.fromTeamId);
    involvedTeams.add(leg.toTeamId);
  }
  for (const tid of involvedTeams) {
    beforeCounts[tid] = getTeamRoster(state, tid).length;
  }

  // Atomic commit phase (all invariants verified above)
  for (const leg of legs) {
    const fromTeam = state.nbaTeams[leg.fromTeamId];
    const toTeam = state.nbaTeams[leg.toTeamId];
    const movedNames: string[] = [];

    for (const pid of leg.playerIds) {
      const p = state.players[pid];
      if (!p) continue;
      p.teamId = leg.toTeamId;

      if (p.contract) {
        p.contract.teamId = leg.toTeamId;
        // Apply trade kicker increase if present
        if (p.contract.tradeKickerPct && p.contract.tradeKickerPct > 0) {
          const mult = 1 + p.contract.tradeKickerPct / 100;
          p.contract.annualSalaryM = roundMoney(p.contract.annualSalaryM * mult);
          if (p.contract.annualSalariesM) {
            p.contract.annualSalariesM = p.contract.annualSalariesM.map((yr) =>
              yr.seasonYear >= state.seasonYear
                ? {
                    ...yr,
                    salaryM: roundMoney(yr.salaryM * mult),
                    guaranteedM: roundMoney(yr.guaranteedM * mult),
                  }
                : yr
            );
          }
          p.contract.tradeKickerPct = 0; // kicker triggered once
        }
      }

      // Record trade in permanent player contract history
      const hist = ops.playerContractHistory[pid] ?? [];
      for (const h of hist) {
        if (h.outcome === 'Active') h.outcome = 'Traded';
      }
      if (p.contract) {
        hist.push({
          contractId: `${p.contract.id ?? pid}_tr_${state.seasonYear}_${state.currentDay}`,
          teamId: leg.toTeamId,
          teamName: `${toTeam.city} ${toTeam.name}`,
          startSeasonYear: state.seasonYear,
          endSeasonYear: p.contract.expirationSeasonYear ?? state.seasonYear + p.contract.yearsRemaining - 1,
          totalValueM: roundMoney(p.contract.annualSalaryM * Math.max(1, p.contract.yearsRemaining)),
          annualSalaryM: p.contract.annualSalaryM,
          type: p.contract.type,
          source: 'Existing Roster',
          outcome: 'Active',
        });
        ops.playerContractHistory[pid] = hist;
      }

      involvedPlayers.push(pid);
      movedNames.push(`${p.firstName} ${p.lastName}`);
    }

    for (const pkId of leg.pickIds) {
      const pick = state.draftPicks.find((pk) => pk.id === pkId);
      if (!pick) continue;
      pick.ownerTeamId = leg.toTeamId;
      pick.transferHistory = [
        ...(pick.transferHistory ?? []),
        {
          seasonYear: state.seasonYear,
          fromTeamId: leg.fromTeamId,
          toTeamId: leg.toTeamId,
          note: `${pick.year} R${pick.round} (${pick.protection}${pick.isSwap ? ', Swap' : ''})`,
        },
      ];
      involvedPicks.push(pkId);
      const origAbbr = state.nbaTeams[pick.originalTeamId]?.abbr ?? pick.originalTeamId;
      movedNames.push(`${pick.year} R${pick.round} (${origAbbr}, ${pick.protection})`);
    }

    if (leg.cashM && leg.cashM > 0) {
      if (state.finances[leg.fromTeamId]) state.finances[leg.fromTeamId].cashBalanceM = roundMoney(state.finances[leg.fromTeamId].cashBalanceM - leg.cashM);
      if (state.finances[leg.toTeamId]) state.finances[leg.toTeamId].cashBalanceM = roundMoney(state.finances[leg.toTeamId].cashBalanceM + leg.cashM);
      movedNames.push(`$${leg.cashM.toFixed(1)}M cash`);
    }

    if (movedNames.length > 0) {
      legSummaries.push(`${fromTeam.abbr} → ${toTeam.abbr}: ${movedNames.join(', ')}`);
    }
  }

  const teamArr = Array.from(involvedTeams);
  const rosterDeltaStr = teamArr
    .map((tid) => `${state.nbaTeams[tid].abbr} ${beforeCounts[tid]}→${getTeamRoster(state, tid).length}`)
    .join(' | ');

  // Rebuild depth charts & refresh ledgers for every involved team
  for (const tid of teamArr) {
    state.depthCharts[tid] = buildDepthChartForTeam(getTeamRoster(state, tid));
    invalidateTeamLedgerCache(state, tid);
    calculateTeamSalaryLedger(state, tid);
  }

  const description = `${teamArr.length}-team trade completed — ${legSummaries.join(' ; ')}`;
  const financialImpact = teamArr
    .map((tid) => {
      const s = validation.teamSummaries[tid];
      return `${state.nbaTeams[tid].abbr}: Out $${s.outgoingSalaryM.toFixed(1)}M / In $${s.incomingSalaryM.toFixed(1)}M`;
    })
    .join(' | ');

  appendLeagueTransaction(state, {
    category: 'Trade',
    involvedTeamIds: teamArr,
    involvedPlayerIds: involvedPlayers,
    involvedPickIds: involvedPicks,
    financialImpactSummary: financialImpact,
    rosterBeforeAfterSummary: rosterDeltaStr,
    description,
    aiReasoning,
    decisionScore,
    involvedUser: teamArr.includes(state.controlledTeamId),
  });

  state.transactions.unshift({
    id: `tx_tr_${state.currentDay}_${state.transactions.length + 1}`,
    date: state.currentDate,
    seasonLabel: state.seasonLabel,
    teamAId: teamArr[0] ?? state.controlledTeamId,
    teamBId: teamArr[1] ?? teamArr[0] ?? state.controlledTeamId,
    teamASentPlayerIds: legs.filter((l) => l.fromTeamId === teamArr[0]).flatMap((l) => l.playerIds),
    teamBSentPlayerIds: legs.filter((l) => l.fromTeamId === teamArr[1]).flatMap((l) => l.playerIds),
    summary: description,
    involvedUser: teamArr.includes(state.controlledTeamId),
  });

  if (teamArr.includes(state.controlledTeamId)) {
    state.managerLegacy.tradesCompleted++;
  }

  return { ok: true, message: description, validation };
}

/**
 * Proposes a 2-team or 3-team structured trade with AI evaluation and concrete counteroffer support.
 */
export function proposeStructuredTradeAction(
  state: FranchiseState,
  legs: MultiTeamTradeLeg[]
): {
  ok: boolean;
  status: 'Accepted' | 'Countered' | 'Rejected';
  message: string;
  validation: TradeValidationResult;
  counterLegs?: MultiTeamTradeLeg[];
} {
  const validation = validateStructuredTrade(state, legs);
  if (!validation.valid) {
    return {
      ok: false,
      status: 'Rejected',
      message: validation.reasons[0] ?? 'Trade violates salary cap or roster rules.',
      validation,
    };
  }

  const aiTeamIds = Array.from(new Set(legs.flatMap((l) => [l.fromTeamId, l.toTeamId]))).filter(
    (tid) => tid !== state.controlledTeamId
  );

  const evaluations = aiTeamIds.map((tid) => ({
    teamId: tid,
    eval: evaluateTradeForAITeam(state, tid, legs),
  }));

  const rejected = evaluations.find((e) => e.eval.decision === 'Rejected');
  if (rejected) {
    return {
      ok: false,
      status: 'Rejected',
      message: rejected.eval.summary,
      validation,
    };
  }

  const countered = evaluations.find((e) => e.eval.decision === 'Countered');
  if (countered) {
    // Construct a realistic counteroffer asking for an available future draft pick from user
    const userExtraPick = state.draftPicks.find(
      (pk) =>
        pk.ownerTeamId === state.controlledTeamId &&
        pk.year >= state.seasonYear &&
        !pk.conveyedSeasonYear &&
        !legs.some((l) => l.pickIds.includes(pk.id))
    );
    const counterLegs = legs.map((l) => ({
      ...l,
      playerIds: [...l.playerIds],
      pickIds: [...l.pickIds],
    }));
    let counterNote = countered.eval.summary;
    if (userExtraPick) {
      const targetLeg = counterLegs.find((l) => l.fromTeamId === state.controlledTeamId && l.toTeamId === countered.teamId);
      if (targetLeg) {
        targetLeg.pickIds.push(userExtraPick.id);
      } else {
        counterLegs.push({
          fromTeamId: state.controlledTeamId,
          toTeamId: countered.teamId,
          playerIds: [],
          pickIds: [userExtraPick.id],
        });
      }
      counterNote = `${countered.eval.summary} Counteroffer: add your ${userExtraPick.year} Round ${userExtraPick.round} pick (${userExtraPick.protection}).`;
    }
    return {
      ok: false,
      status: 'Countered',
      message: counterNote,
      validation,
      counterLegs,
    };
  }

  const avgScore = evaluations.length
    ? Math.round(evaluations.reduce((s, e) => s + e.eval.score, 0) / evaluations.length)
    : 75;
  const combinedReason = evaluations.map((e) => e.eval.summary).join(' | ');
  const exec = executeAtomicStructuredTrade(state, legs, combinedReason, avgScore);
  return {
    ok: exec.ok,
    status: exec.ok ? 'Accepted' : 'Rejected',
    message: exec.message,
    validation: exec.validation,
  };
}

/**
 * Permanent Draft-Pick Ownership, Protection, Swap & Conditional Rollover Resolution.
 * Never silently deletes unconveyed protected picks: instead rolls obligations forward
 * to the next draft year with updated protection/round terms.
 */
export function resolveDraftOrderWithProtectionsAndSwaps(
  state: FranchiseState,
  draftYear: number,
  rawRound1TeamOrder: string[],
  rawRound2TeamOrder: string[]
): {
  resolvedOrder: string[];
  conveyanceNotes: string[];
  rolledOverPicks: DraftPickAsset[];
} {
  const conveyanceNotes: string[] = [];
  const rolledOverPicks: DraftPickAsset[] = [];

  // Map originalTeamId -> raw Round 1 slot (1..30)
  const slotByOriginalTeam = new Map<string, number>();
  rawRound1TeamOrder.forEach((tid, idx) => slotByOriginalTeam.set(tid, idx + 1));

  // Step 1: Resolve Round 1 protections & rollovers
  const round1Owners: string[] = rawRound1TeamOrder.map((origTeamId, idx) => {
    const slot = idx + 1;
    const asset = state.draftPicks.find(
      (pk) => pk.year === draftYear && pk.round === 1 && pk.originalTeamId === origTeamId && !pk.conveyedSeasonYear
    );
    if (!asset) return origTeamId;

    // Handle non-swap ownership & protection check
    if (asset.ownerTeamId !== asset.originalTeamId && !asset.isSwap) {
      const threshold = getProtectionRankThreshold(asset.protection);
      if (threshold > 0 && slot <= threshold) {
        // Pick did NOT convey — original team keeps this year's pick, and obligation rolls over!
        const nextRoll = asset.rolloverProtection
          ? { nextProtection: asset.rolloverProtection, nextRound: asset.rolloverToRound ?? 1 }
          : getNextRolloverProtection(asset.protection);

        const rolloverPick: DraftPickAsset = {
          id: `pk_${draftYear + 1}_r${nextRoll.nextRound}_${asset.originalTeamId}_roll_${state.draftPicks.length + 1}`,
          year: draftYear + 1,
          round: nextRoll.nextRound,
          originalTeamId: asset.originalTeamId,
          ownerTeamId: asset.ownerTeamId,
          protection: nextRoll.nextProtection,
          isSwap: false,
          conditionsNote: `Rolled over from protected ${draftYear} R1 #${slot} (${asset.protection})`,
          transferHistory: [
            ...(asset.transferHistory ?? []),
            {
              seasonYear: draftYear,
              fromTeamId: asset.originalTeamId,
              toTeamId: asset.ownerTeamId,
              note: `Unconveyed at #${slot} (${asset.protection}); rolled over to ${draftYear + 1} R${nextRoll.nextRound} (${nextRoll.nextProtection})`,
            },
          ],
        };
        state.draftPicks.push(rolloverPick);
        rolledOverPicks.push(rolloverPick);

        asset.ownerTeamId = asset.originalTeamId;
        asset.conveyedSeasonYear = draftYear;
        asset.conveyedPickNumber = slot;
        asset.conditionsNote = `Protection triggered at #${slot}; obligation rolled to ${draftYear + 1} R${nextRoll.nextRound} (${nextRoll.nextProtection})`;

        const origAbbr = state.nbaTeams[asset.originalTeamId]?.abbr ?? asset.originalTeamId;
        const holderAbbr = state.nbaTeams[rolloverPick.ownerTeamId]?.abbr ?? rolloverPick.ownerTeamId;
        conveyanceNotes.push(
          `Pick #${slot}: ${origAbbr} retained its ${asset.protection} 1st; obligation to ${holderAbbr} rolled over to ${draftYear + 1} R${nextRoll.nextRound} (${nextRoll.nextProtection}).`
        );
        return asset.originalTeamId;
      }

      // Conveyed cleanly!
      asset.conveyedSeasonYear = draftYear;
      asset.conveyedPickNumber = slot;
      const origAbbr = state.nbaTeams[asset.originalTeamId]?.abbr ?? asset.originalTeamId;
      const ownerAbbr = state.nbaTeams[asset.ownerTeamId]?.abbr ?? asset.ownerTeamId;
      conveyanceNotes.push(`Pick #${slot}: ${origAbbr} 1st conveyed to ${ownerAbbr} (${asset.protection}).`);
      return asset.ownerTeamId;
    }

    asset.conveyedSeasonYear = draftYear;
    asset.conveyedPickNumber = slot;
    return asset.ownerTeamId;
  });

  // Step 2: Resolve Round 1 Pick Swaps (holder gets the better/lower slot number)
  const swapAssets = state.draftPicks.filter(
    (pk) => pk.year === draftYear && pk.round === 1 && pk.isSwap && pk.swapPartnerTeamId
  );
  for (const sw of swapAssets) {
    const slotA = slotByOriginalTeam.get(sw.originalTeamId);
    const slotB = slotByOriginalTeam.get(sw.swapPartnerTeamId!);
    if (!slotA || !slotB) continue;
    const holder = sw.ownerTeamId;
    const partner = holder === sw.originalTeamId ? sw.swapPartnerTeamId! : sw.originalTeamId;
    const bestIdx = Math.min(slotA, slotB) - 1;
    const worstIdx = Math.max(slotA, slotB) - 1;
    round1Owners[bestIdx] = holder;
    round1Owners[worstIdx] = partner;
    const holderAbbr = state.nbaTeams[holder]?.abbr ?? holder;
    const partnerAbbr = state.nbaTeams[partner]?.abbr ?? partner;
    conveyanceNotes.push(
      `Pick Swap executed: ${holderAbbr} receives #${bestIdx + 1} (better slot) and ${partnerAbbr} receives #${worstIdx + 1}.`
    );
  }

  // Step 3: Resolve Round 2 ownership
  const round2Owners: string[] = rawRound2TeamOrder.map((origTeamId, idx) => {
    const asset = state.draftPicks.find(
      (pk) => pk.year === draftYear && pk.round === 2 && pk.originalTeamId === origTeamId && !pk.conveyedSeasonYear
    );
    if (!asset) return origTeamId;
    asset.conveyedSeasonYear = draftYear;
    asset.conveyedPickNumber = rawRound1TeamOrder.length + idx + 1;
    return asset.ownerTeamId;
  });

  return {
    resolvedOrder: [...round1Owners, ...round2Owners],
    conveyanceNotes,
    rolledOverPicks,
  };
}

/**
 * Releases a player and places them on the league-wide Waiver Wire.
 * Properly computes guaranteed vs non-guaranteed dead cap (with optional Stretch provision).
 */
export function releaseAndWaivePlayerAction(
  state: FranchiseState,
  teamId: string,
  playerId: string,
  options: { stretch?: boolean } = {}
): { ok: boolean; deadCapTotalM: number; waiverEntry?: WaiverWireEntry; message: string } {
  const ops = ensureBaseLeagueOperationsState(state);
  const cfg = ops.financialConfig;
  const team = state.nbaTeams[teamId];
  const player = state.players[playerId];
  if (!team || !player || player.teamId !== teamId) {
    return { ok: false, deadCapTotalM: 0, message: 'Player is not on this team.' };
  }
  const beforeRoster = getTeamRoster(state, teamId);
  if (beforeRoster.length <= 9 && state.settings.strictRosterRules) {
    return { ok: false, deadCapTotalM: 0, message: 'Cannot release player below minimum active roster threshold (9 players).' };
  }

  const c = player.contract;
  const schedule = c?.annualSalariesM ?? [];
  const remainingBySeason: Record<number, number> = {};
  let totalGuaranteedRemaining = 0;

  if (schedule.length > 0) {
    for (const yr of schedule) {
      if (yr.seasonYear >= state.seasonYear && yr.guaranteedM > 0) {
        remainingBySeason[yr.seasonYear] = roundMoney(yr.guaranteedM);
        totalGuaranteedRemaining += yr.guaranteedM;
      }
    }
  } else if (c) {
    const gtd = c.guaranteedM ?? c.annualSalaryM * Math.max(1, c.yearsRemaining);
    totalGuaranteedRemaining = gtd;
    for (let i = 0; i < Math.max(1, c.yearsRemaining); i++) {
      remainingBySeason[state.seasonYear + i] = roundMoney(gtd / Math.max(1, c.yearsRemaining));
    }
  }
  totalGuaranteedRemaining = roundMoney(totalGuaranteedRemaining);

  // Stretch provision spreads guaranteed dead cap across (2 * remainingYears + 1) seasons
  let finalDeadSchedule = remainingBySeason;
  if (options.stretch && totalGuaranteedRemaining > 0) {
    const stretchYears = Math.min(5, Math.max(3, (c?.yearsRemaining ?? 1) * 2 + 1));
    const perYear = roundMoney(totalGuaranteedRemaining / stretchYears);
    finalDeadSchedule = {};
    for (let i = 0; i < stretchYears; i++) {
      finalDeadSchedule[state.seasonYear + i] = perYear;
    }
  }

  const beforeCount = beforeRoster.length;
  player.teamId = FREE_AGENT_TEAM_ID;
  player.rosterStatus = 'Waived';
  if (!state.freeAgentIds.includes(playerId)) state.freeAgentIds.push(playerId);

  if (totalGuaranteedRemaining > 0.01) {
    addDeadCapEntry(state, teamId, {
      id: `dead_${playerId}_${state.seasonYear}_${state.currentDay}`,
      playerId,
      playerName: `${player.firstName} ${player.lastName}`,
      reason: options.stretch ? 'Stretch Waive' : 'Waived',
      createdSeasonYear: state.seasonYear,
      remainingBySeason: finalDeadSchedule,
    });
  }

  // Place on Waiver Wire for 2 days (unless expired/two-way)
  const waiverEntry: WaiverWireEntry = {
    id: `waiv_${playerId}_${state.seasonYear}_${state.currentDay}`,
    playerId,
    waivingTeamId: teamId,
    waivedDate: state.currentDate,
    waivedDay: state.currentDay,
    clearsOnDay: state.currentDay + cfg.waiverClaimPeriodDays,
    remainingSalaryM: c?.annualSalaryM ?? 0,
    remainingYears: c?.yearsRemaining ?? 1,
    guaranteedRemainingM: totalGuaranteedRemaining,
    claimingTeamIds: [],
    status: 'On Waivers',
  };
  ops.waiverWire.unshift(waiverEntry);

  // Preserve historical contract record as Waived
  const hist = ops.playerContractHistory[playerId] ?? [];
  for (const h of hist) {
    if (h.outcome === 'Active') h.outcome = 'Waived';
  }
  if (player.contract) {
    player.contract.status = 'Waived';
    player.contract.teamId = FREE_AGENT_TEAM_ID;
  }

  const afterRoster = getTeamRoster(state, teamId);
  state.depthCharts[teamId] = buildDepthChartForTeam(afterRoster);
  invalidateTeamLedgerCache(state, teamId);
  calculateTeamSalaryLedger(state, teamId);

  const msg = `${team.city} ${team.name} waived ${player.firstName} ${player.lastName}${options.stretch ? ' (Stretched)' : ''} — $${totalGuaranteedRemaining.toFixed(1)}M guaranteed dead cap; placed on 48-hr waiver wire.`;
  appendLeagueTransaction(state, {
    category: 'Waiver Placement',
    involvedTeamIds: [teamId],
    involvedPlayerIds: [playerId],
    involvedPickIds: [],
    financialImpactSummary: `$${totalGuaranteedRemaining.toFixed(1)}M guaranteed dead cap${options.stretch ? ' (stretched)' : ''}`,
    rosterBeforeAfterSummary: `${team.abbr} roster ${beforeCount} → ${afterRoster.length}`,
    description: msg,
    involvedUser: teamId === state.controlledTeamId,
  });

  state.transactions.unshift({
    id: `tx_wv_${state.currentDay}_${state.transactions.length + 1}`,
    date: state.currentDate,
    seasonLabel: state.seasonLabel,
    teamAId: teamId,
    teamBId: FREE_AGENT_TEAM_ID,
    teamASentPlayerIds: [playerId],
    teamBSentPlayerIds: [],
    summary: msg,
    involvedUser: teamId === state.controlledTeamId,
  });

  return { ok: true, deadCapTotalM: totalGuaranteedRemaining, waiverEntry, message: msg };
}

/**
 * Negotiates a Contract Buyout (mutual agreement reducing guaranteed dead cap in exchange
 * for immediate free agency; preserves full career & contract history).
 */
export function negotiateContractBuyoutAction(
  state: FranchiseState,
  teamId: string,
  playerId: string,
  proposedSavingsPct = 22
): { ok: boolean; savingsM: number; deadCapM: number; message: string } {
  const ops = ensureBaseLeagueOperationsState(state);
  const team = state.nbaTeams[teamId];
  const player = state.players[playerId];
  if (!team || !player || player.teamId !== teamId || !player.contract) {
    return { ok: false, savingsM: 0, deadCapM: 0, message: 'Player is not under contract with this team.' };
  }
  const beforeRoster = getTeamRoster(state, teamId);
  if (beforeRoster.length <= 9 && state.settings.strictRosterRules) {
    return { ok: false, savingsM: 0, deadCapM: 0, message: 'Cannot execute buyout below minimum active roster size (9).' };
  }

  const c = player.contract;
  const clampedPct = Math.max(5, Math.min(45, proposedSavingsPct));
  const gp = team.record.wins + team.record.losses;
  const teamWinPct = gp > 0 ? team.record.wins / gp : 0.45;
  const maxWillingPct = player.age >= 30 && teamWinPct < 0.48 ? 35 : c.yearsRemaining <= 1 ? 28 : 16;

  if (clampedPct > maxWillingPct) {
    return {
      ok: false,
      savingsM: 0,
      deadCapM: 0,
      message: `${player.firstName} ${player.lastName} declined a ${clampedPct}% give-back; camp is willing to concede up to ${maxWillingPct}% in a buyout.`,
    };
  }

  const totalGtd = roundMoney(c.guaranteedM ?? c.annualSalaryM * Math.max(1, c.yearsRemaining));
  const savingsM = roundMoney(totalGtd * (clampedPct / 100));
  const deadCapM = roundMoney(Math.max(0, totalGtd - savingsM));

  const beforeCount = beforeRoster.length;
  player.teamId = FREE_AGENT_TEAM_ID;
  player.rosterStatus = 'Released';
  if (!state.freeAgentIds.includes(playerId)) state.freeAgentIds.push(playerId);

  if (deadCapM > 0.01) {
    addDeadCapEntry(state, teamId, {
      id: `dead_buyout_${playerId}_${state.seasonYear}_${state.currentDay}`,
      playerId,
      playerName: `${player.firstName} ${player.lastName}`,
      reason: 'Buyout',
      createdSeasonYear: state.seasonYear,
      remainingBySeason: { [state.seasonYear]: deadCapM },
    });
  }

  const hist = ops.playerContractHistory[playerId] ?? [];
  for (const h of hist) {
    if (h.outcome === 'Active') h.outcome = 'Bought Out';
  }
  player.contract = { ...c, teamId: FREE_AGENT_TEAM_ID, yearsRemaining: 0, status: 'Bought Out' };

  ops.freeAgentMarket[playerId] = {
    playerId,
    classification: 'UFA',
    previousTeamId: teamId,
    birdRightsTeamId: null,
    interestedTeamIds: [],
    competingOffers: [],
    negotiationStatus: 'Open',
  };

  const afterRoster = getTeamRoster(state, teamId);
  state.depthCharts[teamId] = buildDepthChartForTeam(afterRoster);
  invalidateTeamLedgerCache(state, teamId);
  calculateTeamSalaryLedger(state, teamId);

  const msg = `${team.city} ${team.name} and ${player.firstName} ${player.lastName} agreed to a contract buyout — saved $${savingsM.toFixed(1)}M ($${deadCapM.toFixed(1)}M dead cap); player enters UFA.`;
  appendLeagueTransaction(state, {
    category: 'Buyout',
    involvedTeamIds: [teamId],
    involvedPlayerIds: [playerId],
    involvedPickIds: [],
    financialImpactSummary: `Saved $${savingsM.toFixed(1)}M (${clampedPct}% give-back) | $${deadCapM.toFixed(1)}M dead cap`,
    rosterBeforeAfterSummary: `${team.abbr} roster ${beforeCount} → ${afterRoster.length}`,
    description: msg,
    involvedUser: teamId === state.controlledTeamId,
  });

  state.transactions.unshift({
    id: `tx_bo_${state.currentDay}_${state.transactions.length + 1}`,
    date: state.currentDate,
    seasonLabel: state.seasonLabel,
    teamAId: teamId,
    teamBId: FREE_AGENT_TEAM_ID,
    teamASentPlayerIds: [playerId],
    teamBSentPlayerIds: [],
    summary: msg,
    involvedUser: teamId === state.controlledTeamId,
  });

  return { ok: true, savingsM, deadCapM, message: msg };
}

/**
 * Submits a waiver claim for `teamId` on a player currently on the Waiver Wire.
 */
export function submitWaiverClaimAction(
  state: FranchiseState,
  teamId: string,
  waiverId: string
): { ok: boolean; message: string } {
  const ops = ensureBaseLeagueOperationsState(state);
  const entry = ops.waiverWire.find((w) => w.id === waiverId && w.status === 'On Waivers');
  const team = state.nbaTeams[teamId];
  if (!entry || !team) {
    return { ok: false, message: 'Player is no longer on waivers.' };
  }
  if (entry.waivingTeamId === teamId) {
    return { ok: false, message: 'Waiving team cannot claim its own recently waived player.' };
  }
  const ledger = calculateTeamSalaryLedger(state, teamId);
  if (ledger.remainingRosterSpots <= 0) {
    return { ok: false, message: `${team.abbr} has no open standard roster spots (15/15).` };
  }
  const vetMin = getVeteranMinimumSalary(state.players[entry.playerId]?.nbaExperience ?? 1, ops.financialConfig);
  if (
    state.settings.strictSalaryCap &&
    entry.remainingSalaryM > vetMin + 0.1 &&
    ledger.availableCapSpaceM < entry.remainingSalaryM - 0.05
  ) {
    return {
      ok: false,
      message: `${team.abbr} lacks cap space ($${ledger.availableCapSpaceM.toFixed(1)}M) to absorb $${entry.remainingSalaryM.toFixed(1)}M waiver contract.`,
    };
  }
  if (!entry.claimingTeamIds.includes(teamId)) {
    entry.claimingTeamIds.push(teamId);
  }
  const p = state.players[entry.playerId];
  return {
    ok: true,
    message: `${team.abbr} submitted waiver claim for ${p ? `${p.firstName} ${p.lastName}` : entry.playerId} (clears Day ${entry.clearsOnDay}).`,
  };
}

/**
 * Processes all expired waiver entries using strict reverse-standings claim priority
 * across all 30 NBA teams (worst record gets top waiver priority).
 * Unclaimed players clear waivers and enter Unrestricted Free Agency.
 */
export function processLeagueWaiverWire(state: FranchiseState, forceResolveAll = false): { claimed: number; cleared: number } {
  const ops = ensureBaseLeagueOperationsState(state);
  let claimed = 0;
  let cleared = 0;

  const priorityOrder = Object.values(state.nbaTeams)
    .sort((a, b) => {
      const gpA = a.record.wins + a.record.losses;
      const gpB = b.record.wins + b.record.losses;
      const wpA = gpA > 0 ? a.record.wins / gpA : 0.5;
      const wpB = gpB > 0 ? b.record.wins / gpB : 0.5;
      if (wpA !== wpB) return wpA - wpB;
      return a.id.localeCompare(b.id);
    })
    .map((t) => t.id);

  for (const entry of ops.waiverWire) {
    if (entry.status !== 'On Waivers') continue;
    if (!forceResolveAll && state.currentDay < entry.clearsOnDay) continue;

    const player = state.players[entry.playerId];
    if (!player || !isFreeAgentPlayer(player)) {
      entry.status = 'Cleared';
      continue;
    }

    // AI teams with open roster spots and strong need can submit claims if player is high-value bargain
    for (const tid of priorityOrder) {
      if (tid === state.controlledTeamId || tid === entry.waivingTeamId) continue;
      if (entry.claimingTeamIds.includes(tid)) continue;
      if (player.overall < 74) continue;
      const ledger = calculateTeamSalaryLedger(state, tid);
      const vetMin = getVeteranMinimumSalary(player.nbaExperience, ops.financialConfig);
      if (ledger.remainingRosterSpots > 0 && (entry.remainingSalaryM <= vetMin + 0.2 || ledger.availableCapSpaceM >= entry.remainingSalaryM)) {
        entry.claimingTeamIds.push(tid);
      }
    }

    const winnerId = priorityOrder.find((tid) => {
      if (!entry.claimingTeamIds.includes(tid)) return false;
      const ledger = calculateTeamSalaryLedger(state, tid);
      return ledger.remainingRosterSpots > 0;
    });

    if (winnerId) {
      const winnerTeam = state.nbaTeams[winnerId];
      const beforeCount = getTeamRoster(state, winnerId).length;
      entry.status = 'Claimed';
      entry.claimedByTeamId = winnerId;

      player.teamId = winnerId;
      player.rosterStatus = 'Active';
      if (player.contract) {
        player.contract.teamId = winnerId;
        player.contract.status = 'Active';
        player.contract.contractSource = 'Waiver Claim';
      }
      state.freeAgentIds = state.freeAgentIds.filter((id) => id !== player.id);

      // Remove waiving team's dead cap for this player since claimant assumed the contract!
      if (ops.deadCapByTeam[entry.waivingTeamId]) {
        ops.deadCapByTeam[entry.waivingTeamId] = ops.deadCapByTeam[entry.waivingTeamId].filter(
          (d) => d.playerId !== player.id
        );
        invalidateTeamLedgerCache(state, entry.waivingTeamId);
        calculateTeamSalaryLedger(state, entry.waivingTeamId);
      }

      const afterRoster = getTeamRoster(state, winnerId);
      state.depthCharts[winnerId] = buildDepthChartForTeam(afterRoster);
      invalidateTeamLedgerCache(state, winnerId);
      calculateTeamSalaryLedger(state, winnerId);

      appendLeagueTransaction(state, {
        category: 'Waiver Claim',
        involvedTeamIds: [winnerId, entry.waivingTeamId],
        involvedPlayerIds: [player.id],
        involvedPickIds: [],
        financialImpactSummary: `${winnerTeam.abbr} assumed $${entry.remainingSalaryM.toFixed(1)}M contract; waiving team dead cap relieved`,
        rosterBeforeAfterSummary: `${winnerTeam.abbr} roster ${beforeCount} → ${afterRoster.length}`,
        description: `${winnerTeam.city} ${winnerTeam.name} claimed ${player.firstName} ${player.lastName} off waivers (priority #${priorityOrder.indexOf(winnerId) + 1}).`,
        involvedUser: winnerId === state.controlledTeamId || entry.waivingTeamId === state.controlledTeamId,
      });
      claimed++;
    } else {
      entry.status = 'Cleared';
      ops.freeAgentMarket[player.id] = {
        playerId: player.id,
        classification: 'UFA',
        previousTeamId: entry.waivingTeamId,
        birdRightsTeamId: null,
        interestedTeamIds: [],
        competingOffers: [],
        negotiationStatus: 'Open',
      };
      cleared++;
    }
  }

  return { claimed, cleared };
}

/**
 * Autonomous, confidence-scored AI League Operations tick (midseason & Trade Deadline).
 * Pairs realistic buyers (Championship Push / Short-Term Playoff Pursuit) with sellers
 * (Rebuild / Full Rebuild / Financial Reset) and executes only high-confidence legal trades.
 */
export function runAutonomousAITradeOperations(
  state: FranchiseState,
  maxDeals = 2
): { executedDeals: number; summaries: string[] } {
  const ops = ensureBaseLeagueOperationsState(state);
  ensureFrontOfficeProfiles(state);
  const cfg = ops.financialConfig;

  if (state.stage === 'REGULAR_SEASON' && state.currentDay > cfg.tradeDeadlineDay) {
    return { executedDeals: 0, summaries: [] };
  }

  const teams = Object.keys(state.nbaTeams).filter((tid) => tid !== state.controlledTeamId);
  const buyers = teams.filter((tid) => {
    const s = ops.frontOffices[tid]?.strategy;
    return s === 'Championship Push' || s === 'Competitive Maintenance' || s === 'Short-Term Playoff Pursuit';
  });
  const sellers = teams.filter((tid) => {
    const s = ops.frontOffices[tid]?.strategy;
    return s === 'Rebuild' || s === 'Full Rebuild' || s === 'Financial Reset';
  });

  const summaries: string[] = [];
  let executedDeals = 0;

  for (const sellerId of sellers) {
    if (executedDeals >= maxDeals) break;
    const seller = state.nbaTeams[sellerId];
    const sellerRoster = getTeamRoster(state, sellerId)
      .filter((p) => Boolean(p.contract && !p.contract.noTradeClause && p.age >= 27 && p.overall >= 76 && p.overall <= 85))
      .sort((a, b) => b.overall - a.overall);

    const vetChip = sellerRoster[0];
    if (!vetChip || !vetChip.contract) continue;

    for (const buyerId of buyers) {
      if (executedDeals >= maxDeals) break;
      const buyer = state.nbaTeams[buyerId];
      const buyerRoster = getTeamRoster(state, buyerId).filter((p) => Boolean(p.contract && !p.contract.noTradeClause));

      // Find salary-matching outgoing piece from buyer (lower-impact vet or expiring filler)
      const matcher = buyerRoster
        .filter(
          (p) =>
            p.overall <= vetChip.overall - 2 &&
            Math.abs((p.contract?.annualSalaryM ?? 0) - vetChip.contract!.annualSalaryM) <= Math.max(4, vetChip.contract!.annualSalaryM * 0.28)
        )
        .sort((a, b) => a.overall - b.overall)[0];

      const sweetPick = state.draftPicks.find(
        (pk) =>
          pk.ownerTeamId === buyerId &&
          pk.year >= state.seasonYear &&
          !pk.conveyedSeasonYear &&
          (vetChip.overall >= 80 ? pk.round === 1 : pk.round === 2)
      );

      if (!matcher || !sweetPick) continue;

      const legs: MultiTeamTradeLeg[] = [
        { fromTeamId: sellerId, toTeamId: buyerId, playerIds: [vetChip.id], pickIds: [] },
        { fromTeamId: buyerId, toTeamId: sellerId, playerIds: [matcher.id], pickIds: [sweetPick.id] },
      ];

      const validation = validateStructuredTrade(state, legs);
      if (!validation.valid) continue;

      const buyerEval = evaluateTradeForAITeam(state, buyerId, legs);
      const sellerEval = evaluateTradeForAITeam(state, sellerId, legs);
      const confidence = Math.round((buyerEval.score + sellerEval.score) / 2);

      if (buyerEval.decision === 'Accepted' && sellerEval.decision === 'Accepted' && confidence >= 64) {
        const exec = executeAtomicStructuredTrade(
          state,
          legs,
          `${buyer.abbr} (${ops.frontOffices[buyerId]?.strategy}) acquires veteran upgrade ${vetChip.firstName} ${vetChip.lastName}; ${seller.abbr} (${ops.frontOffices[sellerId]?.strategy}) converts vet into ${sweetPick.year} R${sweetPick.round} draft capital.`,
          confidence
        );
        if (exec.ok) {
          recordAIDecision(state, {
            teamId: buyerId,
            actionType: 'Trade',
            decisionScore: confidence,
            threshold: 64,
            executed: true,
            explanation: exec.message,
          });
          summaries.push(exec.message);
          executedDeals++;
          break;
        }
      }
    }
  }

  return { executedDeals, summaries };
}
