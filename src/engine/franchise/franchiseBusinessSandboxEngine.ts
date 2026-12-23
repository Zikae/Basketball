import { FranchiseState, ManagerInboxMessage } from '../../types/franchise';
import { buildDepthChartForTeam } from './franchiseInitializer';
import { getUnifiedTeamMeta, playerFullName } from './franchiseHelpers';
import { syncLineupOverrideFromDepthChart } from './franchiseTacticsAndRoster';
import {
  computeTeamCapSnapshot,
  getTeamRosterPlayers,
  respondToTradeProposalAction,
  syncTeamFinancialPayroll,
} from './franchiseTransactionsEngine';

export interface FinancialSummaryView {
  isEstimatedModel: true;
  totalRevenueM: number;
  totalExpensesM: number;
  netOperatingIncomeM: number;
  cashBalanceM: number;
  avgAttendance: number;
  capacityPct: number;
  sellouts: number;
  arenaCapacity: number;
}

export function computeFinancialSummary(state: FranchiseState, teamId: string): FinancialSummaryView {
  const fin = state.finances[teamId];
  if (!fin) {
    return {
      isEstimatedModel: true,
      totalRevenueM: 0,
      totalExpensesM: 0,
      netOperatingIncomeM: 0,
      cashBalanceM: 0,
      avgAttendance: 0,
      capacityPct: 0,
      sellouts: 0,
      arenaCapacity: 18500,
    };
  }

  const totalRevenueM = Number(
    (
      fin.revenue.ticketsM +
      fin.revenue.premiumM +
      fin.revenue.sponsorshipsM +
      fin.revenue.merchandiseM +
      fin.revenue.broadcastShareM
    ).toFixed(2),
  );
  const totalExpensesM = Number(
    (
      fin.expenses.playerPayrollM +
      fin.expenses.staffPayrollM +
      fin.expenses.arenaOpsM +
      fin.expenses.travelM +
      fin.expenses.scoutingAndAnalyticsM +
      fin.expenses.facilityMaintenanceM +
      fin.luxuryTaxOwedM
    ).toFixed(2),
  );
  const netOperatingIncomeM = Number((totalRevenueM - totalExpensesM).toFixed(2));
  const avgAttendance =
    fin.homeGamesPlayed > 0
      ? Math.min(fin.arenaCapacity, Math.round(fin.seasonAttendanceTotal / fin.homeGamesPlayed))
      : Math.round(fin.arenaCapacity * 0.84);
  const capacityPct = fin.arenaCapacity > 0 ? Math.min(100, Math.round((avgAttendance / fin.arenaCapacity) * 100)) : 0;

  return {
    isEstimatedModel: true,
    totalRevenueM,
    totalExpensesM,
    netOperatingIncomeM,
    cashBalanceM: Number(fin.cashBalanceM.toFixed(2)),
    avgAttendance,
    capacityPct,
    sellouts: fin.sellouts,
    arenaCapacity: fin.arenaCapacity,
  };
}

export function updateTicketPricingAction(
  state: FranchiseState,
  ticketPriceAvg: number,
  premiumSeatPrice: number,
): FranchiseState {
  const next = structuredClone(state);
  const fin = next.finances[next.controlledTeamId];
  if (!fin) return next;

  const clampedAvg = Math.max(15, Math.min(320, Math.round(ticketPriceAvg)));
  const clampedPrem = Math.max(50, Math.min(1200, Math.round(premiumSeatPrice)));
  fin.ticketPriceAvg = clampedAvg;
  fin.premiumSeatPrice = clampedPrem;

  const baseline = next.activeLeague === 'NBA' ? 98 : next.activeLeague === 'NCAA' ? 42 : 34;
  const fairness = Math.max(20, Math.min(98, Math.round(82 - ((clampedAvg - baseline) / baseline) * 48)));
  next.fanSentiment.ticketPriceFairness = fairness;
  return next;
}

