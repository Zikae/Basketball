import {
  CareerState,
  HighSchoolPlayoffBracket,
  HighSchoolTeam,
  InternationalClub,
  InternationalContractOffer,
  InternationalPlayoffState,
  Player,
  ScheduledGame,
  SeasonAwardsSummary,
  TournamentMatchup,
} from '../../types/basketball';
import { simulateBasketballGame } from '../simulation/matchEngine';
import { applyBoxScoreToPlayer, computePlayerAverages } from '../statistics/statsEngine';

function formatDateOffset(seasonYear: number, monthStart: number, dayStart: number, offsetDays: number): string {
  const dt = new Date(Date.UTC(seasonYear - 1, monthStart - 1, dayStart + offsetDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Generates a realistic 22-game High School / National Prep regular season schedule across days 1..110.
 * Explicitly simulated using real state associations & EYBL Scholastic / regional groupings.
 */
export function generateHighSchoolSchedule(
  seasonYear: number,
  schools: Record<string, HighSchoolTeam>,
): ScheduledGame[] {
  const list = Object.values(schools);
  if (list.length < 2) return [];

  const games: ScheduledGame[] = [];
  const gameCounts: Record<string, number> = {};
  const busyDay = new Set<string>();
  list.forEach((s) => { gameCounts[s.id] = 0; });

  let gid = 1;
  const targetGames = 22;

  const scheduleMatch = (a: HighSchoolTeam, b: HighSchoolTeam, day: number, isShowcase: boolean) => {
    const keyA = `${a.id}_${day}`;
    const keyB = `${b.id}_${day}`;
    if (busyDay.has(keyA) || busyDay.has(keyB)) return false;
    busyDay.add(keyA);
    busyDay.add(keyB);
    gameCounts[a.id]++;
    gameCounts[b.id]++;
    const isPrep = a.entityType !== 'HIGH_SCHOOL' || b.entityType !== 'HIGH_SCHOOL';
    games.push({
      id: `hs_g_${seasonYear}_${gid++}`,
      day,
      date: formatDateOffset(seasonYear, 11, 12, day),
      league: 'HS',
      homeTeamId: a.id,
      awayTeamId: b.id,
      isConferenceGame: a.stateCode === b.stateCode || a.conferenceOrCircuit === b.conferenceOrCircuit,
      neutralSite: isShowcase,
      competitionType: isShowcase ? 'HS National Showcase' : 'HS Regular Season',
      rulesetId: isPrep ? 'HS_PREP' : 'HS_NFHS',
      played: false,
    });
    return true;
  };

  // Round-robin regional & showcase pairing across days 2..108 with opponent variety
  const pairCounts: Record<string, number> = {};
  const lastOpp: Record<string, string> = {};
  const pairKey = (id1: string, id2: string) => (id1 < id2 ? `${id1}__${id2}` : `${id2}__${id1}`);

  for (let round = 0; round < targetGames; round++) {
    const day = 2 + round * 5;
    const pool = [...list].sort((a, b) => {
      const diff = gameCounts[a.id] - gameCounts[b.id];
      if (diff !== 0) return diff;
      const hashA = (a.id.charCodeAt(3) * 13 + a.prestige * 31 + round * 41) % 199;
      const hashB = (b.id.charCodeAt(3) * 13 + b.prestige * 31 + round * 41) % 199;
      return hashA - hashB;
    });
    const used = new Set<string>();

    for (let i = 0; i < pool.length; i++) {
      const a = pool[i];
      if (used.has(a.id) || gameCounts[a.id] >= targetGames) continue;

      const candidates = pool.slice(i + 1).filter((b) => !used.has(b.id) && gameCounts[b.id] < targetGames);
      if (candidates.length === 0) continue;

      // Score candidates: strongly prefer unplayed pairs & never back-to-back; reward same-state/circuit/tier parity
      let bestOpp: HighSchoolTeam | undefined;
      let bestScore = -1e9;
      for (const b of candidates) {
        const key = pairKey(a.id, b.id);
        const meetings = pairCounts[key] ?? 0;
        let score = 0;
        if (meetings === 0) score += 80;
        else if (meetings === 1) score += 20;
        else score -= meetings * 60;
        if (lastOpp[a.id] === b.id || lastOpp[b.id] === a.id) score -= 200;
        if (b.stateCode === a.stateCode) score += 24;
        if (b.conferenceOrCircuit === a.conferenceOrCircuit) score += 20;
        if (Math.abs(b.prestige - a.prestige) <= 6) score += 16;
        // Small deterministic tie-breaker per round
        score += ((a.prestige + b.prestige + round * 7) % 11);
        if (score > bestScore) {
          bestScore = score;
          bestOpp = b;
        }
      }

      if (bestOpp) {
        const isHomeA = (round + i) % 2 === 0;
        const showcase = a.stateCode !== bestOpp.stateCode && a.prestige >= 90 && bestOpp.prestige >= 90;
        if (scheduleMatch(isHomeA ? a : bestOpp, isHomeA ? bestOpp : a, day + (i % 2), showcase)) {
          const key = pairKey(a.id, bestOpp.id);
          pairCounts[key] = (pairCounts[key] ?? 0) + 1;
          lastOpp[a.id] = bestOpp.id;
          lastOpp[bestOpp.id] = a.id;
          used.add(a.id);
          used.add(bestOpp.id);
        }
      }
    }
  }

  return games.sort((a, b) => a.day - b.day);
}

/**
 * Generates an integrated International Professional schedule where a single canonical club competes in:
 * - Domestic league fixtures (`International Domestic`, tracked in `club.record`)
 * - Continental fixtures (`EuroLeague` / `Continental Cup`, tracked in `club.continentalRecord`)
 */
export function generateInternationalSchedule(
  seasonYear: number,
  clubs: Record<string, InternationalClub>,
): ScheduledGame[] {
  const list = Object.values(clubs);
  if (list.length < 2) return [];

  const games: ScheduledGame[] = [];
  let gid = 1;

  // 1. EuroLeague 20-club double-round continental slate (19 rounds across days 3..117)
  const euroClubs = list.filter((c) => c.continentalLeagueIds.includes('euroleague'));
  if (euroClubs.length >= 2) {
    const n = euroClubs.length;
    const rotated = [...euroClubs];
    for (let r = 0; r < Math.min(19, n - 1); r++) {
      const day = 3 + r * 6;
      for (let i = 0; i < Math.floor(n / 2); i++) {
        const home = r % 2 === 0 ? rotated[i] : rotated[n - 1 - i];
        const away = r % 2 === 0 ? rotated[n - 1 - i] : rotated[i];
        games.push({
          id: `intl_el_${seasonYear}_${gid++}`,
          day: day + (i % 2),
          date: formatDateOffset(seasonYear, 10, 4, day + (i % 2)),
          league: 'INTL',
          homeTeamId: home.id,
          awayTeamId: away.id,
          competitionType: 'EuroLeague',
          competitionId: 'euroleague',
          rulesetId: 'FIBA_PRO',
          played: false,
        });
      }
      const last = rotated.pop()!;
      rotated.splice(1, 0, last);
    }
  }

  // 2. Domestic / Regional Pro League fixtures (18–22 games per club across days 1..120)
  const byDomestic: Record<string, InternationalClub[]> = {};
  for (const c of list) {
    if (!byDomestic[c.domesticLeagueId]) byDomestic[c.domesticLeagueId] = [];
    byDomestic[c.domesticLeagueId].push(c);
  }

  for (const [leagueId, members] of Object.entries(byDomestic)) {
    const isBal = leagueId === 'bal_africa';
    const targetPerClub = 16;
    const counts: Record<string, number> = {};
    members.forEach((m) => { counts[m.id] = 0; });

    for (let round = 0; round < targetPerClub; round++) {
      const day = 1 + round * 7;
      for (let i = 0; i < members.length; i++) {
        const a = members[i];
        if (counts[a.id] >= targetPerClub) continue;
        let opp = members[(i + round + 1) % members.length];
        if (!opp || opp.id === a.id) {
          // Cross-regional exhibition / continental friendly if only 1–2 clubs in domestic pool
          const sameRegion = list.filter((x) => x.region === a.region && x.id !== a.id);
          opp = sameRegion[(round + i) % sameRegion.length];
        }
        if (!opp || opp.id === a.id) continue;
        if (counts[opp.id] !== undefined && counts[opp.id] >= targetPerClub + 2) continue;

        const home = round % 2 === 0 ? a : opp;
        const away = round % 2 === 0 ? opp : a;
        counts[a.id]++;
        if (counts[opp.id] !== undefined) counts[opp.id]++;

        games.push({
          id: `intl_dom_${seasonYear}_${gid++}`,
          day: day + (i % 3),
          date: formatDateOffset(seasonYear, 10, 4, day + (i % 3)),
          league: 'INTL',
          homeTeamId: home.id,
          awayTeamId: away.id,
          isConferenceGame: home.domesticLeagueId === away.domesticLeagueId,
          competitionType: isBal ? 'Continental Cup' : 'International Domestic',
          competitionId: leagueId,
          rulesetId: 'FIBA_PRO',
          played: false,
        });
      }
    }
  }

  return games.sort((a, b) => a.day - b.day);
}

function teamWinPct(w: number, l: number): number {
  return w + l > 0 ? w / (w + l) : 0.5;
}

function buildBracketMatchups(
  prefix: string,
  seeds: string[],
  roundNames: string[],
): TournamentMatchup[] {
  const matchups: TournamentMatchup[] = [];
  const count = seeds.length;
  const totalRounds = Math.round(Math.log2(count));
  const roundIds: string[][] = [];

  for (let r = 1; r <= totalRounds; r++) {
    const gamesInRound = count / Math.pow(2, r);
    const ids: string[] = [];
    for (let s = 0; s < gamesInRound; s++) {
      const id = `${prefix}_r${r}_${s}`;
      ids.push(id);
      matchups.push({
        id,
        round: r,
        roundName: roundNames[r - 1] ?? `Round ${r}`,
        slot: s,
        teamAId: null,
        teamBId: null,
        winnerId: null,
      });
    }
    roundIds.push(ids);
  }

  // Link next matchups
  for (let r = 0; r < totalRounds - 1; r++) {
    for (let s = 0; s < roundIds[r].length; s++) {
      const m = matchups.find((x) => x.id === roundIds[r][s])!;
      m.nextMatchupId = roundIds[r + 1][Math.floor(s / 2)];
      m.nextSlot = s % 2 === 0 ? 'A' : 'B';
    }
  }

  // Populate Round 1 standard bracket seeding
  const firstRound = matchups.filter((m) => m.round === 1);
  for (let i = 0; i < firstRound.length; i++) {
    firstRound[i].teamAId = seeds[i];
    firstRound[i].seedA = i + 1;
    firstRound[i].teamBId = seeds[count - 1 - i];
    firstRound[i].seedB = count - i;
  }

  return matchups;
}

export function buildHighSchoolPlayoffBracket(state: CareerState): HighSchoolPlayoffBracket {
  const schools = Object.values(state.highSchoolTeams ?? {});
  const user = state.players[state.myPlayer.playerId];
  const userSchool = user?.league === 'HS' ? state.highSchoolTeams?.[user.teamId] : undefined;

  // Rank top 16 schools nationally (always ensuring user's school makes the bracket if strong or in top 16)
  const ranked = [...schools].sort((a, b) => {
    const wpDiff = teamWinPct(b.record.wins, b.record.losses) - teamWinPct(a.record.wins, a.record.losses);
    if (Math.abs(wpDiff) > 0.001) return wpDiff;
    return b.teamOverall - a.teamOverall;
  });

  const top16 = ranked.slice(0, 16);
  if (userSchool && !top16.some((s) => s.id === userSchool.id)) {
    top16[15] = userSchool;
  }
  const seedIds = top16.map((s) => s.id);
  const matchups = buildBracketMatchups(
    `hspo_${state.seasonYear}`,
    seedIds,
    ['Round of 16', 'Quarterfinals', 'Semifinals', 'Championship Final'],
  );

  return {
    seasonLabel: state.seasonLabel,
    title: userSchool ? `${userSchool.stateName} / National HS Championship` : 'National High School Championship',
    stateOrCircuit: userSchool?.conferenceOrCircuit ?? 'National Invitational',
    participants: seedIds.map((teamId, i) => ({ seed: i + 1, teamId })),
    matchups,
    championId: null,
    mvpPlayerId: null,
    completed: false,
  };
}

export function simulateHSPlayoffRound(state: CareerState, full: boolean): HighSchoolPlayoffBracket {
  const bracket = state.hsPlayoffs ?? buildHighSchoolPlayoffBracket(state);
  state.hsPlayoffs = bracket;
  if (bracket.completed) return bracket;

  const schools = state.highSchoolTeams ?? {};
  const user = state.players[state.myPlayer.playerId];

  const runNextRound = () => {
    const pending = bracket.matchups.filter((m) => !m.winnerId && m.teamAId && m.teamBId);
    if (pending.length === 0) {
      bracket.completed = true;
      return false;
    }
    const minRound = Math.min(...pending.map((m) => m.round));
    const roundGames = pending.filter((m) => m.round === minRound);

    for (const m of roundGames) {
      const teamA = schools[m.teamAId!];
      const teamB = schools[m.teamBId!];
      if (!teamA || !teamB) continue;
      const rosterA = Object.values(state.players).filter((p) => p.teamId === teamA.id);
      const rosterB = Object.values(state.players).filter((p) => p.teamId === teamB.id);
      const involvesUser = user && (teamA.id === user.teamId || teamB.id === user.teamId);

      const box = simulateBasketballGame({
        gameId: m.id,
        date: state.currentDate,
        seasonLabel: state.seasonLabel,
        league: 'HS',
        competitionType: 'HS State Playoffs',
        rulesetId: teamA.entityType !== 'HIGH_SCHOOL' ? 'HS_PREP' : 'HS_NFHS',
        neutralSite: true,
        detailed: Boolean(involvesUser),
        home: {
          id: teamA.id,
          name: teamA.commonName,
          abbr: teamA.abbr,
          pace: teamA.pace,
          coachingStyle: teamA.coachingStyle,
          roster: rosterA,
          userRoleOverride: teamA.id === user?.teamId ? state.myPlayer.manualRoleOverride : null,
          coachTrust: state.myPlayer.coachTrust,
        },
        away: {
          id: teamB.id,
          name: teamB.commonName,
          abbr: teamB.abbr,
          pace: teamB.pace,
          coachingStyle: teamB.coachingStyle,
          roster: rosterB,
          userRoleOverride: teamB.id === user?.teamId ? state.myPlayer.manualRoleOverride : null,
          coachTrust: state.myPlayer.coachTrust,
        },
      });

      for (const [sideTeamId, sideLines] of [
        [box.home.teamId, box.home.players],
        [box.away.teamId, box.away.players],
      ] as const) {
        for (const line of sideLines) {
          const p = state.players[line.playerId];
          if (!p) continue;
          applyBoxScoreToPlayer(p, line, {
            gameId: box.gameId,
            teamId: sideTeamId,
            league: 'HS',
            competitionType: 'HS Playoffs',
          });
        }
      }

      m.scoreA = box.home.points;
      m.scoreB = box.away.points;
      m.winnerId = box.home.points >= box.away.points ? teamA.id : teamB.id;
      m.boxScoreId = box.gameId;
      if (involvesUser || minRound >= 3) {
        state.boxScores[box.gameId] = box;
      }

      if (m.nextMatchupId) {
        const nextM = bracket.matchups.find((x) => x.id === m.nextMatchupId);
        if (nextM) {
          if (m.nextSlot === 'A') {
            nextM.teamAId = m.winnerId;
            nextM.seedA = m.winnerId === teamA.id ? m.seedA : m.seedB;
          } else {
            nextM.teamBId = m.winnerId;
            nextM.seedB = m.winnerId === teamA.id ? m.seedA : m.seedB;
          }
        }
      } else {
        bracket.championId = m.winnerId;
        bracket.mvpPlayerId = box.mvpPlayerId;
        bracket.completed = true;
      }
    }
    return true;
  };

  if (full) {
    let guard = 0;
    while (!bracket.completed && guard < 8) {
      guard++;
      if (!runNextRound()) break;
    }
  } else {
    runNextRound();
  }

  return bracket;
}

export function computeHighSchoolSeasonAwards(state: CareerState): SeasonAwardsSummary {
  const hsPlayers = Object.values(state.players).filter(
    (p) => p.league === 'HS' && p.seasonStats.gamesPlayed >= 5,
  );
  const schools = state.highSchoolTeams ?? {};
  const scored = hsPlayers
    .map((p) => {
      const avg = computePlayerAverages(p.seasonStats);
      const team = schools[p.teamId];
      const wp = team ? teamWinPct(team.record.wins, team.record.losses) : 0.5;
      const score = avg.ppg * 1.1 + avg.rpg * 0.7 + avg.apg * 0.9 + avg.spg * 1.4 + avg.bpg * 1.3 + wp * 12;
      return { p, avg, team, score };
    })
    .sort((a, b) => b.score - a.score);

  const poy = scored[0];
  const def = [...scored].sort((a, b) => b.avg.spg * 1.8 + b.avg.bpg * 2.1 - (a.avg.spg * 1.8 + a.avg.bpg * 2.1))[0];
  const underclass = scored.find((x) => x.p.classYear === 'FR' || x.p.classYear === 'SO') ?? scored[1];

  const individual = [
    poy && {
      awardName: 'National High School Player of the Year',
      playerId: poy.p.id,
      playerName: `${poy.p.firstName} ${poy.p.lastName}`,
      teamId: poy.p.teamId,
      teamAbbr: poy.team?.abbr ?? 'HS',
      statLine: `${poy.avg.ppg.toFixed(1)} PPG · ${poy.avg.rpg.toFixed(1)} RPG · ${poy.avg.apg.toFixed(1)} APG`,
      isOfficialRealAward: false,
    },
    def && {
      awardName: 'National HS Defensive Player of the Year',
      playerId: def.p.id,
      playerName: `${def.p.firstName} ${def.p.lastName}`,
      teamId: def.p.teamId,
      teamAbbr: def.team?.abbr ?? 'HS',
      statLine: `${def.avg.spg.toFixed(1)} SPG · ${def.avg.bpg.toFixed(1)} BPG · ${def.avg.rpg.toFixed(1)} RPG`,
      isOfficialRealAward: false,
    },
    underclass && {
      awardName: 'National HS Underclassman of the Year',
      playerId: underclass.p.id,
      playerName: `${underclass.p.firstName} ${underclass.p.lastName}`,
      teamId: underclass.p.teamId,
      teamAbbr: underclass.team?.abbr ?? 'HS',
      statLine: `${underclass.avg.ppg.toFixed(1)} PPG · ${underclass.avg.apg.toFixed(1)} APG`,
      isOfficialRealAward: false,
    },
  ].filter(Boolean) as SeasonAwardsSummary['individual'];

  const ppgL = [...scored].sort((a, b) => b.avg.ppg - a.avg.ppg)[0];
  const rpgL = [...scored].sort((a, b) => b.avg.rpg - a.avg.rpg)[0];
  const apgL = [...scored].sort((a, b) => b.avg.apg - a.avg.apg)[0];

  return {
    seasonLabel: state.seasonLabel,
    league: 'HS',
    individual,
    allTeams: [
      { teamName: 'High School All-American First Team (Simulated)', playerIds: scored.slice(0, 5).map((x) => x.p.id) },
      { teamName: 'High School All-American Second Team (Simulated)', playerIds: scored.slice(5, 10).map((x) => x.p.id) },
    ],
    statLeaders: [
      ppgL && { category: 'PPG', playerId: ppgL.p.id, playerName: `${ppgL.p.firstName} ${ppgL.p.lastName}`, teamAbbr: ppgL.team?.abbr ?? 'HS', value: ppgL.avg.ppg.toFixed(1) },
      rpgL && { category: 'RPG', playerId: rpgL.p.id, playerName: `${rpgL.p.firstName} ${rpgL.p.lastName}`, teamAbbr: rpgL.team?.abbr ?? 'HS', value: rpgL.avg.rpg.toFixed(1) },
      apgL && { category: 'APG', playerId: apgL.p.id, playerName: `${apgL.p.firstName} ${apgL.p.lastName}`, teamAbbr: apgL.team?.abbr ?? 'HS', value: apgL.avg.apg.toFixed(1) },
    ].filter(Boolean) as SeasonAwardsSummary['statLeaders'],
  };
}

export function buildInternationalPlayoffState(state: CareerState): InternationalPlayoffState {
  const clubs = Object.values(state.intlClubs ?? {});
  const user = state.players[state.myPlayer.playerId];
  const userClub = user?.league === 'INTL' ? state.intlClubs?.[user.teamId] : undefined;

  // EuroLeague Top 8 Playoffs
  const euroClubs = clubs
    .filter((c) => c.continentalLeagueIds.includes('euroleague'))
    .sort((a, b) => {
      const diff =
        teamWinPct(b.continentalRecord.wins, b.continentalRecord.losses) -
        teamWinPct(a.continentalRecord.wins, a.continentalRecord.losses);
      return Math.abs(diff) > 0.001 ? diff : b.teamOverall - a.teamOverall;
    });
  const top8Euro = euroClubs.slice(0, 8).map((c) => c.id);
  const continentalMatchups = buildBracketMatchups(
    `elpo_${state.seasonYear}`,
    top8Euro,
    ['Quarterfinals', 'Final Four Semifinals', 'EuroLeague Championship'],
  );

  // User Domestic League 4-team Playoffs if user is in a non-EuroLeague domestic league (e.g., NBL, B.League, CBA, BAL)
  let userPlayoffMatchups: TournamentMatchup[] = [];
  let userPlayoffTitle = 'Domestic League Playoffs';
  if (userClub) {
    const leagueObj = state.intlLeagues?.find((l) => l.id === userClub.domesticLeagueId);
    userPlayoffTitle = `${leagueObj?.shortName ?? 'Domestic'} Playoffs`;
    const sameLeague = clubs
      .filter((c) => c.domesticLeagueId === userClub.domesticLeagueId)
      .sort((a, b) => teamWinPct(b.record.wins, b.record.losses) - teamWinPct(a.record.wins, a.record.losses));
    const pool = [...sameLeague];
    // Pad to 4 clubs from same region if domestic snapshot has < 4 clubs
    if (pool.length < 4) {
      const extras = clubs
        .filter((c) => c.region === userClub.region && !pool.some((p) => p.id === c.id))
        .sort((a, b) => b.teamOverall - a.teamOverall);
      for (const e of extras) {
        if (pool.length >= 4) break;
        pool.push(e);
      }
    }
    const top4 = pool.slice(0, 4);
    if (!top4.some((c) => c.id === userClub.id) && top4.length === 4) {
      top4[3] = userClub;
    }
    if (top4.length === 4) {
      userPlayoffMatchups = buildBracketMatchups(
        `dompo_${state.seasonYear}`,
        top4.map((c) => c.id),
        ['Semifinals', 'Domestic Finals'],
      );
    }
  }

  return {
    seasonLabel: state.seasonLabel,
    continentalTitle: `${state.seasonLabel} EuroLeague Playoffs & Final Four`,
    continentalMatchups,
    continentalChampionId: null,
    continentalMvpId: null,
    domesticChampions: {},
    userPlayoffMatchups,
    userPlayoffTitle,
    userPlayoffChampionId: null,
    completed: false,
  };
}

export function simulateIntlPlayoffsRound(state: CareerState, full: boolean): InternationalPlayoffState {
  const po = state.intlPlayoffs ?? buildInternationalPlayoffState(state);
  state.intlPlayoffs = po;
  if (po.completed) return po;

  const clubs = state.intlClubs ?? {};
  const user = state.players[state.myPlayer.playerId];

  const advanceBracket = (matchups: TournamentMatchup[], isContinental: boolean) => {
    const pending = matchups.filter((m) => !m.winnerId && m.teamAId && m.teamBId);
    if (pending.length === 0) return false;
    const minRound = Math.min(...pending.map((m) => m.round));
    const roundGames = pending.filter((m) => m.round === minRound);

    for (const m of roundGames) {
      const clubA = clubs[m.teamAId!];
      const clubB = clubs[m.teamBId!];
      if (!clubA || !clubB) continue;
      const rosterA = Object.values(state.players).filter((p) => p.teamId === clubA.id);
      const rosterB = Object.values(state.players).filter((p) => p.teamId === clubB.id);
      const involvesUser = user && (clubA.id === user.teamId || clubB.id === user.teamId);

      const box = simulateBasketballGame({
        gameId: m.id,
        date: state.currentDate,
        seasonLabel: state.seasonLabel,
        league: 'INTL',
        competitionType: isContinental ? 'EuroLeague' : 'International Playoffs',
        rulesetId: 'FIBA_PRO',
        neutralSite: minRound >= 2,
        detailed: Boolean(involvesUser),
        home: {
          id: clubA.id,
          name: clubA.shortName,
          abbr: clubA.abbr,
          pace: clubA.pace,
          coachingStyle: clubA.coachingStyle,
          roster: rosterA,
          userRoleOverride: clubA.id === user?.teamId ? state.myPlayer.manualRoleOverride : null,
          coachTrust: state.myPlayer.coachTrust,
        },
        away: {
          id: clubB.id,
          name: clubB.shortName,
          abbr: clubB.abbr,
          pace: clubB.pace,
          coachingStyle: clubB.coachingStyle,
          roster: rosterB,
          userRoleOverride: clubB.id === user?.teamId ? state.myPlayer.manualRoleOverride : null,
          coachTrust: state.myPlayer.coachTrust,
        },
      });

      for (const [sideTeamId, sideLines] of [
        [box.home.teamId, box.home.players],
        [box.away.teamId, box.away.players],
      ] as const) {
        for (const line of sideLines) {
          const p = state.players[line.playerId];
          if (!p) continue;
          applyBoxScoreToPlayer(p, line, {
            gameId: box.gameId,
            teamId: sideTeamId,
            league: 'INTL',
            competitionType: 'International Playoffs',
          });
        }
      }

      m.scoreA = box.home.points;
      m.scoreB = box.away.points;
      m.winnerId = box.home.points >= box.away.points ? clubA.id : clubB.id;
      m.boxScoreId = box.gameId;
      if (involvesUser || !m.nextMatchupId) {
        state.boxScores[box.gameId] = box;
      }

      if (m.nextMatchupId) {
        const nextM = matchups.find((x) => x.id === m.nextMatchupId);
        if (nextM) {
          if (m.nextSlot === 'A') {
            nextM.teamAId = m.winnerId;
            nextM.seedA = m.winnerId === clubA.id ? m.seedA : m.seedB;
          } else {
            nextM.teamBId = m.winnerId;
            nextM.seedB = m.winnerId === clubA.id ? m.seedA : m.seedB;
          }
        }
      } else {
        if (isContinental) {
          po.continentalChampionId = m.winnerId;
          po.continentalMvpId = box.mvpPlayerId;
        } else {
          po.userPlayoffChampionId = m.winnerId;
        }
      }
    }
    return true;
  };

  const stepBoth = () => {
    const a = advanceBracket(po.continentalMatchups, true);
    const b = advanceBracket(po.userPlayoffMatchups, false);
    if (!a && !b) {
      po.completed = true;
      // Record domestic league champions by top record across leagues
      for (const league of state.intlLeagues ?? []) {
        if (league.competitionFormat !== 'Domestic League') continue;
        const members = Object.values(clubs)
          .filter((c) => c.domesticLeagueId === league.id)
          .sort((x, y) => teamWinPct(y.record.wins, y.record.losses) - teamWinPct(x.record.wins, x.record.losses));
        const champ = members[0];
        if (!champ) continue;
        const bestPlayer = Object.values(state.players)
          .filter((p) => p.teamId === champ.id)
          .sort((x, y) => y.overall - x.overall)[0];
        po.domesticChampions[league.id] = {
          teamId: champ.id,
          teamName: champ.shortName,
          mvpName: bestPlayer ? `${bestPlayer.firstName} ${bestPlayer.lastName}` : 'Team MVP',
        };
      }
      return false;
    }
    return true;
  };

  if (full) {
    let guard = 0;
    while (!po.completed && guard < 8) {
      guard++;
      if (!stepBoth()) break;
    }
  } else {
    stepBoth();
  }

  return po;
}

export function computeInternationalSeasonAwards(state: CareerState): SeasonAwardsSummary {
  const intlPlayers = Object.values(state.players).filter(
    (p) => p.league === 'INTL' && p.seasonStats.gamesPlayed >= 5,
  );
  const clubs = state.intlClubs ?? {};
  const scored = intlPlayers
    .map((p) => {
      const avg = computePlayerAverages(p.seasonStats);
      const club = clubs[p.teamId];
      const wp = club ? teamWinPct(club.record.wins + club.continentalRecord.wins, club.record.losses + club.continentalRecord.losses) : 0.5;
      const isEuro = club?.continentalLeagueIds.includes('euroleague') ? 6 : 0;
      const score = avg.ppg * 1.15 + avg.rpg * 0.75 + avg.apg * 0.95 + avg.spg * 1.4 + avg.bpg * 1.3 + wp * 10 + isEuro;
      return { p, avg, club, score };
    })
    .sort((a, b) => b.score - a.score);

  const euroPool = scored.filter((x) => x.club?.continentalLeagueIds.includes('euroleague'));
  const euroMvp = euroPool[0] ?? scored[0];
  const dpoy = [...scored].sort((a, b) => b.avg.spg * 1.8 + b.avg.bpg * 2.1 - (a.avg.spg * 1.8 + a.avg.bpg * 2.1))[0];
  const risingStar = scored.find((x) => x.p.age <= 22) ?? scored[1];

  const individual = [
    euroMvp && {
      awardName: 'EuroLeague Season MVP (Simulated)',
      playerId: euroMvp.p.id,
      playerName: `${euroMvp.p.firstName} ${euroMvp.p.lastName}`,
      teamId: euroMvp.p.teamId,
      teamAbbr: euroMvp.club?.abbr ?? 'INT',
      statLine: `${euroMvp.avg.ppg.toFixed(1)} PPG · ${euroMvp.avg.rpg.toFixed(1)} RPG · ${euroMvp.avg.apg.toFixed(1)} APG`,
      isOfficialRealAward: false,
    },
    dpoy && {
      awardName: 'International Best Defender (Simulated)',
      playerId: dpoy.p.id,
      playerName: `${dpoy.p.firstName} ${dpoy.p.lastName}`,
      teamId: dpoy.p.teamId,
      teamAbbr: dpoy.club?.abbr ?? 'INT',
      statLine: `${dpoy.avg.spg.toFixed(1)} SPG · ${dpoy.avg.bpg.toFixed(1)} BPG`,
      isOfficialRealAward: false,
    },
    risingStar && {
      awardName: 'International Rising Star (U22)',
      playerId: risingStar.p.id,
      playerName: `${risingStar.p.firstName} ${risingStar.p.lastName}`,
      teamId: risingStar.p.teamId,
      teamAbbr: risingStar.club?.abbr ?? 'INT',
      statLine: `${risingStar.avg.ppg.toFixed(1)} PPG · ${risingStar.avg.apg.toFixed(1)} APG`,
      isOfficialRealAward: false,
    },
  ].filter(Boolean) as SeasonAwardsSummary['individual'];

  const ppgL = [...scored].sort((a, b) => b.avg.ppg - a.avg.ppg)[0];
  const rpgL = [...scored].sort((a, b) => b.avg.rpg - a.avg.rpg)[0];
  const apgL = [...scored].sort((a, b) => b.avg.apg - a.avg.apg)[0];

  return {
    seasonLabel: state.seasonLabel,
    league: 'INTL',
    individual,
    allTeams: [
      { teamName: 'All-EuroLeague First Team (Simulated)', playerIds: euroPool.slice(0, 5).map((x) => x.p.id) },
      { teamName: 'All-International First Team (Simulated)', playerIds: scored.slice(0, 5).map((x) => x.p.id) },
    ],
    statLeaders: [
      ppgL && { category: 'PPG', playerId: ppgL.p.id, playerName: `${ppgL.p.firstName} ${ppgL.p.lastName}`, teamAbbr: ppgL.club?.abbr ?? 'INT', value: ppgL.avg.ppg.toFixed(1) },
      rpgL && { category: 'RPG', playerId: rpgL.p.id, playerName: `${rpgL.p.firstName} ${rpgL.p.lastName}`, teamAbbr: rpgL.club?.abbr ?? 'INT', value: rpgL.avg.rpg.toFixed(1) },
      apgL && { category: 'APG', playerId: apgL.p.id, playerName: `${apgL.p.firstName} ${apgL.p.lastName}`, teamAbbr: apgL.club?.abbr ?? 'INT', value: apgL.avg.apg.toFixed(1) },
    ].filter(Boolean) as SeasonAwardsSummary['statLeaders'],
  };
}

export function generateInternationalContractOffers(state: CareerState): InternationalContractOffer[] {
  const user = state.players[state.myPlayer.playerId];
  const clubs = Object.values(state.intlClubs ?? {});
  const leaguesById = Object.fromEntries((state.intlLeagues ?? []).map((l) => [l.id, l]));
  if (!user || clubs.length === 0) return [];

  // Select diverse top clubs across Europe, Asia-Pacific, Africa, and Americas suited to user OVR
  const sorted = [...clubs].sort((a, b) => b.prestige - a.prestige);
  const picks: InternationalClub[] = [];
  const preferred = sorted.filter((c) => {
    if (user.overall >= 84) return c.prestige >= 86;
    if (user.overall >= 76) return c.prestige >= 82 && c.prestige <= 93;
    return c.prestige <= 88;
  });

  const pool = preferred.length >= 6 ? preferred : sorted;
  const regionsUsed = new Set<string>();
  for (const c of pool) {
    if (picks.length >= 8) break;
    if (!regionsUsed.has(c.region) || picks.length >= 4) {
      picks.push(c);
      regionsUsed.add(c.region);
    }
  }

  return picks.map((club, idx) => {
    const league = leaguesById[club.domesticLeagueId];
    const isEuro = club.continentalLeagueIds.includes('euroleague');
    const salaryBase = isEuro ? 850 : club.prestige >= 86 ? 480 : 260;
    const ovrBoost = Math.max(0, user.overall - 72) * (isEuro ? 95 : 42);
    const annualSalaryUsdK = Math.round((salaryBase + ovrBoost) / 25) * 25;
    const years = user.age <= 21 ? 2 : idx % 2 === 0 ? 2 : 3;
    const role = user.overall >= club.teamOverall + 2 ? 'Franchise Import / Star' : user.overall >= club.teamOverall - 3 ? 'First-Team Starter' : 'Rotation / Sixth Man';
    return {
      id: `intl_offer_${club.id}_${state.seasonYear}`,
      clubId: club.id,
      clubName: club.shortName,
      countryName: club.countryName,
      leagueName: isEuro ? `${league?.shortName ?? 'Domestic'} + EuroLeague` : league?.shortName ?? club.region,
      annualSalaryUsdK,
      years,
      projectedRole: role,
      hasNbaOutClause: user.age <= 25,
      pitch: `Join ${club.canonicalName} in ${club.city} (${club.countryName}) playing ${club.coachingStyle} basketball${isEuro ? ' on the EuroLeague stage' : ''}.`,
    };
  });
}
