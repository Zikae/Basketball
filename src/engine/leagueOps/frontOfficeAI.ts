import { Player } from '../../types/basketball';
import { FranchisePhilosophy, FranchiseState } from '../../types/franchise';
import {
  AIDecisionRecord,
  GeneralManagerProfile,
  OrganizationalStrategy,
  OwnerProfile,
  TeamFrontOfficeProfile,
} from '../../types/leagueOps';
import {
  appendLeagueTransaction,
  calculateTeamSalaryLedger,
  ensureBaseLeagueOperationsState,
  getTeamRoster,
} from './financialEngine';

/**
 * Part 12 — Front-Office AI, General Manager & Owner System.
 * Gives every NBA franchise a distinct GM archetype, Owner profile,
 * dynamic 8-state organizational strategy that evolves across seasons,
 * GM job security/reputation tracking, and stored decision reasoning.
 */

const GM_FIRST_NAMES = [
  'Marcus', 'Elena', 'David', 'Rachel', 'Trevor', 'Nadia', 'Kenji', 'Claire',
  'Victor', 'Simone', 'Grant', 'Alicia', 'Owen', 'Derrick', 'Maya', 'Julian',
  'Hector', 'Tessa', 'Andre', 'Lauren', 'Caleb', 'Priya', 'Nolan', 'Giselle',
  'Malcolm', 'Hannah', 'Rohan', 'Camille', 'Arthur', 'Sonia',
];

const GM_LAST_NAMES = [
  'Vance', 'Moretti', 'Caldwell', 'Okafor', 'Sato', 'Kowalski', 'Sterling', 'Delgado',
  'Pritchard', 'Whitaker', 'Benson', 'Alvarez', 'Thornton', 'Keller', 'Brooks', 'Nakamura',
  'Mercer', 'Sullivan', 'Fletcher', 'Ramirez', 'Cunningham', 'Patel', 'Gallagher', 'Mendez',
  'Halvorsen', 'Langley', 'Harrington', 'Chambers', 'Vargas', 'Sinclair',
];

const OWNER_GROUP_SUFFIXES = [
  'Sports & Entertainment Group',
  'Basketball Holdings',
  'Arena Ventures',
  'Championship Partners',
  'Civic Ownership Group',
  'Global Sports Collective',
];

const GM_ARCHETYPES: GeneralManagerProfile['personalityArchetype'][] = [
  'Aggressive Deal-Maker',
  'Analytics Architect',
  'Draft & Develop Purist',
  'Star Hunter',
  'Cap Strategist',
  'Balanced Builder',
];

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function mapStrategyToPhilosophy(strategy: OrganizationalStrategy): FranchisePhilosophy {
  switch (strategy) {
    case 'Championship Push':
      return 'Win Now';
    case 'Competitive Maintenance':
    case 'Short-Term Playoff Pursuit':
      return 'Balanced';
    case 'Contention Development':
      return 'Analytics';
    case 'Financial Reset':
      return 'Culture First';
    case 'Youth Development':
      return 'Player Development';
    case 'Rebuild':
    case 'Full Rebuild':
      return 'Rebuild';
  }
}