export function recordHomeGameBusinessImpact(
  state: FranchiseState,
  teamId: string,
  isPlayoff: boolean,
  opponentPrestige: number,
  won: boolean,
): void {
  const fin = state.finances[teamId];
  if (!fin) return;

  const team = getUnifiedTeamMeta(state, teamId);
  const gp = team ? team.record.wins + team.record.losses : 1;
  const winPct = team && gp > 0 ? team.record.wins / gp : 0.5;

  const baselinePrice = state.activeLeague === 'NBA' ? 98 : state.activeLeague === 'NCAA' ? 42 : 34;
  const priceElasticity = Math.max(0.55, Math.min(1.18, 1 - ((fin.ticketPriceAvg - baselinePrice) / baselinePrice) * 0.42));
  const arenaFacLevel = fin.facilities.find((f) => f.category === 'Arena')?.level ?? 2;
  const excitementFactor = teamId === state.controlledTeamId ? 0.72 + state.fanSentiment.excitement * 0.0038 : 0.85;
  const demandRatio =
    (0.62 + winPct * 0.28 + (opponentPrestige - 70) * 0.004 + (isPlayoff ? 0.22 : 0) + (arenaFacLevel - 2) * 0.025) *
    priceElasticity *
    excitementFactor;

  const attendance = Math.max(
    Math.round(fin.arenaCapacity * 0.42),
    Math.min(fin.arenaCapacity, Math.round(fin.arenaCapacity * demandRatio)),
  );

  fin.homeGamesPlayed += 1;
  fin.seasonAttendanceTotal += attendance;
  if (attendance >= Math.round(fin.arenaCapacity * 0.98)) {
    fin.sellouts += 1;
  }

  const standardSeats = Math.round(attendance * 0.86);
  const premiumSeats = attendance - standardSeats;
  const gateM = (standardSeats * fin.ticketPriceAvg) / 1_000_000;
  const premM = (premiumSeats * fin.premiumSeatPrice) / 1_000_000;
  const merchM = (attendance * (won ? 14 : 9)) / 1_000_000;

  fin.revenue.ticketsM = Number((fin.revenue.ticketsM + gateM).toFixed(3));
  fin.revenue.premiumM = Number((fin.revenue.premiumM + premM).toFixed(3));
  fin.revenue.merchandiseM = Number((fin.revenue.merchandiseM + merchM).toFixed(3));
  fin.cashBalanceM = Number((fin.cashBalanceM + gateM + premM + merchM).toFixed(2));

  if (teamId === state.controlledTeamId) {
    state.fanSentiment.excitement = Math.max(15, Math.min(99, state.fanSentiment.excitement + (won ? 2 : -1)));
  }
}

export function upgradeFacilityAction(
  state: FranchiseState,
  facilityId: string,
): { state: FranchiseState; ok: boolean; message: string } {
  const next = structuredClone(state);
  const fin = next.finances[next.controlledTeamId];
  const fac = fin?.facilities.find((f) => f.id === facilityId);
  if (!fin || !fac) return { state: next, ok: false, message: 'Facility not found.' };
  if (fac.level >= 5) return { state: next, ok: false, message: `${fac.name} is already at maximum Level 5.` };
  if (fac.upgradingDaysRemaining > 0) {
    return { state: next, ok: false, message: `${fac.name} upgrade is already in progress (${fac.upgradingDaysRemaining}d remaining).` };
  }
  if (fin.cashBalanceM < fac.upgradeCostM) {
    return {
      state: next,
      ok: false,
      message: `Insufficient cash balance ($${fin.cashBalanceM.toFixed(1)}M available vs $${fac.upgradeCostM.toFixed(1)}M upgrade cost).`,
    };
  }

  fin.cashBalanceM = Number((fin.cashBalanceM - fac.upgradeCostM).toFixed(2));
  fac.upgradingDaysRemaining = 14;
  next.timeline.unshift({
    id: `tl_fac_${Date.now()}_${fac.id}`,
    seasonLabel: next.seasonLabel,
    date: next.currentDate,
    category: 'Facility',
    title: `Started ${fac.name} Upgrade (Lv.${fac.level + 1})`,
    detail: `Invested $${fac.upgradeCostM.toFixed(1)}M. Construction completes in 14 days.`,
  });

  return {
    state: next,
    ok: true,
    message: `Invested $${fac.upgradeCostM.toFixed(1)}M to upgrade ${fac.name} to Level ${fac.level + 1} (14 days).`,
  };
}

