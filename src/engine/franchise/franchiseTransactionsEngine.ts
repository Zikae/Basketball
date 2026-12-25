import { Player } from '../../types/basketball';
import {
  DraftPickAsset,
  FranchisePhilosophy,
  FranchiseState,
  PlayerOrgRole,
  ScoutedProspect,
  TradeProposal,
} from '../../types/franchise';
import { createSeededRng } from '../simulation/matchEngine';
import { buildDepthChartForTeam } from './franchiseInitializer';
import {
  createCanonicalGeneratedPlayer,
  FREE_AGENT_TEAM_ID,
  getUnifiedTeamMeta,
  isFreeAgentPlayer,
  playerFullName,
} from './franchiseHelpers';
import {
  analyzeRosterNeeds,
  evaluateMultiFactorPlayerValue,
  syncLineupOverrideFromDepthChart,
} from './franchiseTacticsAndRoster';
import {
  resolveDraftOrderWithProtectionsAndSwaps,
  runIntelligentAIFreeAgencyWave,
} from '../leagueOps';

// 2025-26 NBA CBA Approximate Modeled Thresholds (clearly labeled as estimated simulation model)
export const NBA_CBA = {
  SALARY_CAP_M: 154.6,
  LUXURY_TAX_M: 187.9,
  FIRST_APRON_M: 195.9,
  SECOND_APRON_M: 207.8,
  MIN_TEAM_SALARY_M: 139.1,
  NON_TAXPAYER_MLE_M: 14.1,
  TAXPAYER_MLE_M: 5.7,
  BAE_M: 5.1,
  VETERAN_MIN_M: 2.3,
  MIN_ROSTER_SIZE: 9,
  MAX_ROSTER_SIZE: 15,
};

export interface TeamCapSnapshot {
  teamId: string;
  payrollM: number;
  deadCapM: number;
  totalCapHitM: number;
  capSpaceM: number;
  luxuryTaxSpaceM: number;
  firstApronSpaceM: number;
  secondApronSpaceM: number;
  isOverCap: boolean;
  isTaxpayer: boolean;
  isFirstApron: boolean;
  isSecondApron: boolean;
  estimatedTaxBillM: number;
  activeRosterCount: number;
  expiringTotalM: number;
  nextYearCommittedM: number;
  availableExceptions: { name: string; amountM: number }[];
  apronStatusLabel: 'Under Cap' | 'Over Cap' | 'Luxury Tax' | 'First Apron' | 'Second Apron';
}

export interface TradeValidationResult {
  legal: boolean;
  reasons: string[];
  fromOutgoingM: number;
  toOutgoingM: number;
  fromPostRosterCount: number;
  toPostRosterCount: number;
}

export interface TradeFinderPackage {
  partnerTeamId: string;
  partnerTeamName: string;
  partnerAbbr: string;
  receivePlayerIds: string[];
  receivePickIds: string[];
  sendPlayerIds: string[];
  sendPickIds: string[];
  headline: string;
  rationale: string;
  salaryMatchNote: string;
}

export function getTeamRosterPlayers(state: FranchiseState, teamId: string): Player[] {
  return Object.values(state.players).filter((p) => p.teamId === teamId);
}

export function computeTeamCapSnapshot(state: FranchiseState, teamId: string): TeamCapSnapshot {
  const roster = getTeamRosterPlayers(state, teamId);
  const payrollM = Number(roster.reduce((sum, p) => sum + (p.contract?.annualSalaryM ?? 0), 0).toFixed(2));
  const deadCapM = Number((state.finances[teamId]?.deadCapM ?? 0).toFixed(2));
  const totalCapHitM = Number((payrollM + deadCapM).toFixed(2));

  const capSpaceM = Number(Math.max(0, NBA_CBA.SALARY_CAP_M - totalCapHitM).toFixed(2));
  const luxuryTaxSpaceM = Number((NBA_CBA.LUXURY_TAX_M - totalCapHitM).toFixed(2));
  const firstApronSpaceM = Number((NBA_CBA.FIRST_APRON_M - totalCapHitM).toFixed(2));
  const secondApronSpaceM = Number((NBA_CBA.SECOND_APRON_M - totalCapHitM).toFixed(2));

  const isOverCap = totalCapHitM > NBA_CBA.SALARY_CAP_M;
  const isTaxpayer = totalCapHitM > NBA_CBA.LUXURY_TAX_M;
  const isFirstApron = totalCapHitM > NBA_CBA.FIRST_APRON_M;
  const isSecondApron = totalCapHitM > NBA_CBA.SECOND_APRON_M;

  let estimatedTaxBillM = 0;
  if (isTaxpayer) {
    const overTax = totalCapHitM - NBA_CBA.LUXURY_TAX_M;
    const tier1 = Math.min(5, overTax) * 1.5;
    const tier2 = Math.min(5, Math.max(0, overTax - 5)) * 1.75;
    const tier3 = Math.min(5, Math.max(0, overTax - 10)) * 2.5;
    const tier4 = Math.max(0, overTax - 15) * 3.25;
    estimatedTaxBillM = Number((tier1 + tier2 + tier3 + tier4).toFixed(2));
  }

  const expiringTotalM = Number(
    roster.filter((p) => (p.contract?.yearsRemaining ?? 1) <= 1).reduce((s, p) => s + (p.contract?.annualSalaryM ?? 0), 0).toFixed(2),
  );
  const nextYearCommittedM = Number(
    roster.filter((p) => (p.contract?.yearsRemaining ?? 0) >= 2).reduce((s, p) => s + (p.contract?.annualSalaryM ?? 0), 0).toFixed(2),
  );

  const availableExceptions: { name: string; amountM: number }[] = [];
  if (!isOverCap) {
    availableExceptions.push({ name: 'Cap Space', amountM: capSpaceM });
    availableExceptions.push({ name: 'Room Exception', amountM: 8.8 });
  } else if (!isFirstApron) {
    availableExceptions.push({ name: 'Non-Taxpayer MLE', amountM: NBA_CBA.NON_TAXPAYER_MLE_M });
    availableExceptions.push({ name: 'Bi-Annual Exception', amountM: NBA_CBA.BAE_M });
  } else if (!isSecondApron) {
    availableExceptions.push({ name: 'Taxpayer MLE', amountM: NBA_CBA.TAXPAYER_MLE_M });
  }
  availableExceptions.push({ name: 'Veteran Minimum', amountM: NBA_CBA.VETERAN_MIN_M });

  const apronStatusLabel: TeamCapSnapshot['apronStatusLabel'] = isSecondApron
    ? 'Second Apron'
    : isFirstApron
    ? 'First Apron'
    : isTaxpayer
    ? 'Luxury Tax'
    : isOverCap
    ? 'Over Cap'
    : 'Under Cap';

  return {
    teamId,
    payrollM,
    deadCapM,
    totalCapHitM,
    capSpaceM,
    luxuryTaxSpaceM,
    firstApronSpaceM,
    secondApronSpaceM,
    isOverCap,
    isTaxpayer,
    isFirstApron,
    isSecondApron,
    estimatedTaxBillM,
    activeRosterCount: roster.length,
    expiringTotalM,
    nextYearCommittedM,
    availableExceptions,
    apronStatusLabel,
  };
}

