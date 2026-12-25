import { Player } from '../../types/basketball';
import { FranchiseState, PlayerOrgRole } from '../../types/franchise';
import {
  ContractSourceType,
  FreeAgentClassification,
  FreeAgentMarketListing,
  OffseasonPhaseId,
  OffseasonSummaryReport,
  StructuredContractOffer,
} from '../../types/leagueOps';
import { analyzeRosterNeeds } from '../franchise/franchiseTacticsAndRoster';
import {
  appendLeagueTransaction,
  calculateTeamSalaryLedger,
  ensureBaseLeagueOperationsState,
  getMaxLegalOfferForPlayer,
  getTeamRoster,
  getVeteranMinimumSalary,
  invalidateTeamLedgerCache,
  roundMoney,
} from './financialEngine';
import { FREE_AGENT_TEAM_ID, isFreeAgentPlayer } from '../franchise/franchiseHelpers';
import {
  applySignedContractToPlayer,
  evaluatePlayerMarketValue,
  getSuggestedRoleForPlayer,
  getTeamCompetitivenessScore,
} from './contractEngine';
import {
  ensureFrontOfficeProfiles,
  recordAIDecision,
  refreshLeagueStrategiesAndJobSecurity,
} from './frontOfficeAI';

/**
 * Part 12 — Complete Free Agency Ecosystem:
 * UFA, RFA (Qualifying Offers, Offer Sheets, Match/Decline),
 * Need- & Strategy-Driven AI Team Interest, Weighted Player Decision Model,
 * Structured Offseason Calendar & Offseason Summary Report.
 */

export const OFFSEASON_PHASE_ORDER: OffseasonPhaseId[] = [
  'REGULAR_SEASON_COMPLETE',
  'PLAYOFFS_COMPLETE',
  'AWARDS_RESOLVED',
  'CONTRACT_OPTIONS',
  'EARLY_EXTENSIONS',
  'DRAFT_PREP',
  'ANNUAL_DRAFT',
  'FREE_AGENCY_OPENING',
  'FREE_AGENCY_NEGOTIATIONS',
  'FREE_AGENCY_SIGNINGS',
  'ROSTER_FINALIZATION',
  'TRAINING_CAMP_PREP',
];

export const OFFSEASON_PHASE_LABELS: Record<OffseasonPhaseId, string> = {
  REGULAR_SEASON_COMPLETE: 'Regular Season Complete',
  PLAYOFFS_COMPLETE: 'Playoffs Complete',
  AWARDS_RESOLVED: 'Season Awards Resolved',
  CONTRACT_OPTIONS: 'Contract Option Decisions',
  EARLY_EXTENSIONS: 'Early Extension Window',
  DRAFT_PREP: 'Draft Lottery & Combine Prep',
  ANNUAL_DRAFT: 'Annual NBA Draft',
  FREE_AGENCY_OPENING: 'Free Agency Opening',
  FREE_AGENCY_NEGOTIATIONS: 'Free Agency Negotiations & RFA Offer Sheets',
  FREE_AGENCY_SIGNINGS: 'Free Agency Signings & Roster Filling',
  ROSTER_FINALIZATION: 'Roster Finalization & Two-Way Conversions',
  TRAINING_CAMP_PREP: 'Training Camp Preparation',
};

/**
 * Computes how strongly `teamId` wants to sign `player` based on actual roster weaknesses,
 * organizational strategy, age fit, cap legality, and roster openings.
 */