export function advanceFacilityUpgrades(state: FranchiseState, daysElapsed: number): void {
  const fin = state.finances[state.controlledTeamId];
  if (!fin) return;

  for (const fac of fin.facilities) {
    if (fac.upgradingDaysRemaining > 0) {
      fac.upgradingDaysRemaining = Math.max(0, fac.upgradingDaysRemaining - daysElapsed);
      if (fac.upgradingDaysRemaining === 0 && fac.level < 5) {
        fac.level += 1;
        fac.upgradeCostM = Number((fac.upgradeCostM * 1.45).toFixed(1));
        fin.expenses.facilityMaintenanceM = Number((fin.expenses.facilityMaintenanceM + 0.6).toFixed(2));
        state.inbox.unshift({
          id: `inbox_fac_done_${Date.now()}_${fac.id}`,
          date: state.currentDate,
          day: state.currentDay,
          sender: 'Operations Director',
          senderRole: 'Owner',
          subject: `${fac.name} Upgrade Complete (Level ${fac.level})`,
          body: `${fac.name} construction has finished. ${fac.effectSummary}`,
          category: 'Owner',
          read: false,
          archived: false,
          actions: [{ id: 'ack', label: 'Acknowledge', effectType: 'ACKNOWLEDGE' }],
        });
      }
    }
  }
}

export function signSponsorDealAction(
  state: FranchiseState,
  name: string,
  category: 'Jersey Patch' | 'Arena Naming' | 'Local Partner' | 'Equipment' | 'Broadcast',
  annualValueM: number,
  years: number,
): FranchiseState {
  const next = structuredClone(state);
  const fin = next.finances[next.controlledTeamId];
  if (!fin) return next;

  fin.sponsors = fin.sponsors.filter((s) => s.category !== category);
  fin.sponsors.push({
    id: `sp_${Date.now()}`,
    name: name.trim() || `${category} Partner`,
    category,
    annualValueM: Number(annualValueM.toFixed(2)),
    yearsRemaining: Math.max(1, Math.min(6, years)),
  });
  fin.revenue.sponsorshipsM = Number(fin.sponsors.reduce((s, sp) => s + sp.annualValueM, 0).toFixed(2));
  return next;
}

export function refreshOwnerObjectives(state: FranchiseState): void {
  const team = getUnifiedTeamMeta(state, state.controlledTeamId);
  const fin = state.finances[state.controlledTeamId];
  const wins = team?.record.wins ?? 0;
  const losses = team?.record.losses ?? 0;
  const capSnap = state.activeLeague === 'NBA' ? computeTeamCapSnapshot(state, state.controlledTeamId) : null;
  const finSummary = computeFinancialSummary(state, state.controlledTeamId);

  for (const obj of state.ownerObjectives) {
    if (obj.targetType === 'WINS') {
      obj.currentValue = wins;
      obj.status = wins >= obj.targetValue ? 'Completed' : losses > 46 && wins < obj.targetValue - 18 ? 'At Risk' : 'Active';
    } else if (obj.targetType === 'PAYROLL_UNDER') {
      obj.currentValue = Math.round(capSnap?.totalCapHitM ?? fin?.payrollM ?? 0);
      obj.status = obj.currentValue <= obj.targetValue ? 'Completed' : 'At Risk';
    } else if (obj.targetType === 'ATTENDANCE') {
      obj.currentValue = finSummary.capacityPct;
      obj.status = obj.currentValue >= obj.targetValue ? 'Completed' : obj.currentValue < obj.targetValue - 12 ? 'At Risk' : 'Active';
    } else if (obj.targetType === 'DEVELOP_YOUTH') {
      const youngRoster = getTeamRosterPlayers(state, state.controlledTeamId).filter((p) => p.age <= 23);
      obj.currentValue = youngRoster.reduce((s, p) => s + (state.depthCharts[state.controlledTeamId]?.minuteTargets[p.id] ?? 0), 0);
      obj.status = obj.currentValue >= obj.targetValue ? 'Completed' : 'Active';
    }
  }
}