export function syncTeamFinancialPayroll(state: FranchiseState, teamId: string): void {
  const roster = getTeamRosterPlayers(state, teamId);
  const payrollM = Number(roster.reduce((sum, p) => sum + (p.contract?.annualSalaryM ?? 0), 0).toFixed(2));
  const fin = state.finances[teamId];
  if (fin) {
    fin.payrollM = payrollM;
    fin.expenses.playerPayrollM = payrollM;
    if (state.activeLeague === 'NBA') {
      const snap = computeTeamCapSnapshot(state, teamId);
      fin.luxuryTaxOwedM = snap.estimatedTaxBillM;
    }
  }
}

export function estimateFairMarketSalaryM(player: Player): number {
  const ovr = player.overall;
  const ageAdj = player.age <= 24 ? 1.08 : player.age >= 33 ? 0.78 : player.age >= 31 ? 0.9 : 1.0;
  let base = 2.5;
  if (ovr >= 92) base = 52.0;
  else if (ovr >= 88) base = 42.0;
  else if (ovr >= 84) base = 31.0;
  else if (ovr >= 80) base = 21.5;
  else if (ovr >= 77) base = 13.5;
  else if (ovr >= 74) base = 7.5;
  else if (ovr >= 71) base = 4.2;
  else base = 2.3;

  if (player.league === 'INTL') {
    return Number(Math.max(0.25, (base / 16) * ageAdj).toFixed(2));
  }
  return Number(Math.max(NBA_CBA.VETERAN_MIN_M, Math.min(58.0, base * ageAdj)).toFixed(2));
}

export function negotiateContractExtensionAction(
  state: FranchiseState,
  playerId: string,
  annualSalaryM: number,
  years: number,
): { state: FranchiseState; accepted: boolean; message: string; counterAskM: number } {
  const next = structuredClone(state);
  const player = next.players[playerId];
  if (!player || player.teamId !== next.controlledTeamId) {
    return { state: next, accepted: false, message: 'Player is not on your active roster.', counterAskM: annualSalaryM };
  }

  const pName = playerFullName(player);
  const fairM = estimateFairMarketSalaryM(player);
  const yearsClamped = Math.max(1, Math.min(5, Math.round(years)));
  const trustBonus = (next.culture.lockerRoomTrust - 70) * 0.003;
  const teamMeta = getUnifiedTeamMeta(next, next.controlledTeamId);
  const teamWins = teamMeta?.record.wins ?? 20;
  const winningDiscount = teamWins >= 42 ? 0.04 : teamWins <= 20 ? -0.05 : 0;
  const requiredM = Number((fairM * (1 - trustBonus - winningDiscount)).toFixed(2));

  if (annualSalaryM >= requiredM * 0.95) {
    player.contract = {
      teamId: next.controlledTeamId,
      annualSalaryM: Number(annualSalaryM.toFixed(2)),
      yearsRemaining: yearsClamped,
      totalYears: yearsClamped,
      type: annualSalaryM >= 40 ? 'Max' : annualSalaryM <= 2.5 ? 'Minimum' : 'Standard',
      option: 'None',
      isEstimated: true,
    };
    syncTeamFinancialPayroll(next, next.controlledTeamId);
    next.transactions.unshift({
      id: `tx_ext_${Date.now()}_${playerId}`,
      date: next.currentDate,
      seasonLabel: next.seasonLabel,
      teamAId: next.controlledTeamId,
      teamBId: next.controlledTeamId,
      teamASentPlayerIds: [],
      teamBSentPlayerIds: [playerId],
      summary: `${pName} agreed to a ${yearsClamped}-year, $${(annualSalaryM * yearsClamped).toFixed(1)}M extension ($${annualSalaryM.toFixed(1)}M/yr).`,
      involvedUser: true,
    });
    next.timeline.unshift({
      id: `tl_ext_${Date.now()}_${playerId}`,
      seasonLabel: next.seasonLabel,
      date: next.currentDate,
      category: 'Signing',
      title: `Extended ${pName}`,
      detail: `${yearsClamped} yrs / $${(annualSalaryM * yearsClamped).toFixed(1)}M total ($${annualSalaryM.toFixed(1)}M/yr).`,
    });
    next.managerLegacy.reputation.negotiator = Math.min(99, next.managerLegacy.reputation.negotiator + 1);
    return {
      state: next,
      accepted: true,
      message: `${pName}'s representation accepted your ${yearsClamped}-year, $${annualSalaryM.toFixed(1)}M/yr extension.`,
      counterAskM: annualSalaryM,
    };
  }

  return {
    state: next,
    accepted: false,
    message: `${pName}'s camp declined $${annualSalaryM.toFixed(1)}M/yr and countered around $${requiredM.toFixed(1)}M/yr based on market comps.`,
    counterAskM: requiredM,
  };
}

export function waiveOrBuyoutPlayerAction(
  state: FranchiseState,
  playerId: string,
  stretchWaive: boolean,
): { state: FranchiseState; ok: boolean; message: string } {
  const next = structuredClone(state);
  const player = next.players[playerId];
  if (!player || player.teamId !== next.controlledTeamId) {
    return { state: next, ok: false, message: 'Player is not on your roster.' };
  }
  const roster = getTeamRosterPlayers(next, next.controlledTeamId);
  if (next.settings.strictRosterRules && next.activeLeague === 'NBA' && roster.length <= NBA_CBA.MIN_ROSTER_SIZE) {
    return { state: next, ok: false, message: `Cannot waive below minimum ${NBA_CBA.MIN_ROSTER_SIZE}-player roster limit.` };
  }

  const pName = playerFullName(player);
  const remainingSal = player.contract?.annualSalaryM ?? 0;
  const deadCharge = Number((stretchWaive ? remainingSal * 0.45 : remainingSal).toFixed(2));
  const fin = next.finances[next.controlledTeamId];
  if (fin && remainingSal > 0) {
    fin.deadCapM = Number((fin.deadCapM + deadCharge).toFixed(2));
  }

  player.teamId = FREE_AGENT_TEAM_ID;
  player.contract = undefined;
  if (!next.freeAgentIds.includes(playerId)) {
    next.freeAgentIds.push(playerId);
  }
  next.tradeBlockPlayerIds = next.tradeBlockPlayerIds.filter((id) => id !== playerId);

  const remainingRoster = getTeamRosterPlayers(next, next.controlledTeamId);
  next.depthCharts[next.controlledTeamId] = buildDepthChartForTeam(remainingRoster);
  syncLineupOverrideFromDepthChart(next, next.controlledTeamId);
  syncTeamFinancialPayroll(next, next.controlledTeamId);

  next.transactions.unshift({
    id: `tx_waive_${Date.now()}_${playerId}`,
    date: next.currentDate,
    seasonLabel: next.seasonLabel,
    teamAId: next.controlledTeamId,
    teamBId: FREE_AGENT_TEAM_ID,
    teamASentPlayerIds: [playerId],
    teamBSentPlayerIds: [],
    summary: `Waived ${pName}${stretchWaive ? ' (stretch provision)' : ''}; $${deadCharge.toFixed(1)}M dead cap hit recorded. Player entered Free Agency.`,
    involvedUser: true,
  });

  return {
    state: next,
    ok: true,
    message: `Waived ${pName} ($${deadCharge.toFixed(1)}M dead cap). Player is now in the Free Agent pool.`,
  };
}

export function toggleTradeBlockAction(state: FranchiseState, playerId: string): FranchiseState {
  const next = structuredClone(state);
  if (next.tradeBlockPlayerIds.includes(playerId)) {
    next.tradeBlockPlayerIds = next.tradeBlockPlayerIds.filter((id) => id !== playerId);
  } else {
    next.tradeBlockPlayerIds.push(playerId);
  }
  return next;
}