export function computeTeamFreeAgentInterest(
  state: FranchiseState,
  teamId: string,
  player: Player
): {
  score: number;
  maxAffordableM: number;
  mechanism: string;
  projectedRole: PlayerOrgRole;
  rationale: string;
} {
  const ops = ensureBaseLeagueOperationsState(state);
  ensureFrontOfficeProfiles(state);
  const team = state.nbaTeams[teamId];
  if (!team) {
    return { score: 0, maxAffordableM: 0, mechanism: 'None', projectedRole: 'Rotation', rationale: 'Invalid team.' };
  }

  const ledger = calculateTeamSalaryLedger(state, teamId);
  if (ledger.remainingRosterSpots <= 0) {
    return { score: 0, maxAffordableM: 0, mechanism: 'Full', projectedRole: 'Bench', rationale: 'Roster full (15/15).' };
  }

  const fo = ops.frontOffices[teamId];
  const strategy = fo?.strategy ?? 'Competitive Maintenance';
  const isContender = strategy === 'Championship Push' || strategy === 'Competitive Maintenance' || strategy === 'Short-Term Playoff Pursuit';
  const isRebuilder = strategy === 'Rebuild' || strategy === 'Full Rebuild' || strategy === 'Youth Development';
  const isCapReset = strategy === 'Financial Reset';

  const roster = getTeamRoster(state, teamId);
  const needs = analyzeRosterNeeds(roster);
  const valuation = evaluatePlayerMarketValue(state, player);
  const legal = getMaxLegalOfferForPlayer(state, teamId, player);

  // Guard: do not pursue players far above our legal spending capacity (unless ring-chasing vet min)
  const isRingChaserMin = isContender && player.age >= 32 && player.overall <= 77 && legal.maxSalaryM >= getVeteranMinimumSalary(player.nbaExperience, ops.financialConfig);
  if (legal.maxSalaryM < valuation.minAcceptableSalaryM * 0.85 && !isRingChaserMin) {
    return {
      score: 12,
      maxAffordableM: legal.maxSalaryM,
      mechanism: legal.bestMechanism,
      projectedRole: getSuggestedRoleForPlayer(player),
      rationale: `Insufficient cap/exception capacity ($${legal.maxSalaryM.toFixed(1)}M vs ~$${valuation.expectedAnnualSalaryM.toFixed(1)}M market).`,
    };
  }

  // Guard: rebuilding teams avoid overpaying aging veterans on big money
  if (isRebuilder && player.age >= 30 && valuation.expectedAnnualSalaryM >= 14) {
    return {
      score: 18,
      maxAffordableM: legal.maxSalaryM,
      mechanism: legal.bestMechanism,
      projectedRole: 'Rotation',
      rationale: `${strategy} posture avoids committing major multi-year money to age-${player.age} veterans.`,
    };
  }

  // Guard: financial reset teams avoid pushing deeper into the luxury tax
  if (isCapReset && ledger.isTaxpayer && valuation.expectedAnnualSalaryM > 7) {
    return {
      score: 16,
      maxAffordableM: legal.maxSalaryM,
      mechanism: legal.bestMechanism,
      projectedRole: 'Rotation',
      rationale: `Financial Reset strategy restricts spending above the luxury tax line.`,
    };
  }

  // Positional & skill weakness fit
  const samePosCount = needs.positionCounts[player.position] ?? 0;
  const samePosBest = roster
    .filter((p) => p.position === player.position)
    .sort((a, b) => b.overall - a.overall)[0];

  let needFit = 52;
  const reasons: string[] = [];

  if (samePosCount <= 1) {
    needFit += 18;
    reasons.push(`thin depth at ${player.position}`);
  } else if (samePosBest && player.overall > samePosBest.overall + 3) {
    needFit += 16;
    reasons.push(`clear starter upgrade at ${player.position}`);
  } else if (samePosCount >= 4) {
    needFit -= 18;
  }

  // Match explicit RosterNeedsReport gaps
  for (const gap of needs.needs) {
    if (gap.title.includes('Rim Protector') && player.attributes.interiorDefense >= 78 && player.attributes.block >= 72) {
      needFit += 16;
      reasons.push('addresses rim protection weakness');
    }
    if (gap.title.includes('Floor Spacing') && player.attributes.threePointShot >= 79) {
      needFit += 14;
      reasons.push('adds needed floor spacing');
    }
    if (gap.title.includes('Playmaking') && player.attributes.passVision >= 77 && player.attributes.ballHandle >= 76) {
      needFit += 13;
      reasons.push('bolsters secondary creation');
    }
    if (gap.title.includes('Point-of-Attack') && player.attributes.perimeterDefense >= 79) {
      needFit += 13;
      reasons.push('improves perimeter defense');
    }
    if (gap.title.includes('Rebounding') && player.attributes.defensiveRebound >= 78) {
      needFit += 11;
      reasons.push('strengthens defensive rebounding');
    }
  }

  // Age/strategy alignment
  let strategyBonus = 0;
  if (isRebuilder && player.age <= 25 && player.potential >= 80) {
    strategyBonus += 16;
    reasons.push(`fits ${strategy} youth timeline`);
  } else if (isContender && player.overall >= 77) {
    strategyBonus += 12;
    reasons.push(`win-now contributor for ${strategy}`);
  } else if (isContender && player.overall < 73 && player.age <= 22) {
    strategyBonus -= 8;
  }

  // Incumbent / Bird rights retention motivation
  const listing = ops.freeAgentMarket[player.id];
  if (listing?.previousTeamId === teamId && player.overall >= 76) {
    strategyBonus += 12;
    reasons.push('incumbent retention priority');
  }

  // Owner luxury tax reluctance check
  if (ledger.taxPayrollM + valuation.expectedAnnualSalaryM > ops.financialConfig.luxuryTaxM) {
    const ownerWill = fo?.owner.luxuryTaxWillingness ?? 55;
    if (ownerWill < 55 && !isContender) strategyBonus -= 18;
  }

  const projectedRole: PlayerOrgRole =
    player.overall >= 88
      ? 'Franchise Player'
      : player.overall >= 83
        ? 'Star'
        : !samePosBest || player.overall >= samePosBest.overall - 1
          ? 'Starter'
          : player.overall >= 75
            ? 'Sixth Man'
            : player.overall >= 72
              ? 'Key Rotation'
              : player.age <= 22
                ? 'Developmental Prospect'
                : 'Bench';

  const score = Math.max(5, Math.min(99, Math.round(needFit + strategyBonus)));
  return {
    score,
    maxAffordableM: legal.maxSalaryM,
    mechanism: legal.bestMechanism,
    projectedRole,
    rationale: reasons.length ? reasons.slice(0, 2).join('; ') : `Roster fit for ${strategy}.`,
  };
}

/**
 * Refreshes Free Agent classifications (UFA, RFA, Waived, Two-Way Eligible)
 * and recomputes interested NBA teams for every open free agent.
 */