export function handleInboxAction(
  state: FranchiseState,
  messageId: string,
  actionId: string,
): { state: FranchiseState; notice: string } {
  let next = structuredClone(state);
  const msg = next.inbox.find((m) => m.id === messageId);
  if (!msg) return { state: next, notice: 'Message not found.' };

  const act = msg.actions?.find((a) => a.id === actionId);
  if (!act) {
    msg.read = true;
    return { state: next, notice: 'Marked read.' };
  }

  let notice = `Action resolved: ${act.label}`;

  if (act.effectType === 'ACCEPT_TRADE' && msg.tradeProposalId) {
    const res = respondToTradeProposalAction(next, msg.tradeProposalId, true);
    next = res.state;
    notice = res.message;
  } else if (act.effectType === 'DECLINE_TRADE' && msg.tradeProposalId) {
    const res = respondToTradeProposalAction(next, msg.tradeProposalId, false);
    next = res.state;
    notice = res.message;
  } else if (act.effectType === 'PRESS_SUPPORT_COACH') {
    next.culture.stability = Math.min(99, next.culture.stability + 4);
    next.culture.lockerRoomTrust = Math.min(99, next.culture.lockerRoomTrust + 3);
    next.fanSentiment.coachingSatisfaction = Math.min(99, next.fanSentiment.coachingSatisfaction + 3);
    notice = 'Publicly backed your coaching staff (+Stability, +Locker Room Trust).';
  } else if (act.effectType === 'PRESS_OWN_IT') {
    next.culture.accountability = Math.min(99, next.culture.accountability + 4);
    next.ownerPatience = Math.min(99, next.ownerPatience + 2);
    notice = 'Took public accountability for team execution (+Accountability, +Owner Patience).';
  } else if (act.effectType === 'PRESS_REBUILD') {
    next.culture.youthConfidence = Math.min(99, next.culture.youthConfidence + 5);
    next.fanSentiment.rosterDirectionTrust = Math.min(99, next.fanSentiment.rosterDirectionTrust + 4);
    notice = 'Communicated long-term player development vision (+Youth Confidence, +Direction Trust).';
  } else if (act.effectType === 'PROMISE_MINUTES' && msg.relatedPlayerId) {
    const dc = next.depthCharts[next.controlledTeamId];
    if (dc) {
      dc.minuteTargets[msg.relatedPlayerId] = Math.max(24, (dc.minuteTargets[msg.relatedPlayerId] ?? 18) + 6);
      syncLineupOverrideFromDepthChart(next, next.controlledTeamId);
    }
    next.culture.lockerRoomTrust = Math.min(99, next.culture.lockerRoomTrust + 3);
    notice = 'Increased player minute target in rotation (+Locker Room Trust).';
  }

  const updatedMsg = next.inbox.find((m) => m.id === messageId);
  if (updatedMsg) {
    updatedMsg.read = true;
    updatedMsg.resolvedChoiceLabel = act.label;
  }
  return { state: next, notice };
}

export function holdPressConferenceAction(
  state: FranchiseState,
  stance: 'Championship Expectations' | 'Trust the Process' | 'Back Coaching Staff' | 'Accountability & Defense',
): FranchiseState {
  const next = structuredClone(state);
  let summary = '';
  if (stance === 'Championship Expectations') {
    next.fanSentiment.excitement = Math.min(99, next.fanSentiment.excitement + 5);
    next.culture.competitiveIntensity = Math.min(99, next.culture.competitiveIntensity + 4);
    summary = 'Front office set bold championship expectations for the locker room and fanbase.';
  } else if (stance === 'Trust the Process') {
    next.culture.youthConfidence = Math.min(99, next.culture.youthConfidence + 5);
    next.fanSentiment.rosterDirectionTrust = Math.min(99, next.fanSentiment.rosterDirectionTrust + 4);
    next.ownerPatience = Math.min(99, next.ownerPatience + 3);
    summary = 'Management emphasized disciplined player development and sustainable roster building.';
  } else if (stance === 'Back Coaching Staff') {
    next.culture.stability = Math.min(99, next.culture.stability + 5);
    next.fanSentiment.coachingSatisfaction = Math.min(99, next.fanSentiment.coachingSatisfaction + 4);
    summary = 'Leadership publicly endorsed the coaching staff and tactical system.';
  } else {
    next.culture.defenseFirst = Math.min(99, next.culture.defenseFirst + 5);
    next.culture.accountability = Math.min(99, next.culture.accountability + 4);
    summary = 'Front office challenged the roster to tighten defensive discipline and accountability.';
  }

  next.news.unshift({
    id: `news_press_${Date.now()}`,
    date: next.currentDate,
    seasonLabel: next.seasonLabel,
    category: next.activeLeague === 'NCAA' ? 'NCAA' : next.activeLeague === 'INTL' ? 'International' : 'NBA',
    headline: `Front Office Presser: "${stance}"`,
    summary,
    author: 'Beat Media Pool',
    relatedTeamId: next.controlledTeamId,
    isSimulatedEvent: true,
  });
  return next;
}

