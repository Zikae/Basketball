import { Player, PlayerContract } from '../../types/basketball';
import { FranchiseState, PlayerOrgRole } from '../../types/franchise';
import {
  BirdRightsType,
  ContractNegotiationSession,
  ContractSourceType,
  MarketComparableContract,
  NegotiationOutcome,
  NegotiationReasonCode,
  PlayerMarketValuation,
  StructuredContractOffer,
} from '../../types/leagueOps';
import {
  appendLeagueTransaction,
  buildAnnualSalarySchedule,
  calculateTeamSalaryLedger,
  ensureBaseLeagueOperationsState,
  getMaxContractSalary,
  getMaxLegalOfferForPlayer,
  getTeamRoster,
  getVeteranMinimumSalary,
  invalidateTeamLedgerCache,
  recordExceptionUsage,
  roundMoney,
} from './financialEngine';
import { buildDepthChartForTeam } from '../franchise/franchiseInitializer';
import { FREE_AGENT_TEAM_ID, isFreeAgentPlayer } from '../franchise/franchiseHelpers';

/**
 * Part 12 — Structured Contract System, Market Valuation, Comparable Contracts,
 * Multi-Round Negotiations, Options, Extensions & Two-Way Conversions.
 */

export function getPlayerPPG(player: Player): number {
  const gp = Math.max(0, player.seasonStats.gamesPlayed);
  if (gp >= 5) return roundMoney(player.seasonStats.points / gp);
  const cgp = Math.max(0, player.careerStats.gamesPlayed);
  if (cgp >= 5) return roundMoney(player.careerStats.points / cgp);
  return roundMoney(Math.max(2, (player.overall - 66) * 0.95));
}

export function getPlayerAPG(player: Player): number {
  const gp = Math.max(0, player.seasonStats.gamesPlayed);
  if (gp >= 5) return roundMoney(player.seasonStats.assists / gp);
  const cgp = Math.max(0, player.careerStats.gamesPlayed);
  if (cgp >= 5) return roundMoney(player.careerStats.assists / cgp);
  return roundMoney(Math.max(0.8, (player.attributes.passVision - 55) * 0.16));
}

export function getPlayerRPG(player: Player): number {
  const gp = Math.max(0, player.seasonStats.gamesPlayed);
  if (gp >= 5) return roundMoney(player.seasonStats.rebounds / gp);
  const cgp = Math.max(0, player.careerStats.gamesPlayed);
  if (cgp >= 5) return roundMoney(player.careerStats.rebounds / cgp);
  return roundMoney(Math.max(1.5, (player.attributes.defensiveRebound - 50) * 0.22));
}

export function computePlayerPreferenceWeights(player: Player): PlayerMarketValuation['preferenceWeights'] {
  const pers = player.personalityProfile;
  const loyaltyTrait = pers?.loyalty ?? 55;
  const compDrive = pers?.competitiveDrive ?? 62;
  const ambition = pers?.ambition ?? 60;
  const roleAccept = pers?.roleAcceptance ?? 58;
  const workEthic = pers?.workEthic ?? 62;
  const patience = pers?.patience ?? 55;

  // Older stars care more about winning/rings; young players care about money, role & development
  const ageWinningBoost = player.age >= 31 ? 18 : player.age >= 28 ? 8 : -4;
  const ageDevBoost = player.age <= 23 ? 18 : player.age <= 25 ? 8 : -10;
  const moneyRaw = Math.max(15, 36 + (100 - loyaltyTrait) * 0.14 + (ambition - 50) * 0.12 - (player.age >= 33 ? 10 : 0));
  const winningRaw = Math.max(10, 22 + (compDrive - 50) * 0.34 + ageWinningBoost);
  const roleRaw = Math.max(10, 20 + (100 - roleAccept) * 0.24 + (ambition - 50) * 0.14);
  const loyaltyRaw = Math.max(6, 12 + (loyaltyTrait - 50) * 0.28 + (patience - 50) * 0.08);
  const devRaw = Math.max(5, 10 + (workEthic - 50) * 0.16 + ageDevBoost);

  const sum = moneyRaw + winningRaw + roleRaw + loyaltyRaw + devRaw;
  return {
    money: Math.round((moneyRaw / sum) * 100),
    winning: Math.round((winningRaw / sum) * 100),
    role: Math.round((roleRaw / sum) * 100),
    loyalty: Math.round((loyaltyRaw / sum) * 100),
    development: Math.max(1, 100 - Math.round((moneyRaw / sum) * 100) - Math.round((winningRaw / sum) * 100) - Math.round((roleRaw / sum) * 100) - Math.round((loyaltyRaw / sum) * 100)),
  };
}

