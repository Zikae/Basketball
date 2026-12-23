import { GameBoxScore, Position } from '../../types/basketball';
import {
  UniversePlayer,
  WNBATeam,
  WomensAwardsSummary,
  WomensBracketMatchup,
  WomensMyPlayerState,
  WomensUniverseState,
} from '../../types/universe';
import { buildWNBADataset } from '../../data/womens/wnbaData';
import { buildWomensCollegeDataset } from '../../data/womens/womensCollegeData';
import { buildWomensIntlDataset } from '../../data/womens/womensIntlData';
import { simulateBasketballGame } from '../simulation/matchEngine';
import { createUniversePlayer } from '../universe/playerFactory';

export function createInitialWomensUniverse(seasonLabel = '2025–26'): WomensUniverseState {
  const wnba = buildWNBADataset();
  const college = buildWomensCollegeDataset();
  const intl = buildWomensIntlDataset();

  return {
    seasonLabel,
    wnbaTeams: wnba.teams,
    collegeTeams: college.teams,
    intlClubs: intl.clubs,
    players: {
      ...wnba.players,
      ...college.players,
      ...intl.players,
    },
    wnbaPlayoffs: [],
    wnbaChampionId: null,
    commissionersCupWinnerId: null,
    ncaawTournament: [],
    ncaawChampionId: null,
    euroLeagueWChampionId: null,
    awardsHistory: [],
    myPlayer: null,
    recentBoxes: [],
  };
}

function resetTeamRecord() {
  return {
    wins: 0,
    losses: 0,
    confWins: 0,
    confLosses: 0,
    homeWins: 0,
    homeLosses: 0,
    awayWins: 0,
    awayLosses: 0,
    neutralWins: 0,
    neutralLosses: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    streak: 0,
    last10: [] as ('W' | 'L')[],
    offRating: 100,
    defRating: 100,
    netRating: 0,
  };
}