export function retireJerseyAction(
  state: FranchiseState,
  playerName: string,
  jerseyNumber: number,
  honorsSummary: string,
  playerId?: string,
): FranchiseState {
  const next = structuredClone(state);
  const list = next.retiredJerseys[next.controlledTeamId] ?? [];
  if (list.some((r) => r.number === jerseyNumber && r.playerName === playerName)) return next;

  list.push({
    number: jerseyNumber,
    playerName,
    playerId,
    retiredSeason: next.seasonLabel,
    honorsSummary,
  });
  next.retiredJerseys[next.controlledTeamId] = list;
  next.fanSentiment.excitement = Math.min(99, next.fanSentiment.excitement + 4);
  next.timeline.unshift({
    id: `tl_jersey_${Date.now()}_${jerseyNumber}`,
    seasonLabel: next.seasonLabel,
    date: next.currentDate,
    category: 'JerseyRetired',
    title: `Retired #${jerseyNumber} ${playerName}`,
    detail: `Honored ${playerName} in the arena rafters (${honorsSummary}).`,
  });
  return next;
}

// ---------- EXPANSION DRAFT, FANTASY DRAFT & RELOCATION / SANDBOX ----------

export function makeExpansionDraftSelectionAction(
  state: FranchiseState,
  playerId: string,
): FranchiseState {
  const next = structuredClone(state);
  const exp = next.expansionDraft;
  if (!exp || !exp.active || exp.completed) return next;
  if (!exp.exposedPlayerIds.includes(playerId)) return next;

  const player = next.players[playerId];
  if (!player) return next;

  const prevTeamId = player.teamId;
  player.teamId = exp.expansionTeamId;
  if (player.contract) player.contract.teamId = exp.expansionTeamId;

  exp.selectedPlayerIds.push(playerId);
  exp.exposedPlayerIds = exp.exposedPlayerIds.filter(
    (id) => id !== playerId && next.players[id]?.teamId !== prevTeamId,
  );

  for (const tid of [exp.expansionTeamId, prevTeamId].filter((x): x is string => Boolean(x))) {
    const r = getTeamRosterPlayers(next, tid);
    next.depthCharts[tid] = buildDepthChartForTeam(r);
    syncLineupOverrideFromDepthChart(next, tid);
    syncTeamFinancialPayroll(next, tid);
  }

  if (exp.selectedPlayerIds.length >= exp.picksRequired || exp.exposedPlayerIds.length === 0) {
    exp.completed = true;
    exp.active = false;
    next.stage = 'TRAINING_CAMP';
    next.timeline.unshift({
      id: `tl_exp_done_${Date.now()}`,
      seasonLabel: next.seasonLabel,
      date: next.currentDate,
      category: 'Expansion',
      title: `Completed Expansion Draft (${exp.selectedPlayerIds.length} Selections)`,
      detail: `Inaugural roster assembled and cleared for Training Camp.`,
    });
  }

  return next;
}

export function autoCompleteExpansionDraftAction(state: FranchiseState): FranchiseState {
  let current = state;
  let guard = 0;
  while (
    current.expansionDraft &&
    current.expansionDraft.active &&
    !current.expansionDraft.completed &&
    current.expansionDraft.exposedPlayerIds.length > 0 &&
    guard < 25
  ) {
    const bestId = [...current.expansionDraft.exposedPlayerIds].sort(
      (a, b) => (current.players[b]?.overall ?? 0) - (current.players[a]?.overall ?? 0),
    )[0];
    if (!bestId) break;
    current = makeExpansionDraftSelectionAction(current, bestId);
    guard++;
  }
  return current;
}

