import {
  CareerState,
  DraftPickResult,
  DraftProspect,
  NBADraftState,
  Player,
} from '../../types/basketball';
import { computePlayerAverages } from '../statistics/statsEngine';
import { sortNBAStandings } from '../tournaments/tournamentEngine';

export const DRAFT_AGENTS = [
  { name: 'Klutch Basketball Representation', pitch: 'Aggressive lottery positioning and max-endorsement narrative.' },
  { name: 'CAA Hoops Group', pitch: 'Deep front-office relationships across playoff contenders.' },
  { name: 'Excel Sports Management', pitch: 'Balanced draft stock management and long-term contract security.' },
  { name: 'Octagon Basketball', pitch: 'Global brand building and analytics-driven pre-draft workouts.' },
];

export function evaluateDraftProspectScore(player: Player, combineBonus = 0): number {
  const avg = computePlayerAverages(player.seasonStats);
  const ageBonus = Math.max(-4, (22 - player.age) * 1.4);
  const statFactor =
    avg.ppg * 0.65 + avg.rpg * 0.45 + avg.apg * 0.65 + (avg.tsPct - 52) * 0.18;
  return player.overall * 0.62 + player.potential * 0.34 + ageBonus + Math.min(18, statFactor) + combineBonus;
}

export function buildDraftProspect(
  player: Player,
  collegeName: string,
  rankIndex: number,
): DraftProspect {
  const avg = computePlayerAverages(player.seasonStats);
  const tier: DraftProspect['tier'] =
    rankIndex < 14
      ? 'Lottery'
      : rankIndex < 30
      ? 'First Round'
      : rankIndex < 60
      ? 'Second Round'
      : 'Undrafted';

  const projectedRange =
    rankIndex < 5
      ? 'Top 5 Lock'
      : rankIndex < 14
      ? `Lottery (#${Math.max(1, rankIndex - 2)}–#${Math.min(14, rankIndex + 3)})`
      : rankIndex < 30
      ? `1st Round (#${Math.max(15, rankIndex - 3)}–#${Math.min(30, rankIndex + 4)})`
      : rankIndex < 60
      ? `2nd Round (#${Math.max(31, rankIndex - 4)}–#60)`
      : 'Undrafted / Two-Way';

  const report =
    tier === 'Lottery'
      ? `High-impact ${player.archetype} averaging ${avg.ppg} PPG, ${avg.rpg} RPG, ${avg.apg} APG at ${collegeName}. Projects as a franchise starter.`
      : tier === 'First Round'
      ? `Polished ${player.position} (${player.archetype}) who brings immediate rotation versatility and strong ${collegeName} production.`
      : `Value upside ${player.archetype} with NBA-ready traits and room to earn rotation minutes.`;

  return {
    playerId: player.id,
    name: `${player.firstName} ${player.lastName}`,
    position: player.position,
    age: player.age,
    collegeName,
    overall: player.overall,
    potential: player.potential,
    archetype: player.archetype,
    projectedRange,
    tier,
    collegePpg: avg.ppg,
    collegeRpg: avg.rpg,
    collegeApg: avg.apg,
    scoutingReport: report,
    isUser: player.isUser,
  };
}

/**
 * Prepares the NBA Draft lottery order (reverse NBA standings with weighted top-4 lottery odds)
 * and a 65-player draft class built from top NCAA Division I prospects + MyPlayer if declared.
 */
