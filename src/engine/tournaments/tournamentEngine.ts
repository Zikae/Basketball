import {
  AllStarWeekendState,
  CareerState,
  CollegeTeam,
  ConferenceTournament,
  MarchMadnessSelection,
  MarchMadnessState,
  NBACupState,
  NBAPlayoffsState,
  NBATeam,
  Player,
  PlayInMatchup,
  PlayoffSeries,
  TournamentMatchup,
} from '../../types/basketball';
import { simulateBasketballGame } from '../simulation/matchEngine';
import { applyBoxScoreToPlayer, updateLeagueRecordsFromBoxScore } from '../statistics/statsEngine';

function getTeamRoster(players: Record<string, Player>, teamId: string): Player[] {
  return Object.values(players).filter((p) => p.teamId === teamId);
}

export function sortCollegeStandings(teams: CollegeTeam[]): CollegeTeam[] {
  return [...teams].sort((a, b) => {
    const confPctA = a.record.confWins / Math.max(1, a.record.confWins + a.record.confLosses);
    const confPctB = b.record.confWins / Math.max(1, b.record.confWins + b.record.confLosses);
    if (Math.abs(confPctB - confPctA) > 0.001) return confPctB - confPctA;
    const pctA = a.record.wins / Math.max(1, a.record.wins + a.record.losses);
    const pctB = b.record.wins / Math.max(1, b.record.wins + b.record.losses);
    if (Math.abs(pctB - pctA) > 0.001) return pctB - pctA;
    return b.record.netRating - a.record.netRating;
  });
}

export function sortNBAStandings(teams: NBATeam[]): NBATeam[] {
  return [...teams].sort((a, b) => {
    const pctA = a.record.wins / Math.max(1, a.record.wins + a.record.losses);
    const pctB = b.record.wins / Math.max(1, b.record.wins + b.record.losses);
    if (Math.abs(pctB - pctA) > 0.0005) return pctB - pctA;
    if (b.record.wins !== a.record.wins) return b.record.wins - a.record.wins;
    return b.record.netRating - a.record.netRating;
  });
}

/**
 * Builds and simulates all 31 NCAA Division I Conference Tournaments (8-team brackets for each conference;
 * 4-team bracket for Ivy League matching Ivy Madness!).
 */
export function buildConferenceTournaments(state: CareerState): Record<string, ConferenceTournament> {
  const result: Record<string, ConferenceTournament> = {};

  for (const conf of state.collegeConferences) {
    const members = sortCollegeStandings(
      Object.values(state.collegeTeams).filter((t) => t.conferenceId === conf.id),
    );
    const bracketSize = conf.id === 'ivy' ? 4 : Math.min(8, members.length >= 8 ? 8 : 4);
    const participants = members.slice(0, bracketSize).map((t, i) => ({
      seed: i + 1,
      teamId: t.id,
    }));

    const matchups: TournamentMatchup[] = [];
    if (bracketSize === 4) {
      matchups.push(
        {
          id: `ct_${conf.id}_s1`,
          round: 1,
          roundName: 'Semifinal',
          slot: 1,
          seedA: 1,
          seedB: 4,
          teamAId: participants[0]?.teamId ?? null,
          teamBId: participants[3]?.teamId ?? null,
          winnerId: null,
          nextMatchupId: `ct_${conf.id}_f`,
          nextSlot: 'A',
        },
        {
          id: `ct_${conf.id}_s2`,
          round: 1,
          roundName: 'Semifinal',
          slot: 2,
          seedA: 2,
          seedB: 3,
          teamAId: participants[1]?.teamId ?? null,
          teamBId: participants[2]?.teamId ?? null,
          winnerId: null,
          nextMatchupId: `ct_${conf.id}_f`,
          nextSlot: 'B',
        },
        {
          id: `ct_${conf.id}_f`,
          round: 2,
          roundName: 'Championship',
          slot: 1,
          teamAId: null,
          teamBId: null,
          winnerId: null,
        },
      );
    } else {
      // 8-team Quarterfinals -> Semifinals -> Championship
      const qPairs: [number, number, string, 'A' | 'B'][] = [
        [0, 7, `ct_${conf.id}_s1`, 'A'],
        [3, 4, `ct_${conf.id}_s1`, 'B'],
        [1, 6, `ct_${conf.id}_s2`, 'A'],
        [2, 5, `ct_${conf.id}_s2`, 'B'],
      ];
      qPairs.forEach(([iA, iB, nextId, nextSlot], idx) => {
        matchups.push({
          id: `ct_${conf.id}_q${idx + 1}`,
          round: 1,
          roundName: 'Quarterfinal',
          slot: idx + 1,
          seedA: iA + 1,
          seedB: iB + 1,
          teamAId: participants[iA]?.teamId ?? null,
          teamBId: participants[iB]?.teamId ?? null,
          winnerId: null,
          nextMatchupId: nextId,
          nextSlot,
        });
      });
      matchups.push(
        {
          id: `ct_${conf.id}_s1`,
          round: 2,
          roundName: 'Semifinal',
          slot: 1,
          teamAId: null,
          teamBId: null,
          winnerId: null,
          nextMatchupId: `ct_${conf.id}_f`,
          nextSlot: 'A',
        },
        {
          id: `ct_${conf.id}_s2`,
          round: 2,
          roundName: 'Semifinal',
          slot: 2,
          teamAId: null,
          teamBId: null,
          winnerId: null,
          nextMatchupId: `ct_${conf.id}_f`,
          nextSlot: 'B',
        },
        {
          id: `ct_${conf.id}_f`,
          round: 3,
          roundName: 'Championship',
          slot: 1,
          teamAId: null,
          teamBId: null,
          winnerId: null,
        },
      );
    }

    result[conf.id] = {
      conferenceId: conf.id,
      conferenceName: conf.name,
      format: conf.tournamentFormat,
      participants,
      matchups,
      championId: null,
      mvpPlayerId: null,
      completed: false,
    };
  }

  return result;
}