export function evaluateTeamOrganizationalStrategy(
  state: FranchiseState,
  teamId: string,
  owner?: OwnerProfile
): { strategy: OrganizationalStrategy; rationale: string; coreAge: number; top6Avg: number; starCount: number } {
  const team = state.nbaTeams[teamId];
  if (!team) {
    return {
      strategy: 'Competitive Maintenance',
      rationale: 'Standard baseline posture.',
      coreAge: 26,
      top6Avg: 77,
      starCount: 0,
    };
  }

  const roster = getTeamRoster(state, teamId).sort((a, b) => b.overall - a.overall);

  const top6 = roster.slice(0, 6);
  const top6Avg = top6.length ? top6.reduce((s, p) => s + p.overall, 0) / top6.length : 74;
  const coreAge = top6.length ? top6.reduce((s, p) => s + p.age, 0) / top6.length : 25.5;
  const starCount = roster.filter((p) => p.overall >= 86).length;
  const eliteStarCount = roster.filter((p) => p.overall >= 90).length;
  const youngCoreCount = roster.filter((p) => p.age <= 24 && p.potential >= 82).length;
  const gp = team.record.wins + team.record.losses;
  const winPct = gp >= 15 ? team.record.wins / gp : Math.max(0.22, Math.min(0.76, (top6Avg - 72) * 0.045 + 0.36));

  const ledger = calculateTeamSalaryLedger(state, teamId);
  const futureFirsts = state.draftPicks.filter(
    (p) => p.ownerTeamId === teamId && p.round === 1 && p.year >= state.seasonYear && !p.conveyedSeasonYear
  ).length;

  const ownerTaxWill = owner?.luxuryTaxWillingness ?? 60;
  const ownerCompExp = owner?.competitiveExpectation ?? 65;

  let strategy: OrganizationalStrategy;
  let rationale: string;

  if ((top6Avg >= 82.8 || (eliteStarCount >= 1 && starCount >= 2)) && winPct >= 0.54) {
    strategy = 'Championship Push';
    rationale = `Top-6 core (${top6Avg.toFixed(1)} OVR, ${starCount} All-Star caliber pieces) and ${(winPct * 100).toFixed(0)}% pace justify all-in title reinforcement.`;
  } else if (ledger.isSecondApron && winPct < 0.48 && ownerTaxWill < 68) {
    strategy = 'Financial Reset';
    rationale = `Second-apron payroll ($${ledger.taxPayrollM.toFixed(1)}M) paired with sub-.500 results triggers a cap reset to shed tax penalties and regain flexibility.`;
  } else if (top6Avg >= 80.5 && coreAge <= 25.4 && youngCoreCount >= 3) {
    strategy = 'Contention Development';
    rationale = `Young ascending core (avg age ${coreAge.toFixed(1)}, ${youngCoreCount} high-upside pieces) is entering contention while preserving long-term runway.`;
  } else if (top6Avg >= 79.8 && winPct >= 0.48) {
    strategy = 'Competitive Maintenance';
    rationale = `Playoff-caliber roster (${top6Avg.toFixed(1)} top-6 OVR) focused on sustaining competitiveness without sacrificing future draft equity recklessly.`;
  } else if (top6Avg >= 77.5 && ownerCompExp >= 74 && coreAge >= 26.8) {
    strategy = 'Short-Term Playoff Pursuit';
    rationale = `Ownership expects postseason relevance; front office targets veteran upgrades to push into the playoff/play-in mix.`;
  } else if (youngCoreCount >= 4 && coreAge <= 24.5 && winPct < 0.46) {
    strategy = 'Youth Development';
    rationale = `Core features ${youngCoreCount} under-25 prospects (avg age ${coreAge.toFixed(1)}); prioritizing minutes, player development, and clean cap sheets.`;
  } else if (top6Avg < 75.8 || (winPct < 0.34 && starCount === 0)) {
    strategy = 'Full Rebuild';
    rationale = `Limited top-end talent (${top6Avg.toFixed(1)} top-6 OVR, ${futureFirsts} future 1sts) calls for full asset accumulation, cap space, and lottery positioning.`;
  } else {
    strategy = 'Rebuild';
    rationale = `Transitioning roster (${top6Avg.toFixed(1)} top-6 OVR, ${(winPct * 100).toFixed(0)}% win rate) pivoting toward draft picks, cap flexibility, and younger contributors.`;
  }

  return { strategy, rationale, coreAge, top6Avg, starCount };
}