export function initializeNBADraft(
  state: CareerState,
  userDeclared: boolean,
): NBADraftState {
  // NBA standings reverse order (worst teams pick first, with realistic lottery shuffle for top 14)
  const rankedNBA = sortNBAStandings(Object.values(state.nbaTeams));
  const reversed = [...rankedNBA].reverse().map((t) => t.id);

  // Weighted lottery draw for picks 1..4 among bottom 14 teams
  const lotteryPool = reversed.slice(0, 14);
  const weights = [140, 140, 140, 125, 105, 90, 75, 60, 45, 30, 20, 15, 10, 5];
  const top4: string[] = [];
  const remainingPool = lotteryPool.map((id, i) => ({ id, w: weights[i] ?? 5 }));

  for (let p = 0; p < 4 && remainingPool.length > 0; p++) {
    const totalW = remainingPool.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * totalW;
    let chosenIdx = 0;
    for (let i = 0; i < remainingPool.length; i++) {
      r -= remainingPool[i].w;
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }
    top4.push(remainingPool[chosenIdx].id);
    remainingPool.splice(chosenIdx, 1);
  }

  const lotteryOrder = [...top4, ...remainingPool.map((x) => x.id), ...reversed.slice(14)];

  // Gather eligible NCAA players (seniors + high-overall underclassmen + user if declared)
  const ncaaPlayers = Object.values(state.players).filter(
    (p) =>
      p.league === 'NCAA' &&
      !p.isUser &&
      (p.classYear === 'SR' || p.overall >= 76 || p.dataProvenance === 'verified_real'),
  );

  const user = state.players[state.myPlayer.playerId];
  const pool = [...ncaaPlayers];
  if (userDeclared && user && user.league === 'NCAA') {
    pool.push(user);
  }

  const ranked = pool
    .map((p) => ({
      player: p,
      score: evaluateDraftProspectScore(p),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 68);

  const prospects = ranked.map((item, idx) =>
    buildDraftProspect(
      item.player,
      state.collegeTeams[item.player.teamId]?.commonName ?? item.player.college ?? 'NCAA',
      idx,
    ),
  );

  return {
    year: state.seasonYear,
    lotteryOrder,
    prospects,
    picks: [],
    currentPickIndex: 0,
    userDeclared,
    userAgent: null,
    userInterviewsCompleted: [],
    combineScore: null,
    completed: false,
  };
}

export function rookieScaleSalaryM(pick: number): number {
  if (pick === 0) return 1.8; // Undrafted / Two-way
  if (pick === 1) return 13.8;
  if (pick <= 5) return Number((13.0 - (pick - 1) * 1.1).toFixed(1));
  if (pick <= 14) return Number((8.5 - (pick - 5) * 0.42).toFixed(1));
  if (pick <= 30) return Number((4.5 - (pick - 14) * 0.12).toFixed(1));
  return Number(Math.max(1.8, 2.4 - (pick - 30) * 0.02).toFixed(1));
}

export function advanceNBADraftPicks(
  state: CareerState,
  count: number,
): DraftPickResult[] {
  const draft = state.nbaDraft;
  if (!draft || draft.completed) return [];

  const pickedIds = new Set(draft.picks.map((p) => p.prospect.playerId));
  const newlyMade: DraftPickResult[] = [];

  for (let i = 0; i < count && draft.currentPickIndex < 60; i++) {
    const pickNumber = draft.currentPickIndex + 1;
    const round: 1 | 2 = pickNumber <= 30 ? 1 : 2;
    const teamId = draft.lotteryOrder[(pickNumber - 1) % 30];
    const team = state.nbaTeams[teamId];
    const available = draft.prospects.filter((p) => !pickedIds.has(p.playerId));
    if (available.length === 0) break;

    // Team-need weighted selection among top 5 available prospects
    const roster = Object.values(state.players).filter((p) => p.teamId === teamId);
    const topCandidates = available.slice(0, Math.min(5, available.length));
    const chosen = [...topCandidates].sort((a, b) => {
      const needA = roster.filter((r) => r.position === a.position).length < 2 ? 2.5 : 0;
      const needB = roster.filter((r) => r.position === b.position).length < 2 ? 2.5 : 0;
      const combineA = a.isUser && draft.combineScore ? (draft.combineScore - 75) * 0.15 : 0;
      const combineB = b.isUser && draft.combineScore ? (draft.combineScore - 75) * 0.15 : 0;
      return b.overall * 0.65 + b.potential * 0.35 + needB + combineB - (a.overall * 0.65 + a.potential * 0.35 + needA + combineA);
    })[0];

    const grade =
      chosen.overall >= 82 || (round === 2 && chosen.overall >= 74)
        ? 'A+'
        : chosen.overall >= 79 || (round === 2 && chosen.overall >= 71)
        ? 'A'
        : chosen.overall >= 76
        ? 'B+'
        : 'B';

    const result: DraftPickResult = {
      round,
      pick: pickNumber,
      teamId,
      teamAbbr: team.abbr,
      prospect: chosen,
      grade,
    };
    draft.picks.push(result);
    newlyMade.push(result);
    pickedIds.add(chosen.playerId);
    draft.currentPickIndex++;

    // Move drafted player into NBA franchise with Rookie Scale Contract
    const pl = state.players[chosen.playerId];
    if (pl) {
      pl.league = 'NBA';
      pl.teamId = teamId;
      pl.nbaExperience = 0;
      pl.contract = {
        teamId,
        annualSalaryM: rookieScaleSalaryM(pickNumber),
        yearsRemaining: round === 1 ? 4 : 2,
        totalYears: round === 1 ? 4 : 2,
        type: 'Rookie Scale',
        option: round === 1 ? 'Team Option' : 'None',
        isEstimated: false,
      };
      if (pl.isUser) {
        state.myPlayer.draftInfo = {
          year: draft.year,
          round,
          pick: pickNumber,
          draftedByTeamId: teamId,
          draftedByTeamName: team.fullName,
          draftGrade: grade,
          agentName: draft.userAgent ?? 'Self-Represented',
          combineScore: draft.combineScore ?? 80,
        };
      }
    }
  }

  if (draft.currentPickIndex >= 60) {
    draft.completed = true;
    // Handle undrafted user gracefully — sign a Two-Way/Undrafted deal with a rebuilding NBA team
    const user = state.players[state.myPlayer.playerId];
    if (draft.userDeclared && user && user.league === 'NCAA') {
      const fallbackTeamId = draft.lotteryOrder[0];
      const team = state.nbaTeams[fallbackTeamId];
      user.league = 'NBA';
      user.teamId = fallbackTeamId;
      user.nbaExperience = 0;
      user.contract = {
        teamId: fallbackTeamId,
        annualSalaryM: 1.8,
        yearsRemaining: 2,
        totalYears: 2,
        type: 'Two-Way',
        option: 'Team Option',
        isEstimated: false,
      };
      state.myPlayer.draftInfo = {
        year: draft.year,
        round: 0,
        pick: 0,
        draftedByTeamId: fallbackTeamId,
        draftedByTeamName: team.fullName,
        draftGrade: 'UDFA',
        agentName: draft.userAgent ?? 'Self-Represented',
        combineScore: draft.combineScore ?? 72,
      };
    }
  }

  return newlyMade;
}