export function findComparableContracts(
  state: FranchiseState,
  target: Player,
  limit = 5
): MarketComparableContract[] {
  const targetPpg = getPlayerPPG(target);
  const scored: MarketComparableContract[] = [];

  for (const p of Object.values(state.players)) {
    if (p.id === target.id || p.league !== 'NBA' || isFreeAgentPlayer(p) || !p.contract) continue;
    if (p.contract.type === 'Two-Way') continue;

    const ovrDiff = Math.abs(p.overall - target.overall);
    if (ovrDiff > 7) continue;
    const ageDiff = Math.abs(p.age - target.age);
    const samePos = p.position === target.position;
    const adjacentPos =
      (target.position === 'PG' && p.position === 'SG') ||
      (target.position === 'SG' && (p.position === 'PG' || p.position === 'SF')) ||
      (target.position === 'SF' && (p.position === 'SG' || p.position === 'PF')) ||
      (target.position === 'PF' && (p.position === 'SF' || p.position === 'C')) ||
      (target.position === 'C' && p.position === 'PF');

    const ppg = getPlayerPPG(p);
    const ppgDiff = Math.abs(ppg - targetPpg);

    const similarity = Math.max(
      10,
      Math.min(
        99,
        Math.round(
          98 -
            ovrDiff * 6.5 -
            ageDiff * 2.2 -
            ppgDiff * 1.1 -
            (samePos ? 0 : adjacentPos ? 6 : 16)
        )
      )
    );

    if (similarity < 45) continue;
    const team = state.nbaTeams[p.teamId];
    const totalVal = roundMoney(
      (p.contract.annualSalariesM ?? []).reduce((s, y) => s + y.salaryM, 0) ||
        p.contract.annualSalaryM * p.contract.totalYears
    );

    scored.push({
      playerId: p.id,
      playerName: `${p.firstName} ${p.lastName}`,
      position: p.position,
      age: p.age,
      overall: p.overall,
      teamAbbr: team?.abbr ?? 'NBA',
      annualSalaryM: roundMoney(p.contract.annualSalaryM),
      totalYears: p.contract.totalYears,
      totalValueM: totalVal,
      ppg,
      similarityScore: similarity,
    });
  }

  return scored.sort((a, b) => b.similarityScore - a.similarityScore).slice(0, limit);
}

/**
 * Multi-factor market valuation grounded in OVR, age, potential, stats, efficiency,
 * badges/accolades, durability, cap scale, personality preferences, and real comparables.
 */
export function evaluatePlayerMarketValue(state: FranchiseState, player: Player): PlayerMarketValuation {
  const ops = ensureBaseLeagueOperationsState(state);
  const cfg = ops.financialConfig;
  const capScale = cfg.salaryCapM / 154.6;
  const vetMin = getVeteranMinimumSalary(player.nbaExperience, cfg);
  const isSupermax = player.overall >= 91 && player.nbaExperience >= 7;
  const playerMax = getMaxContractSalary(player, cfg, isSupermax);

  // Base OVR valuation curve anchored to realistic NBA tiers
  let baseM: number;
  if (player.overall >= 93) baseM = 52 + (player.overall - 93) * 3.0;
  else if (player.overall >= 88) baseM = 39 + (player.overall - 88) * 2.6;
  else if (player.overall >= 84) baseM = 28 + (player.overall - 84) * 2.75;
  else if (player.overall >= 80) baseM = 18.5 + (player.overall - 80) * 2.35;
  else if (player.overall >= 76) baseM = 10.2 + (player.overall - 76) * 2.05;
  else if (player.overall >= 73) baseM = 5.2 + (player.overall - 73) * 1.65;
  else if (player.overall >= 70) baseM = 2.6 + (player.overall - 70) * 0.85;
  else baseM = vetMin;

  // Age & upside modifier
  const upsideGap = Math.max(0, player.potential - player.overall);
  let ageMod = 1.0;
  if (player.age <= 24) ageMod += Math.min(0.16, 0.05 + upsideGap * 0.012);
  else if (player.age >= 35) ageMod -= 0.34;
  else if (player.age >= 33) ageMod -= 0.22;
  else if (player.age >= 31) ageMod -= 0.1;

  // Production & efficiency modifier (when real games have been played)
  const ppg = getPlayerPPG(player);
  const apg = getPlayerAPG(player);
  const rpg = getPlayerRPG(player);
  let prodMod = 1.0;
  if (player.seasonStats.gamesPlayed >= 10) {
    const fgPct = player.seasonStats.fga > 0 ? player.seasonStats.fgm / player.seasonStats.fga : 0.46;
    const prodIndex = ppg + apg * 1.35 + rpg * 0.7;
    if (prodIndex >= 36 && fgPct >= 0.46) prodMod += 0.1;
    else if (prodIndex >= 26) prodMod += 0.04;
    else if (prodIndex < 10 && player.overall < 78) prodMod -= 0.08;
  }

  // Position & two-way wing / rim protector scarcity
  let scarcityMod = 1.0;
  if ((player.position === 'SF' || player.position === 'PF') && player.attributes.threePointShot >= 78 && player.attributes.perimeterDefense >= 78) {
    scarcityMod += 0.07; // 3-and-D wing market premium
  } else if (player.position === 'C' && player.attributes.interiorDefense >= 82 && player.attributes.threePointShot >= 74) {
    scarcityMod += 0.06; // stretch rim protector premium
  }

  // Durability & badge/accolade factor
  const durMod = player.attributes.durability >= 86 ? 1.04 : player.attributes.durability < 68 ? 0.9 : 1.0;
  const badgeBonus = Math.min(0.08, (player.badges?.length ?? 0) * 0.008);

  const rawExpected = baseM * ageMod * prodMod * scarcityMod * durMod * (1 + badgeBonus) * capScale;
  const expectedAnnualSalaryM = roundMoney(Math.max(vetMin, Math.min(playerMax, rawExpected)));
  const minAcceptableSalaryM = roundMoney(Math.max(vetMin, expectedAnnualSalaryM * 0.82));

  // Preferred term length based on age & OVR
  const preferredYears =
    player.age >= 35
      ? 1
      : player.age >= 32
        ? 2
        : player.overall >= 85
          ? 4
          : player.overall >= 77
            ? 3
            : 2;
  const minAcceptableYears = Math.max(1, preferredYears - 1);
  const maxAcceptableYears = Math.min(5, preferredYears + 1);

  const tierLabel: PlayerMarketValuation['tierLabel'] =
    expectedAnnualSalaryM >= cfg.salaryCapM * 0.30
      ? 'Supermax / Franchise'
      : expectedAnnualSalaryM >= cfg.salaryCapM * 0.23
        ? 'All-Star Max'
        : expectedAnnualSalaryM >= cfg.salaryCapM * 0.16
          ? 'High-End Starter'
          : expectedAnnualSalaryM >= cfg.salaryCapM * 0.10
            ? 'Quality Starter'
            : expectedAnnualSalaryM >= cfg.exceptions.taxpayerMleM
              ? 'Key Rotation / MLE'
              : expectedAnnualSalaryM > vetMin * 1.15
                ? 'Role / Bench'
                : 'Minimum / Two-Way';

  const currentSalary = player.contract?.annualSalaryM ?? expectedAnnualSalaryM;
  const surplusValueM = roundMoney(expectedAnnualSalaryM - currentSalary);

  let efficiencyGrade: PlayerMarketValuation['efficiencyGrade'] = 'B';
  let efficiencyTag: PlayerMarketValuation['efficiencyTag'] = 'Fair Market';
  if (player.contract?.type === 'Rookie Scale' && surplusValueM >= 6) {
    efficiencyGrade = 'A+';
    efficiencyTag = 'Valuable Rookie Deal';
  } else if (surplusValueM >= 10) {
    efficiencyGrade = 'A+';
    efficiencyTag = 'Elite Bargain';
  } else if (surplusValueM >= 5) {
    efficiencyGrade = 'A';
    efficiencyTag = 'Surplus Value';
  } else if (surplusValueM >= 2) {
    efficiencyGrade = 'B+';
    efficiencyTag = 'Surplus Value';
  } else if (surplusValueM >= -3) {
    efficiencyGrade = 'B';
    efficiencyTag = 'Fair Market';
  } else if (surplusValueM >= -7) {
    efficiencyGrade = 'C';
    efficiencyTag = 'Slight Overpay';
  } else if (surplusValueM >= -13) {
    efficiencyGrade = 'D';
    efficiencyTag = 'Heavy Commitment';
  } else {
    efficiencyGrade = 'F';
    efficiencyTag = 'Heavy Commitment';
  }

  const demandScore = Math.max(
    18,
    Math.min(
      99,
      Math.round(
        player.overall * 0.65 +
          Math.max(0, 32 - player.age) * 1.6 +
          upsideGap * 0.9 +
          (scarcityMod > 1 ? 6 : 0) -
          (player.attributes.durability < 70 ? 8 : 0)
      )
    )
  );

  const factors: string[] = [
    `${player.overall} OVR / ${player.potential} POT at age ${player.age} (${ppg.toFixed(1)} PPG, ${rpg.toFixed(1)} RPG, ${apg.toFixed(1)} APG)`,
    `Estimated market tier: ${tierLabel} ($${expectedAnnualSalaryM.toFixed(1)}M AAV)`,
    scarcityMod > 1.01
      ? 'Two-way archetype scarcity boosts league-wide contract demand'
      : player.age >= 32
        ? 'Age curve compresses preferred term length and long-term guarantees'
        : `Durability rating ${player.attributes.durability} (${player.attributes.durability >= 84 ? 'durable asset' : player.attributes.durability < 70 ? 'injury-risk discount' : 'standard risk'})`,
  ];

  return {
    playerId: player.id,
    expectedAnnualSalaryM,
    minAcceptableSalaryM,
    preferredYears,
    minAcceptableYears,
    maxAcceptableYears,
    tierLabel,
    demandScore,
    surplusValueM,
    efficiencyGrade,
    efficiencyTag,
    preferenceWeights: computePlayerPreferenceWeights(player),
    factors,
    comparables: findComparableContracts(state, player, 5),
  };
}