export function makeFantasyDraftSelectionAction(
  state: FranchiseState,
  chosenPlayerId?: string,
): FranchiseState {
  const next = structuredClone(state);
  const fd = next.fantasyDraft;
  if (!fd || !fd.active || fd.completed || fd.availablePlayerIds.length === 0) return next;

  const teamCount = fd.draftOrderTeamIds.length;
  const pickInRound = fd.currentPickOverall % teamCount;
  const isReverseRound = fd.currentRound % 2 === 0;
  const pickingTeamId = isReverseRound
    ? fd.draftOrderTeamIds[teamCount - 1 - pickInRound]
    : fd.draftOrderTeamIds[pickInRound];

  let targetId =
    chosenPlayerId && pickingTeamId === next.controlledTeamId && fd.availablePlayerIds.includes(chosenPlayerId)
      ? chosenPlayerId
      : undefined;

  if (!targetId) {
    const existing = getTeamRosterPlayers(next, pickingTeamId);
    const posCounts: Record<string, number> = { PG: 0, SG: 0, SF: 0, PF: 0, C: 0 };
    existing.forEach((p) => { posCounts[p.position] = (posCounts[p.position] ?? 0) + 1; });

    targetId = [...fd.availablePlayerIds]
      .slice(0, 35)
      .sort((a, b) => {
        const pa = next.players[a];
        const pb = next.players[b];
        if (!pa || !pb) return 0;
        const sa = pa.overall * 0.72 + pa.potential * 0.28 + (posCounts[pa.position] === 0 ? 4 : posCounts[pa.position] >= 3 ? -6 : 0);
        const sb = pb.overall * 0.72 + pb.potential * 0.28 + (posCounts[pb.position] === 0 ? 4 : posCounts[pb.position] >= 3 ? -6 : 0);
        return sb - sa;
      })[0];
  }
  if (!targetId) return next;

  const player = next.players[targetId];
  if (!player) return next;

  player.teamId = pickingTeamId;
  if (player.contract) player.contract.teamId = pickingTeamId;
  fd.availablePlayerIds = fd.availablePlayerIds.filter((id) => id !== targetId);
  fd.picksLog.unshift({
    pickOverall: fd.currentPickOverall + 1,
    round: fd.currentRound,
    teamId: pickingTeamId,
    playerId: player.id,
    playerName: playerFullName(player),
    overall: player.overall,
  });

  fd.currentPickOverall += 1;
  fd.currentRound = Math.floor(fd.currentPickOverall / teamCount) + 1;

  if (fd.currentRound > fd.totalRounds || fd.availablePlayerIds.length === 0) {
    fd.completed = true;
    fd.active = false;
    next.freeAgentIds = Array.from(new Set([...next.freeAgentIds, ...fd.availablePlayerIds]));
    for (const tid of fd.draftOrderTeamIds) {
      const r = getTeamRosterPlayers(next, tid);
      next.depthCharts[tid] = buildDepthChartForTeam(r);
      syncLineupOverrideFromDepthChart(next, tid);
      syncTeamFinancialPayroll(next, tid);
    }
    next.stage = 'TRAINING_CAMP';
  }

  return next;
}

export function simToNextUserFantasyPickAction(state: FranchiseState): FranchiseState {
  let current = state;
  let guard = 0;
  while (current.fantasyDraft && current.fantasyDraft.active && !current.fantasyDraft.completed && guard < 420) {
    const fd = current.fantasyDraft;
    const teamCount = fd.draftOrderTeamIds.length;
    const pickInRound = fd.currentPickOverall % teamCount;
    const pickingTeamId =
      fd.currentRound % 2 === 0
        ? fd.draftOrderTeamIds[teamCount - 1 - pickInRound]
        : fd.draftOrderTeamIds[pickInRound];
    if (pickingTeamId === current.controlledTeamId) break;
    current = makeFantasyDraftSelectionAction(current);
    guard++;
  }
  return current;
}

export function autoCompleteFantasyDraftAction(state: FranchiseState): FranchiseState {
  let current = state;
  let guard = 0;
  while (current.fantasyDraft && current.fantasyDraft.active && !current.fantasyDraft.completed && guard < 450) {
    current = makeFantasyDraftSelectionAction(current);
    guard++;
  }
  return current;
}