export function buildTeamFrontOfficeProfile(state: FranchiseState, teamId: string, idx: number): TeamFrontOfficeProfile {
  const team = state.nbaTeams[teamId];
  const h = deterministicHash(`${teamId}_${state.seed}`);
  const archetype = GM_ARCHETYPES[h % GM_ARCHETYPES.length];

  const isBigMarket = ['LAL', 'NYK', 'GSW', 'BOS', 'MIA', 'LAC', 'CHI', 'PHI', 'DAL', 'BKN'].includes(
    team?.abbr ?? ''
  );

  const owner: OwnerProfile = {
    name: `${team?.city ?? 'Franchise'} ${OWNER_GROUP_SUFFIXES[h % OWNER_GROUP_SUFFIXES.length]}`,
    competitiveExpectation: Math.max(35, Math.min(95, (isBigMarket ? 76 : 58) + ((h % 21) - 10))),
    financialPriority: Math.max(25, Math.min(92, (isBigMarket ? 44 : 66) + (((h >> 3) % 21) - 10))),
    patience: Math.max(30, Math.min(92, (isBigMarket ? 48 : 68) + (((h >> 5) % 25) - 12))),
    luxuryTaxWillingness: Math.max(25, Math.min(96, (isBigMarket ? 78 : 50) + (((h >> 7) % 25) - 12))),
    rebuildWillingness: Math.max(20, Math.min(90, (isBigMarket ? 38 : 65) + (((h >> 9) % 25) - 12))),
    starAcquisitionPreference: Math.max(35, Math.min(96, (isBigMarket ? 82 : 58) + (((h >> 11) % 23) - 11))),
    stabilityPreference: Math.max(35, Math.min(90, 62 + (((h >> 13) % 21) - 10))),
  };

  const stratEval = evaluateTeamOrganizationalStrategy(state, teamId, owner);
  const gm: GeneralManagerProfile = {
    name: `${GM_FIRST_NAMES[idx % GM_FIRST_NAMES.length]} ${GM_LAST_NAMES[(idx * 7 + (h % 5)) % GM_LAST_NAMES.length]}`,
    age: 36 + (h % 24),
    tenureSeasons: 1 + (h % 8),
    reputation: 64 + (h % 24),
    jobSecurity: 72 + ((h % 19) - 9),
    ownerSatisfaction: 70 + ((h % 17) - 8),
    transactionScore: 66 + (h % 20),
    draftScore: 65 + ((h >> 2) % 22),
    financialScore: 66 + ((h >> 4) % 20),
    developmentScore: 65 + ((h >> 6) % 22),
    personalityArchetype: archetype,
  };

  const isContender = stratEval.strategy === 'Championship Push' || stratEval.strategy === 'Competitive Maintenance';
  const isRebuilder = stratEval.strategy === 'Rebuild' || stratEval.strategy === 'Full Rebuild' || stratEval.strategy === 'Youth Development';

  const profile: TeamFrontOfficeProfile = {
    teamId,
    gm,
    owner,
    strategy: stratEval.strategy,
    philosophy: mapStrategyToPhilosophy(stratEval.strategy),
    riskTolerance: archetype === 'Aggressive Deal-Maker' || archetype === 'Star Hunter' ? 78 : archetype === 'Cap Strategist' ? 42 : 58,
    preferredRosterAge: isRebuilder ? 23 : isContender ? 28 : 26,
    youthDevelopmentFocus: isRebuilder || archetype === 'Draft & Develop Purist' ? 84 : isContender ? 48 : 66,
    tradeAggressiveness: archetype === 'Aggressive Deal-Maker' ? 85 : archetype === 'Star Hunter' ? 76 : archetype === 'Draft & Develop Purist' ? 44 : 60,
    freeAgencyAggressiveness: isBigMarket || archetype === 'Star Hunter' ? 80 : isRebuilder ? 46 : 64,
    contractConservatism: archetype === 'Cap Strategist' || archetype === 'Analytics Architect' ? 78 : 54,
    draftFocus: isRebuilder || archetype === 'Draft & Develop Purist' ? 86 : isContender ? 44 : 65,
    financialConservatism: Math.round(owner.financialPriority * 0.65 + (100 - owner.luxuryTaxWillingness) * 0.35),
    starPreference: archetype === 'Star Hunter' ? 88 : Math.round(owner.starAcquisitionPreference * 0.8 + 10),
    veteranPreference: isContender ? 76 : isRebuilder ? 30 : 54,
    organizationalPatience: owner.patience,
    lastStrategyUpdateSeason: state.seasonYear,
    strategyRationale: stratEval.rationale,
  };

  return profile;
}

/**
 * Ensures all 30 NBA teams have complete, distinct Front-Office profiles.
 */
export function ensureFrontOfficeProfiles(state: FranchiseState): Record<string, TeamFrontOfficeProfile> {
  const ops = ensureBaseLeagueOperationsState(state);
  const teamIds = Object.keys(state.nbaTeams).sort();
  teamIds.forEach((teamId, idx) => {
    if (!ops.frontOffices[teamId]) {
      const profile = buildTeamFrontOfficeProfile(state, teamId, idx);
      ops.frontOffices[teamId] = profile;
      state.aiPhilosophies[teamId] = profile.philosophy;
    }
  });
  return ops.frontOffices;
}

/**
 * Re-evaluates all 30 NBA team strategies organically based on results, roster age,
 * injuries/star departures, financial pressure, and ownership posture.
 */
export function refreshLeagueStrategiesAndJobSecurity(
  state: FranchiseState,
  logPivots = true
): { pivots: string[] } {
  const ops = ensureBaseLeagueOperationsState(state);
  ensureFrontOfficeProfiles(state);
  const pivots: string[] = [];

  for (const teamId of Object.keys(state.nbaTeams)) {
    const profile = ops.frontOffices[teamId];
    const team = state.nbaTeams[teamId];
    if (!profile || !team) continue;

    const evalRes = evaluateTeamOrganizationalStrategy(state, teamId, profile.owner);
    const prevStrategy = profile.strategy;

    if (prevStrategy !== evalRes.strategy) {
      profile.strategy = evalRes.strategy;
      profile.philosophy = mapStrategyToPhilosophy(evalRes.strategy);
      profile.strategyRationale = evalRes.rationale;
      profile.lastStrategyUpdateSeason = state.seasonYear;
      state.aiPhilosophies[teamId] = profile.philosophy;

      // Update tactical trait biases to match new strategy
      const isRebuilder =
        evalRes.strategy === 'Rebuild' ||
        evalRes.strategy === 'Full Rebuild' ||
        evalRes.strategy === 'Youth Development';
      const isContender = evalRes.strategy === 'Championship Push';
      profile.preferredRosterAge = isRebuilder ? 23 : isContender ? 28 : 26;
      profile.draftFocus = isRebuilder ? Math.max(78, profile.draftFocus) : isContender ? Math.min(52, profile.draftFocus) : profile.draftFocus;
      profile.veteranPreference = isContender ? 78 : isRebuilder ? 32 : 55;

      const pivotText = `${team.city} ${team.name} pivoted from ${prevStrategy} to ${evalRes.strategy}: ${evalRes.rationale}`;
      pivots.push(pivotText);

      if (logPivots) {
        appendLeagueTransaction(state, {
          category: 'Strategy Pivot',
          involvedTeamIds: [teamId],
          involvedPlayerIds: [],
          involvedPickIds: [],
          financialImpactSummary: `Payroll posture aligned to ${evalRes.strategy}`,
          rosterBeforeAfterSummary: `${team.abbr} direction: ${prevStrategy} → ${evalRes.strategy}`,
          description: pivotText,
          aiReasoning: evalRes.rationale,
          involvedUser: teamId === state.controlledTeamId,
        });
      }
    } else {
      profile.strategyRationale = evalRes.rationale;
    }

    // Update GM job security & reputation deterministically
    updateTeamGMJobSecurity(state, teamId);
  }

  return { pivots };
}