export function getSuggestedRoleForPlayer(player: Player): PlayerOrgRole {
  if (player.overall >= 88) return 'Franchise Player';
  if (player.overall >= 83) return 'Star';
  if (player.overall >= 78) return 'Starter';
  if (player.overall >= 75) return 'Sixth Man';
  if (player.overall >= 72) return 'Key Rotation';
  if (player.age <= 22) return 'Developmental Prospect';
  return 'Bench';
}

function roleRank(role: PlayerOrgRole): number {
  switch (role) {
    case 'Franchise Player':
      return 7;
    case 'Star':
      return 6;
    case 'Starter':
      return 5;
    case 'Sixth Man':
      return 4;
    case 'Key Rotation':
    case 'Rotation':
      return 3;
    case 'Developmental Prospect':
      return 2;
    default:
      return 1;
  }
}

export function getTeamCompetitivenessScore(state: FranchiseState, teamId: string): number {
  const team = state.nbaTeams[teamId];
  if (!team) return 50;
  const roster = getTeamRoster(state, teamId).sort((a, b) => b.overall - a.overall);
  const top6Avg = roster.slice(0, 6).reduce((s, p) => s + p.overall, 0) / Math.max(1, Math.min(6, roster.length));
  const gp = team.record.wins + team.record.losses;
  const winScore = gp >= 10 ? (team.record.wins / gp) * 100 : (top6Avg - 65) * 3.1;
  const rosterScore = (top6Avg - 68) * 4.2;
  return Math.max(15, Math.min(99, Math.round(winScore * 0.45 + rosterScore * 0.55)));
}

/**
 * Evaluates a structured contract offer from `offer.teamId` to `player`, validating
 * cap legality and scoring money, term, guarantees, role, contention, loyalty,
 * development fit, and contract clauses.
 */