export function simulateTournamentMatchup(
  state: CareerState,
  matchup: TournamentMatchup,
  competitionType: 'Conference Tournament' | 'NCAA Tournament' | 'NBA Cup',
  storeBox = true,
): void {
  if (matchup.winnerId || !matchup.teamAId || !matchup.teamBId) return;

  const isNBA = competitionType === 'NBA Cup';
  const teamA = isNBA ? state.nbaTeams[matchup.teamAId] : state.collegeTeams[matchup.teamAId];
  const teamB = isNBA ? state.nbaTeams[matchup.teamBId] : state.collegeTeams[matchup.teamBId];
  if (!teamA || !teamB) return;

  const userTeamId = state.players[state.myPlayer.playerId]?.teamId;
  const involvesUser = teamA.id === userTeamId || teamB.id === userTeamId;

  const box = simulateBasketballGame({
    gameId: `tourn_${state.seasonYear}_${matchup.id}`,
    date: state.currentDate,
    seasonLabel: state.seasonLabel,
    league: isNBA ? 'NBA' : 'NCAA',
    competitionType,
    neutralSite: true,
    importance: 1.15,
    home: {
      id: teamA.id,
      name: isNBA ? (teamA as NBATeam).fullName : (teamA as CollegeTeam).commonName,
      abbr: teamA.abbr,
      pace: teamA.pace,
      coachingStyle: teamA.coachingStyle,
      roster: getTeamRoster(state.players, teamA.id),
      userRoleOverride: teamA.id === userTeamId ? state.myPlayer.manualRoleOverride : null,
      coachTrust: state.myPlayer.coachTrust,
    },
    away: {
      id: teamB.id,
      name: isNBA ? (teamB as NBATeam).fullName : (teamB as CollegeTeam).commonName,
      abbr: teamB.abbr,
      pace: teamB.pace,
      coachingStyle: teamB.coachingStyle,
      roster: getTeamRoster(state.players, teamB.id),
      userRoleOverride: teamB.id === userTeamId ? state.myPlayer.manualRoleOverride : null,
      coachTrust: state.myPlayer.coachTrust,
    },
  });

  matchup.scoreA = box.home.points;
  matchup.scoreB = box.away.points;
  matchup.winnerId = box.home.points >= box.away.points ? teamA.id : teamB.id;
  matchup.boxScoreId = box.gameId;

  if (storeBox || involvesUser) {
    state.boxScores[box.gameId] = box;
  }

  // Apply stats cleanly with competition separation (NBA Cup knockout NEVER inflates NBA regular-season 82 GP!)
  for (const [sideTeamId, sideLines] of [
    [box.home.teamId, box.home.players],
    [box.away.teamId, box.away.players],
  ] as const) {
    for (const line of sideLines) {
      const p = state.players[line.playerId];
      if (p) {
        applyBoxScoreToPlayer(p, line, {
          gameId: box.gameId,
          teamId: sideTeamId,
          league: isNBA ? 'NBA' : 'NCAA',
          competitionType,
          isCupKnockout: competitionType === 'NBA Cup',
        });
      }
    }
  }
  updateLeagueRecordsFromBoxScore(state, box);
}

export function simulateAllConferenceTournaments(state: CareerState): void {
  if (Object.keys(state.conferenceTournaments).length === 0) {
    state.conferenceTournaments = buildConferenceTournaments(state);
  }
  const userTeamId = state.players[state.myPlayer.playerId]?.teamId;
  const userConfId = userTeamId ? state.collegeTeams[userTeamId]?.conferenceId : null;

  for (const tourney of Object.values(state.conferenceTournaments)) {
    if (tourney.completed) continue;
    const maxRound = Math.max(...tourney.matchups.map((m) => m.round));
    for (let r = 1; r <= maxRound; r++) {
      const roundGames = tourney.matchups.filter((m) => m.round === r);
      for (const m of roundGames) {
        const keepBox = tourney.conferenceId === userConfId || r === maxRound;
        simulateTournamentMatchup(state, m, 'Conference Tournament', keepBox);
        if (m.nextMatchupId && m.winnerId) {
          const next = tourney.matchups.find((x) => x.id === m.nextMatchupId);
          if (next) {
            const winSeed = m.winnerId === m.teamAId ? m.seedA : m.seedB;
            if (m.nextSlot === 'A') {
              next.teamAId = m.winnerId;
              next.seedA = winSeed;
            } else {
              next.teamBId = m.winnerId;
              next.seedB = winSeed;
            }
          }
        }
      }
    }
    const final = tourney.matchups.find((m) => m.round === maxRound);
    tourney.championId = final?.winnerId ?? null;
    if (final?.boxScoreId && state.boxScores[final.boxScoreId]) {
      tourney.mvpPlayerId = state.boxScores[final.boxScoreId].mvpPlayerId;
    }
    tourney.completed = true;
  }
}

/**
 * Selection Sunday: Selects the authentic 68-team NCAA March Madness field:
 * - 31 Conference Tournament Automatic Qualifiers (AQs)
 * - 37 At-Large bids ranked by resume metric (Win%, Net Rating, Conference Tier, Team Overall)
 * - Identifies Last Four In (play in First Four 11-seed games) and First Four Out (bubble)
 * - Builds First Four + 4 Regions (East, West, South, Midwest) + Final Four + Championship
 */
