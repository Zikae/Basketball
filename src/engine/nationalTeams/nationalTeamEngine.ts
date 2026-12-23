import { GameBoxScore } from '../../types/basketball';
import {
  CallupDecision,
  EligibilityStatus,
  GroupStandingRow,
  InternationalTournamentResult,
  InternationalTournamentType,
  MedalTableRow,
  NationalTeam,
  UniversePlayer,
  WomensBracketMatchup,
} from '../../types/universe';
import { simulateBasketballGame } from '../simulation/matchEngine';

export function evaluateNationalTeamEligibility(
  player: UniversePlayer,
  team: NationalTeam,
): { status: EligibilityStatus; explanation: string } {
  if (player.gender !== team.gender) {
    return {
      status: 'INELIGIBLE',
      explanation: `Division mismatch (${player.gender === 'M' ? "Men's" : "Women's"} player cannot be registered for ${team.gender === 'M' ? "Men's" : "Women's"} squad).`,
    };
  }
  if (player.nationalityCode === team.countryCode) {
    if (player.naturalizedForCode === team.countryCode) {
      if (team.naturalizedPlayerId && team.naturalizedPlayerId !== player.id) {
        return {
          status: 'INELIGIBLE',
          explanation: 'FIBA limits each senior roster to one naturalized player; slot is already occupied.',
        };
      }
      return {
        status: 'NATURALIZED_SLOT',
        explanation: 'Eligible under FIBA single naturalized-player roster rule.',
      };
    }
    return {
      status: 'CITIZEN_ELIGIBLE',
      explanation: 'Eligible by primary citizenship prior to age 16 under FIBA Internal Regulations.',
    };
  }
  if (player.secondaryNationalityCode === team.countryCode) {
    return {
      status: 'DUAL_ELIGIBLE',
      explanation: 'Dual-citizenship eligible subject to FIBA federation release confirmation.',
    };
  }
  return {
    status: 'INELIGIBLE',
    explanation: `Player nationality (${player.nationalityCode}) does not match ${team.countryName} (${team.countryCode}).`,
  };
}

export function evaluatePlayerCallup(
  player: UniversePlayer,
  team: NationalTeam,
  allPlayers: Record<string, UniversePlayer>,
  hasClubConflict = false,
): CallupDecision {
  const elig = evaluateNationalTeamEligibility(player, team);
  if (elig.status === 'INELIGIBLE') {
    return {
      playerId: player.id,
      playerName: `${player.firstName} ${player.lastName}`,
      countryCode: team.countryCode,
      gender: team.gender,
      selected: false,
      eligibility: elig.status,
      reason: elig.explanation,
      roleProjection: 'Not Eligible',
      clubWindowConflictChecked: true,
    };
  }

  if (hasClubConflict) {
    return {
      playerId: player.id,
      playerName: `${player.firstName} ${player.lastName}`,
      countryCode: team.countryCode,
      gender: team.gender,
      selected: false,
      eligibility: elig.status,
      reason: 'Unavailable due to conflicting domestic/continental club playoff window (zero-conflict scheduler enforced).',
      roleProjection: 'Deferred to Summer Window',
      clubWindowConflictChecked: true,
    };
  }

  if (player.injury) {
    return {
      playerId: player.id,
      playerName: `${player.firstName} ${player.lastName}`,
      countryCode: team.countryCode,
      gender: team.gender,
      selected: false,
      eligibility: elig.status,
      reason: `Medical staff held player out of training camp (${player.injury.type}).`,
      roleProjection: 'Medical Excusal',
      clubWindowConflictChecked: true,
    };
  }

  const samePosPeers = team.rosterIds
    .map((id) => allPlayers[id])
    .filter((p) => p && p.position === player.position)
    .sort((a, b) => b.overall - a.overall);
  const cutoff = samePosPeers[1]?.overall ?? 78;

  if (player.overall >= cutoff - 2) {
    const starterCutoff = samePosPeers[0]?.overall ?? 85;
    return {
      playerId: player.id,
      playerName: `${player.firstName} ${player.lastName}`,
      countryCode: team.countryCode,
      gender: team.gender,
      selected: true,
      eligibility: elig.status,
      reason: `Earned 12-player senior roster spot (${player.overall} OVR clears ${team.countryName} ${player.position} camp threshold of ${cutoff - 2}).`,
      roleProjection: player.overall >= starterCutoff ? 'Starting Five' : 'Key Tournament Rotation',
      clubWindowConflictChecked: true,
    };
  }

  return {
    playerId: player.id,
    playerName: `${player.firstName} ${player.lastName}`,
    countryCode: team.countryCode,
    gender: team.gender,
    selected: false,
    eligibility: elig.status,
    reason: `Cut after training camp: ${team.countryName} has deeper ${player.position} depth (${samePosPeers[0]?.firstName ?? ''} ${samePosPeers[0]?.lastName ?? ''} ${cutoff}+ OVR).`,
    roleProjection: 'Select Team / Reserve Pool',
    clubWindowConflictChecked: true,
  };
}