export function evaluateContractOffer(
  state: FranchiseState,
  player: Player,
  offer: StructuredContractOffer,
  kind: ContractNegotiationSession['kind']
): {
  outcome: NegotiationOutcome;
  reasonCode: NegotiationReasonCode;
  responseText: string;
  score: number;
  mechanismUsed: string;
  counterTerms?: ContractNegotiationSession['counterTerms'];
} {
  const ops = ensureBaseLeagueOperationsState(state);
  const cfg = ops.financialConfig;
  const team = state.nbaTeams[offer.teamId];
  if (!team) {
    return {
      outcome: 'Rejected',
      reasonCode: 'NOT_ELIGIBLE',
      responseText: 'Target team does not exist in league database.',
      score: 0,
      mechanismUsed: 'None',
    };
  }

  const ledger = calculateTeamSalaryLedger(state, offer.teamId);
  const isAlreadyOnTeam = player.teamId === offer.teamId;

  if (!isAlreadyOnTeam && ledger.activeRosterCount >= cfg.maxRosterSize && state.settings.strictRosterRules) {
    return {
      outcome: 'Rejected',
      reasonCode: 'CAP_ILLEGAL',
      responseText: `${team.abbr} already has ${ledger.activeRosterCount}/${cfg.maxRosterSize} standard roster spots filled. Waive or trade a player first.`,
      score: 0,
      mechanismUsed: 'None',
    };
  }

  // Extension eligibility guard
  if (kind === 'Extension') {
    if (!isAlreadyOnTeam) {
      return {
        outcome: 'Rejected',
        reasonCode: 'NOT_ELIGIBLE',
        responseText: 'Extensions can only be negotiated with players currently on your roster.',
        score: 0,
        mechanismUsed: 'None',
      };
    }
    if ((player.contract?.yearsRemaining ?? 0) > 2) {
      return {
        outcome: 'Rejected',
        reasonCode: 'NOT_ELIGIBLE',
        responseText: `${player.firstName} ${player.lastName} has ${player.contract?.yearsRemaining} years remaining and is not yet eligible for a veteran/rookie extension (eligible with 2 or fewer years left).`,
        score: 0,
        mechanismUsed: 'None',
      };
    }
  }

  const legal = getMaxLegalOfferForPlayer(state, offer.teamId, player);
  const vetMin = getVeteranMinimumSalary(player.nbaExperience, cfg);

  if (offer.annualSalaryM < vetMin - 0.05) {
    return {
      outcome: 'Rejected',
      reasonCode: 'CAP_ILLEGAL',
      responseText: `Offer of $${offer.annualSalaryM.toFixed(1)}M is below the $${vetMin.toFixed(1)}M veteran minimum for ${player.nbaExperience} years of experience.`,
      score: 0,
      mechanismUsed: legal.bestMechanism,
    };
  }

  if (kind !== 'Extension' && state.settings.strictSalaryCap && offer.annualSalaryM > legal.maxSalaryM + 0.05) {
    return {
      outcome: 'Rejected',
      reasonCode: 'CAP_ILLEGAL',
      responseText: `Cap legality check failed: ${team.abbr} can offer at most $${legal.maxSalaryM.toFixed(1)}M via ${legal.bestMechanism} (offered $${offer.annualSalaryM.toFixed(1)}M).`,
      score: 0,
      mechanismUsed: legal.bestMechanism,
    };
  }

  if (offer.years < cfg.minContractYears || offer.years > legal.maxYears) {
    return {
      outcome: 'Rejected',
      reasonCode: 'CAP_ILLEGAL',
      responseText: `Contract length of ${offer.years} yrs exceeds legal maximum of ${legal.maxYears} yrs via ${legal.bestMechanism}.`,
      score: 0,
      mechanismUsed: legal.bestMechanism,
    };
  }

  const valuation = evaluatePlayerMarketValue(state, player);
  const weights = valuation.preferenceWeights;

  // 1. Money score (0..100)
  const salaryRatio = offer.annualSalaryM / Math.max(0.8, valuation.expectedAnnualSalaryM);
  const moneyScore = Math.max(0, Math.min(115, salaryRatio * 84 + (salaryRatio >= 1 ? (salaryRatio - 1) * 45 : -Math.pow(1 - salaryRatio, 1.4) * 95)));

  // 2. Term & Structure score
  const yearDiff = offer.years - valuation.preferredYears;
  let termPenalty = 0;
  if (yearDiff < -1) termPenalty = 16;
  else if (yearDiff === -1) termPenalty = 6;
  else if (yearDiff > 1 && player.age <= 26) termPenalty = 8; // young rising player wary of getting locked too long below max
  const structureBonus = offer.structure === 'Ascending' ? 2 : offer.structure === 'Frontloaded' ? 1 : 0;

  // 3. Guarantees & Clauses
  const expectedGuarantee = player.overall >= 76 ? 95 : player.overall >= 72 ? 80 : 60;
  const guaranteeDelta = offer.guaranteedPct - expectedGuarantee;
  const guaranteePenalty = guaranteeDelta < -10 ? Math.min(28, Math.abs(guaranteeDelta) * 0.7) : 0;
  const optionBonus =
    offer.option === 'Player Option' ? 6 : offer.option === 'Team Option' ? -5 : 0;
  const clauseBonus = (offer.noTradeClause ? 5 : 0) + (offer.tradeKickerPct ? Math.min(4, offer.tradeKickerPct * 0.25) : 0);

  // 4. Role Fit
  const expectedRole = getSuggestedRoleForPlayer(player);
  const roleDiff = roleRank(offer.promisedRole) - roleRank(expectedRole);
  const roleScore = Math.max(15, Math.min(100, 74 + roleDiff * 14));

  // 5. Team Contention & Culture / Development
  const contentionScore = getTeamCompetitivenessScore(state, offer.teamId);
  const isIncumbent =
    player.teamId === offer.teamId ||
    ops.freeAgentMarket[player.id]?.previousTeamId === offer.teamId ||
    ops.freeAgentMarket[player.id]?.birdRightsTeamId === offer.teamId;
  const loyaltyScore = isIncumbent ? 88 : 48;
  const fo = ops.frontOffices[offer.teamId];
  const devScore = fo ? Math.round(fo.youthDevelopmentFocus * 0.7 + (state.finances[offer.teamId]?.facilities?.[0]?.level ?? 3) * 6) : 65;

  // Weighted composite decision score
  const weightedBase =
    (moneyScore * weights.money +
      contentionScore * weights.winning +
      roleScore * weights.role +
      loyaltyScore * weights.loyalty +
      devScore * weights.development) /
    100;

  const finalScore = Math.round(weightedBase + structureBonus + optionBonus + clauseBonus - termPenalty - guaranteePenalty);

  // Determine clear reason & outcome
  if (finalScore >= 76 && salaryRatio >= 0.86 && guaranteeDelta >= -20) {
    return {
      outcome: 'Accepted',
      reasonCode: 'ACCEPTED',
      responseText: `${player.firstName} ${player.lastName} and representation accepted ${team.abbr}'s ${offer.years}-yr / $${roundMoney(offer.annualSalaryM * offer.years).toFixed(1)}M (${offer.structure}) deal as a ${offer.promisedRole}.`,
      score: finalScore,
      mechanismUsed: legal.bestMechanism,
    };
  }

  // Pick dominant objection for clear, concrete negotiation feedback
  let reasonCode: NegotiationReasonCode = 'NEEDS_MORE_MONEY';
  let objection = `Representation views $${valuation.expectedAnnualSalaryM.toFixed(1)}M/yr as fair market value based on comparable league contracts.`;

  if (guaranteePenalty >= 14) {
    reasonCode = 'LOW_GUARANTEED_MONEY';
    objection = `The camp is seeking at least ${expectedGuarantee}% guaranteed money before committing.`;
  } else if (roleDiff <= -2) {
    reasonCode = 'NEEDS_CLEARER_ROLE';
    objection = `${player.lastName} expects a ${expectedRole} role rather than ${offer.promisedRole}.`;
  } else if (weights.winning >= 28 && contentionScore < 52 && salaryRatio < 1.12) {
    reasonCode = 'PREFERS_CONTENDER';
    objection = `${player.lastName} prioritizes competing for a playoff/title run and needs either a stronger roster outlook or a significant premium.`;
  } else if (yearDiff <= -2) {
    reasonCode = 'WANTS_LONGER_TERM';
    objection = `Representation is pushing for ${valuation.preferredYears} years of long-term security.`;
  } else if (yearDiff >= 2 && player.age <= 25) {
    reasonCode = 'WANTS_SHORTER_TERM';
    objection = `At age ${player.age}, ${player.lastName} prefers a shorter ${valuation.preferredYears}-year deal to hit the open market in his prime.`;
  }

  if (finalScore >= 56 && salaryRatio >= 0.68) {
    const askSalary = roundMoney(
      Math.min(
        legal.maxSalaryM > 0 ? Math.max(legal.maxSalaryM, valuation.expectedAnnualSalaryM) : valuation.expectedAnnualSalaryM,
        Math.max(offer.annualSalaryM * 1.07, (offer.annualSalaryM + valuation.expectedAnnualSalaryM) / 2)
      )
    );
    const askYears = Math.max(1, Math.min(legal.maxYears, valuation.preferredYears));
    const askOption: 'None' | 'Player Option' | 'Team Option' =
      player.overall >= 82 && askYears >= 3 ? 'Player Option' : 'None';

    return {
      outcome: 'Counteroffer',
      reasonCode,
      responseText: `${objection} Countering at $${askSalary.toFixed(1)}M/yr for ${askYears} yr${askYears > 1 ? 's' : ''} (${Math.max(expectedGuarantee, offer.guaranteedPct)}% guaranteed${askOption !== 'None' ? `, ${askOption}` : ''}).`,
      score: finalScore,
      mechanismUsed: legal.bestMechanism,
      counterTerms: {
        annualSalaryM: askSalary,
        years: askYears,
        guaranteedPct: Math.max(expectedGuarantee, offer.guaranteedPct),
        option: askOption,
      },
    };
  }

  return {
    outcome: 'Rejected',
    reasonCode,
    responseText: `Offer rejected. ${objection}`,
    score: finalScore,
    mechanismUsed: legal.bestMechanism,
  };
}