export function buildMarchMadnessBracket(state: CareerState): MarchMadnessState {
  const confTierBonus: Record<string, number> = {
    Power: 14,
    'Multi-Bid': 7,
    'Mid-Major': 2,
    'One-Bid': -3,
  };
  const confById = Object.fromEntries(state.collegeConferences.map((c) => [c.id, c]));

  const resumeScore = (t: CollegeTeam): number => {
    const games = Math.max(1, t.record.wins + t.record.losses);
    const winPct = t.record.wins / games;
    const tier = confById[t.conferenceId]?.tier ?? 'One-Bid';
    return winPct * 52 + t.record.netRating * 1.15 + t.teamOverall * 0.45 + (confTierBonus[tier] ?? 0);
  };

  // 1. 31 Automatic Qualifiers
  const aqIds = new Set<string>();
  const aqList: { conferenceId: string; teamId: string; score: number }[] = [];
  for (const tourney of Object.values(state.conferenceTournaments)) {
    if (tourney.championId && state.collegeTeams[tourney.championId]) {
      aqIds.add(tourney.championId);
      aqList.push({
        conferenceId: tourney.conferenceId,
        teamId: tourney.championId,
        score: resumeScore(state.collegeTeams[tourney.championId]),
      });
    }
  }

  // 2. At-Large pool (37 teams so total = 68)
  const remaining = Object.values(state.collegeTeams)
    .filter((t) => !aqIds.has(t.id))
    .map((t) => ({ teamId: t.id, score: resumeScore(t) }))
    .sort((a, b) => b.score - a.score);

  const atLargeNeeded = Math.max(0, 68 - aqList.length);
  const atLargeSelected = remaining.slice(0, atLargeNeeded);
  const firstFourOut = remaining.slice(atLargeNeeded, atLargeNeeded + 4).map((x) => x.teamId);
  const lastFourIn = atLargeSelected.slice(-4).map((x) => x.teamId);

  // Rank all 68 teams for seeding 1..16 across 4 regions
  const all68 = [
    ...aqList.map((x) => ({ teamId: x.teamId, score: x.score, isAQ: true, confId: x.conferenceId })),
    ...atLargeSelected.map((x) => ({ teamId: x.teamId, score: x.score, isAQ: false, confId: '' })),
  ].sort((a, b) => b.score - a.score);

  // Separate First Four teams: 4 lowest AQs play for two 16-seeds; 4 lowest At-Large play for two 11-seeds
  const lowest4AQ = all68.filter((x) => x.isAQ).slice(-4);
  const lowest4AL = all68.filter((x) => !x.isAQ).slice(-4);
  const ffSet = new Set([...lowest4AQ.map((x) => x.teamId), ...lowest4AL.map((x) => x.teamId)]);

  // Main 60 direct teams + 4 First Four winners = 64 bracket slots
  const mainPool = all68.filter((x) => !ffSet.has(x.teamId));

  const regions: ('East' | 'West' | 'South' | 'Midwest')[] = ['East', 'West', 'South', 'Midwest'];
  const regionSeeds: Record<string, (string | null)[]> = {
    East: Array(16).fill(null),
    West: Array(16).fill(null),
    South: Array(16).fill(null),
    Midwest: Array(16).fill(null),
  };

  // Reserve 2 eleven-seeds (South #11, Midwest #11) and 2 sixteen-seeds (East #16, West #16) for First Four winners
  const reservedSlots = new Set(['South:10', 'Midwest:10', 'East:15', 'West:15']);
  const seedsMeta: MarchMadnessSelection['seeds'] = {};

  let cursor = 0;
  for (let seedIdx = 0; seedIdx < 16; seedIdx++) {
    const order = seedIdx % 2 === 0 ? regions : [...regions].reverse();
    for (const reg of order) {
      if (reservedSlots.has(`${reg}:${seedIdx}`)) continue;
      const entry = mainPool[cursor++];
      if (entry) {
        regionSeeds[reg][seedIdx] = entry.teamId;
        seedsMeta[entry.teamId] = { seed: seedIdx + 1, region: reg };
      }
    }
  }

  // Record seeds for First Four participants
  if (lowest4AL[0]) seedsMeta[lowest4AL[0].teamId] = { seed: 11, region: 'South' };
  if (lowest4AL[1]) seedsMeta[lowest4AL[1].teamId] = { seed: 11, region: 'South' };
  if (lowest4AL[2]) seedsMeta[lowest4AL[2].teamId] = { seed: 11, region: 'Midwest' };
  if (lowest4AL[3]) seedsMeta[lowest4AL[3].teamId] = { seed: 11, region: 'Midwest' };
  if (lowest4AQ[0]) seedsMeta[lowest4AQ[0].teamId] = { seed: 16, region: 'East' };
  if (lowest4AQ[1]) seedsMeta[lowest4AQ[1].teamId] = { seed: 16, region: 'East' };
  if (lowest4AQ[2]) seedsMeta[lowest4AQ[2].teamId] = { seed: 16, region: 'West' };
  if (lowest4AQ[3]) seedsMeta[lowest4AQ[3].teamId] = { seed: 16, region: 'West' };

  const matchups: TournamentMatchup[] = [];

  // Round 0: First Four (4 games)
  matchups.push(
    {
      id: 'mm_ff_1',
      round: 0,
      roundName: 'First Four',
      region: 'First Four',
      slot: 1,
      seedA: 16,
      seedB: 16,
      teamAId: lowest4AQ[0]?.teamId ?? null,
      teamBId: lowest4AQ[1]?.teamId ?? null,
      winnerId: null,
      nextMatchupId: 'mm_East_r1_1',
      nextSlot: 'B',
    },
    {
      id: 'mm_ff_2',
      round: 0,
      roundName: 'First Four',
      region: 'First Four',
      slot: 2,
      seedA: 16,
      seedB: 16,
      teamAId: lowest4AQ[2]?.teamId ?? null,
      teamBId: lowest4AQ[3]?.teamId ?? null,
      winnerId: null,
      nextMatchupId: 'mm_West_r1_1',
      nextSlot: 'B',
    },
    {
      id: 'mm_ff_3',
      round: 0,
      roundName: 'First Four',
      region: 'First Four',
      slot: 3,
      seedA: 11,
      seedB: 11,
      teamAId: lowest4AL[0]?.teamId ?? null,
      teamBId: lowest4AL[1]?.teamId ?? null,
      winnerId: null,
      nextMatchupId: 'mm_South_r1_5',
      nextSlot: 'B',
    },
    {
      id: 'mm_ff_4',
      round: 0,
      roundName: 'First Four',
      region: 'First Four',
      slot: 4,
      seedA: 11,
      seedB: 11,
      teamAId: lowest4AL[2]?.teamId ?? null,
      teamBId: lowest4AL[3]?.teamId ?? null,
      winnerId: null,
      nextMatchupId: 'mm_Midwest_r1_5',
      nextSlot: 'B',
    },
  );

  // Standard NCAA Bracket Seed Pairings per Region
  const r64Pairs: [number, number][] = [
    [1, 16],
    [8, 9],
    [5, 12],
    [4, 13],
    [6, 11],
    [3, 14],
    [7, 10],
    [2, 15],
  ];

  for (const reg of regions) {
    const slots = regionSeeds[reg];
    // Round 1: Round of 64 (8 games)
    r64Pairs.forEach(([sA, sB], idx) => {
      const slotNum = idx + 1;
      const nextSlotNum = Math.ceil(slotNum / 2);
      matchups.push({
        id: `mm_${reg}_r1_${slotNum}`,
        round: 1,
        roundName: 'Round of 64',
        region: reg,
        slot: slotNum,
        seedA: sA,
        seedB: sB,
        teamAId: slots[sA - 1],
        teamBId: slots[sB - 1],
        winnerId: null,
        nextMatchupId: `mm_${reg}_r2_${nextSlotNum}`,
        nextSlot: slotNum % 2 === 1 ? 'A' : 'B',
      });
    });

    // Round 2: Round of 32 (4 games)
    for (let s = 1; s <= 4; s++) {
      matchups.push({
        id: `mm_${reg}_r2_${s}`,
        round: 2,
        roundName: 'Round of 32',
        region: reg,
        slot: s,
        teamAId: null,
        teamBId: null,
        winnerId: null,
        nextMatchupId: `mm_${reg}_r3_${Math.ceil(s / 2)}`,
        nextSlot: s % 2 === 1 ? 'A' : 'B',
      });
    }

    // Round 3: Sweet 16 (2 games)
    for (let s = 1; s <= 2; s++) {
      matchups.push({
        id: `mm_${reg}_r3_${s}`,
        round: 3,
        roundName: 'Sweet 16',
        region: reg,
        slot: s,
        teamAId: null,
        teamBId: null,
        winnerId: null,
        nextMatchupId: `mm_${reg}_r4_1`,
        nextSlot: s === 1 ? 'A' : 'B',
      });
    }

    // Round 4: Elite Eight (1 game)
    const ffGame = reg === 'East' || reg === 'West' ? 'mm_r5_1' : 'mm_r5_2';
    const ffSlot = reg === 'East' || reg === 'South' ? 'A' : 'B';
    matchups.push({
      id: `mm_${reg}_r4_1`,
      round: 4,
      roundName: 'Elite Eight',
      region: reg,
      slot: 1,
      teamAId: null,
      teamBId: null,
      winnerId: null,
      nextMatchupId: ffGame,
      nextSlot: ffSlot,
    });
  }

  // Round 5: Final Four (2 games) & Round 6: National Championship
  matchups.push(
    {
      id: 'mm_r5_1',
      round: 5,
      roundName: 'Final Four',
      region: 'Final Four',
      slot: 1,
      teamAId: null,
      teamBId: null,
      winnerId: null,
      nextMatchupId: 'mm_r6_1',
      nextSlot: 'A',
    },
    {
      id: 'mm_r5_2',
      round: 5,
      roundName: 'Final Four',
      region: 'Final Four',
      slot: 2,
      teamAId: null,
      teamBId: null,
      winnerId: null,
      nextMatchupId: 'mm_r6_1',
      nextSlot: 'B',
    },
    {
      id: 'mm_r6_1',
      round: 6,
      roundName: 'National Championship',
      region: 'Final Four',
      slot: 1,
      teamAId: null,
      teamBId: null,
      winnerId: null,
    },
  );

  const selection: MarchMadnessSelection = {
    autoQualifiers: aqList.map((a) => ({
      conferenceId: a.conferenceId,
      teamId: a.teamId,
      seed: seedsMeta[a.teamId]?.seed ?? 16,
    })),
    atLarge: atLargeSelected.map((a) => ({
      teamId: a.teamId,
      seed: seedsMeta[a.teamId]?.seed ?? 11,
      resumeScore: Number(a.score.toFixed(1)),
    })),
    lastFourIn,
    firstFourOut,
    seeds: seedsMeta,
  };

  return {
    seasonLabel: state.seasonLabel,
    selection,
    matchups,
    championId: null,
    mopPlayerId: null,
    completed: false,
  };
}