export function evaluatePickAssetValue(pick: DraftPickAsset, state: FranchiseState): number {
  const origTeam = state.nbaTeams[pick.originalTeamId];
  const gp = origTeam ? origTeam.record.wins + origTeam.record.losses : 0;
  const winPct = origTeam
    ? gp > 0
      ? origTeam.record.wins / gp
      : (origTeam.teamOverall - 68) / 28
    : 0.5;
  const clampedWinPct = Math.max(0.15, Math.min(0.82, winPct));

  let val = pick.round === 1 ? Math.round(78 - clampedWinPct * 44) : Math.round(24 - clampedWinPct * 12);
  if (pick.protection === 'Top-3 Protected') val -= 5;
  else if (pick.protection === 'Top-5 Protected') val -= 9;
  else if (pick.protection === 'Lottery Protected (1-14)') val -= 16;
  else if (pick.protection === 'Top-20 Protected') val -= 22;
  if (pick.isSwap) val = Math.round(val * 0.45);

  const yearsOut = Math.max(0, pick.year - state.seasonYear);
  val = Math.round(val * Math.max(0.76, 1 - yearsOut * 0.04));
  return Math.max(8, Math.min(92, val));
}

export function validateTradeLegality(
  state: FranchiseState,
  fromTeamId: string,
  toTeamId: string,
  fromPlayerIds: string[],
  toPlayerIds: string[],
  fromPickIds: string[],
  toPickIds: string[],
): TradeValidationResult {
  const reasons: string[] = [];
  if (fromTeamId === toTeamId) {
    reasons.push('Cannot execute a trade with the same team.');
  }
  if (fromPlayerIds.length + fromPickIds.length === 0 || toPlayerIds.length + toPickIds.length === 0) {
    reasons.push('Both teams must include at least one player or draft pick.');
  }

  for (const pid of fromPlayerIds) {
    if (state.players[pid]?.teamId !== fromTeamId) reasons.push(`Player ${pid} is not owned by initiating team.`);
  }
  for (const pid of toPlayerIds) {
    if (state.players[pid]?.teamId !== toTeamId) reasons.push(`Player ${pid} is not owned by partner team.`);
  }
  for (const pkId of fromPickIds) {
    if (state.draftPicks.find((pk) => pk.id === pkId)?.ownerTeamId !== fromTeamId) reasons.push(`Pick ${pkId} is not owned by initiating team.`);
  }
  for (const pkId of toPickIds) {
    if (state.draftPicks.find((pk) => pk.id === pkId)?.ownerTeamId !== toTeamId) reasons.push(`Pick ${pkId} is not owned by partner team.`);
  }

  const fromOutgoingM = Number(fromPlayerIds.reduce((s, id) => s + (state.players[id]?.contract?.annualSalaryM ?? 0), 0).toFixed(2));
  const toOutgoingM = Number(toPlayerIds.reduce((s, id) => s + (state.players[id]?.contract?.annualSalaryM ?? 0), 0).toFixed(2));

  const fromRosterNow = getTeamRosterPlayers(state, fromTeamId).length;
  const toRosterNow = getTeamRosterPlayers(state, toTeamId).length;
  const fromPostRosterCount = fromRosterNow - fromPlayerIds.length + toPlayerIds.length;
  const toPostRosterCount = toRosterNow - toPlayerIds.length + fromPlayerIds.length;

  if (state.activeLeague === 'NBA' && state.settings.strictRosterRules) {
    if (fromPostRosterCount > NBA_CBA.MAX_ROSTER_SIZE) {
      reasons.push(`Your roster would exceed ${NBA_CBA.MAX_ROSTER_SIZE} players (${fromPostRosterCount}).`);
    }
    if (toPostRosterCount > NBA_CBA.MAX_ROSTER_SIZE) {
      reasons.push(`Partner roster would exceed ${NBA_CBA.MAX_ROSTER_SIZE} players (${toPostRosterCount}).`);
    }
    if (fromPostRosterCount < NBA_CBA.MIN_ROSTER_SIZE) {
      reasons.push(`Your roster would drop below ${NBA_CBA.MIN_ROSTER_SIZE} players (${fromPostRosterCount}).`);
    }
    if (toPostRosterCount < NBA_CBA.MIN_ROSTER_SIZE) {
      reasons.push(`Partner roster would drop below ${NBA_CBA.MIN_ROSTER_SIZE} players (${toPostRosterCount}).`);
    }
  }

  if (state.activeLeague === 'NBA' && state.settings.strictSalaryCap) {
    const checkTeamSalaryRule = (teamId: string, outgoingM: number, incomingM: number, label: string) => {
      if (incomingM <= outgoingM) return;
      const snap = computeTeamCapSnapshot(state, teamId);
      if (!snap.isOverCap && snap.totalCapHitM - outgoingM + incomingM <= NBA_CBA.SALARY_CAP_M) {
        return;
      }
      if (snap.isSecondApron) {
        if (incomingM > outgoingM + 0.1) {
          reasons.push(`${label} is above the Second Apron ($${NBA_CBA.SECOND_APRON_M}M) and cannot take back more salary ($${incomingM.toFixed(1)}M in vs $${outgoingM.toFixed(1)}M out).`);
        }
      } else if (snap.isFirstApron) {
        const maxIn = Number((outgoingM * 1.1 + 0.25).toFixed(2));
        if (incomingM > maxIn) {
          reasons.push(`${label} is above the First Apron and can receive max $${maxIn.toFixed(1)}M (110% rule; receiving $${incomingM.toFixed(1)}M).`);
        }
      } else {
        const maxIn = Number((outgoingM * 1.25 + 2.5).toFixed(2));
        if (incomingM > maxIn) {
          reasons.push(`${label} fails CBA salary matching (125% + $2.5M = max $${maxIn.toFixed(1)}M; receiving $${incomingM.toFixed(1)}M).`);
        }
      }
    };

    checkTeamSalaryRule(fromTeamId, fromOutgoingM, toOutgoingM, 'Your team');
    checkTeamSalaryRule(toTeamId, toOutgoingM, fromOutgoingM, 'Partner team');
  }

  return {
    legal: reasons.length === 0,
    reasons,
    fromOutgoingM,
    toOutgoingM,
    fromPostRosterCount,
    toPostRosterCount,
  };
}

function scoreAssetsForPhilosophy(
  state: FranchiseState,
  playerIds: string[],
  pickIds: string[],
  philosophy: FranchisePhilosophy,
): number {
  let score = 0;
  for (const pid of playerIds) {
    const p = state.players[pid];
    if (!p) continue;
    const val = evaluateMultiFactorPlayerValue(p);
    let weighted = val.tradeMarketValue;
    if (philosophy === 'Win Now' || philosophy === 'Star-Driven Contender') {
      weighted = val.onCourtImpact * 0.58 + val.longTermUpside * 0.16 + val.contractValue * 0.16 + val.durabilityScore * 0.1;
      if (p.overall >= 88) weighted += 14;
    } else if (philosophy === 'Draft and Develop' || philosophy === 'Youth Movement') {
      weighted = val.longTermUpside * 0.48 + val.ageCurveScore * 0.26 + val.contractValue * 0.16 + val.onCourtImpact * 0.1;
      if (p.age <= 23) weighted += 10;
      if (p.age >= 31) weighted -= 10;
    } else if (philosophy === 'Financial Flexibility') {
      weighted = val.contractValue * 0.42 + val.onCourtImpact * 0.36 + val.longTermUpside * 0.22;
    }
    if (p.overall >= 90) weighted += 18;
    else if (p.overall >= 85) weighted += 9;
    score += weighted;
  }

  for (const pkId of pickIds) {
    const pk = state.draftPicks.find((d) => d.id === pkId);
    if (!pk) continue;
    let pv = evaluatePickAssetValue(pk, state);
    if (philosophy === 'Draft and Develop' || philosophy === 'Youth Movement') pv *= 1.18;
    if (philosophy === 'Win Now') pv *= 0.9;
    score += pv;
  }
  return Math.round(score);
}