export function simulateWNBASeasonAndPlayoffs(
  state: WomensUniverseState,
  seedOffset = 101,
): WomensUniverseState {
  const nextTeams: Record<string, WNBATeam> = {};
  for (const [id, t] of Object.entries(state.wnbaTeams)) {
    nextTeams[id] = { ...t, record: resetTeamRecord() };
  }

  const teamList = Object.values(nextTeams);
  const playerTotals: Record<string, { pts: number; reb: number; ast: number; stl: number; blk: number; gp: number; teamId: string }> = {};
  const recentBoxes: GameBoxScore[] = [...state.recentBoxes];

  let gameNum = 0;
  // Balanced double round-robin (24 games per team across all 13 franchises for crisp real-time client simulation)
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < teamList.length; i++) {
      for (let j = i + 1; j < teamList.length; j++) {
        gameNum++;
        const home = round % 2 === 0 ? teamList[i] : teamList[j];
        const away = round % 2 === 0 ? teamList[j] : teamList[i];
        const box = simulateBasketballGame({
          gameId: `wnba_${state.seasonLabel}_${gameNum}_${seedOffset}`,
          date: `2025-${String(5 + Math.floor(gameNum / 45)).padStart(2, '0')}-${String(1 + (gameNum % 28)).padStart(2, '0')}`,
          seasonLabel: state.seasonLabel,
          league: 'INTL',
          rulesetId: 'WNBA_PRO',
          competitionType: 'NBA Regular Season',
          home: {
            id: home.id,
            name: home.fullName,
            abbr: home.abbr,
            pace: home.pace,
            coachingStyle: home.coachingStyle,
            roster: home.rosterIds.map((pid) => state.players[pid]).filter(Boolean),
          },
          away: {
            id: away.id,
            name: away.fullName,
            abbr: away.abbr,
            pace: away.pace,
            coachingStyle: away.coachingStyle,
            roster: away.rosterIds.map((pid) => state.players[pid]).filter(Boolean),
          },
          seed: seedOffset * 1000 + gameNum,
          detailed: gameNum <= 2,
        });

        if (gameNum <= 2) recentBoxes.push(box);

        const homeWon = box.home.points > box.away.points;
        const hRec = nextTeams[home.id].record;
        const aRec = nextTeams[away.id].record;
        hRec.pointsFor += box.home.points;
        hRec.pointsAgainst += box.away.points;
        aRec.pointsFor += box.away.points;
        aRec.pointsAgainst += box.home.points;
        if (homeWon) {
          hRec.wins++;
          hRec.homeWins++;
          aRec.losses++;
          aRec.awayLosses++;
        } else {
          aRec.wins++;
          aRec.awayWins++;
          hRec.losses++;
          hRec.homeLosses++;
        }

        for (const side of [box.home, box.away]) {
          for (const p of side.players) {
            if (!playerTotals[p.playerId]) {
              playerTotals[p.playerId] = { pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, gp: 0, teamId: side.teamId };
            }
            playerTotals[p.playerId].pts += p.points;
            playerTotals[p.playerId].reb += p.rebounds;
            playerTotals[p.playerId].ast += p.assists;
            playerTotals[p.playerId].stl += p.steals;
            playerTotals[p.playerId].blk += p.blocks;
            playerTotals[p.playerId].gp += 1;
          }
        }
      }
    }
  }

  // Commissioner's Cup: Top East vs Top West
  const eastSorted = Object.values(nextTeams)
    .filter((t) => t.conference === 'Eastern')
    .sort((a, b) => b.record.wins - a.record.wins || (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst));
  const westSorted = Object.values(nextTeams)
    .filter((t) => t.conference === 'Western')
    .sort((a, b) => b.record.wins - a.record.wins || (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst));

  const cupBox = simulateBasketballGame({
    gameId: `wnba_cup_${state.seasonLabel}_${seedOffset}`,
    date: '2025-07-01',
    seasonLabel: state.seasonLabel,
    league: 'INTL',
    rulesetId: 'WNBA_PRO',
    competitionType: 'Conference Tournament',
    home: {
      id: eastSorted[0].id,
      name: eastSorted[0].fullName,
      abbr: eastSorted[0].abbr,
      pace: eastSorted[0].pace,
      coachingStyle: eastSorted[0].coachingStyle,
      roster: eastSorted[0].rosterIds.map((id) => state.players[id]).filter(Boolean),
    },
    away: {
      id: westSorted[0].id,
      name: westSorted[0].fullName,
      abbr: westSorted[0].abbr,
      pace: westSorted[0].pace,
      coachingStyle: westSorted[0].coachingStyle,
      roster: westSorted[0].rosterIds.map((id) => state.players[id]).filter(Boolean),
    },
    seed: seedOffset * 9001,
    detailed: true,
  });
  recentBoxes.push(cupBox);
  const cupWinnerId = cupBox.home.points > cupBox.away.points ? eastSorted[0].id : westSorted[0].id;
  nextTeams[cupWinnerId] = { ...nextTeams[cupWinnerId], commissionersCups: nextTeams[cupWinnerId].commissionersCups + 1 };

  // WNBA 8-Team Playoffs (1v8, 4v5, 3v6, 2v7 -> Semis -> WNBA Finals)
  const seeded = Object.values(nextTeams)
    .sort((a, b) => b.record.wins - a.record.wins || (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst))
    .slice(0, 8);

  const playoffs: WomensBracketMatchup[] = [];
  const simMatchup = (
    id: string,
    round: number,
    roundName: string,
    seedA: number,
    seedB: number,
    teamA: WNBATeam,
    teamB: WNBATeam,
    salt: number,
  ): { matchup: WomensBracketMatchup; winner: WNBATeam; box: GameBoxScore } => {
    const box = simulateBasketballGame({
      gameId: `wnba_po_${id}_${seedOffset}`,
      date: '2025-10-12',
      seasonLabel: state.seasonLabel,
      league: 'INTL',
      rulesetId: 'WNBA_PRO',
      competitionType: 'NBA Playoffs',
      home: {
        id: teamA.id,
        name: teamA.fullName,
        abbr: teamA.abbr,
        pace: teamA.pace,
        coachingStyle: teamA.coachingStyle,
        roster: teamA.rosterIds.map((pid) => state.players[pid]).filter(Boolean),
      },
      away: {
        id: teamB.id,
        name: teamB.fullName,
        abbr: teamB.abbr,
        pace: teamB.pace,
        coachingStyle: teamB.coachingStyle,
        roster: teamB.rosterIds.map((pid) => state.players[pid]).filter(Boolean),
      },
      importance: 1.15,
      seed: seedOffset * 4000 + salt,
      detailed: round === 3,
    });
    const winner = box.home.points >= box.away.points ? teamA : teamB;
    return {
      matchup: {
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
      },
      winner,
      box,
    };
  };

  const qfPairs: [number, number][] = [
    [0, 7],
    [3, 4],
    [2, 5],
    [1, 6],
  ];
  const qfWinners: { team: WNBATeam; seed: number }[] = [];
  qfPairs.forEach(([a, b], idx) => {
    const res = simMatchup(`qf_${idx + 1}`, 1, 'First Round', a + 1, b + 1, seeded[a], seeded[b], 10 + idx);
    playoffs.push(res.matchup);
    qfWinners.push({ team: res.winner, seed: res.winner.id === seeded[a].id ? a + 1 : b + 1 });
  });

  const sf1 = simMatchup('sf_1', 2, 'Semifinals', qfWinners[0].seed, qfWinners[1].seed, qfWinners[0].team, qfWinners[1].team, 30);
  const sf2 = simMatchup('sf_2', 2, 'Semifinals', qfWinners[2].seed, qfWinners[3].seed, qfWinners[2].team, qfWinners[3].team, 31);
  playoffs.push(sf1.matchup, sf2.matchup);

  const finals = simMatchup(
    'wnba_finals',
    3,
    'WNBA Finals',
    sf1.winner.id === qfWinners[0].team.id ? qfWinners[0].seed : qfWinners[1].seed,
    sf2.winner.id === qfWinners[2].team.id ? qfWinners[2].seed : qfWinners[3].seed,
    sf1.winner,
    sf2.winner,
    99,
  );
  playoffs.push(finals.matchup);
  recentBoxes.push(finals.box);

  const champId = finals.winner.id;
  nextTeams[champId] = { ...nextTeams[champId], championships: nextTeams[champId].championships + 1 };

  // Compute strictly separate WNBA Awards
  const rankedPlayers = Object.entries(playerTotals)
    .map(([pid, st]) => ({
      player: state.players[pid],
      score: (st.pts + st.reb * 1.15 + st.ast * 1.4 + (st.stl + st.blk) * 1.8) / Math.max(1, st.gp),
      defScore: (st.stl * 2.2 + st.blk * 2.5 + st.reb * 0.6) / Math.max(1, st.gp),
      teamId: st.teamId,
    }))
    .filter((x) => Boolean(x.player))
    .sort((a, b) => b.score - a.score);

  const mvp = rankedPlayers[0];
  const dpoy = [...rankedPlayers].sort((a, b) => b.defScore - a.defScore)[0];
  const roy = rankedPlayers.find((x) => x.player.age <= 23) ?? rankedPlayers[2];
  const finalsBoxWinnerSide = finals.box.home.teamId === champId ? finals.box.home : finals.box.away;
  const finalsMvp = [...finalsBoxWinnerSide.players].sort((a, b) => b.gameScore - a.gameScore)[0];

  const award: WomensAwardsSummary = {
    seasonLabel: state.seasonLabel,
    league: 'WNBA',
    mvpName: mvp ? `${mvp.player.firstName} ${mvp.player.lastName}` : 'N/A',
    mvpTeam: mvp ? nextTeams[mvp.teamId]?.fullName ?? '' : '',
    dpoyName: dpoy ? `${dpoy.player.firstName} ${dpoy.player.lastName}` : 'N/A',
    royName: roy ? `${roy.player.firstName} ${roy.player.lastName}` : 'N/A',
    coachOfYear: seeded[0].headCoach,
    championName: nextTeams[champId].fullName,
    finalsMvpName: finalsMvp?.playerName ?? 'Finals MVP',
  };

  return {
    ...state,
    wnbaTeams: nextTeams,
    wnbaPlayoffs: playoffs,
    wnbaChampionId: champId,
    commissionersCupWinnerId: cupWinnerId,
    awardsHistory: [award, ...state.awardsHistory.filter((a) => !(a.league === 'WNBA' && a.seasonLabel === state.seasonLabel))],
    recentBoxes: recentBoxes.slice(-16),
  };
}