export function refreshFreeAgentMarket(state: FranchiseState): Record<string, FreeAgentMarketListing> {
  const ops = ensureBaseLeagueOperationsState(state);
  ensureFrontOfficeProfiles(state);
  const cfg = ops.financialConfig;

  const activeWaiverIds = new Set(
    ops.waiverWire.filter((w) => w.status === 'On Waivers').map((w) => w.playerId)
  );

  for (const pid of state.freeAgentIds) {
    const p = state.players[pid];
    if (!p || !isFreeAgentPlayer(p)) continue;

    const existing = ops.freeAgentMarket[pid];
    const prevTeam = existing?.previousTeamId ?? (p.contract?.originalSigningTeamId && p.contract.originalSigningTeamId !== 'FA' && p.contract.originalSigningTeamId !== FREE_AGENT_TEAM_ID ? p.contract.originalSigningTeamId : null);

    let classification: FreeAgentClassification = existing?.classification ?? 'UFA';
    if (activeWaiverIds.has(pid)) {
      classification = 'Waived';
    } else if (!existing) {
      // Players coming off rookie scale (<= 4 yrs exp, <= 25 yrs old) with prior NBA team -> RFA eligible
      const isRfa = p.nbaExperience >= 2 && p.nbaExperience <= 4 && p.age <= 25 && Boolean(prevTeam) && p.overall >= 73;
      const isTwoWay = p.nbaExperience <= 3 && p.overall <= 72 && p.age <= 24;
      classification = isRfa ? 'RFA' : isTwoWay ? 'Two-Way Eligible' : 'UFA';
    }

    const qualifyingOfferM =
      classification === 'RFA'
        ? roundMoney(Math.max(cfg.veteranMinByExpM.exp3to5 * 1.4, (p.contract?.annualSalaryM ?? 4.5) * 1.25))
        : undefined;

    // Compute realistic team interest list (top 4 teams scoring >= 58)
    const teamScores: { teamId: string; score: number }[] = [];
    for (const tid of Object.keys(state.nbaTeams)) {
      const interest = computeTeamFreeAgentInterest(state, tid, p);
      if (interest.score >= 58) {
        teamScores.push({ teamId: tid, score: interest.score });
      }
    }
    teamScores.sort((a, b) => b.score - a.score);

    ops.freeAgentMarket[pid] = {
      playerId: pid,
      classification,
      previousTeamId: prevTeam,
      qualifyingOfferM,
      birdRightsTeamId: existing?.birdRightsTeamId ?? (prevTeam && !(ops.renouncedCapHoldPlayerIds[prevTeam] ?? []).includes(pid) ? prevTeam : null),
      interestedTeamIds: teamScores.slice(0, 5).map((x) => x.teamId),
      competingOffers: existing?.competingOffers ?? [],
      pendingOfferSheet: existing?.pendingOfferSheet,
      negotiationStatus: existing?.pendingOfferSheet?.status === 'Pending Match' ? 'Offer Sheet Pending' : existing?.negotiationStatus === 'Signed' ? 'Signed' : 'Open',
    };
  }

  return ops.freeAgentMarket;
}

/**
 * Submits a Restricted Free Agent (RFA) Offer Sheet from an outside team.
 * The original team receives a binding decision window to Match or Decline.
 */