export function updateTeamGMJobSecurity(state: FranchiseState, teamId: string): GeneralManagerProfile | null {
  const ops = ensureBaseLeagueOperationsState(state);
  const profile = ops.frontOffices[teamId];
  const team = state.nbaTeams[teamId];
  if (!profile || !team) return null;

  const ledger = calculateTeamSalaryLedger(state, teamId);
  const gp = team.record.wins + team.record.losses;
  const winPct = gp >= 5 ? team.record.wins / gp : 0.5;
  const isRebuild =
    profile.strategy === 'Rebuild' ||
    profile.strategy === 'Full Rebuild' ||
    profile.strategy === 'Youth Development';

  // Competitive performance relative to expected strategy
  const expectedWinPct =
    profile.strategy === 'Championship Push'
      ? 0.62
      : profile.strategy === 'Competitive Maintenance' || profile.strategy === 'Short-Term Playoff Pursuit'
        ? 0.52
        : profile.strategy === 'Contention Development'
          ? 0.48
          : 0.30;
  const winDeltaScore = Math.round((winPct - expectedWinPct) * 100);

  // Financial discipline relative to owner tax willingness
  const taxPenalty =
    ledger.isSecondApron && profile.owner.luxuryTaxWillingness < 65
      ? -18
      : ledger.isTaxpayer && profile.owner.luxuryTaxWillingness < 45
        ? -12
        : 0;
  const financialScore = Math.max(25, Math.min(99, Math.round(ledger.flexibilityScore * 0.7 + 26 + taxPenalty)));

  // Youth/development score
  const roster = getTeamRoster(state, teamId);
  const youngImpact = roster.filter((p) => p.age <= 24 && p.overall >= 76).length;
  const devScore = Math.max(40, Math.min(99, 60 + youngImpact * 9 + (isRebuild ? 6 : 0)));

  const ownerSat = Math.max(
    18,
    Math.min(99, Math.round(66 + winDeltaScore * 0.65 + (financialScore - 60) * 0.25 + (devScore - 65) * 0.2))
  );
  const jobSecurity = Math.max(
    15,
    Math.min(99, Math.round(ownerSat * 0.72 + profile.owner.patience * 0.18 + profile.gm.reputation * 0.1))
  );

  profile.gm.financialScore = financialScore;
  profile.gm.developmentScore = devScore;
  profile.gm.ownerSatisfaction = ownerSat;
  profile.gm.jobSecurity = jobSecurity;
  profile.gm.reputation = Math.max(
    40,
    Math.min(
      99,
      Math.round(
        profile.gm.transactionScore * 0.3 +
          profile.gm.draftScore * 0.25 +
          financialScore * 0.25 +
          devScore * 0.2
      )
    )
  );

  // Keep user team ownerPatience synced gently when controlled
  if (teamId === state.controlledTeamId) {
    state.ownerPatience = Math.max(15, Math.min(100, Math.round((state.ownerPatience * 2 + jobSecurity) / 3)));
  }

  return profile.gm;
}

export function recordAIDecision(
  state: FranchiseState,
  entry: Omit<AIDecisionRecord, 'id' | 'date' | 'seasonYear'>
): AIDecisionRecord {
  const ops = ensureBaseLeagueOperationsState(state);
  const full: AIDecisionRecord = {
    id: `aidec_${state.seasonYear}_${state.currentDay}_${ops.aiDecisionLog.length + 1}`,
    date: state.currentDate,
    seasonYear: state.seasonYear,
    ...entry,
  };
  ops.aiDecisionLog.unshift(full);
  if (ops.aiDecisionLog.length > 240) {
    ops.aiDecisionLog.length = 240;
  }
  return full;
}