export function simulateNCAAWTournament(
  state: WomensUniverseState,
  seedOffset = 202,
): WomensUniverseState {
  const teams = Object.values(state.collegeTeams).sort((a, b) => b.teamOverall - a.teamOverall || b.prestige - a.prestige);
  const bracket: WomensBracketMatchup[] = [];
  const nextCollege = { ...state.collegeTeams };
  const recentBoxes = [...state.recentBoxes];

  const runRound = (
    entrants: { teamId: string; seed: number }[],
    round: number,
    roundName: string,
  ): { teamId: string; seed: number }[] => {
    const winners: { teamId: string; seed: number }[] = [];
    for (let i = 0; i < entrants.length; i += 2) {
      const a = entrants[i];
      const b = entrants[i + 1];
      const teamA = nextCollege[a.teamId];
      const teamB = nextCollege[b.teamId];
      const box = simulateBasketballGame({
        gameId: `ncaaw_r${round}_${i}_${seedOffset}`,
        date: '2026-03-28',
        seasonLabel: state.seasonLabel,
        league: 'NCAA',
        rulesetId: 'NCAA_W_D1',
        competitionType: 'NCAA Tournament',
        neutralSite: true,
        home: {
          id: teamA.id,
          name: `${teamA.schoolName} ${teamA.nickname}`,
          abbr: teamA.abbr,
          pace: teamA.pace,
          coachingStyle: teamA.coachingStyle,
          roster: teamA.rosterIds.map((pid) => state.players[pid]).filter(Boolean),
        },
        away: {
          id: teamB.id,
          name: `${teamB.schoolName} ${teamB.nickname}`,
          abbr: teamB.abbr,
          pace: teamB.pace,
          coachingStyle: teamB.coachingStyle,
          roster: teamB.rosterIds.map((pid) => state.players[pid]).filter(Boolean),
        },
        importance: 1.15,
        seed: seedOffset * 700 + round * 100 + i,
        detailed: round === 4,
      });
      if (round === 4) recentBoxes.push(box);
      const winner = box.home.points >= box.away.points ? a : b;
      bracket.push({
        id: `ncaaw_r${round}_${i}`,
        round,
        roundName,
        seedA: a.seed,
        seedB: b.seed,
        teamAId: a.teamId,
        teamBId: b.teamId,
        scoreA: box.home.points,
        scoreB: box.away.points,
        winnerId: winner.teamId,
        boxScoreId: box.gameId,
      });
      winners.push(winner);
    }
    return winners;
  };

  // Classic 16-team Sweet 16 -> Elite Eight -> Final Four -> National Championship pairing
  const order = [0, 15, 7, 8, 3, 12, 4, 11, 1, 14, 6, 9, 2, 13, 5, 10];
  const r1Entrants = order.map((idx) => ({ teamId: teams[idx].id, seed: idx + 1 }));
  const e8 = runRound(r1Entrants, 1, 'Sweet 16');
  const f4 = runRound(e8, 2, 'Elite Eight');
  const titleGame = runRound(f4, 3, 'Women\'s Final Four');
  const champ = runRound(titleGame, 4, 'NCAA Women\'s Championship')[0];

  const champTeam = nextCollege[champ.teamId];
  nextCollege[champ.teamId] = { ...champTeam, nationalTitles: champTeam.nationalTitles + 1 };

  const champTopPlayer = champTeam.rosterIds
    .map((pid) => state.players[pid])
    .filter(Boolean)
    .sort((a, b) => b.overall - a.overall)[0];

  const award: WomensAwardsSummary = {
    seasonLabel: state.seasonLabel,
    league: 'NCAAW',
    mvpName: champTopPlayer ? `${champTopPlayer.firstName} ${champTopPlayer.lastName}` : 'National POY',
    mvpTeam: `${champTeam.schoolName} ${champTeam.nickname}`,
    dpoyName: teams[0].rosterIds[0] ? `${state.players[teams[0].rosterIds[0]].firstName} ${state.players[teams[0].rosterIds[0]].lastName}` : 'DPOY',
    royName: teams[1].rosterIds[0] ? `${state.players[teams[1].rosterIds[0]].firstName} ${state.players[teams[1].rosterIds[0]].lastName}` : 'Freshman of Year',
    coachOfYear: champTeam.headCoach,
    championName: `${champTeam.schoolName} ${champTeam.nickname}`,
    finalsMvpName: champTopPlayer ? `${champTopPlayer.firstName} ${champTopPlayer.lastName}` : 'MOP',
  };

  return {
    ...state,
    collegeTeams: nextCollege,
    ncaawTournament: bracket,
    ncaawChampionId: champ.teamId,
    awardsHistory: [award, ...state.awardsHistory.filter((a) => !(a.league === 'NCAAW' && a.seasonLabel === state.seasonLabel))],
    recentBoxes: recentBoxes.slice(-16),
  };
}