export function applySignedContractToPlayer(
  state: FranchiseState,
  player: Player,
  offer: StructuredContractOffer,
  source: ContractSourceType,
  isExtension: boolean
): void {
  const ops = ensureBaseLeagueOperationsState(state);
  const team = state.nbaTeams[offer.teamId];
  if (!team) return;

  const schedule = buildAnnualSalarySchedule({
    year1SalaryM: offer.annualSalaryM,
    years: offer.years,
    startSeasonYear: isExtension ? state.seasonYear + (player.contract?.yearsRemaining ?? 1) : state.seasonYear,
    structure: offer.structure,
    guaranteedPct: offer.guaranteedPct,
    option: offer.option,
  });

  const existingSchedule = isExtension ? player.contract?.annualSalariesM ?? [] : [];
  const combinedSchedule = isExtension
    ? [...existingSchedule.filter((y) => y.seasonYear >= state.seasonYear), ...schedule]
    : schedule;

  const totalYears = combinedSchedule.length;
  const guaranteedM = roundMoney(combinedSchedule.reduce((s, y) => s + y.guaranteedM, 0));
  const nonGuaranteedM = roundMoney(combinedSchedule.reduce((s, y) => s + y.nonGuaranteedM, 0));
  const totalValueM = roundMoney(combinedSchedule.reduce((s, y) => s + y.salaryM, 0));
  const vetMin = getVeteranMinimumSalary(player.nbaExperience, ops.financialConfig);
  const playerMax = getMaxContractSalary(player, ops.financialConfig, player.overall >= 90);

  const contractType: PlayerContract['type'] =
    offer.annualSalaryM >= playerMax * 0.92
      ? 'Max'
      : offer.annualSalaryM <= vetMin * 1.08
        ? 'Minimum'
        : 'Standard';

  const prevBird: BirdRightsType =
    isExtension || ops.freeAgentMarket[player.id]?.birdRightsTeamId === offer.teamId
      ? 'Full Bird'
      : offer.years >= 3
        ? 'Full Bird'
        : offer.years === 2
          ? 'Early Bird'
          : 'Non-Bird';

  const newContractId = `ctr_${player.id}_${state.seasonYear}_${ops.transactionLog.length + 1}`;
  player.contract = {
    id: newContractId,
    teamId: offer.teamId,
    annualSalaryM: combinedSchedule[0]?.salaryM ?? offer.annualSalaryM,
    yearsRemaining: totalYears,
    totalYears,
    type: contractType,
    option: offer.option,
    isEstimated: false,
    startSeasonYear: combinedSchedule[0]?.seasonYear ?? state.seasonYear,
    expirationSeasonYear: combinedSchedule[combinedSchedule.length - 1]?.seasonYear ?? state.seasonYear + totalYears - 1,
    structure: offer.structure,
    annualSalariesM: combinedSchedule,
    guaranteedM,
    nonGuaranteedM,
    signingBonusM: 0,
    incentivesM: 0,
    hasEarlyTerminationOption: false,
    tradeKickerPct: offer.tradeKickerPct ?? 0,
    noTradeClause: Boolean(offer.noTradeClause),
    birdRights: prevBird,
    status: 'Active',
    contractSource: source,
    originalSigningTeamId: offer.teamId,
    extensionEligible: false,
    signedOnDay: state.currentDay,
  };

  player.teamId = offer.teamId;
  player.league = 'NBA';
  player.rosterStatus = 'Active';
  player.professionalContractStatus = 'NBA_STANDARD';
  state.freeAgentIds = state.freeAgentIds.filter((id) => id !== player.id);

  // Update contract history (mark previous active contract as Extended/Completed)
  const history = ops.playerContractHistory[player.id] ?? [];
  for (const h of history) {
    if (h.outcome === 'Active') {
      h.outcome = isExtension ? 'Extended' : 'Completed';
    }
  }
  history.push({
    contractId: newContractId,
    teamId: offer.teamId,
    teamName: `${team.city} ${team.name}`,
    startSeasonYear: player.contract.startSeasonYear ?? state.seasonYear,
    endSeasonYear: player.contract.expirationSeasonYear ?? state.seasonYear + totalYears - 1,
    totalValueM,
    annualSalaryM: offer.annualSalaryM,
    type: contractType,
    source,
    outcome: 'Active',
  });
  ops.playerContractHistory[player.id] = history;

  // Mark free agent listing as signed if present
  if (ops.freeAgentMarket[player.id]) {
    ops.freeAgentMarket[player.id].negotiationStatus = 'Signed';
  }

  // Record exception usage if signing FA
  if (!isExtension && offer.exceptionUsed) {
    recordExceptionUsage(state, offer.teamId, offer.exceptionUsed, offer.annualSalaryM);
  }

  // Sync depth chart and role promise
  state.depthCharts[offer.teamId] = buildDepthChartForTeam(getTeamRoster(state, offer.teamId));
  if (state.depthCharts[offer.teamId]) {
    state.depthCharts[offer.teamId].roles[player.id] = offer.promisedRole;
  }

  invalidateTeamLedgerCache(state, offer.teamId);
  calculateTeamSalaryLedger(state, offer.teamId);
}