export function simulateMarchMadnessRound(state: CareerState, roundNumber?: number): void {
  if (!state.marchMadness) {
    state.marchMadness = buildMarchMadnessBracket(state);
  }
  const mm = state.marchMadness;
  if (mm.completed) return;

  const nextUnplayedRound =
    roundNumber ??
    mm.matchups.reduce((minR, m) => (!m.winnerId ? Math.min(minR, m.round) : minR), 99);
  if (nextUnplayedRound > 6) {
    mm.completed = true;
    return;
  }

  const games = mm.matchups.filter((m) => m.round === nextUnplayedRound && !m.winnerId);
  for (const m of games) {
    simulateTournamentMatchup(state, m, 'NCAA Tournament', true);
    if (m.nextMatchupId && m.winnerId) {
      const next = mm.matchups.find((x) => x.id === m.nextMatchupId);
      if (next) {
        const winSeed = m.winnerId === m.teamAId ? m.seedA : m.seedB;
        if (m.nextSlot === 'A') {
          next.teamAId = m.winnerId;
          next.seedA = winSeed;
        } else {
          next.teamBId = m.winnerId;
          next.seedB = winSeed;
        }
      }
    }
  }

  const final = mm.matchups.find((m) => m.round === 6);
  if (final?.winnerId) {
    mm.championId = final.winnerId;
    if (final.boxScoreId && state.boxScores[final.boxScoreId]) {
      mm.mopPlayerId = state.boxScores[final.boxScoreId].mvpPlayerId;
    }
    const champTeam = state.collegeTeams[final.winnerId];
    if (champTeam) champTeam.nationalChampionships += 1;
    mm.completed = true;
  }
}