export function executeApprovedTrade(
  state: FranchiseState,
  fromTeamId: string,
  toTeamId: string,
  fromPlayerIds: string[],
  toPlayerIds: string[],
  fromPickIds: string[],
  toPickIds: string[],
): FranchiseState {
  const next = structuredClone(state);

  const fromNames: string[] = [];
  const toNames: string[] = [];

  for (const pid of fromPlayerIds) {
    const p = next.players[pid];
    if (!p) continue;
    p.teamId = toTeamId;
    if (p.contract) p.contract.teamId = toTeamId;
    fromNames.push(playerFullName(p));
    next.tradeBlockPlayerIds = next.tradeBlockPlayerIds.filter((id) => id !== pid);
  }
  for (const pid of toPlayerIds) {
    const p = next.players[pid];
    if (!p) continue;
    p.teamId = fromTeamId;
    if (p.contract) p.contract.teamId = fromTeamId;
    toNames.push(playerFullName(p));
    next.tradeBlockPlayerIds = next.tradeBlockPlayerIds.filter((id) => id !== pid);
  }
  for (const pkId of fromPickIds) {
    const pk = next.draftPicks.find((d) => d.id === pkId);
    if (pk) {
      pk.ownerTeamId = toTeamId;
      fromNames.push(`${pk.year} R${pk.round} (${pk.protection})`);
    }
  }
  for (const pkId of toPickIds) {
    const pk = next.draftPicks.find((d) => d.id === pkId);
    if (pk) {
      pk.ownerTeamId = fromTeamId;
      toNames.push(`${pk.year} R${pk.round} (${pk.protection})`);
    }
  }

  for (const tid of [fromTeamId, toTeamId]) {
    const roster = getTeamRosterPlayers(next, tid);
    next.depthCharts[tid] = buildDepthChartForTeam(roster);
    syncLineupOverrideFromDepthChart(next, tid);
    syncTeamFinancialPayroll(next, tid);
  }

  const fromMeta = getUnifiedTeamMeta(next, fromTeamId);
  const toMeta = getUnifiedTeamMeta(next, toTeamId);
  const fromTeamLabel = fromMeta?.abbr ?? fromTeamId.toUpperCase();
  const toTeamLabel = toMeta?.abbr ?? toTeamId.toUpperCase();
  const summary = `${fromTeamLabel} acquired ${toNames.join(', ')} from ${toTeamLabel} for ${fromNames.join(', ')}.`;
  const involvedUser = fromTeamId === next.controlledTeamId || toTeamId === next.controlledTeamId;

  next.transactions.unshift({
    id: `tx_trade_${Date.now()}_${next.transactions.length}`,
    date: next.currentDate,
    seasonLabel: next.seasonLabel,
    teamAId: fromTeamId,
    teamBId: toTeamId,
    teamASentPlayerIds: fromPlayerIds,
    teamBSentPlayerIds: toPlayerIds,
    summary,
    involvedUser,
  });

  next.news.unshift({
    id: `news_trade_${Date.now()}_${next.news.length}`,
    date: next.currentDate,
    seasonLabel: next.seasonLabel,
    category: 'Transactions',
    headline: `TRADE: ${fromTeamLabel} and ${toTeamLabel} complete deal`,
    summary,
    author: 'League Transactions Desk',
    relatedTeamId: fromTeamId,
    isSimulatedEvent: true,
  });

  if (involvedUser) {
    next.managerLegacy.tradesCompleted += 1;
    next.timeline.unshift({
      id: `tl_trade_${Date.now()}`,
      seasonLabel: next.seasonLabel,
      date: next.currentDate,
      category: 'Trade',
      title: `Completed Trade with ${fromTeamId === next.controlledTeamId ? toTeamLabel : fromTeamLabel}`,
      detail: summary,
    });
  }

  return next;
}

export function proposeTradeAction(
  state: FranchiseState,
  toTeamId: string,
  fromPlayerIds: string[],
  toPlayerIds: string[],
  fromPickIds: string[],
  toPickIds: string[],
): { state: FranchiseState; proposal: TradeProposal; validation: TradeValidationResult } {
  const fromTeamId = state.controlledTeamId;
  const validation = validateTradeLegality(
    state,
    fromTeamId,
    toTeamId,
    fromPlayerIds,
    toPlayerIds,
    fromPickIds,
    toPickIds,
  );

  if (!validation.legal) {
    const rejected: TradeProposal = {
      id: `prop_${Date.now()}`,
      date: state.currentDate,
      fromTeamId,
      toTeamId,
      fromPlayerIds,
      toPlayerIds,
      fromPickIds,
      toPickIds,
      status: 'Rejected',
      aiEvaluationSummary: `Trade blocked by league rules: ${validation.reasons.join(' ')}`,
    };
    return { state, proposal: rejected, validation };
  }

  const aiPhil = state.aiPhilosophies[toTeamId] ?? 'Balanced Sustainable Contender';
  const incomingValueForAI = scoreAssetsForPhilosophy(state, fromPlayerIds, fromPickIds, aiPhil);
  const outgoingValueForAI = scoreAssetsForPhilosophy(state, toPlayerIds, toPickIds, aiPhil);
  const diffBias =
    state.settings.difficulty === 'Casual Manager'
      ? 0.88
      : state.settings.difficulty === 'Expert / Hard Cap' || state.settings.difficulty === 'Hardcore Rebuild'
      ? 1.08
      : 1.0;

  const threshold = Math.round(outgoingValueForAI * diffBias);
  const delta = incomingValueForAI - threshold;

  let next = structuredClone(state);
  const partnerName = getUnifiedTeamMeta(next, toTeamId)?.name ?? toTeamId;

  if (delta >= -4) {
    const accepted: TradeProposal = {
      id: `prop_${Date.now()}_${next.tradeProposals.length}`,
      date: next.currentDate,
      fromTeamId,
      toTeamId,
      fromPlayerIds,
      toPlayerIds,
      fromPickIds,
      toPickIds,
      status: 'Accepted',
      aiEvaluationSummary: `${partnerName} (${aiPhil}) accepted — value matched their roster direction (${incomingValueForAI} vs ${threshold} target).`,
    };
    next = executeApprovedTrade(next, fromTeamId, toTeamId, fromPlayerIds, toPlayerIds, fromPickIds, toPickIds);
    next.tradeProposals.unshift(accepted);
    return { state: next, proposal: accepted, validation };
  }

  const userAvailablePicks = next.draftPicks
    .filter((pk) => pk.ownerTeamId === fromTeamId && !fromPickIds.includes(pk.id))
    .sort((a, b) => (delta < -16 ? a.round - b.round : b.round - a.round));

  if (delta >= -28 && userAvailablePicks.length > 0) {
    const sweetPick = userAvailablePicks[0];
    const counterProposal: TradeProposal = {
      id: `prop_${Date.now()}_${next.tradeProposals.length}`,
      date: next.currentDate,
      fromTeamId,
      toTeamId,
      fromPlayerIds,
      toPlayerIds,
      fromPickIds,
      toPickIds,
      status: 'Countered',
      aiEvaluationSummary: `${partnerName} (${aiPhil}) is close, but wants extra draft compensation (${incomingValueForAI} offered vs ${threshold} needed).`,
      counterOffer: {
        fromPlayerIds: [...fromPlayerIds],
        toPlayerIds: [...toPlayerIds],
        fromPickIds: [...fromPickIds, sweetPick.id],
        toPickIds: [...toPickIds],
        note: `Add your ${sweetPick.year} Round ${sweetPick.round} pick (${sweetPick.protection}) and we have a deal.`,
      },
    };
    next.tradeProposals.unshift(counterProposal);
    next.inbox.unshift({
      id: `inbox_counter_${Date.now()}`,
      date: next.currentDate,
      day: next.currentDay,
      sender: `${partnerName} Front Office`,
      senderRole: 'GM',
      subject: `Trade Counteroffer from ${partnerName}`,
      body: counterProposal.counterOffer!.note,
      category: 'Trade',
      read: false,
      archived: false,
      relatedTeamId: toTeamId,
      tradeProposalId: counterProposal.id,
      actions: [
        { id: 'act_acc', label: 'Accept Counteroffer', effectType: 'ACCEPT_TRADE' },
        { id: 'act_dec', label: 'Decline Deal', effectType: 'DECLINE_TRADE' },
      ],
    });
    return { state: next, proposal: counterProposal, validation };
  }

  const rejected: TradeProposal = {
    id: `prop_${Date.now()}_${next.tradeProposals.length}`,
    date: next.currentDate,
    fromTeamId,
    toTeamId,
    fromPlayerIds,
    toPlayerIds,
    fromPickIds,
    toPickIds,
    status: 'Rejected',
    aiEvaluationSummary: `${partnerName} (${aiPhil}) declined: package value (${incomingValueForAI}) falls well short of their valuation (${threshold}).`,
  };
  next.tradeProposals.unshift(rejected);
  return { state: next, proposal: rejected, validation };
}