export function submitRFAOfferSheetAction(
  state: FranchiseState,
  offer: StructuredContractOffer
): { ok: boolean; message: string } {
  const ops = ensureBaseLeagueOperationsState(state);
  refreshFreeAgentMarket(state);
  const player = state.players[offer.playerId];
  const team = state.nbaTeams[offer.teamId];
  const listing = ops.freeAgentMarket[offer.playerId];

  if (!player || !team || !listing) {
    return { ok: false, message: 'Invalid RFA player or offering team.' };
  }
  if (listing.classification !== 'RFA' || !listing.previousTeamId) {
    return { ok: false, message: `${player.firstName} ${player.lastName} is not a Restricted Free Agent.` };
  }
  if (listing.previousTeamId === offer.teamId) {
    return { ok: false, message: 'Original team should negotiate directly or extend a Qualifying Offer rather than an outside Offer Sheet.' };
  }
  if (listing.pendingOfferSheet?.status === 'Pending Match') {
    return { ok: false, message: `${player.firstName} ${player.lastName} already has a pending RFA Offer Sheet.` };
  }

  const legal = getMaxLegalOfferForPlayer(state, offer.teamId, player);
  if (state.settings.strictSalaryCap && offer.annualSalaryM > legal.maxSalaryM + 0.05) {
    return { ok: false, message: `${team.abbr} cannot legally offer $${offer.annualSalaryM.toFixed(1)}M (max legal: $${legal.maxSalaryM.toFixed(1)}M via ${legal.bestMechanism}).` };
  }

  const valuation = evaluatePlayerMarketValue(state, player);
  if (offer.annualSalaryM < valuation.minAcceptableSalaryM * 0.9 || offer.years < 2) {
    return {
      ok: false,
      message: `${player.firstName} ${player.lastName} declined to sign the offer sheet — expects at least 2 years and ~$${valuation.expectedAnnualSalaryM.toFixed(1)}M/yr to sign an RFA sheet.`,
    };
  }

  const origTeam = state.nbaTeams[listing.previousTeamId];
  listing.pendingOfferSheet = {
    id: `rfa_${player.id}_${state.seasonYear}_${state.currentDay}`,
    offeringTeamId: offer.teamId,
    originalTeamId: listing.previousTeamId,
    annualSalaryM: roundMoney(offer.annualSalaryM),
    years: Math.max(2, Math.min(4, offer.years)),
    structure: offer.structure,
    option: offer.option,
    matchDeadlineDay: state.currentDay + 2,
    status: 'Pending Match',
  };
  listing.negotiationStatus = 'Offer Sheet Pending';

  appendLeagueTransaction(state, {
    category: 'RFA Offer Sheet',
    involvedTeamIds: [offer.teamId, listing.previousTeamId],
    involvedPlayerIds: [player.id],
    involvedPickIds: [],
    financialImpactSummary: `${offer.years} yrs / $${roundMoney(offer.annualSalaryM * offer.years).toFixed(1)}M RFA offer sheet`,
    rosterBeforeAfterSummary: `${origTeam?.abbr ?? listing.previousTeamId} has right of first refusal to match`,
    description: `${player.firstName} ${player.lastName} (RFA) signed a ${offer.years}-yr, $${roundMoney(offer.annualSalaryM * offer.years).toFixed(1)}M offer sheet with ${team.city} ${team.name}.`,
    involvedUser: offer.teamId === state.controlledTeamId || listing.previousTeamId === state.controlledTeamId,
  });

  // If the original team is AI-controlled, evaluate match decision immediately when triggered
  if (listing.previousTeamId !== state.controlledTeamId) {
    const aiInterest = computeTeamFreeAgentInterest(state, listing.previousTeamId, player);
    const shouldMatch =
      offer.annualSalaryM <= valuation.expectedAnnualSalaryM * 1.18 &&
      aiInterest.score >= 55;
    return resolveRFAOfferSheetAction(state, player.id, shouldMatch ? 'Match' : 'Decline');
  }

  return {
    ok: true,
    message: `${player.firstName} ${player.lastName} signed ${team.abbr}'s $${offer.annualSalaryM.toFixed(1)}M/yr (${offer.years} yrs) RFA offer sheet. ${origTeam?.abbr ?? listing.previousTeamId} can now Match or Decline.`,
  };
}

/**
 * Original team matches or declines an RFA Offer Sheet.
 */
export function resolveRFAOfferSheetAction(
  state: FranchiseState,
  playerId: string,
  decision: 'Match' | 'Decline'
): { ok: boolean; message: string } {
  const ops = ensureBaseLeagueOperationsState(state);
  const player = state.players[playerId];
  const listing = ops.freeAgentMarket[playerId];
  const sheet = listing?.pendingOfferSheet;
  if (!player || !listing || !sheet || sheet.status !== 'Pending Match') {
    return { ok: false, message: 'No pending RFA offer sheet found for this player.' };
  }

  const winningTeamId = decision === 'Match' ? sheet.originalTeamId : sheet.offeringTeamId;
  const winningTeam = state.nbaTeams[winningTeamId];
  const offeringTeam = state.nbaTeams[sheet.offeringTeamId];
  const origTeam = state.nbaTeams[sheet.originalTeamId];

  sheet.status = decision === 'Match' ? 'Matched' : 'Declined';
  listing.negotiationStatus = 'Signed';

  const legal = getMaxLegalOfferForPlayer(state, winningTeamId, player);
  const source: ContractSourceType = decision === 'Match' ? 'RFA Matched Offer Sheet' : 'Cap Space Signing';
  const beforeCount = getTeamRoster(state, winningTeamId).length;

  applySignedContractToPlayer(
    state,
    player,
    {
      teamId: winningTeamId,
      playerId: player.id,
      annualSalaryM: sheet.annualSalaryM,
      years: sheet.years,
      structure: sheet.structure,
      guaranteedPct: 100,
      option: sheet.option,
      promisedRole: getSuggestedRoleForPlayer(player),
      exceptionUsed: decision === 'Match' ? undefined : (legal.bestMechanism as StructuredContractOffer['exceptionUsed']),
    },
    source,
    false
  );

  const afterCount = getTeamRoster(state, winningTeamId).length;
  const totalVal = roundMoney(sheet.annualSalaryM * sheet.years);

  appendLeagueTransaction(state, {
    category: decision === 'Match' ? 'RFA Matched' : 'Free Agent Signing',
    involvedTeamIds: [sheet.originalTeamId, sheet.offeringTeamId],
    involvedPlayerIds: [player.id],
    involvedPickIds: [],
    financialImpactSummary: `${sheet.years} yrs / $${totalVal.toFixed(1)}M (${decision === 'Match' ? 'Matched via Bird Rights' : 'Offer sheet unconveyed by original team'})`,
    rosterBeforeAfterSummary: `${winningTeam?.abbr ?? winningTeamId} roster ${beforeCount} → ${afterCount}`,
    description:
      decision === 'Match'
        ? `${origTeam?.city} ${origTeam?.name} matched ${offeringTeam?.abbr}'s ${sheet.years}-yr, $${totalVal.toFixed(1)}M offer sheet to retain RFA ${player.firstName} ${player.lastName}.`
        : `${origTeam?.abbr} declined to match; RFA ${player.firstName} ${player.lastName} officially joins ${offeringTeam?.city} ${offeringTeam?.name} (${sheet.years} yrs / $${totalVal.toFixed(1)}M).`,
    involvedUser: sheet.originalTeamId === state.controlledTeamId || sheet.offeringTeamId === state.controlledTeamId,
  });

  state.transactions.unshift({
    id: `tx_rfa_${state.currentDay}_${state.transactions.length + 1}`,
    date: state.currentDate,
    seasonLabel: state.seasonLabel,
    teamAId: FREE_AGENT_TEAM_ID,
    teamBId: winningTeamId,
    teamASentPlayerIds: [player.id],
    teamBSentPlayerIds: [],
    summary:
      decision === 'Match'
        ? `${origTeam?.abbr} matched RFA offer sheet for ${player.firstName} ${player.lastName} ($${sheet.annualSalaryM.toFixed(1)}M/yr × ${sheet.years} yrs).`
        : `${offeringTeam?.abbr} signed RFA ${player.firstName} ${player.lastName} ($${sheet.annualSalaryM.toFixed(1)}M/yr × ${sheet.years} yrs).`,
    involvedUser: sheet.originalTeamId === state.controlledTeamId || sheet.offeringTeamId === state.controlledTeamId,
  });

  invalidateTeamLedgerCache(state, sheet.originalTeamId);
  invalidateTeamLedgerCache(state, sheet.offeringTeamId);
  return {
    ok: true,
    message:
      decision === 'Match'
        ? `${origTeam?.city} ${origTeam?.name} matched the offer sheet to retain ${player.firstName} ${player.lastName}.`
        : `${origTeam?.abbr} declined to match — ${player.firstName} ${player.lastName} joins ${offeringTeam?.city} ${offeringTeam?.name}.`,
  };
}