export function simulateFullMarchMadness(state: CareerState): void {
  if (!state.marchMadness) state.marchMadness = buildMarchMadnessBracket(state);
  for (let r = 0; r <= 6; r++) {
    simulateMarchMadnessRound(state, r);
  }
}

// =========================================================================
// NBA CUP, ALL-STAR WEEKEND, PLAY-IN, AND BEST-OF-7 NBA PLAYOFFS
// =========================================================================

export function resolveNBACupKnockout(state: CareerState): NBACupState {
  const teams = Object.values(state.nbaTeams);
  const groups: Record<string, string[]> = {};
  for (const t of teams) {
    if (!groups[t.cupGroup]) groups[t.cupGroup] = [];
    groups[t.cupGroup].push(t.id);
  }

  const sortCup = (ids: string[]) =>
    [...ids].sort((a, b) => {
      const tA = state.nbaTeams[a];
      const tB = state.nbaTeams[b];
      if (tB.cupWins !== tA.cupWins) return tB.cupWins - tA.cupWins;
      return tB.cupPointDiff - tA.cupPointDiff;
    });

  const pickConfQualifiers = (prefix: 'East' | 'West'): string[] => {
    const winners: string[] = [];
    const runnersUp: string[] = [];
    for (const grp of [`${prefix} Group A`, `${prefix} Group B`, `${prefix} Group C`]) {
      const ranked = sortCup(groups[grp] ?? []);
      if (ranked[0]) winners.push(ranked[0]);
      if (ranked[1]) runnersUp.push(ranked[1]);
    }
    const wildcard = sortCup(runnersUp)[0];
    return sortCup([...winners, ...(wildcard ? [wildcard] : [])]).slice(0, 4);
  };

  const east4 = pickConfQualifiers('East');
  const west4 = pickConfQualifiers('West');

  const matchups: TournamentMatchup[] = [
    { id: 'cup_eq1', round: 1, roundName: 'Quarterfinal', slot: 1, seedA: 1, seedB: 4, teamAId: east4[0] ?? null, teamBId: east4[3] ?? null, winnerId: null, nextMatchupId: 'cup_es', nextSlot: 'A' },
    { id: 'cup_eq2', round: 1, roundName: 'Quarterfinal', slot: 2, seedA: 2, seedB: 3, teamAId: east4[1] ?? null, teamBId: east4[2] ?? null, winnerId: null, nextMatchupId: 'cup_es', nextSlot: 'B' },
    { id: 'cup_wq1', round: 1, roundName: 'Quarterfinal', slot: 3, seedA: 1, seedB: 4, teamAId: west4[0] ?? null, teamBId: west4[3] ?? null, winnerId: null, nextMatchupId: 'cup_ws', nextSlot: 'A' },
    { id: 'cup_wq2', round: 1, roundName: 'Quarterfinal', slot: 4, seedA: 2, seedB: 3, teamAId: west4[1] ?? null, teamBId: west4[2] ?? null, winnerId: null, nextMatchupId: 'cup_ws', nextSlot: 'B' },
    { id: 'cup_es', round: 2, roundName: 'Semifinal', slot: 1, teamAId: null, teamBId: null, winnerId: null, nextMatchupId: 'cup_final', nextSlot: 'A' },
    { id: 'cup_ws', round: 2, roundName: 'Semifinal', slot: 2, teamAId: null, teamBId: null, winnerId: null, nextMatchupId: 'cup_final', nextSlot: 'B' },
    { id: 'cup_final', round: 3, roundName: 'NBA Cup Championship', slot: 1, teamAId: null, teamBId: null, winnerId: null },
  ];

  for (let r = 1; r <= 3; r++) {
    for (const m of matchups.filter((x) => x.round === r)) {
      simulateTournamentMatchup(state, m, 'NBA Cup', true);
      if (m.nextMatchupId && m.winnerId) {
        const next = matchups.find((x) => x.id === m.nextMatchupId);
        if (next) {
          if (m.nextSlot === 'A') next.teamAId = m.winnerId;
          else next.teamBId = m.winnerId;
        }
      }
    }
  }

  const final = matchups.find((m) => m.id === 'cup_final');
  const mvpId = final?.boxScoreId ? state.boxScores[final.boxScoreId]?.mvpPlayerId ?? null : null;

  return {
    seasonLabel: state.seasonLabel,
    groups,
    knockoutMatchups: matchups,
    championId: final?.winnerId ?? null,
    mvpPlayerId: mvpId,
    completed: true,
  };
}