export function respondToTradeProposalAction(
  state: FranchiseState,
  proposalId: string,
  accept: boolean,
): { state: FranchiseState; message: string } {
  let next = structuredClone(state);
  const prop = next.tradeProposals.find((p) => p.id === proposalId);
  if (!prop || (prop.status !== 'Countered' && prop.status !== 'Pending')) {
    return { state: next, message: 'Trade proposal is no longer active.' };
  }

  if (!accept) {
    prop.status = 'Rejected';
    return { state: next, message: 'Declined trade counteroffer.' };
  }

  const fromP = prop.counterOffer ? prop.counterOffer.fromPlayerIds : prop.fromPlayerIds;
  const toP = prop.counterOffer ? prop.counterOffer.toPlayerIds : prop.toPlayerIds;
  const fromPk = prop.counterOffer ? prop.counterOffer.fromPickIds : prop.fromPickIds;
  const toPk = prop.counterOffer ? prop.counterOffer.toPickIds : prop.toPickIds;

  const check = validateTradeLegality(next, prop.fromTeamId, prop.toTeamId, fromP, toP, fromPk, toPk);
  if (!check.legal) {
    prop.status = 'Rejected';
    return { state: next, message: `Counteroffer is no longer legal: ${check.reasons.join(' ')}` };
  }

  prop.status = 'Accepted';
  next = executeApprovedTrade(next, prop.fromTeamId, prop.toTeamId, fromP, toP, fromPk, toPk);
  return { state: next, message: 'Counteroffer accepted and trade completed!' };
}

export function findTradesForPlayerAction(state: FranchiseState, playerId: string): TradeFinderPackage[] {
  const player = state.players[playerId];
  if (!player || player.teamId !== state.controlledTeamId || state.activeLeague !== 'NBA') return [];

  const myVal = evaluateMultiFactorPlayerValue(player).tradeMarketValue;
  const mySal = player.contract?.annualSalaryM ?? 3;
  const packages: TradeFinderPackage[] = [];

  for (const team of Object.values(state.nbaTeams)) {
    if (team.id === state.controlledTeamId) continue;
    const partnerRoster = getTeamRosterPlayers(state, team.id);
    const candidates = partnerRoster
      .filter((p) => {
        const sal = p.contract?.annualSalaryM ?? 3;
        return sal >= mySal * 0.72 - 2 && sal <= mySal * 1.25 + 2.5;
      })
      .sort(
        (a, b) =>
          Math.abs(evaluateMultiFactorPlayerValue(a).tradeMarketValue - myVal) -
          Math.abs(evaluateMultiFactorPlayerValue(b).tradeMarketValue - myVal),
      );

    const matchPlayer = candidates[0];
    if (!matchPlayer) continue;

    const matchVal = evaluateMultiFactorPlayerValue(matchPlayer).tradeMarketValue;
    const partnerPicks = state.draftPicks.filter((pk) => pk.ownerTeamId === team.id);
    const receivePickIds: string[] = [];
    if (myVal - matchVal >= 8 && partnerPicks.length > 0) {
      const sweet = partnerPicks.find((pk) => (myVal - matchVal >= 18 ? pk.round === 1 : pk.round === 2)) ?? partnerPicks[0];
      if (sweet) receivePickIds.push(sweet.id);
    }

    const legality = validateTradeLegality(
      state,
      state.controlledTeamId,
      team.id,
      [playerId],
      [matchPlayer.id],
      [],
      receivePickIds,
    );
    if (!legality.legal) continue;

    packages.push({
      partnerTeamId: team.id,
      partnerTeamName: team.fullName,
      partnerAbbr: team.abbr,
      receivePlayerIds: [matchPlayer.id],
      receivePickIds,
      sendPlayerIds: [playerId],
      sendPickIds: [],
      headline: `${team.abbr}: ${playerFullName(matchPlayer)} (${matchPlayer.overall} OVR)${receivePickIds.length ? ' + Draft Pick' : ''}`,
      rationale: `${team.name} (${state.aiPhilosophies[team.id] ?? 'Balanced'}) view ${playerFullName(player)} as a strong positional upgrade.`,
      salaryMatchNote: `CBA Legal: $${legality.fromOutgoingM.toFixed(1)}M out / $${legality.toOutgoingM.toFixed(1)}M in`,
    });

    if (packages.length >= 5) break;
  }

  return packages;
}

// ---------- SCOUTING, DRAFT LOTTERY & LIVE DRAFT ROOM ----------

export function assignScoutAction(
  state: FranchiseState,
  scoutId: string,
  targetType: 'REGION' | 'PROSPECT',
  targetId: string,
  targetLabel: string,
): FranchiseState {
  const next = structuredClone(state);
  next.scoutingAssignments = next.scoutingAssignments.filter((a) => a.scoutId !== scoutId);
  next.scoutingAssignments.push({
    id: `sa_${Date.now()}_${scoutId}`,
    scoutId,
    targetType,
    targetId,
    targetLabel,
    daysRemaining: targetType === 'PROSPECT' ? 10 : 21,
  });
  return next;
}