export function simulateInternationalTournament(params: {
  type: InternationalTournamentType;
  gender: 'M' | 'W';
  year: number;
  teams: Record<string, NationalTeam>;
  players: Record<string, UniversePlayer>;
  seedOffset?: number;
}): InternationalTournamentResult {
  const { type, gender, year, teams, players, seedOffset = 404 } = params;

  const eligibleTeams = Object.values(teams)
    .filter((t) => t.gender === gender)
    .sort((a, b) => a.fibaRank - b.fibaRank)
    .slice(0, 8);

  const tournamentNames: Record<InternationalTournamentType, string> = {
    OLYMPICS: `${year} Olympic Basketball Tournament (${gender === 'M' ? "Men's" : "Women's"})`,
    FIBA_WORLD_CUP: `${year} FIBA Basketball World Cup (${gender === 'M' ? "Men's" : "Women's"})`,
    EUROBASKET: `${year} FIBA EuroBasket (${gender === 'M' ? "Men's" : "Women's"})`,
    AMERICUP: `${year} FIBA AmeriCup (${gender === 'M' ? "Men's" : "Women's"})`,
    ASIACUP: `${year} FIBA Asia Cup (${gender === 'M' ? "Men's" : "Women's"})`,
    AFROBASKET: `${year} FIBA AfroBasket (${gender === 'M' ? "Men's" : "Women's"})`,
    U19_WORLD_CUP: `${year} FIBA U19 World Cup (${gender === 'M' ? "Men's" : "Women's"})`,
  };

  const hostCity =
    type === 'OLYMPICS' ? 'Los Angeles' : type === 'FIBA_WORLD_CUP' ? 'Doha' : 'Madrid';

  // Split 8 qualified nations into Group A & Group B (snake seeding)
  const groupA = [eligibleTeams[0], eligibleTeams[3], eligibleTeams[4], eligibleTeams[7]];
  const groupB = [eligibleTeams[1], eligibleTeams[2], eligibleTeams[5], eligibleTeams[6]];

  const standingsMap: Record<string, GroupStandingRow> = {};
  for (const [grpLabel, grpTeams] of [
    ['Group A', groupA],
    ['Group B', groupB],
  ] as const) {
    for (const t of grpTeams) {
      standingsMap[t.id] = {
        teamId: t.id,
        countryName: t.countryName,
        group: grpLabel,
        wins: 0,
        losses: 0,
        pointsFor: 0,
        pointsAgainst: 0,
        pointDiff: 0,
        fibaPoints: 0,
      };
    }
  }

  const boxScores: GameBoxScore[] = [];
  const playerAgg: Record<string, { name: string; countryCode: string; pts: number; reb: number; ast: number; gp: number }> = {};

  const recordBoxStats = (box: GameBoxScore, teamA: NationalTeam, teamB: NationalTeam) => {
    for (const [side, tm] of [
      [box.home, teamA],
      [box.away, teamB],
    ] as const) {
      for (const p of side.players) {
        if (!playerAgg[p.playerId]) {
          playerAgg[p.playerId] = {
            name: p.playerName,
            countryCode: tm.countryCode,
            pts: 0,
            reb: 0,
            ast: 0,
            gp: 0,
          };
        }
        playerAgg[p.playerId].pts += p.points;
        playerAgg[p.playerId].reb += p.rebounds;
        playerAgg[p.playerId].ast += p.assists;
        playerAgg[p.playerId].gp += 1;
      }
    }
  };

  let gameSeq = 0;
  for (const grpTeams of [groupA, groupB]) {
    for (let i = 0; i < grpTeams.length; i++) {
      for (let j = i + 1; j < grpTeams.length; j++) {
        gameSeq++;
        const tA = grpTeams[i];
        const tB = grpTeams[j];
        const box = simulateBasketballGame({
          gameId: `fiba_${type}_${gender}_${year}_g${gameSeq}_${seedOffset}`,
          date: `${year}-07-${String(26 + (gameSeq % 5)).padStart(2, '0')}`,
          seasonLabel: `${year}`,
          league: 'INTL',
          rulesetId: 'FIBA_NATIONAL_TEAM',
          competitionType: 'Continental Cup',
          neutralSite: true,
          home: {
            id: tA.id,
            name: tA.countryName,
            abbr: tA.countryCode,
            pace: tA.pace,
            coachingStyle: tA.coachingStyle,
            roster: tA.rosterIds.map((pid) => players[pid]).filter(Boolean),
          },
          away: {
            id: tB.id,
            name: tB.countryName,
            abbr: tB.countryCode,
            pace: tB.pace,
            coachingStyle: tB.coachingStyle,
            roster: tB.rosterIds.map((pid) => players[pid]).filter(Boolean),
          },
          importance: 1.12,
          seed: seedOffset * 500 + gameSeq,
        });
        recordBoxStats(box, tA, tB);
        const sA = standingsMap[tA.id];
        const sB = standingsMap[tB.id];
        sA.pointsFor += box.home.points;
        sA.pointsAgainst += box.away.points;
        sB.pointsFor += box.away.points;
        sB.pointsAgainst += box.home.points;
        if (box.home.points >= box.away.points) {
          sA.wins++;
          sA.fibaPoints += 2;
          sB.losses++;
          sB.fibaPoints += 1;
        } else {
          sB.wins++;
          sB.fibaPoints += 2;
          sA.losses++;
          sA.fibaPoints += 1;
        }
        sA.pointDiff = sA.pointsFor - sA.pointsAgainst;
        sB.pointDiff = sB.pointsFor - sB.pointsAgainst;
      }
    }
  }

  const sortGroup = (grp: string) =>
    Object.values(standingsMap)
      .filter((r) => r.group === grp)
      .sort((a, b) => b.fibaPoints - a.fibaPoints || b.pointDiff - a.pointDiff);

  const rankedA = sortGroup('Group A');
  const rankedB = sortGroup('Group B');

  const simKO = (
    id: string,
    round: number,
    roundName: string,
    seedA: number,
    seedB: number,
    teamA: NationalTeam,
    teamB: NationalTeam,
    detailed = false,
  ) => {
    gameSeq++;
    const box = simulateBasketballGame({
      gameId: `fiba_${type}_${gender}_${year}_${id}_${seedOffset}`,
      date: `${year}-08-${String(4 + round * 2).padStart(2, '0')}`,
      seasonLabel: `${year}`,
      league: 'INTL',
      rulesetId: 'FIBA_NATIONAL_TEAM',
      competitionType: 'Continental Cup',
      neutralSite: true,
      home: {
        id: teamA.id,
        name: teamA.countryName,
        abbr: teamA.countryCode,
        pace: teamA.pace,
        coachingStyle: teamA.coachingStyle,
        roster: teamA.rosterIds.map((pid) => players[pid]).filter(Boolean),
      },
      away: {
        id: teamB.id,
        name: teamB.countryName,
        abbr: teamB.countryCode,
        pace: teamB.pace,
        coachingStyle: teamB.coachingStyle,
        roster: teamB.rosterIds.map((pid) => players[pid]).filter(Boolean),
      },
      importance: 1.2,
      seed: seedOffset * 900 + gameSeq,
      detailed,
    });
    recordBoxStats(box, teamA, teamB);
    if (detailed) boxScores.push(box);
    const winner = box.home.points >= box.away.points ? teamA : teamB;
    const loser = winner.id === teamA.id ? teamB : teamA;
    const matchup: WomensBracketMatchup = {
      id,
      round,
      roundName,
      seedA,
      seedB,
      teamAId: teamA.id,
      teamBId: teamB.id,
      scoreA: box.home.points,
      scoreB: box.away.points,
      winnerId: winner.id,
      boxScoreId: box.gameId,
    };
    return { matchup, winner, loser, box };
  };

  // Semifinals: A1 vs B2, B1 vs A2
  const sf1 = simKO('sf1', 1, 'Semifinal', 1, 2, teams[rankedA[0].teamId], teams[rankedB[1].teamId], true);
  const sf2 = simKO('sf2', 1, 'Semifinal', 1, 2, teams[rankedB[0].teamId], teams[rankedA[1].teamId], true);
  const bronze = simKO('bronze', 2, 'Bronze Medal Game', 3, 4, sf1.loser, sf2.loser, true);
  const gold = simKO('gold', 3, 'Gold Medal Final', 1, 2, sf1.winner, sf2.winner, true);

  const allTournamentFive = Object.entries(playerAgg)
    .map(([playerId, agg]) => ({
      playerId,
      playerName: agg.name,
      countryCode: agg.countryCode,
      ppg: Number((agg.pts / Math.max(1, agg.gp)).toFixed(1)),
      rpg: Number((agg.reb / Math.max(1, agg.gp)).toFixed(1)),
      apg: Number((agg.ast / Math.max(1, agg.gp)).toFixed(1)),
      score: (agg.pts + agg.reb * 1.1 + agg.ast * 1.3) / Math.max(1, agg.gp),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ playerId, playerName, countryCode, ppg, rpg, apg }) => ({
      playerId,
      playerName,
      countryCode,
      ppg,
      rpg,
      apg,
    }));

  const mvpCandidate =
    allTournamentFive.find((p) => p.countryCode === gold.winner.countryCode) ?? allTournamentFive[0];

  return {
    id: `tourney_${type}_${gender}_${year}_${seedOffset}`,
    name: tournamentNames[type],
    type,
    gender,
    year,
    hostCity,
    calendarWindow: 'July 26 – Aug 11 (Dedicated FIBA Offseason Window — Zero Club Schedule Overlap)',
    groupStandings: [...rankedA, ...rankedB],
    knockoutMatchups: [sf1.matchup, sf2.matchup, bronze.matchup, gold.matchup],
    goldTeamId: gold.winner.id,
    silverTeamId: gold.loser.id,
    bronzeTeamId: bronze.winner.id,
    mvpPlayerId: mvpCandidate?.playerId ?? '',
    mvpPlayerName: mvpCandidate?.playerName ?? 'Tournament MVP',
    allTournamentFive,
    boxScores,
  };
}

export function applyTournamentMedals(
  medalTable: MedalTableRow[],
  result: InternationalTournamentResult,
  teams: Record<string, NationalTeam>,
): MedalTableRow[] {
  const next = medalTable.map((r) => ({ ...r }));
  const bump = (teamId: string, kind: 'gold' | 'silver' | 'bronze') => {
    const t = teams[teamId];
    if (!t) return;
    const row = next.find((r) => r.countryCode === t.countryCode && r.gender === t.gender);
    if (row) {
      row[kind] += 1;
    } else {
      next.push({
        countryCode: t.countryCode,
        countryName: t.countryName,
        gender: t.gender,
        gold: kind === 'gold' ? 1 : 0,
        silver: kind === 'silver' ? 1 : 0,
        bronze: kind === 'bronze' ? 1 : 0,
      });
    }
  };
  bump(result.goldTeamId, 'gold');
  bump(result.silverTeamId, 'silver');
  bump(result.bronzeTeamId, 'bronze');
  return next.sort((a, b) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze);
}