export function runAllStarWeekend(state: CareerState): AllStarWeekendState {
  const nbaPlayers = Object.values(state.players).filter((p) => p.league === 'NBA');
  const scoreAllStar = (p: Player) => {
    const g = Math.max(1, p.seasonStats.gamesPlayed);
    const ppg = p.seasonStats.points / g;
    const rpg = p.seasonStats.rebounds / g;
    const apg = p.seasonStats.assists / g;
    const popBonus = p.isUser ? state.myPlayer.fanPopularity * 0.12 : 0;
    return ppg * 1.45 + rpg * 0.65 + apg * 0.95 + p.overall * 0.45 + popBonus;
  };

  const eastPool = nbaPlayers
    .filter((p) => state.nbaTeams[p.teamId]?.conference === 'Eastern')
    .sort((a, b) => scoreAllStar(b) - scoreAllStar(a));
  const westPool = nbaPlayers
    .filter((p) => state.nbaTeams[p.teamId]?.conference === 'Western')
    .sort((a, b) => scoreAllStar(b) - scoreAllStar(a));

  const east12 = eastPool.slice(0, 12);
  const west12 = westPool.slice(0, 12);

  const user = state.players[state.myPlayer.playerId];
  const userSelected =
    user && (east12.some((p) => p.id === user.id) || west12.some((p) => p.id === user.id));
  if (userSelected) {
    state.myPlayer.allStarSelections += 1;
  }

  const userFanVotes =
    user && user.league === 'NBA'
      ? Math.round(scoreAllStar(user) * 48000 + state.myPlayer.fanPopularity * 18000)
      : 0;

  // Simulate All-Star Game
  const asgBox = simulateBasketballGame({
    gameId: `asg_${state.seasonYear}`,
    date: state.currentDate,
    seasonLabel: state.seasonLabel,
    league: 'NBA',
    competitionType: 'All-Star Game',
    neutralSite: true,
    home: {
      id: 'allstar_east',
      name: 'Eastern All-Stars',
      abbr: 'EST',
      pace: 108,
      coachingStyle: 'Fast Pace',
      roster: east12,
    },
    away: {
      id: 'allstar_west',
      name: 'Western All-Stars',
      abbr: 'WST',
      pace: 108,
      coachingStyle: 'Fast Pace',
      roster: west12,
    },
  });
  state.boxScores[asgBox.gameId] = asgBox;
  // Record All-Star Game strictly in ALL_STAR competition bucket (never seasonStats or careerStats)
  for (const [sideTeamId, sideLines] of [
    [asgBox.home.teamId, asgBox.home.players],
    [asgBox.away.teamId, asgBox.away.players],
  ] as const) {
    for (const line of sideLines) {
      const p = state.players[line.playerId];
      if (p) {
        applyBoxScoreToPlayer(p, line, {
          gameId: asgBox.gameId,
          teamId: sideTeamId,
          league: 'NBA',
          competitionType: 'All-Star Game',
        });
      }
    }
  }

  // 3-Point Contest (top 6 shooters)
  const shooters = [...nbaPlayers]
    .sort((a, b) => b.attributes.threePointShot - a.attributes.threePointShot)
    .slice(0, 6);
  const threeResults = shooters
    .map((p) => ({
      id: p.id,
      score: Math.min(40, Math.round(16 + (p.attributes.threePointShot - 75) * 0.55 + Math.random() * 8)),
    }))
    .sort((a, b) => b.score - a.score);

  // Slam Dunk Contest (top 4 dunkers)
  const dunkers = [...nbaPlayers]
    .sort((a, b) => b.attributes.drivingDunk + b.attributes.vertical - (a.attributes.drivingDunk + a.attributes.vertical))
    .slice(0, 4);
  const dunkResults = dunkers
    .map((p) => ({
      id: p.id,
      score: Math.min(100, Math.round(82 + (p.attributes.drivingDunk + p.attributes.vertical - 150) * 0.25 + Math.random() * 10)),
    }))
    .sort((a, b) => b.score - a.score);

  return {
    seasonLabel: state.seasonLabel,
    completed: true,
    eastStarters: east12.slice(0, 5).map((p) => p.id),
    eastReserves: east12.slice(5, 12).map((p) => p.id),
    westStarters: west12.slice(0, 5).map((p) => p.id),
    westReserves: west12.slice(5, 12).map((p) => p.id),
    userFanVotes,
    gameScore: { east: asgBox.home.points, west: asgBox.away.points },
    allStarMvpId: asgBox.mvpPlayerId,
    threePointWinnerId: threeResults[0]?.id,
    threePointScore: threeResults[0]?.score,
    dunkWinnerId: dunkResults[0]?.id,
    dunkScore: dunkResults[0]?.score,
  };
}