function updateProspectUncertainty(p: ScoutedProspect): void {
  const prog = Math.max(0, Math.min(100, p.scoutingProgress));
  const halfRange = Math.max(0, Math.round(((100 - prog) / 100) * 8));
  p.estimatedOvrMin = Math.max(58, p.trueOverall - halfRange);
  p.estimatedOvrMax = Math.min(99, p.trueOverall + halfRange);
  p.estimatedPotMin = Math.max(66, p.truePotential - halfRange);
  p.estimatedPotMax = Math.min(99, p.truePotential + halfRange);
}

export function advanceScoutingReports(state: FranchiseState, daysElapsed: number): void {
  const scoutingFac = state.finances[state.controlledTeamId]?.facilities.find((f) => f.category === 'Scouting')?.level ?? 2;

  for (const a of state.scoutingAssignments) {
    const scout = state.staff[a.scoutId];
    const scoutSkill = scout?.ratings.scouting ?? 75;
    const gainPerDay = (1.6 + (scoutSkill - 70) * 0.05 + scoutingFac * 0.3) * daysElapsed;

    if (a.targetType === 'PROSPECT') {
      const prospect = state.draftClass.find((pr) => pr.playerId === a.targetId);
      if (prospect) {
        prospect.scoutingProgress = Math.min(100, Math.round(prospect.scoutingProgress + gainPerDay * 2.1));
        updateProspectUncertainty(prospect);
        if (prospect.scoutingProgress >= 75 && prospect.scoutNotes.length < 3) {
          prospect.scoutNotes.push(
            `Detailed film review: 3PT ${prospect.attributes.threePointShot}, Def IQ ${prospect.attributes.defensiveIQ}, BBIQ ${prospect.attributes.basketballIQ}.`,
          );
        }
      }
    } else {
      const matches = state.draftClass.filter((pr) =>
        a.targetId === 'US' ? pr.originLeague !== 'INTL' : pr.originLeague === 'INTL',
      );
      matches.slice(0, 12).forEach((pr) => {
        pr.scoutingProgress = Math.min(100, Math.round(pr.scoutingProgress + gainPerDay * 0.6));
        updateProspectUncertainty(pr);
      });
    }
    a.daysRemaining = Math.max(0, a.daysRemaining - daysElapsed);
  }
  state.scoutingAssignments = state.scoutingAssignments.filter((a) => a.daysRemaining > 0);
}

export function runPrivateWorkoutAction(state: FranchiseState, prospectId: string): FranchiseState {
  const next = structuredClone(state);
  const prospect = next.draftClass.find((p) => p.playerId === prospectId);
  if (!prospect || prospect.workoutCompleted) return next;

  prospect.workoutCompleted = true;
  prospect.scoutingProgress = Math.min(100, prospect.scoutingProgress + 38);
  updateProspectUncertainty(prospect);
  const athAvg = Math.round((prospect.attributes.speed + prospect.attributes.vertical + prospect.attributes.agility) / 3);
  prospect.combineAthleticGrade = athAvg >= 86 ? 'A+' : athAvg >= 80 ? 'A-' : athAvg >= 74 ? 'B+' : 'B';
  prospect.scoutNotes.push(
    `Private workout complete: Athletic Grade ${prospect.combineAthleticGrade}. Shooting & medical checks verified.`,
  );
  return next;
}

export function toggleProspectWatchlistAction(state: FranchiseState, prospectId: string): FranchiseState {
  const next = structuredClone(state);
  const p = next.draftClass.find((pr) => pr.playerId === prospectId);
  if (p) p.watchlisted = !p.watchlisted;
  return next;
}

export function reorderDraftBoardAction(state: FranchiseState, prospectId: string, direction: 'UP' | 'DOWN'): FranchiseState {
  const next = structuredClone(state);
  const sorted = [...next.draftClass].sort((a, b) => a.userBoardRank - b.userBoardRank);
  const idx = sorted.findIndex((p) => p.playerId === prospectId);
  if (idx < 0) return next;
  const swapIdx = direction === 'UP' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= sorted.length) return next;
  const tmp = sorted[idx].userBoardRank;
  sorted[idx].userBoardRank = sorted[swapIdx].userBoardRank;
  sorted[swapIdx].userBoardRank = tmp;
  return next;
}

export function runNBADraftLotteryAction(state: FranchiseState): FranchiseState {
  const next = structuredClone(state);
  const rng = createSeededRng(next.seed + next.seasonYear * 919 + 41);
  const teams = Object.values(next.nbaTeams).sort(
    (a, b) => a.record.wins - b.record.wins || (a.record.pointsFor - a.record.pointsAgainst) - (b.record.pointsFor - b.record.pointsAgainst),
  );
  const lotteryTeams = teams.slice(0, Math.min(14, teams.length));
  const playoffTeams = teams.slice(Math.min(14, teams.length));

  const weights = [140, 140, 140, 125, 105, 90, 75, 60, 45, 30, 20, 15, 10, 5];
  const pool = lotteryTeams.map((t, i) => ({ teamId: t.id, weight: weights[i] ?? 5 }));
  const top4: string[] = [];

  for (let draw = 0; draw < Math.min(4, pool.length); draw++) {
    const totalW = pool.reduce((s, x) => s + x.weight, 0);
    let roll = rng() * totalW;
    let pickedIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      roll -= pool[i].weight;
      if (roll <= 0) {
        pickedIdx = i;
        break;
      }
    }
    top4.push(pool[pickedIdx].teamId);
    pool.splice(pickedIdx, 1);
  }

  const round1OrigOrder = [...top4, ...pool.map((x) => x.teamId), ...playoffTeams.map((t) => t.id)];
  const round2OrigOrder = teams.map((t) => t.id);

  // Part 12: Permanent protection, pick-swap, and conditional rollover resolution (never deletes obligations!)
  const resolved = resolveDraftOrderWithProtectionsAndSwaps(
    next,
    next.seasonYear,
    round1OrigOrder,
    round2OrigOrder,
  );
  const round1Owners = resolved.resolvedOrder.slice(0, round1OrigOrder.length);

  next.draftOrder = resolved.resolvedOrder;
  next.draftCurrentPick = 0;
  next.draftResults = [];
  next.stage = 'OFFSEASON_DRAFT';

  const topPickTeam = next.nbaTeams[round1Owners[0]];
  next.news.unshift({
    id: `news_lottery_${next.seasonYear}`,
    date: next.currentDate,
    seasonLabel: next.seasonLabel,
    category: 'Draft',
    headline: `${topPickTeam?.fullName ?? round1Owners[0]} win the #1 pick in the ${next.seasonYear} NBA Draft Lottery!`,
    summary: `Top 4 selections: 1. ${round1Owners[0]?.toUpperCase()}, 2. ${round1Owners[1]?.toUpperCase()}, 3. ${round1Owners[2]?.toUpperCase()}, 4. ${round1Owners[3]?.toUpperCase()}.`,
    author: 'NBA Draft Desk',
    relatedTeamId: round1Owners[0],
    isSimulatedEvent: true,
  });

  return next;
}

