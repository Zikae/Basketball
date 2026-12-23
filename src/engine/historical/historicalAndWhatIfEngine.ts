import { CompetitionRulesetId, GameBoxScore } from '../../types/basketball';
import {
  HistoricalEraId,
  HistoricalSeasonSimResult,
  TimelineDivergenceReport,
  UniverseBranch,
  WhatIfScenarioTemplate,
  WomensBracketMatchup,
} from '../../types/universe';
import {
  buildHistoricalEraSnapshot,
  HISTORICAL_ERAS,
  WHAT_IF_SCENARIOS,
} from '../../data/historical/historicalErasData';
import { simulateBasketballGame } from '../simulation/matchEngine';
import { buildAttributesForTargetOvr } from '../universe/playerFactory';
import { calculateOverallRating } from '../ratings/overall';

export function createBaseHistoricalBranch(eraId: HistoricalEraId): UniverseBranch {
  const snap = buildHistoricalEraSnapshot(eraId);
  return {
    id: `branch_base_${eraId}`,
    parentBranchId: null,
    name: `${snap.era.label} (Canonical)`,
    eraId,
    createdAt: new Date().toISOString(),
    rulesetId: snap.era.rulesetId,
    divergenceLog: [`Initialized canonical ${snap.era.label} timeline with ${snap.era.rulesetId} rules.`],
    teams: snap.teams,
    players: snap.players,
    lastSimResult: null,
  };
}

/**
 * Deeply clones a UniverseBranch so timeline edits & What-If experiments NEVER mutate the parent branch.
 */