export function buildAndRunNBAPlayIn(state: CareerState): NBAPlayoffsState {
  const east = sortNBAStandings(
    Object.values(state.nbaTeams).filter((t) => t.conference === 'Eastern'),
  );
  const west = sortNBAStandings(
    Object.values(state.nbaTeams).filter((t) => t.conference === 'Western'),
  );

  const playInMatchups: PlayInMatchup[] = [];

  const simPlayInGame = (
    id: string,
    conference: 'Eastern' | 'Western',
    label: string,
    teamA: NBATeam,
    teamB: NBATeam,
  ): PlayInMatchup => {
    const userTeamId = state.players[state.myPlayer.playerId]?.teamId;
    const box = simulateBasketballGame({
      gameId: `playin_${state.seasonYear}_${id}`,
      date: state.currentDate,
      seasonLabel: state.seasonLabel,
      league: 'NBA',
      competitionType: 'NBA Play-In',
      neutralSite: false,
      importance: 1.15,
      home: {
        id: teamA.id,
        name: teamA.fullName,
        abbr: teamA.abbr,
        pace: teamA.pace,
        coachingStyle: teamA.coachingStyle,
        roster: getTeamRoster(state.players, teamA.id),
        userRoleOverride: teamA.id === userTeamId ? state.myPlayer.manualRoleOverride : null,
        coachTrust: state.myPlayer.coachTrust,
      },
      away: {
        id: teamB.id,
        name: teamB.fullName,
        abbr: teamB.abbr,
        pace: teamB.pace,
        coachingStyle: teamB.coachingStyle,
        roster: getTeamRoster(state.players, teamB.id),
        userRoleOverride: teamB.id === userTeamId ? state.myPlayer.manualRoleOverride : null,
        coachTrust: state.myPlayer.coachTrust,
      },
    });
    state.boxScores[box.gameId] = box;
    // Record NBA Play-In strictly in NBA_PLAY_IN competition bucket (never regular-season GP!)
    for (const [sideTeamId, sideLines] of [
      [box.home.teamId, box.home.players],
      [box.away.teamId, box.away.players],
    ] as const) {
      for (const line of sideLines) {
        const p = state.players[line.playerId];
        if (p) {
          applyBoxScoreToPlayer(p, line, {
            gameId: box.gameId,
            teamId: sideTeamId,
            league: 'NBA',
            competitionType: 'NBA Play-In',
          });
        }
      }
    }
    const winnerId = box.home.points >= box.away.points ? teamA.id : teamB.id;
    const loserId = winnerId === teamA.id ? teamB.id : teamA.id;
    return {
      id,
      conference,
      label,
      teamAId: teamA.id,
      teamBId: teamB.id,
      scoreA: box.home.points,
      scoreB: box.away.points,
      winnerId,
      loserId,
      boxScoreId: box.gameId,
    };
  };

  const resolveConf = (conf: 'Eastern' | 'Western', ranked: NBATeam[]): string[] => {
    const g78 = simPlayInGame(`${conf.toLowerCase()}_78`, conf, `${conf} 7 vs 8`, ranked[6], ranked[7]);
    const g910 = simPlayInGame(`${conf.toLowerCase()}_910`, conf, `${conf} 9 vs 10`, ranked[8], ranked[9]);
    const g8th = simPlayInGame(
      `${conf.toLowerCase()}_8th`,
      conf,
      `${conf} #8 Seed Game`,
      state.nbaTeams[g78.loserId!],
      state.nbaTeams[g910.winnerId!],
    );
    playInMatchups.push(g78, g910, g8th);
    return [...ranked.slice(0, 6).map((t) => t.id), g78.winnerId!, g8th.winnerId!];
  };

  const eastSeeds = resolveConf('Eastern', east);
  const westSeeds = resolveConf('Western', west);

  // Build First Round Best-of-7 Series (1v8, 4v5, 3v6, 2v7)
  const pairs: [number, number][] = [
    [1, 8],
    [4, 5],
    [3, 6],
    [2, 7],
  ];
  const series: PlayoffSeries[] = [];

  for (const [h, l] of pairs) {
    series.push({
      id: `po_east_r1_${h}v${l}`,
      round: 1,
      conference: 'Eastern',
      highSeed: h,
      lowSeed: l,
      highTeamId: eastSeeds[h - 1],
      lowTeamId: eastSeeds[l - 1],
      highWins: 0,
      lowWins: 0,
      winnerId: null,
      games: [],
    });
    series.push({
      id: `po_west_r1_${h}v${l}`,
      round: 1,
      conference: 'Western',
      highSeed: h,
      lowSeed: l,
      highTeamId: westSeeds[h - 1],
      lowTeamId: westSeeds[l - 1],
      highWins: 0,
      lowWins: 0,
      winnerId: null,
      games: [],
    });
  }

  return {
    seasonLabel: state.seasonLabel,
    playInCompleted: true,
    playInMatchups,
    eastSeeds,
    westSeeds,
    series,
    championId: null,
    finalsMvpId: null,
    completed: false,
  };
}

export function simulatePlayoffSeriesToCompletion(
  state: CareerState,
  series: PlayoffSeries,
): void {
  if (series.winnerId) return;
  const highTeam = state.nbaTeams[series.highTeamId];
  const lowTeam = state.nbaTeams[series.lowTeamId];
  if (!highTeam || !lowTeam) return;

  const userTeamId = state.players[state.myPlayer.playerId]?.teamId;
  // Standard 2-2-1-1-1 home court format
  const homePattern = [true, true, false, false, true, false, true];

  while (series.highWins < 4 && series.lowWins < 4) {
    const gNum = series.games.length + 1;
    const highIsHome = homePattern[gNum - 1] ?? true;
    const homeTeam = highIsHome ? highTeam : lowTeam;
    const awayTeam = highIsHome ? lowTeam : highTeam;

    const box = simulateBasketballGame({
      gameId: `po_${state.seasonYear}_${series.id}_g${gNum}`,
      date: state.currentDate,
      seasonLabel: state.seasonLabel,
      league: 'NBA',
      competitionType: series.round === 4 ? 'NBA Finals' : 'NBA Playoffs',
      neutralSite: false,
      importance: series.round === 4 ? 1.25 : 1.15,
      home: {
        id: homeTeam.id,
        name: homeTeam.fullName,
        abbr: homeTeam.abbr,
        pace: homeTeam.pace,
        coachingStyle: homeTeam.coachingStyle,
        roster: getTeamRoster(state.players, homeTeam.id),
        userRoleOverride: homeTeam.id === userTeamId ? state.myPlayer.manualRoleOverride : null,
        coachTrust: state.myPlayer.coachTrust,
      },
      away: {
        id: awayTeam.id,
        name: awayTeam.fullName,
        abbr: awayTeam.abbr,
        pace: awayTeam.pace,
        coachingStyle: awayTeam.coachingStyle,
        roster: getTeamRoster(state.players, awayTeam.id),
        userRoleOverride: awayTeam.id === userTeamId ? state.myPlayer.manualRoleOverride : null,
        coachTrust: state.myPlayer.coachTrust,
      },
    });

    state.boxScores[box.gameId] = box;
    const homeWon = box.home.points >= box.away.points;
    const highWon = highIsHome ? homeWon : !homeWon;
    if (highWon) series.highWins++;
    else series.lowWins++;

    series.games.push({
      gameNumber: gNum,
      homeTeamId: homeTeam.id,
      homeScore: box.home.points,
      awayScore: box.away.points,
      boxScoreId: box.gameId,
    });

    for (const [sideTeamId, sideLines] of [
      [box.home.teamId, box.home.players],
      [box.away.teamId, box.away.players],
    ] as const) {
      for (const line of sideLines) {
        const p = state.players[line.playerId];
        if (p) {
          applyBoxScoreToPlayer(p, line, {
            gameId: box.gameId,
            teamId: sideTeamId,
            league: 'NBA',
            competitionType: series.round === 4 ? 'NBA Finals' : 'NBA Playoffs',
          });
        }
      }
    }
    updateLeagueRecordsFromBoxScore(state, box);
  }

  series.winnerId = series.highWins === 4 ? series.highTeamId : series.lowTeamId;
}