export function makeDraftSelectionAction(
  state: FranchiseState,
  chosenProspectId?: string,
): FranchiseState {
  const next = structuredClone(state);
  if (next.stage !== 'OFFSEASON_DRAFT' || next.draftCurrentPick >= next.draftOrder.length || next.draftClass.length === 0) {
    return next;
  }

  const pickIdx = next.draftCurrentPick;
  const teamCount = Math.max(1, Object.keys(next.nbaTeams).length);
  const round: 1 | 2 = pickIdx < teamCount ? 1 : 2;
  const pickNumber = pickIdx + 1;
  const draftingTeamId = next.draftOrder[pickIdx];

  let prospect: ScoutedProspect | undefined;
  if (chosenProspectId && draftingTeamId === next.controlledTeamId) {
    prospect = next.draftClass.find((p) => p.playerId === chosenProspectId);
  }
  if (!prospect) {
    const teamRoster = getTeamRosterPlayers(next, draftingTeamId);
    const needs = analyzeRosterNeeds(teamRoster);
    const sorted = [...next.draftClass].sort((a, b) => {
      const aNeed = needs.positionCounts[a.position] <= 1 ? 3 : 0;
      const bNeed = needs.positionCounts[b.position] <= 1 ? 3 : 0;
      return b.trueOverall * 0.55 + b.truePotential * 0.45 + bNeed - (a.trueOverall * 0.55 + a.truePotential * 0.45 + aNeed);
    });
    prospect = sorted[0];
  }
  if (!prospect) return next;

  const rookieSalaryM =
    round === 1
      ? Number(Math.max(2.6, 12.8 - pickIdx * 0.34).toFixed(2))
      : Number(Math.max(1.8, 2.4 - (pickIdx - teamCount) * 0.02).toFixed(2));
  const years = round === 1 ? 4 : 2;

  const newPlayer = createCanonicalGeneratedPlayer({
    id: prospect.playerId,
    fullName: prospect.name,
    position: prospect.position,
    age: prospect.age,
    heightInches: prospect.heightInches,
    weightLbs: prospect.weightLbs,
    nationality: prospect.nationality,
    league: 'NBA',
    teamId: draftingTeamId,
    archetype: prospect.archetype,
    attributes: prospect.attributes,
    potential: prospect.truePotential,
    jerseyNumber: 1 + (pickNumber % 55),
    college: prospect.originTeamName,
    contract: {
      teamId: draftingTeamId,
      annualSalaryM: rookieSalaryM,
      yearsRemaining: years,
      totalYears: years,
      type: 'Rookie Scale',
      option: round === 1 ? 'Team Option' : 'None',
      isEstimated: true,
    },
  });

  next.players[newPlayer.id] = newPlayer;
  next.draftClass = next.draftClass.filter((p) => p.playerId !== prospect!.playerId);

  const expectedAtPick = Math.max(66, 82 - pickIdx * 0.28);
  const diff = newPlayer.overall - expectedAtPick;
  const grade = diff >= 4 ? 'A+' : diff >= 2 ? 'A' : diff >= 0 ? 'B+' : diff >= -2 ? 'B-' : 'C+';

  next.draftResults.push({
    round,
    pick: pickNumber,
    teamId: draftingTeamId,
    prospectName: prospect.name,
    playerId: newPlayer.id,
    position: newPlayer.position,
    overall: newPlayer.overall,
    grade,
  });

  if (draftingTeamId === next.controlledTeamId) {
    next.managerLegacy.draftPicksMade += 1;
    next.timeline.unshift({
      id: `tl_draft_${next.seasonYear}_${pickNumber}`,
      seasonLabel: next.seasonLabel,
      date: next.currentDate,
      category: 'Draft',
      title: `Drafted ${prospect.name} (#${pickNumber} Overall)`,
      detail: `Selected ${newPlayer.position} ${prospect.name} (${newPlayer.overall} OVR / ${newPlayer.potential} POT) — Grade: ${grade}.`,
    });
  }

  const updatedRoster = getTeamRosterPlayers(next, draftingTeamId);
  next.depthCharts[draftingTeamId] = buildDepthChartForTeam(updatedRoster);
  syncLineupOverrideFromDepthChart(next, draftingTeamId);
  syncTeamFinancialPayroll(next, draftingTeamId);

  next.draftCurrentPick += 1;
  if (next.draftCurrentPick >= next.draftOrder.length || next.draftClass.length === 0) {
    for (const undrafted of next.draftClass.slice(0, 12)) {
      if (!next.players[undrafted.playerId]) {
        next.players[undrafted.playerId] = createCanonicalGeneratedPlayer({
          id: undrafted.playerId,
          fullName: undrafted.name,
          position: undrafted.position,
          age: undrafted.age,
          heightInches: undrafted.heightInches,
          weightLbs: undrafted.weightLbs,
          nationality: undrafted.nationality,
          league: 'NBA',
          teamId: FREE_AGENT_TEAM_ID,
          archetype: undrafted.archetype,
          attributes: undrafted.attributes,
          potential: undrafted.truePotential,
          jerseyNumber: 20,
          college: undrafted.originTeamName,
        });
        if (!next.freeAgentIds.includes(undrafted.playerId)) {
          next.freeAgentIds.push(undrafted.playerId);
        }
      }
    }
    next.stage = 'OFFSEASON_FREE_AGENCY';
  }

  return next;
}

export function simToNextUserDraftPickAction(state: FranchiseState): FranchiseState {
  let current = state;
  let guard = 0;
  while (
    current.stage === 'OFFSEASON_DRAFT' &&
    current.draftCurrentPick < current.draftOrder.length &&
    current.draftOrder[current.draftCurrentPick] !== current.controlledTeamId &&
    guard < 80
  ) {
    current = makeDraftSelectionAction(current);
    guard++;
  }
  return current;
}

export function simRemainingDraftAction(state: FranchiseState): FranchiseState {
  let current = state;
  let guard = 0;
  while (current.stage === 'OFFSEASON_DRAFT' && current.draftCurrentPick < current.draftOrder.length && guard < 80) {
    current = makeDraftSelectionAction(current);
    guard++;
  }
  return current;
}

// ---------- FREE AGENCY ----------