export function simulateEuroLeagueWomenFinalFour(
  state: WomensUniverseState,
  seedOffset = 303,
): WomensUniverseState {
  const euroClubs = Object.values(state.intlClubs)
    .filter((c) => c.leagueId === 'EUROLEAGUE_W')
    .sort((a, b) => b.teamOverall - a.teamOverall)
    .slice(0, 4);

  const sf1 = simulateBasketballGame({
    gameId: `elw_sf1_${seedOffset}`,
    date: '2026-04-12',
    seasonLabel: state.seasonLabel,
    league: 'INTL',
    rulesetId: 'FIBA_WOMEN_PRO',
    competitionType: 'Continental Cup',
    home: {
      id: euroClubs[0].id,
      name: euroClubs[0].name,
      abbr: euroClubs[0].abbr,
      pace: euroClubs[0].pace,
      coachingStyle: euroClubs[0].coachingStyle,
      roster: euroClubs[0].rosterIds.map((pid) => state.players[pid]).filter(Boolean),
    },
    away: {
      id: euroClubs[3].id,
      name: euroClubs[3].name,
      abbr: euroClubs[3].abbr,
      pace: euroClubs[3].pace,
      coachingStyle: euroClubs[3].coachingStyle,
      roster: euroClubs[3].rosterIds.map((pid) => state.players[pid]).filter(Boolean),
    },
    seed: seedOffset * 13,
  });
  const sf2 = simulateBasketballGame({
    gameId: `elw_sf2_${seedOffset}`,
    date: '2026-04-12',
    seasonLabel: state.seasonLabel,
    league: 'INTL',
    rulesetId: 'FIBA_WOMEN_PRO',
    competitionType: 'Continental Cup',
    home: {
      id: euroClubs[1].id,
      name: euroClubs[1].name,
      abbr: euroClubs[1].abbr,
      pace: euroClubs[1].pace,
      coachingStyle: euroClubs[1].coachingStyle,
      roster: euroClubs[1].rosterIds.map((pid) => state.players[pid]).filter(Boolean),
    },
    away: {
      id: euroClubs[2].id,
      name: euroClubs[2].name,
      abbr: euroClubs[2].abbr,
      pace: euroClubs[2].pace,
      coachingStyle: euroClubs[2].coachingStyle,
      roster: euroClubs[2].rosterIds.map((pid) => state.players[pid]).filter(Boolean),
    },
    seed: seedOffset * 17,
  });

  const f1 = sf1.home.points >= sf1.away.points ? euroClubs[0] : euroClubs[3];
  const f2 = sf2.home.points >= sf2.away.points ? euroClubs[1] : euroClubs[2];

  const finalBox = simulateBasketballGame({
    gameId: `elw_final_${seedOffset}`,
    date: '2026-04-14',
    seasonLabel: state.seasonLabel,
    league: 'INTL',
    rulesetId: 'FIBA_WOMEN_PRO',
    competitionType: 'Continental Cup',
    home: {
      id: f1.id,
      name: f1.name,
      abbr: f1.abbr,
      pace: f1.pace,
      coachingStyle: f1.coachingStyle,
      roster: f1.rosterIds.map((pid) => state.players[pid]).filter(Boolean),
    },
    away: {
      id: f2.id,
      name: f2.name,
      abbr: f2.abbr,
      pace: f2.pace,
      coachingStyle: f2.coachingStyle,
      roster: f2.rosterIds.map((pid) => state.players[pid]).filter(Boolean),
    },
    seed: seedOffset * 23,
    detailed: true,
  });

  const winner = finalBox.home.points >= finalBox.away.points ? f1 : f2;
  const nextClubs = {
    ...state.intlClubs,
    [winner.id]: { ...state.intlClubs[winner.id], titles: state.intlClubs[winner.id].titles + 1 },
  };
  return {
    ...state,
    intlClubs: nextClubs,
    euroLeagueWChampionId: winner.id,
    recentBoxes: [...state.recentBoxes, finalBox].slice(-16),
  };
}