/**
 * Weighted Player Decision Model for competing Free Agency offers:
 * Explicitly combines salary, years/security, team competitiveness, role,
 * loyalty, and development — so players do NOT blindly take the highest bid.
 */
export function selectWinningFreeAgentOffer(
  state: FranchiseState,
  player: Player,
  offers: {
    teamId: string;
    annualSalaryM: number;
    years: number;
    role: PlayerOrgRole;
    mechanism: string;
  }[]
): {
  winner: (typeof offers)[number] | null;
  scored: { offer: (typeof offers)[number]; score: number; breakdown: string }[];
} {
  if (offers.length === 0) return { winner: null, scored: [] };
  const ops = ensureBaseLeagueOperationsState(state);
  const valuation = evaluatePlayerMarketValue(state, player);
  const w = valuation.preferenceWeights;
  const maxBid = Math.max(...offers.map((o) => o.annualSalaryM));

  const scored = offers.map((o) => {
    const moneyRel = (o.annualSalaryM / Math.max(0.8, valuation.expectedAnnualSalaryM)) * 75 + (o.annualSalaryM / Math.max(0.8, maxBid)) * 25;
    const contention = getTeamCompetitivenessScore(state, o.teamId);
    const expectedRole = getSuggestedRoleForPlayer(player);
    const roleMap: Record<PlayerOrgRole, number> = {
      'Franchise Player': 98,
      Star: 91,
      Starter: 84,
      'Sixth Man': 74,
      'Key Rotation': 66,
      Rotation: 60,
      'Developmental Prospect': 52,
      Bench: 40,
      'Emergency Depth': 30,
      'Affiliate / Reserve': 22,
    };
    const roleDiff = roleMap[o.role] - roleMap[expectedRole];
    const roleScore = Math.max(20, Math.min(100, 75 + roleDiff * 0.9));
    const isIncumbent =
      ops.freeAgentMarket[player.id]?.previousTeamId === o.teamId ||
      ops.freeAgentMarket[player.id]?.birdRightsTeamId === o.teamId;
    const loyaltyScore = isIncumbent ? 90 : 48;
    const fo = ops.frontOffices[o.teamId];
    const devScore = fo?.youthDevelopmentFocus ?? 60;
    const yearsBonus = Math.abs(o.years - valuation.preferredYears) === 0 ? 4 : -Math.abs(o.years - valuation.preferredYears) * 2.5;

    const totalScore = roundMoney(
      (moneyRel * w.money + contention * w.winning + roleScore * w.role + loyaltyScore * w.loyalty + devScore * w.development) /
        100 +
        yearsBonus
    );
    const teamAbbr = state.nbaTeams[o.teamId]?.abbr ?? o.teamId;
    return {
      offer: o,
      score: totalScore,
      breakdown: `${teamAbbr}: $${o.annualSalaryM.toFixed(1)}M×${o.years}y (${o.role}) — score ${totalScore.toFixed(1)} [win ${contention}, role ${roleScore.toFixed(0)}, loyal ${loyaltyScore}]`,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return { winner: scored[0]?.offer ?? null, scored };
}

/**
 * Runs an intelligent, need-driven AI Free Agency wave across the league:
 * - AI teams bid strictly within cap/exception legality and organizational strategy
 * - Free agents choose among competing bids using the weighted player decision model
 * - Handles RFA matching automatically for AI-controlled original teams
 * - Logs decision rationale and permanent transactions.
 */
export function runIntelligentAIFreeAgencyWave(
  state: FranchiseState,
  maxSigningsPerWave = 14
): { signedCount: number; summaries: string[] } {
  const ops = ensureBaseLeagueOperationsState(state);
  ensureFrontOfficeProfiles(state);
  refreshFreeAgentMarket(state);

  const summaries: string[] = [];
  let signedCount = 0;

  // Sort free agents by OVR + potential demand (exclude active waiver wire players)
  const waiverSet = new Set(ops.waiverWire.filter((w) => w.status === 'On Waivers').map((w) => w.playerId));
  const candidates = state.freeAgentIds
    .map((id) => state.players[id])
    .filter((p): p is Player => Boolean(p && isFreeAgentPlayer(p) && !waiverSet.has(p.id)))
    .sort((a, b) => b.overall * 0.75 + b.potential * 0.25 - (a.overall * 0.75 + a.potential * 0.25));

  for (const player of candidates) {
    if (signedCount >= maxSigningsPerWave) break;
    const listing = ops.freeAgentMarket[player.id];
    if (!listing || listing.negotiationStatus === 'Signed' || listing.pendingOfferSheet?.status === 'Pending Match') {
      continue;
    }

    const valuation = evaluatePlayerMarketValue(state, player);
    const competingBids: {
      teamId: string;
      annualSalaryM: number;
      years: number;
      role: PlayerOrgRole;
      mechanism: string;
      interestScore: number;
      rationale: string;
    }[] = [];

    for (const teamId of Object.keys(state.nbaTeams)) {
      if (teamId === state.controlledTeamId) continue;
      const interest = computeTeamFreeAgentInterest(state, teamId, player);
      if (interest.score < 58) continue;

      const fo = ops.frontOffices[teamId];
      const aggression = (fo?.freeAgencyAggressiveness ?? 60) / 100;
      const conservatism = (fo?.contractConservatism ?? 60) / 100;
      const vetMin = getVeteranMinimumSalary(player.nbaExperience, ops.financialConfig);

      // Compute team's disciplined bid (prevent irrational overpays on low-impact players)
      const targetMult = 0.94 + aggression * 0.14 - conservatism * 0.08 + (interest.score >= 82 ? 0.06 : 0);
      const desiredSalary = roundMoney(Math.max(vetMin, Math.min(valuation.expectedAnnualSalaryM * 1.15, valuation.expectedAnnualSalaryM * targetMult)));
      const legal = getMaxLegalOfferForPlayer(state, teamId, player);
      const offeredSalary = roundMoney(Math.min(legal.maxSalaryM, desiredSalary));

      if (offeredSalary < valuation.minAcceptableSalaryM * 0.84 && player.overall >= 74) continue;
      const years = Math.max(1, Math.min(legal.maxYears, valuation.preferredYears));

      competingBids.push({
        teamId,
        annualSalaryM: offeredSalary,
        years,
        role: interest.projectedRole,
        mechanism: legal.bestMechanism,
        interestScore: interest.score,
        rationale: interest.rationale,
      });
    }

    if (competingBids.length === 0) continue;

    // Record top competing offers on listing for UI visibility
    listing.competingOffers = competingBids
      .sort((a, b) => b.annualSalaryM - a.annualSalaryM)
      .slice(0, 4)
      .map((b, i) => ({
        id: `bid_${player.id}_${b.teamId}_${i}`,
        teamId: b.teamId,
        annualSalaryM: b.annualSalaryM,
        years: b.years,
        role: b.role,
        isOfferSheet: listing.classification === 'RFA' && listing.previousTeamId !== b.teamId,
        submittedDate: state.currentDate,
      }));

    const { winner, scored } = selectWinningFreeAgentOffer(state, player, competingBids);
    if (!winner) continue;

    const chosenBid = competingBids.find((b) => b.teamId === winner.teamId)!;
    const team = state.nbaTeams[winner.teamId];
    if (!team) continue;

    // If RFA and winning bid is from an outside team, trigger RFA Offer Sheet matching workflow
    if (listing.classification === 'RFA' && listing.previousTeamId && listing.previousTeamId !== winner.teamId) {
      const sheetRes = submitRFAOfferSheetAction(state, {
        teamId: winner.teamId,
        playerId: player.id,
        annualSalaryM: winner.annualSalaryM,
        years: Math.max(2, winner.years),
        structure: 'Ascending',
        guaranteedPct: 100,
        option: 'None',
        promisedRole: winner.role,
        isOfferSheet: true,
      });
      if (sheetRes.ok) {
        summaries.push(sheetRes.message);
        signedCount++;
      }
      continue;
    }

    const beforeCount = getTeamRoster(state, team.id).length;
    const source: ContractSourceType =
      winner.mechanism === 'Bird Rights'
        ? 'Bird Rights Re-Sign'
        : winner.mechanism === 'Non-Taxpayer MLE'
          ? 'Non-Taxpayer MLE'
          : winner.mechanism === 'Taxpayer MLE'
            ? 'Taxpayer MLE'
            : winner.mechanism === 'Room Exception'
              ? 'Room Exception'
              : winner.mechanism === 'Bi-Annual Exception'
                ? 'Bi-Annual Exception'
                : winner.mechanism === 'Veteran Minimum'
                  ? 'Veteran Minimum'
                  : 'Cap Space Signing';

    applySignedContractToPlayer(
      state,
      player,
      {
        teamId: winner.teamId,
        playerId: player.id,
        annualSalaryM: winner.annualSalaryM,
        years: winner.years,
        structure: winner.years >= 3 && player.overall >= 80 ? 'Ascending' : 'Flat',
        guaranteedPct: player.overall >= 74 ? 100 : 75,
        option: player.overall >= 83 && winner.years >= 3 ? 'Player Option' : 'None',
        promisedRole: winner.role,
        exceptionUsed: winner.mechanism as StructuredContractOffer['exceptionUsed'],
      },
      source,
      false
    );

    const totalVal = roundMoney(winner.annualSalaryM * winner.years);
    const summaryText = `${team.city} ${team.name} signed ${player.firstName} ${player.lastName} (${player.overall} OVR) — ${winner.years} yrs / $${totalVal.toFixed(1)}M via ${winner.mechanism}`;
    summaries.push(summaryText);

    appendLeagueTransaction(state, {
      category: 'Free Agent Signing',
      involvedTeamIds: [team.id],
      involvedPlayerIds: [player.id],
      involvedPickIds: [],
      financialImpactSummary: `${winner.years} yrs / $${totalVal.toFixed(1)}M via ${winner.mechanism}`,
      rosterBeforeAfterSummary: `${team.abbr} roster ${beforeCount} → ${getTeamRoster(state, team.id).length}`,
      description: summaryText,
      aiReasoning: `${chosenBid.rationale} | Player decision: ${scored[0]?.breakdown ?? ''}`,
      decisionScore: chosenBid.interestScore,
      involvedUser: false,
    });

    state.transactions.unshift({
      id: `tx_fa_${state.currentDay}_${state.transactions.length + 1}`,
      date: state.currentDate,
      seasonLabel: state.seasonLabel,
      teamAId: FREE_AGENT_TEAM_ID,
      teamBId: team.id,
      teamASentPlayerIds: [player.id],
      teamBSentPlayerIds: [],
      summary: summaryText,
      involvedUser: false,
    });

    recordAIDecision(state, {
      teamId: team.id,
      actionType: 'Signing',
      decisionScore: chosenBid.interestScore,
      threshold: 58,
      executed: true,
      explanation: `Signed ${player.firstName} ${player.lastName} ($${winner.annualSalaryM.toFixed(1)}M × ${winner.years}y): ${chosenBid.rationale}`,
    });

    signedCount++;
  }

  refreshFreeAgentMarket(state);
  return { signedCount, summaries };
}

/**
 * Generates a structured Offseason Summary Report capturing major signings, trades,
 * top draft picks, releases/buyouts, extensions, strategy pivots, and biggest risers.
 */
export function generateOffseasonSummaryReport(state: FranchiseState): OffseasonSummaryReport {
  const ops = ensureBaseLeagueOperationsState(state);
  const seasonTxs = ops.transactionLog.filter((t) => t.seasonYear === state.seasonYear);

  const majorSignings = seasonTxs
    .filter((t) => t.category === 'Free Agent Signing' || t.category === 'RFA Matched')
    .slice(0, 8)
    .map((t) => `${t.description} (${t.financialImpactSummary})`);

  const majorTrades = seasonTxs
    .filter((t) => t.category === 'Trade')
    .slice(0, 8)
    .map((t) => t.description);

  const topDraftPicks = state.draftResults
    .slice(0, 10)
    .map((r) => {
      const abbr = state.nbaTeams[r.teamId]?.abbr ?? r.teamId;
      return `#${r.pick} ${abbr}: ${r.prospectName} (${r.position}, ${r.overall} OVR, Grade ${r.grade})`;
    });

  const notableReleasesAndBuyouts = seasonTxs
    .filter((t) => t.category === 'Release' || t.category === 'Buyout' || t.category === 'Waiver Claim')
    .slice(0, 6)
    .map((t) => t.description);

  const majorExtensions = seasonTxs
    .filter((t) => t.category === 'Extension')
    .slice(0, 6)
    .map((t) => `${t.description} (${t.financialImpactSummary})`);

  const strategyPivots = seasonTxs
    .filter((t) => t.category === 'Strategy Pivot')
    .slice(0, 8)
    .map((t) => t.description);

  // Compute biggest improvers & departures by counting net OVR added via transactions
  const teamAdded: Record<string, { adds: number; losses: number }> = {};
  for (const tid of Object.keys(state.nbaTeams)) {
    teamAdded[tid] = { adds: 0, losses: 0 };
  }
  for (const tx of seasonTxs) {
    if (tx.category === 'Free Agent Signing' && tx.involvedTeamIds[0] && tx.involvedPlayerIds[0]) {
      const p = state.players[tx.involvedPlayerIds[0]];
      if (p && teamAdded[tx.involvedTeamIds[0]]) {
        teamAdded[tx.involvedTeamIds[0]].adds += Math.max(1, p.overall - 70);
      }
    }
    if ((tx.category === 'Release' || tx.category === 'Buyout' || tx.category === 'Option Declined') && tx.involvedTeamIds[0] && tx.involvedPlayerIds[0]) {
      const p = state.players[tx.involvedPlayerIds[0]];
      if (p && teamAdded[tx.involvedTeamIds[0]]) {
        teamAdded[tx.involvedTeamIds[0]].losses += Math.max(1, p.overall - 70);
      }
    }
  }

  const rankedTeams = Object.entries(teamAdded)
    .map(([teamId, stats]) => ({
      teamId,
      teamName: state.nbaTeams[teamId] ? `${state.nbaTeams[teamId].city} ${state.nbaTeams[teamId].name}` : teamId,
      net: stats.adds - stats.losses,
      adds: stats.adds,
      losses: stats.losses,
    }))
    .sort((a, b) => b.net - a.net);

  const biggestImprovers = rankedTeams.slice(0, 4).map((t) => ({
    teamId: t.teamId,
    teamName: t.teamName,
    deltaNote: `Added +${t.adds} impact value in signings & acquisitions`,
  }));

  const biggestDepartures = [...rankedTeams]
    .sort((a, b) => b.losses - a.losses)
    .filter((t) => t.losses > 0)
    .slice(0, 4)
    .map((t) => ({
      teamId: t.teamId,
      teamName: t.teamName,
      deltaNote: `Cleared ${t.losses} impact points in departures / option declines`,
    }));

  const majorFinancialShifts = Object.values(state.nbaTeams)
    .map((t) => ({ team: t, ledger: calculateTeamSalaryLedger(state, t.id) }))
    .sort((a, b) => b.ledger.estimatedTaxBillM - a.ledger.estimatedTaxBillM)
    .slice(0, 5)
    .map(({ team, ledger }) =>
      ledger.estimatedTaxBillM > 0
        ? `${team.abbr}: $${ledger.taxPayrollM.toFixed(1)}M payroll (${ledger.apronStatusLabel}, ~$${ledger.estimatedTaxBillM.toFixed(1)}M tax bill)`
        : `${team.abbr}: $${ledger.activePayrollM.toFixed(1)}M payroll ($${ledger.availableCapSpaceM.toFixed(1)}M open cap space)`
    );

  const report: OffseasonSummaryReport = {
    seasonYear: state.seasonYear,
    seasonLabel: state.seasonLabel,
    majorSignings,
    majorTrades,
    topDraftPicks,
    notableReleasesAndBuyouts,
    majorExtensions,
    biggestImprovers,
    biggestDepartures,
    majorFinancialShifts,
    strategyPivots,
  };

  ops.offseasonReports = [
    report,
    ...ops.offseasonReports.filter((r) => r.seasonYear !== state.seasonYear),
  ];
  return report;
}

/**
 * Advances the structured Offseason Calendar to the next phase, executing
 * deterministic AI upkeep (auto-resolving AI options, refreshing FA market,
 * running AI signing waves, or refreshing strategies).
 */
export function advanceOffseasonPhaseAction(state: FranchiseState): {
  ok: boolean;
  phase: OffseasonPhaseId;
  summary: string;
} {
  const ops = ensureBaseLeagueOperationsState(state);
  const current = ops.offseasonPhase ?? 'CONTRACT_OPTIONS';
  if (!ops.completedOffseasonPhases.includes(current)) {
    ops.completedOffseasonPhases.push(current);
  }

  const idx = OFFSEASON_PHASE_ORDER.indexOf(current);
  const next = OFFSEASON_PHASE_ORDER[Math.min(OFFSEASON_PHASE_ORDER.length - 1, idx + 1)];
  ops.offseasonPhase = next;

  let summary = `Entered offseason phase: ${OFFSEASON_PHASE_LABELS[next]}.`;

  if (next === 'FREE_AGENCY_OPENING' || next === 'FREE_AGENCY_NEGOTIATIONS') {
    refreshFreeAgentMarket(state);
    summary = `${OFFSEASON_PHASE_LABELS[next]}: Free agent classifications (UFA/RFA), cap holds, and league-wide team interest updated.`;
  } else if (next === 'FREE_AGENCY_SIGNINGS') {
    const wave = runIntelligentAIFreeAgencyWave(state, 16);
    summary = `${OFFSEASON_PHASE_LABELS[next]}: ${wave.signedCount} AI signings & RFA decisions completed across the league.`;
  } else if (next === 'ROSTER_FINALIZATION' || next === 'TRAINING_CAMP_PREP') {
    refreshLeagueStrategiesAndJobSecurity(state, true);
    generateOffseasonSummaryReport(state);
    summary = `${OFFSEASON_PHASE_LABELS[next]}: Team strategies refreshed and Offseason Summary Report generated.`;
  }

  return { ok: true, phase: next, summary };
}