/**
 * Starts or advances a multi-round contract negotiation (Extension or Free Agency).
 */
export function submitStructuredNegotiationOfferAction(
  state: FranchiseState,
  offer: StructuredContractOffer,
  kind: ContractNegotiationSession['kind'] = 'FreeAgency'
): {
  ok: boolean;
  outcome: NegotiationOutcome;
  session?: ContractNegotiationSession;
  message: string;
} {
  const ops = ensureBaseLeagueOperationsState(state);
  const player = state.players[offer.playerId];
  const team = state.nbaTeams[offer.teamId];
  if (!player || !team) {
    return { ok: false, outcome: 'Rejected', message: 'Invalid player or team.' };
  }

  const sessionKey = `${kind}_${offer.teamId}_${offer.playerId}`;
  const existing = ops.negotiationSessions[sessionKey];
  if (existing && (existing.status === 'Rejected' || existing.status === 'Accepted')) {
    return {
      ok: existing.status === 'Accepted',
      outcome: existing.status === 'Accepted' ? 'Accepted' : 'Rejected',
      session: existing,
      message: existing.lastResponseText,
    };
  }

  const valuation = evaluatePlayerMarketValue(state, player);
  const round = (existing?.round ?? 0) + 1;
  const maxRounds = 4;

  const evalRes = evaluateContractOffer(state, player, offer, kind);
  let finalOutcome = evalRes.outcome;
  let finalText = evalRes.responseText;
  if (finalOutcome === 'Counteroffer' && round >= maxRounds) {
    finalOutcome = 'Rejected';
    finalText = `Negotiations broke down after ${maxRounds} rounds. ${player.firstName} ${player.lastName}'s camp is stepping away from the table.`;
  }

  const session: ContractNegotiationSession = {
    id: existing?.id ?? sessionKey,
    playerId: player.id,
    teamId: team.id,
    kind,
    round,
    maxRounds,
    status: finalOutcome === 'Accepted' ? 'Accepted' : finalOutcome === 'Rejected' ? 'Rejected' : 'Active',
    playerAsk: {
      annualSalaryM: evalRes.counterTerms?.annualSalaryM ?? valuation.expectedAnnualSalaryM,
      years: evalRes.counterTerms?.years ?? valuation.preferredYears,
      minGuaranteedPct: evalRes.counterTerms?.guaranteedPct ?? (player.overall >= 76 ? 95 : 75),
      preferredOption: evalRes.counterTerms?.option ?? (player.overall >= 82 ? 'Player Option' : 'None'),
      preferredRole: getSuggestedRoleForPlayer(player),
    },
    lastOffer: offer,
    lastResponseCode: evalRes.reasonCode,
    lastResponseText: finalText,
    counterTerms: finalOutcome === 'Counteroffer' ? evalRes.counterTerms : undefined,
    createdDate: existing?.createdDate ?? state.currentDate,
    updatedDate: state.currentDate,
  };
  ops.negotiationSessions[sessionKey] = session;

  if (finalOutcome === 'Accepted') {
    const isExt = kind === 'Extension';
    const source: ContractSourceType = isExt
      ? 'Extension'
      : evalRes.mechanismUsed === 'Bird Rights'
        ? 'Bird Rights Re-Sign'
        : evalRes.mechanismUsed === 'Non-Taxpayer MLE'
          ? 'Non-Taxpayer MLE'
          : evalRes.mechanismUsed === 'Taxpayer MLE'
            ? 'Taxpayer MLE'
            : evalRes.mechanismUsed === 'Room Exception'
              ? 'Room Exception'
              : evalRes.mechanismUsed === 'Bi-Annual Exception'
                ? 'Bi-Annual Exception'
                : evalRes.mechanismUsed === 'Veteran Minimum'
                  ? 'Veteran Minimum'
                  : 'Cap Space Signing';

    const beforeCount = getTeamRoster(state, team.id).length;
    applySignedContractToPlayer(
      state,
      player,
      { ...offer, exceptionUsed: evalRes.mechanismUsed as StructuredContractOffer['exceptionUsed'] },
      source,
      isExt
    );
    const afterCount = getTeamRoster(state, team.id).length;
    const totalVal = roundMoney(offer.annualSalaryM * offer.years);

    appendLeagueTransaction(state, {
      category: isExt ? 'Extension' : 'Free Agent Signing',
      involvedTeamIds: [team.id],
      involvedPlayerIds: [player.id],
      involvedPickIds: [],
      financialImpactSummary: `${offer.years} yrs / $${totalVal.toFixed(1)}M (${offer.structure}, ${offer.guaranteedPct}% gtd, via ${evalRes.mechanismUsed})`,
      rosterBeforeAfterSummary: `${team.abbr} roster ${beforeCount} → ${afterCount}`,
      description: `${team.city} ${team.name} ${isExt ? 'extended' : 'signed'} ${player.firstName} ${player.lastName} to a ${offer.years}-yr, $${totalVal.toFixed(1)}M deal.`,
      involvedUser: team.id === state.controlledTeamId,
    });

    state.transactions.unshift({
      id: `tx_${state.currentDay}_${state.transactions.length + 1}`,
      date: state.currentDate,
      seasonLabel: state.seasonLabel,
      teamAId: isExt ? team.id : FREE_AGENT_TEAM_ID,
      teamBId: team.id,
      teamASentPlayerIds: [player.id],
      teamBSentPlayerIds: [],
      summary: `${team.abbr} ${isExt ? 'extended' : 'signed'} ${player.firstName} ${player.lastName} ($${offer.annualSalaryM.toFixed(1)}M/yr × ${offer.years} yrs, ${offer.structure}).`,
      involvedUser: team.id === state.controlledTeamId,
    });

    if (team.id === state.controlledTeamId) {
      state.managerLegacy.reputation.negotiator = Math.min(99, state.managerLegacy.reputation.negotiator + 1);
    }

    return { ok: true, outcome: 'Accepted', session, message: finalText };
  }

  return { ok: false, outcome: finalOutcome, session, message: finalText };
}