export function createWomensMyPlayer(
  state: WomensUniverseState,
  input: { firstName: string; lastName: string; position: Position; collegeTeamId: string; archetype: string },
): WomensUniverseState {
  const playerId = 'womens_myplayer_user';
  const ht = input.position === 'C' ? 77 : input.position === 'PF' ? 74 : input.position === 'SF' ? 72 : input.position === 'SG' ? 70 : 68;
  const user = createUniversePlayer({
    id: playerId,
    firstName: input.firstName.trim() || 'Maya',
    lastName: input.lastName.trim() || 'Lin',
    position: input.position,
    age: 19,
    heightInches: ht,
    weightLbs: ht * 2 + 14,
    jerseyNumber: 1,
    teamId: input.collegeTeamId,
    league: 'NCAA',
    targetOvr: 82,
    archetype: input.archetype || 'Two-Way Rising Star',
    gender: 'W',
    provenanceClass: 'user_created',
    universeRatingContext: 'NCAAW_SIM_OVR',
    nationalityCode: 'US',
    isUser: true,
  });

  const college = state.collegeTeams[input.collegeTeamId];
  const updatedCollege = {
    ...state.collegeTeams,
    [input.collegeTeamId]: {
      ...college,
      rosterIds: [playerId, ...college.rosterIds.filter((id) => id !== playerId)],
    },
  };

  const myPlayer: WomensMyPlayerState = {
    playerId,
    activeLeague: 'NCAAW',
    stage: 'NCAAW_SEASON',
    classYear: 'FR',
    collegeTeamId: input.collegeTeamId,
    wnbaTeamId: null,
    overseasClubId: null,
    draftPick: null,
    careerGames: 0,
    careerPoints: 0,
    careerRebounds: 0,
    careerAssists: 0,
    titles: [],
    awards: [],
    seasonLog: [],
  };

  return {
    ...state,
    collegeTeams: updatedCollege,
    players: { ...state.players, [playerId]: user },
    myPlayer,
  };
}