export function cloneUniverseBranch(
  parent: UniverseBranch,
  newName: string,
  scenarioId?: string,
): UniverseBranch {
  const copy = JSON.parse(JSON.stringify(parent)) as UniverseBranch;
  return {
    ...copy,
    id: `branch_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    parentBranchId: parent.id,
    name: newName,
    scenarioId,
    createdAt: new Date().toISOString(),
    lastSimResult: null,
    divergenceLog: [...copy.divergenceLog, `Branched independently from "${parent.name}".`],
  };
}

export function applyTimelineMovePlayer(
  branch: UniverseBranch,
  playerId: string,
  targetTeamId: string,
): UniverseBranch {
  const next = JSON.parse(JSON.stringify(branch)) as UniverseBranch;
  const player = next.players[playerId];
  const target = next.teams[targetTeamId];
  if (!player || !target) return next;

  const oldTeam = next.teams[player.teamId];
  if (oldTeam) {
    oldTeam.rosterIds = oldTeam.rosterIds.filter((id) => id !== playerId);
  }
  if (!target.rosterIds.includes(playerId)) {
    target.rosterIds.unshift(playerId);
  }
  player.teamId = targetTeamId;
  next.divergenceLog.push(
    `Timeline Edit: Moved ${player.firstName} ${player.lastName} from ${oldTeam?.fullName ?? 'Free Agency'} to ${target.fullName}.`,
  );
  next.lastSimResult = null;
  return next;
}

export function applyTimelineRatingShift(
  branch: UniverseBranch,
  playerId: string,
  ratingDelta: number,
  reason?: string,
): UniverseBranch {
  const next = JSON.parse(JSON.stringify(branch)) as UniverseBranch;
  const player = next.players[playerId];
  if (!player) return next;
  const newTarget = Math.max(55, Math.min(99, player.overall + ratingDelta));
  const attrs = buildAttributesForTargetOvr({
    id: player.id,
    firstName: player.firstName,
    lastName: player.lastName,
    position: player.position,
    age: player.age,
    heightInches: player.heightInches,
    weightLbs: player.weightLbs,
    jerseyNumber: player.jerseyNumber,
    teamId: player.teamId,
    league: player.league,
    targetOvr: newTarget,
    archetype: player.archetype,
    gender: player.gender,
    provenanceClass: player.provenanceClass,
    universeRatingContext: player.universeRatingContext,
    nationalityCode: player.nationalityCode,
  });
  player.attributes = attrs;
  player.overall = calculateOverallRating(attrs, player.position);
  next.divergenceLog.push(
    reason ??
      `Timeline Edit: Adjusted ${player.firstName} ${player.lastName} by ${ratingDelta > 0 ? '+' : ''}${ratingDelta} OVR (now ${player.overall}).`,
  );
  next.lastSimResult = null;
  return next;
}

export function applyTimelineRulesetChange(
  branch: UniverseBranch,
  rulesetId: CompetitionRulesetId,
): UniverseBranch {
  const next = JSON.parse(JSON.stringify(branch)) as UniverseBranch;
  next.rulesetId = rulesetId;
  next.divergenceLog.push(`Timeline Edit: Switched active era ruleset to ${rulesetId}.`);
  next.lastSimResult = null;
  return next;
}

export function createBranchFromWhatIfScenario(
  scenarioId: string,
  parentBranch?: UniverseBranch,
): UniverseBranch {
  const scenario: WhatIfScenarioTemplate =
    WHAT_IF_SCENARIOS.find((s) => s.id === scenarioId) ?? WHAT_IF_SCENARIOS[0];
  const base =
    parentBranch && parentBranch.eraId === scenario.eraId
      ? parentBranch
      : createBaseHistoricalBranch(scenario.eraId);
  let branch = cloneUniverseBranch(base, scenario.title, scenario.id);

  for (const mut of scenario.mutations) {
    if (mut.type === 'MOVE_PLAYER' && mut.playerId && mut.targetTeamId) {
      branch = applyTimelineMovePlayer(branch, mut.playerId, mut.targetTeamId);
    } else if ((mut.type === 'BOOST_HEALTH' || mut.type === 'RATING_SHIFT') && mut.playerId && mut.ratingDelta) {
      branch = applyTimelineRatingShift(branch, mut.playerId, mut.ratingDelta, mut.description);
    } else if (mut.type === 'CHANGE_RULESET' && mut.rulesetId) {
      branch = applyTimelineRulesetChange(branch, mut.rulesetId);
    }
  }
  return branch;
}

export function simulateHistoricalBranchSeason(
  branch: UniverseBranch,
  seedOffset = 707,
): { updatedBranch: UniverseBranch; result: HistoricalSeasonSimResult } {
  const next = JSON.parse(JSON.stringify(branch)) as UniverseBranch;
  const eraDef = HISTORICAL_ERAS.find((e) => e.id === next.eraId) ?? HISTORICAL_ERAS[2];
  const teamList = Object.values(next.teams);
  for (const t of teamList) {
    t.simRecord = {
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
      last10: [],
      offRating: 100,
      defRating: 100,
      netRating: 0,
    };
  }

  let totalPts = 0;
  let total3pa = 0;
  let totalFga = 0;
  let teamGames = 0;
  const sampleBoxes: GameBoxScore[] = [];
  const playerTotals: Record<string, { name: string; pts: number; reb: number; ast: number; gp: number }> = {};

  // 4x round-robin among curated era contenders (scaled cleanly to 82-game win projection for authentic comparison)
  let gameIdx = 0;
  for (let cycle = 0; cycle < 4; cycle++) {
    for (let i = 0; i < teamList.length; i++) {
      for (let j = i + 1; j < teamList.length; j++) {
        gameIdx++;
        const home = cycle % 2 === 0 ? teamList[i] : teamList[j];
        const away = cycle % 2 === 0 ? teamList[j] : teamList[i];
        const box = simulateBasketballGame({
          gameId: `hist_${next.id}_${gameIdx}_${seedOffset}`,
          date: `${eraDef.seasonLabel.slice(0, 4)}-02-${String(1 + (gameIdx % 27)).padStart(2, '0')}`,
          seasonLabel: eraDef.seasonLabel,
          league: 'NBA',
          rulesetId: next.rulesetId,
          competitionType: 'NBA Regular Season',
          home: {
            id: home.id,
            name: home.fullName,
            abbr: home.abbr,
            pace: home.pace,
            coachingStyle: home.coachingStyle,
            roster: home.rosterIds.map((pid) => next.players[pid]).filter(Boolean),
          },
          away: {
            id: away.id,
            name: away.fullName,
            abbr: away.abbr,
            pace: away.pace,
            coachingStyle: away.coachingStyle,
            roster: away.rosterIds.map((pid) => next.players[pid]).filter(Boolean),
          },
          seed: seedOffset * 1000 + gameIdx,
          detailed: gameIdx === 1,
        });

        if (gameIdx === 1) sampleBoxes.push(box);

        totalPts += box.home.points + box.away.points;
        total3pa += box.home.tpa + box.away.tpa;
        totalFga += box.home.fga + box.away.fga;
        teamGames += 2;

        home.simRecord.pointsFor += box.home.points;
        home.simRecord.pointsAgainst += box.away.points;
        away.simRecord.pointsFor += box.away.points;
        away.simRecord.pointsAgainst += box.home.points;
        if (box.home.points >= box.away.points) {
          home.simRecord.wins++;
          away.simRecord.losses++;
        } else {
          away.simRecord.wins++;
          home.simRecord.losses++;
        }

        for (const side of [box.home, box.away]) {
          for (const p of side.players) {
            if (!playerTotals[p.playerId]) {
              playerTotals[p.playerId] = { name: p.playerName, pts: 0, reb: 0, ast: 0, gp: 0 };
            }
            playerTotals[p.playerId].pts += p.points;
            playerTotals[p.playerId].reb += p.rebounds;
            playerTotals[p.playerId].ast += p.assists;
            playerTotals[p.playerId].gp += 1;
          }
        }
      }
    }
  }

  const standings = teamList
    .map((t) => {
      const gp = Math.max(1, t.simRecord.wins + t.simRecord.losses);
      const scaledWins = Math.round((t.simRecord.wins / gp) * 82);
      const scaledLosses = 82 - scaledWins;
      return {
        teamId: t.id,
        teamName: t.fullName,
        abbr: t.abbr,
        conference: t.conference,
        wins: scaledWins,
        losses: scaledLosses,
        historicalWins: t.historicalWins,
        winDelta: scaledWins - t.historicalWins,
        ppg: Number((t.simRecord.pointsFor / gp).toFixed(1)),
        oppPpg: Number((t.simRecord.pointsAgainst / gp).toFixed(1)),
      };
    })
    .sort((a, b) => b.wins - a.wins || (b.ppg - b.oppPpg) - (a.ppg - a.oppPpg));

  // Top 4 Playoff Semis + Finals
  const top4 = standings.slice(0, 4).map((s, idx) => ({ team: next.teams[s.teamId], seed: idx + 1 }));
  const simPo = (id: string, round: number, roundName: string, a: typeof top4[0], b: typeof top4[0], salt: number) => {
    const box = simulateBasketballGame({
      gameId: `hist_po_${next.id}_${id}_${seedOffset}`,
      date: `${eraDef.seasonLabel.slice(0, 4)}-06-12`,
      seasonLabel: eraDef.seasonLabel,
      league: 'NBA',
      rulesetId: next.rulesetId,
      competitionType: 'NBA Playoffs',
      home: {
        id: a.team.id,
        name: a.team.fullName,
        abbr: a.team.abbr,
        pace: a.team.pace,
        coachingStyle: a.team.coachingStyle,
        roster: a.team.rosterIds.map((pid) => next.players[pid]).filter(Boolean),
      },
      away: {
        id: b.team.id,
        name: b.team.fullName,
        abbr: b.team.abbr,
        pace: b.team.pace,
        coachingStyle: b.team.coachingStyle,
        roster: b.team.rosterIds.map((pid) => next.players[pid]).filter(Boolean),
      },
      importance: 1.18,
      seed: seedOffset * 400 + salt,
      detailed: round === 2,
    });
    if (round === 2) sampleBoxes.push(box);
    const winner = box.home.points >= box.away.points ? a : b;
    const matchup: WomensBracketMatchup = {
      id,
      round,
      roundName,
      seedA: a.seed,
      seedB: b.seed,
      teamAId: a.team.id,
      teamBId: b.team.id,
      scoreA: box.home.points,
      scoreB: box.away.points,
      winnerId: winner.team.id,
      boxScoreId: box.gameId,
    };
    return { matchup, winner, box };
  };

  const sf1 = simPo('sf1', 1, 'Conference Finals', top4[0], top4[3], 11);
  const sf2 = simPo('sf2', 1, 'Conference Finals', top4[1], top4[2], 22);
  const finals = simPo('finals', 2, 'Historical Finals', sf1.winner, sf2.winner, 33);

  const mvpEntry = Object.values(playerTotals)
    .map((p) => ({
      ...p,
      ppg: p.pts / Math.max(1, p.gp),
      rpg: p.reb / Math.max(1, p.gp),
      apg: p.ast / Math.max(1, p.gp),
      score: (p.pts + p.reb * 1.1 + p.ast * 1.3) / Math.max(1, p.gp),
    }))
    .sort((a, b) => b.score - a.score)[0];

  const champSide = finals.box.home.teamId === finals.winner.team.id ? finals.box.home : finals.box.away;
  const fmvp = [...champSide.players].sort((a, b) => b.gameScore - a.gameScore)[0];

  const result: HistoricalSeasonSimResult = {
    eraId: next.eraId,
    branchId: next.id,
    branchName: next.name,
    seasonLabel: eraDef.seasonLabel,
    rulesetId: next.rulesetId,
    standings,
    championTeamId: finals.winner.team.id,
    championTeamName: finals.winner.team.fullName,
    finalsMvpName: fmvp?.playerName ?? 'Finals MVP',
    mvpName: mvpEntry?.name ?? 'Season MVP',
    mvpStats: mvpEntry
      ? `${mvpEntry.ppg.toFixed(1)} PPG · ${mvpEntry.rpg.toFixed(1)} RPG · ${mvpEntry.apg.toFixed(1)} APG`
      : '',
    leagueAvgPpg: Number((totalPts / Math.max(1, teamGames)).toFixed(1)),
    leagueAvg3pa: Number((total3pa / Math.max(1, teamGames)).toFixed(1)),
    leagueAvgFga: Number((totalFga / Math.max(1, teamGames)).toFixed(1)),
    leagueThreeRatePct: Number(((total3pa / Math.max(1, totalFga)) * 100).toFixed(1)),
    playoffs: [sf1.matchup, sf2.matchup, finals.matchup],
    sampleBoxes,
  };

  next.lastSimResult = result;
  return { updatedBranch: next, result };
}

export function compareTimelines(
  baseBranch: UniverseBranch,
  altBranch: UniverseBranch,
): TimelineDivergenceReport | null {
  if (!baseBranch.lastSimResult || !altBranch.lastSimResult) return null;
  const b = baseBranch.lastSimResult;
  const a = altBranch.lastSimResult;

  const teamDeltas = b.standings.map((bt) => {
    const at = a.standings.find((x) => x.teamId === bt.teamId);
    const altWins = at?.wins ?? bt.wins;
    return {
      teamId: bt.teamId,
      teamName: bt.teamName,
      baseWins: bt.wins,
      altWins,
      delta: altWins - bt.wins,
    };
  }).sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));

  const narrativePoints: string[] = [];
  if (b.championTeamName !== a.championTeamName) {
    narrativePoints.push(`Title Shift: ${a.championTeamName} captured the championship instead of ${b.championTeamName}.`);
  } else {
    narrativePoints.push(`Title Held: ${a.championTeamName} still won the Finals despite timeline alterations.`);
  }
  if (b.mvpName !== a.mvpName) {
    narrativePoints.push(`MVP Divergence: ${a.mvpName} overtook ${b.mvpName} for Regular Season MVP.`);
  }
  if (teamDeltas[0] && Math.abs(teamDeltas[0].delta) >= 3) {
    narrativePoints.push(
      `Biggest Swing: ${teamDeltas[0].teamName} shifted by ${teamDeltas[0].delta > 0 ? '+' : ''}${teamDeltas[0].delta} projected wins (${teamDeltas[0].baseWins} → ${teamDeltas[0].altWins}).`,
    );
  }
  const ppgDelta = Number((a.leagueAvgPpg - b.leagueAvgPpg).toFixed(1));
  const threeDelta = Number((a.leagueThreeRatePct - b.leagueThreeRatePct).toFixed(1));
  if (Math.abs(threeDelta) >= 1.5) {
    narrativePoints.push(
      `Style Evolution: League 3PA rate shifted by ${threeDelta > 0 ? '+' : ''}${threeDelta}% (${b.leagueThreeRatePct}% → ${a.leagueThreeRatePct}%).`,
    );
  }

  return {
    baseBranchName: baseBranch.name,
    altBranchName: altBranch.name,
    championChanged: b.championTeamName !== a.championTeamName,
    baseChampion: b.championTeamName,
    altChampion: a.championTeamName,
    mvpChanged: b.mvpName !== a.mvpName,
    baseMvp: b.mvpName,
    altMvp: a.mvpName,
    avgPpgDelta: ppgDelta,
    threeRateDeltaPct: threeDelta,
    teamDeltas,
    narrativePoints,
  };
}