export function advanceNBAPlayoffsRound(state: CareerState): void {
  if (!state.nbaPlayoffs) {
    state.nbaPlayoffs = buildAndRunNBAPlayIn(state);
  }
  const po = state.nbaPlayoffs;
  if (po.completed) return;

  const activeRound = po.series.reduce<number>((m, s) => Math.max(m, s.round), 1) as 1 | 2 | 3 | 4;
  const currentSeries = po.series.filter((s) => s.round === activeRound);
  for (const s of currentSeries) {
    simulatePlayoffSeriesToCompletion(state, s);
  }

  if (activeRound === 1) {
    const eastR1 = currentSeries.filter((s) => s.conference === 'Eastern');
    const westR1 = currentSeries.filter((s) => s.conference === 'Western');
    po.series.push(
      {
        id: 'po_east_r2_1',
        round: 2,
        conference: 'Eastern',
        highSeed: eastR1[0].winnerId === eastR1[0].highTeamId ? eastR1[0].highSeed : eastR1[0].lowSeed,
        lowSeed: eastR1[1].winnerId === eastR1[1].highTeamId ? eastR1[1].highSeed : eastR1[1].lowSeed,
        highTeamId: eastR1[0].winnerId!,
        lowTeamId: eastR1[1].winnerId!,
        highWins: 0,
        lowWins: 0,
        winnerId: null,
        games: [],
      },
      {
        id: 'po_east_r2_2',
        round: 2,
        conference: 'Eastern',
        highSeed: eastR1[2].winnerId === eastR1[2].highTeamId ? eastR1[2].highSeed : eastR1[2].lowSeed,
        lowSeed: eastR1[3].winnerId === eastR1[3].highTeamId ? eastR1[3].highSeed : eastR1[3].lowSeed,
        highTeamId: eastR1[2].winnerId!,
        lowTeamId: eastR1[3].winnerId!,
        highWins: 0,
        lowWins: 0,
        winnerId: null,
        games: [],
      },
      {
        id: 'po_west_r2_1',
        round: 2,
        conference: 'Western',
        highSeed: westR1[0].winnerId === westR1[0].highTeamId ? westR1[0].highSeed : westR1[0].lowSeed,
        lowSeed: westR1[1].winnerId === westR1[1].highTeamId ? westR1[1].highSeed : westR1[1].lowSeed,
        highTeamId: westR1[0].winnerId!,
        lowTeamId: westR1[1].winnerId!,
        highWins: 0,
        lowWins: 0,
        winnerId: null,
        games: [],
      },
      {
        id: 'po_west_r2_2',
        round: 2,
        conference: 'Western',
        highSeed: westR1[2].winnerId === westR1[2].highTeamId ? westR1[2].highSeed : westR1[2].lowSeed,
        lowSeed: westR1[3].winnerId === westR1[3].highTeamId ? westR1[3].highSeed : westR1[3].lowSeed,
        highTeamId: westR1[2].winnerId!,
        lowTeamId: westR1[3].winnerId!,
        highWins: 0,
        lowWins: 0,
        winnerId: null,
        games: [],
      },
    );
  } else if (activeRound === 2) {
    const eastR2 = currentSeries.filter((s) => s.conference === 'Eastern');
    const westR2 = currentSeries.filter((s) => s.conference === 'Western');
    po.series.push(
      {
        id: 'po_east_r3',
        round: 3,
        conference: 'Eastern',
        highSeed: eastR2[0].winnerId === eastR2[0].highTeamId ? eastR2[0].highSeed : eastR2[0].lowSeed,
        lowSeed: eastR2[1].winnerId === eastR2[1].highTeamId ? eastR2[1].highSeed : eastR2[1].lowSeed,
        highTeamId: eastR2[0].winnerId!,
        lowTeamId: eastR2[1].winnerId!,
        highWins: 0,
        lowWins: 0,
        winnerId: null,
        games: [],
      },
      {
        id: 'po_west_r3',
        round: 3,
        conference: 'Western',
        highSeed: westR2[0].winnerId === westR2[0].highTeamId ? westR2[0].highSeed : westR2[0].lowSeed,
        lowSeed: westR2[1].winnerId === westR2[1].highTeamId ? westR2[1].highSeed : westR2[1].lowSeed,
        highTeamId: westR2[0].winnerId!,
        lowTeamId: westR2[1].winnerId!,
        highWins: 0,
        lowWins: 0,
        winnerId: null,
        games: [],
      },
    );
  } else if (activeRound === 3) {
    const eastChamp = currentSeries.find((s) => s.conference === 'Eastern')!.winnerId!;
    const westChamp = currentSeries.find((s) => s.conference === 'Western')!.winnerId!;
    po.series.push({
      id: 'po_finals',
      round: 4,
      conference: 'Finals',
      highSeed: 1,
      lowSeed: 1,
      highTeamId: eastChamp,
      lowTeamId: westChamp,
      highWins: 0,
      lowWins: 0,
      winnerId: null,
      games: [],
    });
  } else if (activeRound === 4) {
    const finals = currentSeries[0];
    po.championId = finals.winnerId;
    if (po.championId && state.nbaTeams[po.championId]) {
      state.nbaTeams[po.championId].championships += 1;
    }
    // Finals MVP = best average game score across finals games on winning team
    const fScores: Record<string, number> = {};
    for (const g of finals.games) {
      const box = state.boxScores[g.boxScoreId];
      if (!box) continue;
      const winBox = box.home.teamId === finals.winnerId ? box.home : box.away;
      for (const pl of winBox.players) {
        fScores[pl.playerId] = (fScores[pl.playerId] ?? 0) + pl.gameScore;
      }
    }
    const fmvp = Object.entries(fScores).sort((a, b) => b[1] - a[1])[0];
    po.finalsMvpId = fmvp?.[0] ?? null;
    po.completed = true;
  }
}

export function simulateFullNBAPlayoffs(state: CareerState): void {
  if (!state.nbaPlayoffs) state.nbaPlayoffs = buildAndRunNBAPlayIn(state);
  for (let i = 0; i < 4; i++) {
    advanceNBAPlayoffsRound(state);
  }
}