export function submitFreeAgentOfferAction(
  state: FranchiseState,
  playerId: string,
  annualSalaryM: number,
  years: number,
  role: PlayerOrgRole,
): { state: FranchiseState; signed: boolean; message: string } {
  const next = structuredClone(state);
  const player = next.players[playerId];
  if (!player || !isFreeAgentPlayer(player)) {
    return { state: next, signed: false, message: 'Player is not currently an unrestricted free agent.' };
  }

  const pName = playerFullName(player);
  const teamId = next.controlledTeamId;
  const roster = getTeamRosterPlayers(next, teamId);
  if (next.activeLeague === 'NBA' && next.settings.strictRosterRules && roster.length >= NBA_CBA.MAX_ROSTER_SIZE) {
    return { state: next, signed: false, message: `Roster is full (${NBA_CBA.MAX_ROSTER_SIZE}/${NBA_CBA.MAX_ROSTER_SIZE}). Waive or trade a player first.` };
  }

  if (next.activeLeague === 'NBA' && next.settings.strictSalaryCap) {
    const snap = computeTeamCapSnapshot(next, teamId);
    const maxAllowed = Math.max(snap.capSpaceM, ...snap.availableExceptions.map((e) => e.amountM));
    if (annualSalaryM > maxAllowed + 0.05) {
      return {
        state: next,
        signed: false,
        message: `Offer ($${annualSalaryM.toFixed(1)}M) exceeds available cap space/exceptions (max $${maxAllowed.toFixed(1)}M under ${snap.apronStatusLabel} rules).`,
      };
    }
  }

  const fairM = estimateFairMarketSalaryM(player);
  const roleBonus =
    role === 'Franchise Player' || role === 'Star' || role === 'Starter' ? 0.94 : role === 'Sixth Man' || role === 'Key Rotation' ? 0.99 : 1.06;
  const prestige = getUnifiedTeamMeta(next, teamId)?.prestige ?? 75;
  const prestigeAdj = prestige >= 85 ? 0.94 : prestige <= 65 ? 1.05 : 1.0;
  const threshold = Number((fairM * roleBonus * prestigeAdj).toFixed(2));
  const yearsClamped = Math.max(1, Math.min(4, Math.round(years)));

  const offerRec = {
    id: `fa_${Date.now()}_${playerId}`,
    playerId,
    teamId,
    annualSalaryM: Number(annualSalaryM.toFixed(2)),
    years: yearsClamped,
    role,
    status: 'Pending' as 'Pending' | 'Accepted' | 'Declined',
    reason: '',
  };

  if (annualSalaryM >= threshold * 0.92 || (annualSalaryM >= NBA_CBA.VETERAN_MIN_M && fairM <= 3.0)) {
    offerRec.status = 'Accepted';
    offerRec.reason = 'Accepted offer and joined roster.';
    player.teamId = teamId;
    player.league = next.activeLeague;
    player.contract = {
      teamId,
      annualSalaryM: offerRec.annualSalaryM,
      yearsRemaining: yearsClamped,
      totalYears: yearsClamped,
      type: offerRec.annualSalaryM >= 40 ? 'Max' : offerRec.annualSalaryM <= 2.5 ? 'Minimum' : 'Standard',
      option: 'None',
      isEstimated: true,
    };
    next.freeAgentIds = next.freeAgentIds.filter((id) => id !== playerId);

    const updatedRoster = getTeamRosterPlayers(next, teamId);
    next.depthCharts[teamId] = buildDepthChartForTeam(updatedRoster);
    next.depthCharts[teamId].playerRoles[playerId] = role;
    syncLineupOverrideFromDepthChart(next, teamId);
    syncTeamFinancialPayroll(next, teamId);

    next.transactions.unshift({
      id: `tx_sign_${Date.now()}_${playerId}`,
      date: next.currentDate,
      seasonLabel: next.seasonLabel,
      teamAId: FREE_AGENT_TEAM_ID,
      teamBId: teamId,
      teamASentPlayerIds: [playerId],
      teamBSentPlayerIds: [],
      summary: `Signed free agent ${pName} (${player.overall} OVR) to a ${yearsClamped}-year, $${(offerRec.annualSalaryM * yearsClamped).toFixed(1)}M contract.`,
      involvedUser: true,
    });
    next.timeline.unshift({
      id: `tl_sign_${Date.now()}_${playerId}`,
      seasonLabel: next.seasonLabel,
      date: next.currentDate,
      category: 'Signing',
      title: `Signed Free Agent ${pName}`,
      detail: `${yearsClamped} yrs / $${offerRec.annualSalaryM.toFixed(1)}M/yr as ${role}.`,
    });
    next.pendingFAOffers.unshift(offerRec);
    return { state: next, signed: true, message: `${pName} signed your ${yearsClamped}-year, $${offerRec.annualSalaryM.toFixed(1)}M/yr contract!` };
  }

  offerRec.status = 'Declined';
  offerRec.reason = `Seeking closer to $${threshold.toFixed(1)}M/yr or a larger role.`;
  next.pendingFAOffers.unshift(offerRec);
  return {
    state: next,
    signed: false,
    message: `${pName} declined ($${annualSalaryM.toFixed(1)}M/yr). Camp indicated interest around $${threshold.toFixed(1)}M/yr.`,
  };
}

export function runAIFreeAgencyWaveAction(state: FranchiseState): FranchiseState {
  const next = structuredClone(state);
  const fas = next.freeAgentIds
    .map((id) => next.players[id])
    .filter((p): p is Player => Boolean(p) && isFreeAgentPlayer(p))
    .sort((a, b) => b.overall - a.overall);

  if (next.activeLeague === 'NBA') {
    // Part 12: Run intelligent need-, strategy-, and personality-driven AI Free Agency wave first
    runIntelligentAIFreeAgencyWave(next, 18);
    // Refresh remaining FA pool for minimum roster-depth compliance across all AI teams
    const remainingFas = next.freeAgentIds
      .map((id) => next.players[id])
      .filter((p): p is Player => Boolean(p) && isFreeAgentPlayer(p))
      .sort((a, b) => b.overall - a.overall);

    const aiTeams = Object.values(next.nbaTeams).filter((t) => !next.controlledTeamIds.includes(t.id));
    for (const team of aiTeams) {
      let roster = getTeamRosterPlayers(next, team.id);
      while (roster.length < 13 && remainingFas.length > 0) {
        const snap = computeTeamCapSnapshot(next, team.id);
        const maxSpend = Math.max(snap.capSpaceM, ...snap.availableExceptions.map((e) => e.amountM));
        const idx = remainingFas.findIndex((p) => estimateFairMarketSalaryM(p) <= maxSpend + 2 || roster.length < 12);
        const pickIdx = idx >= 0 ? idx : remainingFas.length - 1;
        const target = remainingFas.splice(pickIdx, 1)[0];
        if (!target) break;

        const salaryM = Number(Math.min(maxSpend, Math.max(NBA_CBA.VETERAN_MIN_M, estimateFairMarketSalaryM(target))).toFixed(2));
        const yrs = target.age <= 28 ? 3 : 1;
        target.teamId = team.id;
        target.league = 'NBA';
        target.contract = {
          teamId: team.id,
          annualSalaryM: salaryM,
          yearsRemaining: yrs,
          totalYears: yrs,
          type: salaryM <= 2.5 ? 'Minimum' : 'Standard',
          option: 'None',
          isEstimated: true,
        };
        next.freeAgentIds = next.freeAgentIds.filter((id) => id !== target.id);
        next.transactions.unshift({
          id: `tx_aifa_${Date.now()}_${target.id}`,
          date: next.currentDate,
          seasonLabel: next.seasonLabel,
          teamAId: FREE_AGENT_TEAM_ID,
          teamBId: team.id,
          teamASentPlayerIds: [target.id],
          teamBSentPlayerIds: [],
          summary: `${team.fullName} signed FA ${playerFullName(target)} ($${salaryM.toFixed(1)}M/yr).`,
          involvedUser: false,
        });
        roster = getTeamRosterPlayers(next, team.id);
      }
      next.depthCharts[team.id] = buildDepthChartForTeam(roster);
      syncLineupOverrideFromDepthChart(next, team.id);
      syncTeamFinancialPayroll(next, team.id);
    }
  } else if (next.activeLeague === 'INTL') {
    const aiClubs = Object.values(next.intlClubs).filter((c) => !next.controlledTeamIds.includes(c.id));
    for (const club of aiClubs) {
      let roster = getTeamRosterPlayers(next, club.id);
      while (roster.length < 11 && fas.length > 0) {
        const target = fas.shift();
        if (!target) break;
        target.teamId = club.id;
        target.league = 'INTL';
        target.contract = {
          teamId: club.id,
          annualSalaryM: estimateFairMarketSalaryM(target),
          yearsRemaining: 2,
          totalYears: 2,
          type: 'Standard',
          option: 'None',
          isEstimated: true,
        };
        next.freeAgentIds = next.freeAgentIds.filter((id) => id !== target.id);
        roster = getTeamRosterPlayers(next, club.id);
      }
    }
  }

  return next;
}