/**
 * Exercise or decline a Player Option, Team Option, or Early Termination Option.
 */
export function resolveContractOptionAction(
  state: FranchiseState,
  playerId: string,
  decision: 'Exercise' | 'Decline'
): { ok: boolean; message: string } {
  const ops = ensureBaseLeagueOperationsState(state);
  const player = state.players[playerId];
  if (!player || !player.contract || isFreeAgentPlayer(player)) {
    return { ok: false, message: 'Player does not have an active contract.' };
  }
  const c = player.contract;
  if (c.option === 'None' && !c.hasEarlyTerminationOption) {
    return { ok: false, message: `${player.firstName} ${player.lastName} has no active contract option.` };
  }

  const team = state.nbaTeams[player.teamId];
  const teamId = player.teamId;
  const optLabel = c.hasEarlyTerminationOption ? 'Early Termination Option' : c.option;

  if (decision === 'Exercise') {
    c.option = 'None';
    c.hasEarlyTerminationOption = false;
    c.status = 'Active';
    if (c.annualSalariesM) {
      c.annualSalariesM = c.annualSalariesM.map((y) => ({ ...y, option: 'None' }));
    }
    appendLeagueTransaction(state, {
      category: 'Option Exercised',
      involvedTeamIds: [teamId],
      involvedPlayerIds: [player.id],
      involvedPickIds: [],
      financialImpactSummary: `$${c.annualSalaryM.toFixed(1)}M retained on ${team?.abbr ?? teamId} books`,
      rosterBeforeAfterSummary: `${team?.abbr ?? teamId} retains ${player.firstName} ${player.lastName}`,
      description: `${optLabel} exercised for ${player.firstName} ${player.lastName} ($${c.annualSalaryM.toFixed(1)}M).`,
      involvedUser: teamId === state.controlledTeamId,
    });
    invalidateTeamLedgerCache(state, teamId);
    return { ok: true, message: `${optLabel} exercised — ${player.firstName} ${player.lastName} remains under contract at $${c.annualSalaryM.toFixed(1)}M.` };
  }

  // Declined -> player becomes Unrestricted Free Agent
  const beforeCount = getTeamRoster(state, teamId).length;
  const priorSal = c.annualSalaryM;
  const history = ops.playerContractHistory[player.id] ?? [];
  for (const h of history) {
    if (h.outcome === 'Active') h.outcome = 'Option Declined';
  }
  player.teamId = FREE_AGENT_TEAM_ID;
  player.contract = { ...c, teamId: FREE_AGENT_TEAM_ID, yearsRemaining: 0, status: 'Expired', option: 'None' };
  if (!state.freeAgentIds.includes(player.id)) state.freeAgentIds.push(player.id);
  if (team) {
    state.depthCharts[teamId] = buildDepthChartForTeam(getTeamRoster(state, teamId));
  }

  ops.freeAgentMarket[player.id] = {
    playerId: player.id,
    classification: 'UFA',
    previousTeamId: teamId,
    birdRightsTeamId: c.birdRights === 'Full Bird' ? teamId : null,
    interestedTeamIds: [],
    competingOffers: [],
    negotiationStatus: 'Open',
  };

  appendLeagueTransaction(state, {
    category: 'Option Declined',
    involvedTeamIds: [teamId],
    involvedPlayerIds: [player.id],
    involvedPickIds: [],
    financialImpactSummary: `$${priorSal.toFixed(1)}M cleared from active payroll`,
    rosterBeforeAfterSummary: `${team?.abbr ?? teamId} roster ${beforeCount} → ${getTeamRoster(state, teamId).length}`,
    description: `${optLabel} declined for ${player.firstName} ${player.lastName}; enters Unrestricted Free Agency.`,
    involvedUser: teamId === state.controlledTeamId,
  });

  invalidateTeamLedgerCache(state, teamId);
  calculateTeamSalaryLedger(state, teamId);
  return { ok: true, message: `${optLabel} declined — ${player.firstName} ${player.lastName} becomes an Unrestricted Free Agent.` };
}