export function relocateOrRebrandTeamAction(
  state: FranchiseState,
  config: {
    city: string;
    name: string;
    abbr: string;
    primaryColor: string;
    secondaryColor: string;
    arena: string;
    arenaCapacity: number;
  },
): FranchiseState {
  const next = structuredClone(state);
  const tid = next.controlledTeamId;
  const cleanAbbr = config.abbr.toUpperCase().slice(0, 4);

  if (next.activeLeague === 'NBA' && next.nbaTeams[tid]) {
    const t = next.nbaTeams[tid];
    t.city = config.city;
    t.name = config.name;
    t.fullName = `${config.city} ${config.name}`;
    t.abbr = cleanAbbr;
    t.primaryColor = config.primaryColor;
    t.secondaryColor = config.secondaryColor;
    t.arena = config.arena;
    t.arenaCity = config.city;
  } else if (next.activeLeague === 'INTL' && next.intlClubs[tid]) {
    const c = next.intlClubs[tid];
    c.city = config.city;
    c.canonicalName = `${config.city} ${config.name}`;
    c.shortName = config.name;
    c.abbr = cleanAbbr;
    c.primaryColor = config.primaryColor;
    c.secondaryColor = config.secondaryColor;
    c.arena = config.arena;
  }

  if (next.finances[tid]) {
    next.finances[tid].arenaCapacity = Math.max(8000, Math.min(25000, Math.round(config.arenaCapacity)));
  }

  next.timeline.unshift({
    id: `tl_reloc_${Date.now()}`,
    seasonLabel: next.seasonLabel,
    date: next.currentDate,
    category: 'Relocation',
    title: `Rebranded / Relocated to ${config.city} ${config.name}`,
    detail: `New home arena: ${config.arena} (${config.arenaCapacity.toLocaleString()} capacity).`,
  });
  next.news.unshift({
    id: `news_reloc_${Date.now()}`,
    date: next.currentDate,
    seasonLabel: next.seasonLabel,
    category: next.activeLeague === 'INTL' ? 'International' : 'NBA',
    headline: `Franchise Rebrand Official: Welcome the ${config.city} ${config.name}`,
    summary: `Ownership unveiled new colors, branding (${cleanAbbr}), and ${config.arena}.`,
    author: 'League Operations',
    relatedTeamId: tid,
    isSimulatedEvent: true,
  });

  return next;
}

export function switchControlledTeamAction(state: FranchiseState, teamId: string): FranchiseState {
  const next = structuredClone(state);
  const exists =
    (next.activeLeague === 'NBA' && Boolean(next.nbaTeams[teamId])) ||
    (next.activeLeague === 'NCAA' && Boolean(next.collegeTeams[teamId])) ||
    (next.activeLeague === 'INTL' && Boolean(next.intlClubs[teamId]));
  if (!exists) return next;
  next.controlledTeamId = teamId;
  if (!next.controlledTeamIds.includes(teamId)) {
    next.controlledTeamIds.push(teamId);
  }
  return next;
}

export function toggleDashboardWidgetAction(
  state: FranchiseState,
  widgetId: string,
  action: 'hide' | 'pin',
): FranchiseState {
  const next = structuredClone(state);
  if (action === 'hide') {
    next.dashboardHiddenWidgets = next.dashboardHiddenWidgets.includes(widgetId)
      ? next.dashboardHiddenWidgets.filter((id) => id !== widgetId)
      : [...next.dashboardHiddenWidgets, widgetId];
  } else {
    next.pinnedWidgets = next.pinnedWidgets.includes(widgetId)
      ? next.pinnedWidgets.filter((id) => id !== widgetId)
      : [widgetId, ...next.pinnedWidgets];
  }
  return next;
}

export function createInboxAlert(
  state: FranchiseState,
  msg: Omit<ManagerInboxMessage, 'id' | 'date' | 'day' | 'read' | 'archived'>,
): void {
  state.inbox.unshift({
    ...msg,
    id: `inbox_${Date.now()}_${state.inbox.length}`,
    date: state.currentDate,
    day: state.currentDay,
    read: false,
    archived: false,
  });
}