export function advanceWomensMyPlayerSeason(
  state: WomensUniverseState,
  seedOffset = 505,
): WomensUniverseState {
  if (!state.myPlayer) return state;
  const mp = { ...state.myPlayer, seasonLog: [...state.myPlayer.seasonLog], titles: [...state.myPlayer.titles], awards: [...state.myPlayer.awards] };
  const user = { ...state.players[mp.playerId] };

  if (mp.activeLeague === 'NCAAW') {
    const afterTourney = simulateNCAAWTournament(state, seedOffset + mp.seasonLog.length);
    const col = afterTourney.collegeTeams[mp.collegeTeamId];
    const gp = 32;
    const ppg = Number((13.5 + (user.overall - 78) * 0.85).toFixed(1));
    const rpg = Number((user.position === 'C' || user.position === 'PF' ? 8.8 : 4.6).toFixed(1));
    const apg = Number((user.position === 'PG' ? 6.4 : 3.1).toFixed(1));
    const wonTitle = afterTourney.ncaawChampionId === mp.collegeTeamId;
    if (wonTitle) mp.titles.push(`${state.seasonLabel} NCAA Women's Champion (${col.schoolName})`);
    if (ppg >= 18) mp.awards.push(`${state.seasonLabel} All-American First Team`);

    mp.careerGames += gp;
    mp.careerPoints += Math.round(ppg * gp);
    mp.careerRebounds += Math.round(rpg * gp);
    mp.careerAssists += Math.round(apg * gp);
    mp.seasonLog.push({
      seasonLabel: state.seasonLabel,
      league: 'NCAAW',
      teamName: `${col.schoolName} ${col.nickname}`,
      gp,
      ppg,
      rpg,
      apg,
      result: wonTitle ? 'NCAA Women\'s Champion' : 'NCAA Tournament Berth',
    });

    // Draft into WNBA (including expansion Valkyries or lottery team)
    const wnbaTeams = Object.values(afterTourney.wnbaTeams);
    const draftTeam = wnbaTeams[(seedOffset + user.overall) % wnbaTeams.length];
    const draftPick = Math.max(1, Math.min(13, 92 - user.overall));
    mp.activeLeague = 'WNBA';
    mp.stage = 'WNBA_SEASON';
    mp.classYear = 'PRO';
    mp.wnbaTeamId = draftTeam.id;
    mp.draftPick = draftPick;

    user.overall = Math.min(97, user.overall + 4);
    user.age += 1;
    user.teamId = draftTeam.id;
    user.league = 'INTL';
    user.universeRatingContext = 'WNBA_SIM_OVR';

    const updatedWnba = {
      ...afterTourney.wnbaTeams,
      [draftTeam.id]: {
        ...draftTeam,
        rosterIds: [user.id, ...draftTeam.rosterIds.filter((id) => id !== user.id)],
      },
    };

    return {
      ...afterTourney,
      wnbaTeams: updatedWnba,
      players: { ...afterTourney.players, [user.id]: user },
      myPlayer: mp,
    };
  }

  // WNBA Pro Season + Optional Overseas EuroLeague Women Dual-Season
  const afterWnba = simulateWNBASeasonAndPlayoffs(state, seedOffset + mp.seasonLog.length * 13);
  const wTeam = afterWnba.wnbaTeams[mp.wnbaTeamId ?? 'wnba_gsv'];
  const gp = 44;
  const ppg = Number((12.4 + (user.overall - 80) * 0.92).toFixed(1));
  const rpg = Number((user.position === 'C' || user.position === 'PF' ? 8.4 : 4.2).toFixed(1));
  const apg = Number((user.position === 'PG' ? 6.2 : 3.0).toFixed(1));
  const wonTitle = afterWnba.wnbaChampionId === wTeam.id;
  if (wonTitle) mp.titles.push(`${afterWnba.seasonLabel} WNBA Champion (${wTeam.fullName})`);
  if (ppg >= 18) mp.awards.push(`${afterWnba.seasonLabel} WNBA All-Star`);

  mp.careerGames += gp;
  mp.careerPoints += Math.round(ppg * gp);
  mp.careerRebounds += Math.round(rpg * gp);
  mp.careerAssists += Math.round(apg * gp);
  mp.seasonLog.push({
    seasonLabel: afterWnba.seasonLabel,
    league: 'WNBA',
    teamName: wTeam.fullName,
    gp,
    ppg,
    rpg,
    apg,
    result: wonTitle ? 'WNBA Champion' : 'WNBA Playoff Contender',
  });

  // Assign overseas winter club if not yet signed
  if (!mp.overseasClubId) {
    mp.overseasClubId = 'wclub_fener';
    user.overseasClubId = 'wclub_fener';
  }
  user.overall = Math.min(98, user.overall + 2);
  user.age += 1;

  return {
    ...afterWnba,
    players: { ...afterWnba.players, [user.id]: user },
    myPlayer: mp,
  };
}