/**
 * Converts a Two-Way player to a standard NBA roster contract if a standard roster slot is open.
 */
export function convertTwoWayContractAction(
  state: FranchiseState,
  teamId: string,
  playerId: string,
  years = 2
): { ok: boolean; message: string } {
  const ops = ensureBaseLeagueOperationsState(state);
  const cfg = ops.financialConfig;
  const team = state.nbaTeams[teamId];
  const player = state.players[playerId];
  if (!team || !player || player.teamId !== teamId) {
    return { ok: false, message: 'Player is not on this team.' };
  }
  if (player.contract?.type !== 'Two-Way') {
    return { ok: false, message: `${player.firstName} ${player.lastName} is not on a Two-Way contract.` };
  }

  const ledger = calculateTeamSalaryLedger(state, teamId);
  if (ledger.activeRosterCount >= cfg.maxRosterSize) {
    return { ok: false, message: `No open standard roster spot (${ledger.activeRosterCount}/${cfg.maxRosterSize}). Waive or trade a player first.` };
  }

  const sal = getVeteranMinimumSalary(player.nbaExperience, cfg);
  const clampedYears = Math.max(1, Math.min(3, years));
  const schedule = buildAnnualSalarySchedule({
    year1SalaryM: sal,
    years: clampedYears,
    startSeasonYear: state.seasonYear,
    structure: 'Ascending',
    guaranteedPct: 75,
    option: clampedYears >= 2 ? 'Team Option' : 'None',
  });

  player.contract = {
    ...player.contract,
    type: 'Minimum',
    annualSalaryM: schedule[0].salaryM,
    yearsRemaining: clampedYears,
    totalYears: clampedYears,
    option: clampedYears >= 2 ? 'Team Option' : 'None',
    annualSalariesM: schedule,
    guaranteedM: roundMoney(schedule.reduce((s, y) => s + y.guaranteedM, 0)),
    nonGuaranteedM: roundMoney(schedule.reduce((s, y) => s + y.nonGuaranteedM, 0)),
    status: 'Active',
    contractSource: 'Two-Way Deal',
    twoWayGamesRemaining: undefined,
  };
  player.rosterStatus = 'Active';
  player.professionalContractStatus = 'NBA_STANDARD';

  appendLeagueTransaction(state, {
    category: 'Two-Way Conversion',
    involvedTeamIds: [teamId],
    involvedPlayerIds: [player.id],
    involvedPickIds: [],
    financialImpactSummary: `Converted to ${clampedYears}-yr standard deal ($${sal.toFixed(1)}M Year 1)`,
    rosterBeforeAfterSummary: `${team.abbr} standard roster ${ledger.activeRosterCount} → ${ledger.activeRosterCount + 1}`,
    description: `${team.city} ${team.name} converted ${player.firstName} ${player.lastName} from a Two-Way contract to a ${clampedYears}-year standard NBA deal.`,
    involvedUser: teamId === state.controlledTeamId,
  });

  invalidateTeamLedgerCache(state, teamId);
  calculateTeamSalaryLedger(state, teamId);
  return { ok: true, message: `${player.firstName} ${player.lastName} converted to a ${clampedYears}-year standard NBA contract ($${sal.toFixed(1)}M/yr).` };
}
