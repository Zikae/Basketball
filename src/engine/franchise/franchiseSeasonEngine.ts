import {
  GameBoxScore,
  InternationalPlayoffState,
  MarchMadnessState,
  NBAPlayoffsState,
  Player,
  PlayerBoxScore,
  PlayoffSeries,
  Position,
  ScheduledGame,
  SeasonAwardsSummary,
  TeamRecord,
  TournamentMatchup,
} from '../../types/basketball';
import { FranchiseState, TeamTacticalProfile } from '../../types/franchise';
import { applyArchetype } from '../../data/archetypes';
import { createSeededRng, simulateBasketballGame, SimTeamInput } from '../simulation/matchEngine';
import { applyBoxScoreToPlayer, resetPlayerSeasonTracking } from '../statistics/statsEngine';
import { generateCollegeSchedule, generateNBASchedule } from '../scheduling/scheduleEngine';
import { generateInternationalSchedule } from '../global/globalSeasonEngine';
import {
  buildDepthChartForTeam,
  generateDraftClassProspects,
} from './franchiseInitializer';
import {
  addDaysToDate,
  createCanonicalGeneratedPlayer,
  createEmptyTeamRecord,
  FREE_AGENT_TEAM_ID,
  getUnifiedTeamMeta,
  playerFullName,
} from './franchiseHelpers';
import {
  applyOffseasonDevelopmentAndAging,
  syncLineupOverrideFromDepthChart,
} from './franchiseTacticsAndRoster';
import {
  advanceScoutingReports,
  executeApprovedTrade,
  getTeamRosterPlayers,
  runAIFreeAgencyWaveAction,
  runNBADraftLotteryAction,
  simRemainingDraftAction,
  syncTeamFinancialPayroll,
  validateTradeLegality,
} from './franchiseTransactionsEngine';
import {
  applyIntlOffseasonPromotionRelegation,
  finalizeCollegeOffseasonClass,
} from './franchiseCollegeIntlEngine';
import {
  processLeagueWaiverWire,
  refreshLeagueStrategiesAndJobSecurity,
  runAutonomousAITradeOperations,
  syncLeagueOperationsForNewSeason,
} from '../leagueOps';
import {
  advanceFacilityUpgrades,
  recordHomeGameBusinessImpact,
  refreshOwnerObjectives,
} from './franchiseBusinessSandboxEngine';

function updateTeamRecordFromScore(
  rec: TeamRecord,
  pointsFor: number,
  pointsAgainst: number,
  isHome: boolean,
  neutralSite: boolean,
  isConference: boolean,
): void {
  const won = pointsFor > pointsAgainst;
  if (won) rec.wins += 1;
  else rec.losses += 1;

  if (isConference) {
    if (won) rec.confWins += 1;
    else rec.confLosses += 1;
  }
  if (neutralSite) {
    if (won) rec.neutralWins += 1;
    else rec.neutralLosses += 1;
  } else if (isHome) {
    if (won) rec.homeWins += 1;
    else rec.homeLosses += 1;
  } else {
    if (won) rec.awayWins += 1;
    else rec.awayLosses += 1;
  }

  rec.pointsFor += pointsFor;
  rec.pointsAgainst += pointsAgainst;
  rec.streak = won ? (rec.streak >= 0 ? rec.streak + 1 : 1) : rec.streak <= 0 ? rec.streak - 1 : -1;
  rec.last10 = [...rec.last10, won ? 'W' : 'L'].slice(-10) as ('W' | 'L')[];

  const gp = Math.max(1, rec.wins + rec.losses);
  rec.offRating = Number((rec.pointsFor / gp).toFixed(1));
  rec.defRating = Number((rec.pointsAgainst / gp).toFixed(1));
  rec.netRating = Number((rec.offRating - rec.defRating).toFixed(1));
}

function buildSimTeamInput(
  state: FranchiseState,
  teamId: string,
  tacticalOverride?: TeamTacticalProfile,
  enforceNba82Cap = false,
): SimTeamInput {
  const meta = getUnifiedTeamMeta(state, teamId);
  const dc = state.depthCharts[teamId];
  const inactiveSet = new Set([...(dc?.inactiveIds ?? []), ...(dc?.affiliateIds ?? [])]);
  let roster = getTeamRosterPlayers(state, teamId).filter((p) => !inactiveSet.has(p.id) && !p.injury);
  if (enforceNba82Cap && state.activeLeague === 'NBA') {
    const underCap = roster.filter((p) => p.seasonStats.gamesPlayed < 82);
    if (underCap.length >= 7) roster = underCap;
  }
  if (roster.length < 7) {
    roster = getTeamRosterPlayers(state, teamId).filter((p) => !p.injury);
  }
  if (roster.length < 5) {
    roster = getTeamRosterPlayers(state, teamId);
  }
  const tac = tacticalOverride ?? state.tactics[teamId];
  const basePace = meta?.pace ?? 98;
  const pace = tac ? Math.round(basePace * (0.91 + (tac.pace / 100) * 0.18)) : basePace;

  return {
    id: teamId,
    name: meta?.name ?? teamId,
    abbr: meta?.abbr ?? teamId.slice(0, 3).toUpperCase(),
    pace,
    coachingStyle: meta?.coachingStyle ?? 'Balanced',
    roster,
    lineupOverride: state.lineupOverrides[teamId],
    tacticalProfile: tac,
    teamChemistry: teamId === state.controlledTeamId ? state.culture.lockerRoomTrust : 76,
  };
}

function simulateScheduledGameInternal(
  state: FranchiseState,
  game: ScheduledGame,
  detailed: boolean,
  userTacticalOverride?: TeamTacticalProfile,
): GameBoxScore {
  const homeInput = buildSimTeamInput(
    state,
    game.homeTeamId,
    game.homeTeamId === state.controlledTeamId ? userTacticalOverride : undefined,
    true,
  );
  const awayInput = buildSimTeamInput(
    state,
    game.awayTeamId,
    game.awayTeamId === state.controlledTeamId ? userTacticalOverride : undefined,
    true,
  );

  const box = simulateBasketballGame({
    gameId: game.id,
    date: game.date,
    seasonLabel: state.seasonLabel,
    league: state.activeLeague,
    competitionType: game.competitionType,
    rulesetId: game.rulesetId ?? state.rulesetId,
    competitionId: game.competitionId,
    home: homeInput,
    away: awayInput,
    neutralSite: Boolean(game.neutralSite),
    importance: game.competitionType.includes('Playoffs') || game.competitionType.includes('Tournament') ? 1.15 : 1.0,
    detailed,
    seed: state.seed + game.day * 97 + game.id.length * 13,
  });

  game.played = true;
  game.homeScore = box.home.points;
  game.awayScore = box.away.points;
  game.boxScoreId = box.gameId;

  // Store box score for user games or postseason games (keeps IndexedDB saves fast & compact)
  const isUserGame = game.homeTeamId === state.controlledTeamId || game.awayTeamId === state.controlledTeamId;
  if (isUserGame || detailed || game.competitionType.includes('Playoffs') || game.competitionType.includes('Finals')) {
    state.boxScores[box.gameId] = box;
  }

  // Update player season & career stats with competition separation & trade splits + fatigue/injuries
  const rng = createSeededRng(state.seed + game.day * 31 + box.home.points);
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
        league: state.activeLeague,
        competitionType: game.competitionType,
        isCupGroupGame: Boolean(game.isCupGame),
      });
      p.fatigue = Math.min(85, Math.round(p.fatigue + line.minutes * 0.45));

      // Small realistic injury risk when enabled
      if (state.settings.injuriesEnabled && line.minutes >= 20 && !p.injury) {
      const medFac =
        p.teamId === state.controlledTeamId
          ? state.finances[state.controlledTeamId]?.facilities.find((f) => f.category === 'Recovery')?.level ?? 2
          : 2;
      const risk = (0.0022 + (100 - p.attributes.durability) * 0.00008 + Math.max(0, p.fatigue - 55) * 0.00012) * (1 - (medFac - 2) * 0.1);
      if (rng() < risk) {
        const severe = rng() < 0.18;
        p.injury = {
          type: severe ? 'Knee Sprain' : rng() < 0.5 ? 'Ankle Sprain' : 'Hamstring Tightness',
          gamesRemaining: severe ? 8 + Math.floor(rng() * 10) : 2 + Math.floor(rng() * 4),
          severity: severe ? 'Moderate' : 'Minor',
          occurredOn: game.date,
        };
        if (p.teamId === state.controlledTeamId) {
          state.inbox.unshift({
            id: `inbox_inj_${game.id}_${p.id}`,
            date: game.date,
            day: game.day,
            sender: 'Medical Staff',
            senderRole: 'Medical',
            subject: `Injury Report: ${playerFullName(p)} (${p.injury.type})`,
            body: `${playerFullName(p)} suffered a ${p.injury.severity.toLowerCase()} ${p.injury.type} and is expected to miss ~${p.injury.gamesRemaining} games.`,
            category: 'Medical',
            read: false,
            archived: false,
            relatedPlayerId: p.id,
            actions: [{ id: 'ack', label: 'Acknowledge Report', effectType: 'ACKNOWLEDGE' }],
          });
        }
      }
    }
  }
}

  // Update team standings records
  const homeWon = box.home.points > box.away.points;
  const applyRecord = (tid: string, pf: number, pa: number, isHome: boolean) => {
    if (state.activeLeague === 'NBA' && state.nbaTeams[tid]) {
      updateTeamRecordFromScore(state.nbaTeams[tid].record, pf, pa, isHome, Boolean(game.neutralSite), Boolean(game.isConferenceGame));
    } else if (state.activeLeague === 'NCAA' && state.collegeTeams[tid]) {
      updateTeamRecordFromScore(state.collegeTeams[tid].record, pf, pa, isHome, Boolean(game.neutralSite), Boolean(game.isConferenceGame));
    } else if (state.activeLeague === 'INTL' && state.intlClubs[tid]) {
      const targetRec =
        game.competitionType === 'EuroLeague' || game.competitionType === 'Continental Cup'
          ? state.intlClubs[tid].continentalRecord
          : state.intlClubs[tid].record;
      updateTeamRecordFromScore(targetRec, pf, pa, isHome, Boolean(game.neutralSite), false);
    }
  };
  applyRecord(game.homeTeamId, box.home.points, box.away.points, true);
  applyRecord(game.awayTeamId, box.away.points, box.home.points, false);

  // Business attendance & revenue on home games
  const awayMeta = getUnifiedTeamMeta(state, game.awayTeamId);
  if (state.finances[game.homeTeamId]) {
    recordHomeGameBusinessImpact(state, game.homeTeamId, false, awayMeta?.prestige ?? 75, homeWon);
  }

  // Track user manager career wins/losses
  if (isUserGame) {
    const userWon =
      (game.homeTeamId === state.controlledTeamId && homeWon) ||
      (game.awayTeamId === state.controlledTeamId && !homeWon);
    if (userWon) state.managerLegacy.totalWins += 1;
    else state.managerLegacy.totalLosses += 1;
  }

  return box;
}

function tickDailyRecoveryAndAI(state: FranchiseState, days: number): void {
  // Recover fatigue and decrement injuries
  for (const p of Object.values(state.players)) {
    if (p.league !== state.activeLeague) continue;
    p.fatigue = Math.max(0, p.fatigue - 8 * days);
    if (p.injury) {
      p.injury.gamesRemaining = Math.max(0, p.injury.gamesRemaining - Math.max(1, Math.floor(days * 0.55)));
      if (p.injury.gamesRemaining <= 0) p.injury = null;
    }
  }

  advanceScoutingReports(state, days);
  advanceFacilityUpgrades(state, days);
  refreshOwnerObjectives(state);

  // Part 12: Process League Waiver Wire (48-hr reverse-standings priority) & Trade Deadline status
  if (state.activeLeague === 'NBA') {
    processLeagueWaiverWire(state, false);
    if (state.leagueOps) {
      state.leagueOps.tradeDeadlinePassed =
        state.stage === 'REGULAR_SEASON' && state.currentDay > state.leagueOps.financialConfig.tradeDeadlineDay;
    }
    if (state.stage === 'REGULAR_SEASON' && state.currentDay > 15 && state.currentDay % 30 === 0) {
      refreshLeagueStrategiesAndJobSecurity(state, true);
    }
  }

  // Periodic autonomous AI-to-AI NBA trades (strategy-aligned buyers vs sellers, confidence-scored, pre-deadline)
  if (
    state.activeLeague === 'NBA' &&
    state.stage === 'REGULAR_SEASON' &&
    state.currentDay > 20 &&
    state.currentDay <= (state.leagueOps?.financialConfig.tradeDeadlineDay ?? 112) &&
    (state.currentDay % 19 === 0 || (state.currentDay >= 100 && state.currentDay % 5 === 0))
  ) {
    const freqChance =
      state.settings.aiTradeFrequency === 'High' ? 0.72 : state.settings.aiTradeFrequency === 'Low' ? 0.18 : 0.44;
    const rng = createSeededRng(state.seed + state.seasonYear * 503 + state.currentDay * 17);
    if (rng() < freqChance) {
      const maxDeals = state.currentDay >= 100 ? 2 : 1;
      const aiRes = runAutonomousAITradeOperations(state, maxDeals);
      // Fallback light swap if no seller/buyer pair matched yet and high trade frequency is selected
      if (aiRes.executedDeals === 0 && state.settings.aiTradeFrequency === 'High') {
        const aiTeams = Object.values(state.nbaTeams).filter((t) => !state.controlledTeamIds.includes(t.id));
        if (aiTeams.length >= 2) {
          const tA = aiTeams[Math.floor(rng() * aiTeams.length)];
          const tB = aiTeams[Math.floor(rng() * aiTeams.length)];
          if (tA && tB && tA.id !== tB.id) {
            const rA = getTeamRosterPlayers(state, tA.id).filter((p) => p.overall >= 72 && p.overall <= 80);
            const rB = getTeamRosterPlayers(state, tB.id).filter((p) => p.overall >= 72 && p.overall <= 80);
            const pA = rA[Math.floor(rng() * rA.length)];
            const pB = rB.find((b) => Math.abs((b.contract?.annualSalaryM ?? 5) - (pA?.contract?.annualSalaryM ?? 5)) <= 3.0);
            if (pA && pB) {
              const check = validateTradeLegality(state, tA.id, tB.id, [pA.id], [pB.id], [], []);
              if (check.legal) {
                const swapped = executeApprovedTrade(state, tA.id, tB.id, [pA.id], [pB.id], [], []);
                Object.assign(state, swapped);
              }
            }
          }
        }
      }
    }
  }
}

export function simFranchiseSingleGame(
  state: FranchiseState,
  gameId: string,
  userTacticalOverride?: TeamTacticalProfile,
): { state: FranchiseState; boxScore: GameBoxScore | null } {
  const next = structuredClone(state);
  if (next.stage === 'TRAINING_CAMP') next.stage = 'REGULAR_SEASON';
  const game = next.schedule.find((g) => g.id === gameId);
  if (!game || game.played) return { state: next, boxScore: game?.boxScoreId ? next.boxScores[game.boxScoreId] ?? null : null };

  // Also simulate any earlier unplayed games up to game.day so standings stay consistent
  const earlierGames = next.schedule.filter((g) => !g.played && g.day <= game.day && g.id !== game.id);
  for (const eg of earlierGames) {
    simulateScheduledGameInternal(next, eg, false);
  }

  const boxScore = simulateScheduledGameInternal(next, game, true, userTacticalOverride);
  const deltaDays = Math.max(1, game.day - next.currentDay);
  next.currentDay = Math.max(next.currentDay, game.day);
  next.currentDate = game.date;
  tickDailyRecoveryAndAI(next, deltaDays);

  const remaining = next.schedule.some((g) => !g.played);
  if (!remaining && next.stage === 'REGULAR_SEASON') {
    initializePostseasonInternal(next);
  }
  return { state: next, boxScore };
}

export function simFranchiseDays(state: FranchiseState, daysToAdvance: number): FranchiseState {
  const next = structuredClone(state);
  if (next.stage === 'TRAINING_CAMP') next.stage = 'REGULAR_SEASON';
  if (next.stage !== 'REGULAR_SEASON') return next;

  const targetDay = next.currentDay + Math.max(1, daysToAdvance);
  const gamesToSim = next.schedule
    .filter((g) => !g.played && g.day <= targetDay)
    .sort((a, b) => a.day - b.day);

  for (const g of gamesToSim) {
    const isUser = g.homeTeamId === next.controlledTeamId || g.awayTeamId === next.controlledTeamId;
    simulateScheduledGameInternal(next, g, isUser);
  }

  next.currentDay = targetDay;
  next.currentDate = addDaysToDate(next.currentDate, Math.max(1, daysToAdvance));
  tickDailyRecoveryAndAI(next, Math.max(1, daysToAdvance));

  const remaining = next.schedule.some((g) => !g.played);
  if (!remaining) {
    initializePostseasonInternal(next);
  }

  if (next.activeLeague === 'NBA') {
    syncLeagueOperationsForNewSeason(next);
  }

  return next;
}

export function simToNextUserGame(state: FranchiseState): FranchiseState {
  const nextGame = state.schedule
    .filter((g) => !g.played && (g.homeTeamId === state.controlledTeamId || g.awayTeamId === state.controlledTeamId))
    .sort((a, b) => a.day - b.day)[0];
  if (!nextGame) return simRemainingRegularSeason(state);
  const days = Math.max(0, nextGame.day - state.currentDay - 1);
  if (days <= 0) return state;
  return simFranchiseDays(state, days);
}

export function simRemainingRegularSeason(state: FranchiseState): FranchiseState {
  const next = structuredClone(state);
  if (next.stage === 'TRAINING_CAMP') next.stage = 'REGULAR_SEASON';
  if (next.stage !== 'REGULAR_SEASON') return next;

  const unplayed = next.schedule.filter((g) => !g.played).sort((a, b) => a.day - b.day);
  let maxDay = next.currentDay;
  for (const g of unplayed) {
    const isUser = g.homeTeamId === next.controlledTeamId || g.awayTeamId === next.controlledTeamId;
    simulateScheduledGameInternal(next, g, isUser);
    if (g.day > maxDay) maxDay = g.day;
  }

  const delta = Math.max(1, maxDay - next.currentDay);
  next.currentDay = maxDay + 1;
  next.currentDate = addDaysToDate(next.currentDate, delta);
  tickDailyRecoveryAndAI(next, delta);
  initializePostseasonInternal(next);
  return next;
}

// ---------- POSTSEASON ENGINES (NBA PLAYOFFS, MARCH MADNESS, INTL PLAYOFFS) ----------

function initializePostseasonInternal(state: FranchiseState): void {
  state.stage = 'PLAYOFFS';

  if (state.activeLeague === 'NBA') {
    const sortFn = (a: { record: TeamRecord }, b: { record: TeamRecord }) =>
      b.record.wins - a.record.wins ||
      (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst);

    const eastSeeds = Object.values(state.nbaTeams)
      .filter((t) => t.conference === 'Eastern')
      .sort(sortFn)
      .slice(0, 8)
      .map((t) => t.id);
    const westSeeds = Object.values(state.nbaTeams)
      .filter((t) => t.conference === 'Western')
      .sort(sortFn)
      .slice(0, 8)
      .map((t) => t.id);

    const makeR1 = (seeds: string[], conf: 'Eastern' | 'Western'): PlayoffSeries[] => {
      const pairs: [number, number][] = [[0, 7], [3, 4], [2, 5], [1, 6]];
      return pairs.map(([hi, lo], idx) => ({
        id: `po_${state.seasonYear}_${conf}_r1_${idx}`,
        round: 1,
        conference: conf,
        highSeed: hi + 1,
        lowSeed: lo + 1,
        highTeamId: seeds[hi] ?? seeds[0],
        lowTeamId: seeds[lo] ?? seeds[seeds.length - 1],
        highWins: 0,
        lowWins: 0,
        winnerId: null,
        games: [],
      }));
    };

    const series = [...makeR1(eastSeeds, 'Eastern'), ...makeR1(westSeeds, 'Western')];
    state.nbaPlayoffs = {
      seasonLabel: state.seasonLabel,
      playInCompleted: true,
      playInMatchups: [],
      eastSeeds,
      westSeeds,
      series,
      championId: null,
      finalsMvpId: null,
      completed: false,
    };
    if (eastSeeds.includes(state.controlledTeamId) || westSeeds.includes(state.controlledTeamId)) {
      state.managerLegacy.playoffAppearances += 1;
    }
  } else if (state.activeLeague === 'NCAA') {
    const ranked = Object.values(state.collegeTeams).sort(
      (a, b) =>
        b.record.wins - a.record.wins ||
        b.prestige - a.prestige ||
        (b.record.pointsFor - b.record.pointsAgainst) - (a.record.pointsFor - a.record.pointsAgainst),
    );
    const fieldSize = ranked.length >= 64 ? 64 : ranked.length >= 32 ? 32 : 16;
    const field = ranked.slice(0, fieldSize);
    const regions: ('East' | 'West' | 'South' | 'Midwest')[] = ['East', 'West', 'South', 'Midwest'];
    const seeds: MarchMadnessState['selection']['seeds'] = {};
    field.forEach((t, i) => {
      seeds[t.id] = { seed: Math.floor(i / 4) + 1, region: regions[i % 4] };
    });

    const matchups: TournamentMatchup[] = [];
    for (let i = 0; i < field.length / 2; i++) {
      const hi = field[i];
      const lo = field[field.length - 1 - i];
      matchups.push({
        id: `mm_${state.seasonYear}_r1_${i}`,
        round: 1,
        roundName: fieldSize === 64 ? 'Round of 64' : fieldSize === 32 ? 'Round of 32' : 'Sweet 16',
        region: regions[i % 4],
        slot: i,
        seedA: seeds[hi.id]?.seed ?? 1,
        seedB: seeds[lo.id]?.seed ?? 16,
        teamAId: hi.id,
        teamBId: lo.id,
        winnerId: null,
      });
    }

    state.marchMadness = {
      seasonLabel: state.seasonLabel,
      selection: {
        autoQualifiers: [],
        atLarge: field.map((t, i) => ({ teamId: t.id, seed: Math.floor(i / 4) + 1, resumeScore: t.record.wins * 3 + t.prestige })),
        lastFourIn: [],
        firstFourOut: [],
        seeds,
      },
      matchups,
      championId: null,
      mopPlayerId: null,
      completed: false,
    };
    if (field.some((t) => t.id === state.controlledTeamId)) {
      state.managerLegacy.playoffAppearances += 1;
    }
  } else {
    // International Top-8 Continental / Playoff Bracket
    const top8 = Object.values(state.intlClubs)
      .sort((a, b) => (b.record.wins + b.continentalRecord.wins) - (a.record.wins + a.continentalRecord.wins) || b.prestige - a.prestige)
      .slice(0, 8);
    const matchups: TournamentMatchup[] = [0, 1, 2, 3].map((i) => ({
      id: `intl_po_${state.seasonYear}_qf_${i}`,
      round: 1,
      roundName: 'Quarterfinals',
      slot: i,
      seedA: i + 1,
      seedB: 8 - i,
      teamAId: top8[i]?.id ?? null,
      teamBId: top8[7 - i]?.id ?? null,
      winnerId: null,
    }));
    state.intlPlayoffs = {
      seasonLabel: state.seasonLabel,
      continentalTitle: 'EuroLeague & Continental Final Four',
      continentalMatchups: matchups,
      continentalChampionId: null,
      continentalMvpId: null,
      domesticChampions: {},
      userPlayoffMatchups: matchups,
      userPlayoffTitle: 'International Club Playoffs',
      userPlayoffChampionId: null,
      completed: false,
    };
    if (top8.some((c) => c.id === state.controlledTeamId)) {
      state.managerLegacy.playoffAppearances += 1;
    }
  }
}

function simSinglePlayoffMatch(
  state: FranchiseState,
  gameId: string,
  homeId: string,
  awayId: string,
  competitionType: GameBoxScore['competitionType'],
  neutralSite: boolean,
): GameBoxScore {
  const box = simulateBasketballGame({
    gameId,
    date: state.currentDate,
    seasonLabel: state.seasonLabel,
    league: state.activeLeague,
    competitionType,
    rulesetId: state.rulesetId,
    home: buildSimTeamInput(state, homeId),
    away: buildSimTeamInput(state, awayId),
    neutralSite,
    importance: 1.2,
    detailed: homeId === state.controlledTeamId || awayId === state.controlledTeamId,
    seed: state.seed + gameId.length * 73 + state.currentDay * 19,
  });

  // Record postseason stats into isolated competition buckets (never inflating NBA 82-GP regular-season stats)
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
        league: state.activeLeague,
        competitionType,
      });
    }
  }

  if (homeId === state.controlledTeamId || awayId === state.controlledTeamId || competitionType === 'NBA Finals') {
    state.boxScores[box.gameId] = box;
  }
  if (!neutralSite && state.finances[homeId]) {
    const awayMeta = getUnifiedTeamMeta(state, awayId);
    recordHomeGameBusinessImpact(state, homeId, true, awayMeta?.prestige ?? 85, box.home.points > box.away.points);
  }
  return box;
}

function computeSeasonAwardsInternal(state: FranchiseState, championTeamId: string): SeasonAwardsSummary {
  const leaguePlayers = Object.values(state.players).filter(
    (p) => p.league === state.activeLeague && p.seasonStats.gamesPlayed >= 10,
  );
  const scoreMvp = (p: Player) => {
    const gp = Math.max(1, p.seasonStats.gamesPlayed);
    const team = getUnifiedTeamMeta(state, p.teamId);
    const winBonus = (team?.record.wins ?? 20) * 0.35;
    return (p.seasonStats.points + p.seasonStats.rebounds * 1.15 + p.seasonStats.assists * 1.45 + p.seasonStats.steals * 1.8 + p.seasonStats.blocks * 1.6 - p.seasonStats.turnovers * 1.1) / gp + winBonus;
  };
  const scoreDpoy = (p: Player) => {
    const gp = Math.max(1, p.seasonStats.gamesPlayed);
    return (p.seasonStats.steals * 2.4 + p.seasonStats.blocks * 2.5 + p.seasonStats.defensiveRebounds * 0.7) / gp + (p.attributes.perimeterDefense + p.attributes.interiorDefense) * 0.08;
  };

  const mvp = [...leaguePlayers].sort((a, b) => scoreMvp(b) - scoreMvp(a))[0];
  const dpoy = [...leaguePlayers].sort((a, b) => scoreDpoy(b) - scoreDpoy(a))[0];
  const roy = [...leaguePlayers].filter((p) => p.nbaExperience <= 1 && p.age <= 22).sort((a, b) => scoreMvp(b) - scoreMvp(a))[0] ?? mvp;

  const formatLine = (p: Player | undefined) => {
    if (!p) return '—';
    const gp = Math.max(1, p.seasonStats.gamesPlayed);
    return `${(p.seasonStats.points / gp).toFixed(1)} PPG / ${(p.seasonStats.rebounds / gp).toFixed(1)} RPG / ${(p.seasonStats.assists / gp).toFixed(1)} APG`;
  };

  // Coach & Executive of the Year
  const allTeams =
    state.activeLeague === 'NBA'
      ? Object.values(state.nbaTeams)
      : state.activeLeague === 'NCAA'
      ? Object.values(state.collegeTeams)
      : Object.values(state.intlClubs);
  const topTeam = [...allTeams].sort((a, b) => b.record.wins - a.record.wins)[0];
  const topTeamMeta = topTeam ? getUnifiedTeamMeta(state, topTeam.id) : null;
  const champMeta = getUnifiedTeamMeta(state, championTeamId);

  const userWonCOY = topTeam?.id === state.controlledTeamId;
  const userWonEOY = topTeam?.id === state.controlledTeamId || championTeamId === state.controlledTeamId;
  if (userWonCOY) state.managerLegacy.coachAwards += 1;
  if (userWonEOY) state.managerLegacy.executiveAwards += 1;

  const individual: SeasonAwardsSummary['individual'] = [];
  if (mvp) {
    individual.push({
      awardName: state.activeLeague === 'NCAA' ? 'National Player of the Year' : 'Most Valuable Player (MVP)',
      playerId: mvp.id,
      playerName: playerFullName(mvp),
      teamId: mvp.teamId,
      teamAbbr: getUnifiedTeamMeta(state, mvp.teamId)?.abbr ?? '—',
      statLine: formatLine(mvp),
      isOfficialRealAward: false,
    });
  }
  if (dpoy) {
    individual.push({
      awardName: 'Defensive Player of the Year',
      playerId: dpoy.id,
      playerName: playerFullName(dpoy),
      teamId: dpoy.teamId,
      teamAbbr: getUnifiedTeamMeta(state, dpoy.teamId)?.abbr ?? '—',
      statLine: formatLine(dpoy),
      isOfficialRealAward: false,
    });
  }
  if (roy) {
    individual.push({
      awardName: state.activeLeague === 'NCAA' ? 'Freshman of the Year' : 'Rookie of the Year',
      playerId: roy.id,
      playerName: playerFullName(roy),
      teamId: roy.teamId,
      teamAbbr: getUnifiedTeamMeta(state, roy.teamId)?.abbr ?? '—',
      statLine: formatLine(roy),
      isOfficialRealAward: false,
    });
  }
  if (topTeamMeta) {
    individual.push({
      awardName: 'Coach of the Year',
      playerId: `coy_${topTeamMeta.id}`,
      playerName: topTeamMeta.headCoach,
      teamId: topTeamMeta.id,
      teamAbbr: topTeamMeta.abbr,
      statLine: `${topTeamMeta.record.wins}-${topTeamMeta.record.losses} Record`,
      isOfficialRealAward: false,
    });
  }
  if (champMeta) {
    individual.push({
      awardName: 'Executive of the Year',
      playerId: `eoy_${userWonEOY ? state.controlledTeamId : champMeta.id}`,
      playerName: userWonEOY ? state.managerLegacy.managerName : `${champMeta.shortName} Front Office`,
      teamId: userWonEOY ? state.controlledTeamId : champMeta.id,
      teamAbbr: userWonEOY ? (getUnifiedTeamMeta(state, state.controlledTeamId)?.abbr ?? champMeta.abbr) : champMeta.abbr,
      statLine: userWonEOY ? 'Executive Excellence' : `${champMeta.record.wins}-${champMeta.record.losses}`,
      isOfficialRealAward: false,
    });
  }

  const statLeaders: SeasonAwardsSummary['statLeaders'] = [];
  const ppgLead = [...leaguePlayers].sort((a, b) => b.seasonStats.points / b.seasonStats.gamesPlayed - a.seasonStats.points / a.seasonStats.gamesPlayed)[0];
  const rpgLead = [...leaguePlayers].sort((a, b) => b.seasonStats.rebounds / b.seasonStats.gamesPlayed - a.seasonStats.rebounds / a.seasonStats.gamesPlayed)[0];
  const apgLead = [...leaguePlayers].sort((a, b) => b.seasonStats.assists / b.seasonStats.gamesPlayed - a.seasonStats.assists / a.seasonStats.gamesPlayed)[0];
  if (ppgLead) statLeaders.push({ category: 'PPG', playerId: ppgLead.id, playerName: playerFullName(ppgLead), teamAbbr: getUnifiedTeamMeta(state, ppgLead.teamId)?.abbr ?? '—', value: (ppgLead.seasonStats.points / ppgLead.seasonStats.gamesPlayed).toFixed(1) });
  if (rpgLead) statLeaders.push({ category: 'RPG', playerId: rpgLead.id, playerName: playerFullName(rpgLead), teamAbbr: getUnifiedTeamMeta(state, rpgLead.teamId)?.abbr ?? '—', value: (rpgLead.seasonStats.rebounds / rpgLead.seasonStats.gamesPlayed).toFixed(1) });
  if (apgLead) statLeaders.push({ category: 'APG', playerId: apgLead.id, playerName: playerFullName(apgLead), teamAbbr: getUnifiedTeamMeta(state, apgLead.teamId)?.abbr ?? '—', value: (apgLead.seasonStats.assists / apgLead.seasonStats.gamesPlayed).toFixed(1) });

  return {
    seasonLabel: state.seasonLabel,
    league: state.activeLeague,
    individual,
    allTeams: [
      { teamName: 'All-League First Team', playerIds: [...leaguePlayers].sort((a, b) => scoreMvp(b) - scoreMvp(a)).slice(0, 5).map((p) => p.id) },
    ],
    statLeaders,
  };
}

function finalizePostseasonChampionInternal(state: FranchiseState, championId: string): void {
  const champMeta = getUnifiedTeamMeta(state, championId);
  const userMeta = getUnifiedTeamMeta(state, state.controlledTeamId);
  const awards = computeSeasonAwardsInternal(state, championId);
  state.awardsHistory.unshift(awards);

  if (championId === state.controlledTeamId) {
    state.managerLegacy.championships += 1;
    state.ownerPatience = Math.min(99, state.ownerPatience + 18);
    state.fanSentiment.excitement = 99;
    state.timeline.unshift({
      id: `tl_champ_${state.seasonYear}`,
      seasonLabel: state.seasonLabel,
      date: state.currentDate,
      category: 'Championship',
      title: `WON THE ${state.seasonLabel} CHAMPIONSHIP!`,
      detail: `${userMeta?.name ?? state.controlledTeamId} captured the title with a ${userMeta?.record.wins ?? 0}-${userMeta?.record.losses ?? 0} regular season.`,
    });
  }

  if (state.activeLeague === 'NBA' && state.nbaTeams[championId]) {
    state.nbaTeams[championId].championships += 1;
  } else if (state.activeLeague === 'NCAA' && state.collegeTeams[championId]) {
    state.collegeTeams[championId].nationalChampionships += 1;
  } else if (state.activeLeague === 'INTL' && state.intlClubs[championId]) {
    state.intlClubs[championId].continentalTitles += 1;
  }

  state.seasonHistory.unshift({
    seasonLabel: state.seasonLabel,
    seasonYear: state.seasonYear,
    teamId: state.controlledTeamId,
    teamName: userMeta?.name ?? state.controlledTeamId,
    wins: userMeta?.record.wins ?? 0,
    losses: userMeta?.record.losses ?? 0,
    playoffResult: championId === state.controlledTeamId ? 'Champions' : 'Completed Season',
    championName: champMeta?.name ?? championId,
    mvpName: awards.individual[0]?.playerName,
    coachOfYear: awards.individual.find((a) => a.awardName === 'Coach of the Year')?.playerName,
    executiveOfYear: awards.individual.find((a) => a.awardName === 'Executive of the Year')?.playerName,
  });

  state.news.unshift({
    id: `news_champ_${state.seasonYear}`,
    date: state.currentDate,
    seasonLabel: state.seasonLabel,
    category: 'Awards',
    headline: `${champMeta?.name ?? championId} win the ${state.seasonLabel} Championship!`,
    summary: `MVP: ${awards.individual[0]?.playerName ?? 'N/A'}. Front office now enters the offseason.`,
    author: 'Championship Desk',
    relatedTeamId: championId,
    isSimulatedEvent: true,
  });

  state.stage =
    state.activeLeague === 'NBA'
      ? 'OFFSEASON_LOTTERY'
      : state.activeLeague === 'NCAA'
      ? 'OFFSEASON_RECRUITING'
      : 'OFFSEASON_FREE_AGENCY';
}

export function simFranchisePostseasonRound(state: FranchiseState): FranchiseState {
  const next = structuredClone(state);
  if (next.stage !== 'PLAYOFFS') return next;

  if (next.activeLeague === 'NBA' && next.nbaPlayoffs && !next.nbaPlayoffs.completed) {
    const po = next.nbaPlayoffs;
    const activeSeries = po.series.filter((s) => !s.winnerId);
    if (activeSeries.length === 0) return next;
    const currentRound = Math.min(...activeSeries.map((s) => s.round)) as 1 | 2 | 3 | 4;
    const roundSeries = activeSeries.filter((s) => s.round === currentRound);

    for (const s of roundSeries) {
      let gNum = s.games.length + 1;
      while (s.highWins < 4 && s.lowWins < 4 && gNum <= 7) {
        const highHome = gNum === 1 || gNum === 2 || gNum === 5 || gNum === 7;
        const homeId = highHome ? s.highTeamId : s.lowTeamId;
        const awayId = highHome ? s.lowTeamId : s.highTeamId;
        const box = simSinglePlayoffMatch(
          next,
          `${s.id}_g${gNum}`,
          homeId,
          awayId,
          s.round === 4 ? 'NBA Finals' : 'NBA Playoffs',
          false,
        );
        const homeWon = box.home.points > box.away.points;
        const highWon = (highHome && homeWon) || (!highHome && !homeWon);
        if (highWon) s.highWins += 1;
        else s.lowWins += 1;
        s.games.push({
          gameNumber: gNum,
          homeTeamId: homeId,
          homeScore: box.home.points,
          awayScore: box.away.points,
          boxScoreId: box.gameId,
        });
        gNum++;
      }
      s.winnerId = s.highWins >= 4 ? s.highTeamId : s.lowTeamId;
    }

    // Advance bracket
    if (currentRound === 1 || currentRound === 2) {
      const nextRound = (currentRound + 1) as 2 | 3;
      (['Eastern', 'Western'] as const).forEach((conf) => {
        const done = po.series.filter((s) => s.round === currentRound && s.conference === conf);
        for (let i = 0; i < done.length; i += 2) {
          const s1 = done[i];
          const s2 = done[i + 1];
          if (s1?.winnerId && s2?.winnerId) {
            po.series.push({
              id: `po_${next.seasonYear}_${conf}_r${nextRound}_${i / 2}`,
              round: nextRound,
              conference: conf,
              highSeed: s1.highSeed,
              lowSeed: s2.highSeed,
              highTeamId: s1.winnerId,
              lowTeamId: s2.winnerId,
              highWins: 0,
              lowWins: 0,
              winnerId: null,
              games: [],
            });
          }
        }
      });
    } else if (currentRound === 3) {
      const eastWinner = po.series.find((s) => s.round === 3 && s.conference === 'Eastern')?.winnerId;
      const westWinner = po.series.find((s) => s.round === 3 && s.conference === 'Western')?.winnerId;
      if (eastWinner && westWinner) {
        po.series.push({
          id: `po_${next.seasonYear}_finals`,
          round: 4,
          conference: 'Finals',
          highSeed: 1,
          lowSeed: 1,
          highTeamId: eastWinner,
          lowTeamId: westWinner,
          highWins: 0,
          lowWins: 0,
          winnerId: null,
          games: [],
        });
      }
    } else if (currentRound === 4) {
      const finals = po.series.find((s) => s.round === 4);
      if (finals?.winnerId) {
        po.championId = finals.winnerId;
        po.completed = true;
        finalizePostseasonChampionInternal(next, finals.winnerId);
      }
    }
    return next;
  }

  // Single-elimination NCAA March Madness or INTL Playoffs
  const simBracketRound = (matchups: TournamentMatchup[], compType: GameBoxScore['competitionType'], roundNames: string[]): { done: boolean; champId: string | null } => {
    const pending = matchups.filter((m) => !m.winnerId && m.teamAId && m.teamBId);
    if (pending.length === 0) return { done: true, champId: matchups[matchups.length - 1]?.winnerId ?? null };

    const curRound = Math.min(...pending.map((m) => m.round));
    const thisRound = pending.filter((m) => m.round === curRound);
    const winners: { teamId: string; seed?: number }[] = [];

    for (const m of thisRound) {
      const box = simSinglePlayoffMatch(next, `${m.id}_sim`, m.teamAId!, m.teamBId!, compType, true);
      m.scoreA = box.home.points;
      m.scoreB = box.away.points;
      m.winnerId = box.home.points >= box.away.points ? m.teamAId! : m.teamBId!;
      m.boxScoreId = box.gameId;
      winners.push({ teamId: m.winnerId, seed: m.winnerId === m.teamAId ? m.seedA : m.seedB });
    }

    if (winners.length === 1) {
      return { done: true, champId: winners[0].teamId };
    }

    const nextRound = curRound + 1;
    const rName = roundNames[nextRound - 1] ?? `Round ${nextRound}`;
    for (let i = 0; i < winners.length; i += 2) {
      if (winners[i] && winners[i + 1]) {
        matchups.push({
          id: `${compType.replace(/\s+/g, '_')}_${next.seasonYear}_r${nextRound}_${i / 2}`,
          round: nextRound,
          roundName: rName,
          slot: i / 2,
          seedA: winners[i].seed,
          seedB: winners[i + 1].seed,
          teamAId: winners[i].teamId,
          teamBId: winners[i + 1].teamId,
          winnerId: null,
        });
      }
    }
    return { done: false, champId: null };
  };

  if (next.activeLeague === 'NCAA' && next.marchMadness && !next.marchMadness.completed) {
    const res = simBracketRound(next.marchMadness.matchups, 'NCAA Tournament', [
      'Round of 64',
      'Round of 32',
      'Sweet 16',
      'Elite Eight',
      'Final Four',
      'National Championship',
    ]);
    if (res.done && res.champId) {
      next.marchMadness.championId = res.champId;
      next.marchMadness.completed = true;
      finalizePostseasonChampionInternal(next, res.champId);
    }
  } else if (next.activeLeague === 'INTL' && next.intlPlayoffs && !next.intlPlayoffs.completed) {
    const res = simBracketRound(next.intlPlayoffs.continentalMatchups, 'International Playoffs', [
      'Quarterfinals',
      'Final Four Semifinals',
      'Championship Final',
    ]);
    next.intlPlayoffs.userPlayoffMatchups = next.intlPlayoffs.continentalMatchups;
    if (res.done && res.champId) {
      next.intlPlayoffs.continentalChampionId = res.champId;
      next.intlPlayoffs.userPlayoffChampionId = res.champId;
      next.intlPlayoffs.completed = true;
      finalizePostseasonChampionInternal(next, res.champId);
    }
  }

  return next;
}

export function simFranchiseFullPostseason(state: FranchiseState): FranchiseState {
  let cur = state;
  let guard = 0;
  while (cur.stage === 'PLAYOFFS' && guard < 12) {
    cur = simFranchisePostseasonRound(cur);
    guard++;
  }
  return cur;
}

// ---------- COMPLETE OFFSEASON -> NEXT SEASON ROLLOVER ----------

export function advanceToNextFranchiseSeason(state: FranchiseState): FranchiseState {
  let next = structuredClone(state);

  // If NBA user skipped Lottery or Draft, run them cleanly first so rookies enter the league
  if (next.activeLeague === 'NBA') {
    if (next.stage === 'OFFSEASON_LOTTERY') {
      next = runNBADraftLotteryAction(next);
    }
    if (next.stage === 'OFFSEASON_DRAFT') {
      next = simRemainingDraftAction(next);
    }
  }

  const rng = createSeededRng(next.seed + next.seasonYear * 1301 + 79);
  const nextYear = next.seasonYear + 1;
  const nextSeasonLabel = `${nextYear}-${String((nextYear + 1) % 100).padStart(2, '0')}`;

  // 1. Aging, Player Development, Contract Expirations, Retirements
  const retiredNames: string[] = [];
  const devCoach = Object.values(next.staff).find(
    (s) => s.teamId === next.controlledTeamId && (s.role === 'Player Development Coach' || s.role === 'Head Coach'),
  );
  const practiceFac = next.finances[next.controlledTeamId]?.facilities.find((f) => f.category === 'Practice')?.level ?? 2;

  for (const p of Object.values(next.players)) {
    if (p.league !== next.activeLeague) continue;
    const coachDev = p.teamId === next.controlledTeamId ? (devCoach?.ratings.development ?? 76) : 74;
    const facLv = p.teamId === next.controlledTeamId ? practiceFac : 2;
    const { retired } = applyOffseasonDevelopmentAndAging(p, next.developmentPlans[p.id], coachDev, facLv, rng);

    // Reset seasonStats + competition/team split tracking (careerStats stays 100% intact!)
    resetPlayerSeasonTracking(p);

    if (retired) {
      retiredNames.push(`${playerFullName(p)} (${p.age})`);
      p.teamId = 'RETIRED';
      p.contract = undefined;
      next.freeAgentIds = next.freeAgentIds.filter((id) => id !== p.id);
      continue;
    }

    // Decrement contract years
    if (p.contract && p.teamId && p.teamId !== FREE_AGENT_TEAM_ID) {
      p.contract.yearsRemaining -= 1;
      if (p.contract.yearsRemaining <= 0) {
        p.teamId = FREE_AGENT_TEAM_ID;
        p.contract = undefined;
        if (!next.freeAgentIds.includes(p.id)) {
          next.freeAgentIds.push(p.id);
        }
      }
    }
  }

  // 2. League-specific offseason turnover
  if (next.activeLeague === 'NCAA') {
    finalizeCollegeOffseasonClass(next);
  } else if (next.activeLeague === 'INTL') {
    applyIntlOffseasonPromotionRelegation(next);
    next = runAIFreeAgencyWaveAction(next);

    // Guarantee every International club has at least 10 players & fresh depth chart before new season
    const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
    for (const club of Object.values(next.intlClubs)) {
      let roster = getTeamRosterPlayers(next, club.id);
      let idx = 0;
      while (roster.length < 10) {
        const faId = next.freeAgentIds.shift();
        if (faId && next.players[faId]) {
          const fa = next.players[faId];
          fa.teamId = club.id;
          fa.league = 'INTL';
          fa.contract = {
            teamId: club.id,
            annualSalaryM: 0.65,
            yearsRemaining: 2,
            totalYears: 2,
            type: 'Standard',
            option: 'None',
            isEstimated: true,
          };
        } else {
          const pos = positions[idx % 5];
          const pid = `intl_sign_${nextYear}_${club.id}_${idx}`;
          const attrs = applyArchetype(pos, 'three_and_d_wing', Math.max(66, Math.min(78, club.prestige - 6)));
          next.players[pid] = createCanonicalGeneratedPlayer({
            id: pid,
            fullName: `Luka ${club.shortName.split(' ')[0]} ${idx + 1}`,
            position: pos,
            age: 22 + (idx % 6),
            heightInches: pos === 'C' ? 83 : pos === 'PF' ? 81 : 77,
            weightLbs: pos === 'C' ? 238 : 204,
            nationality: club.countryName,
            league: 'INTL',
            teamId: club.id,
            archetype: 'Euro Two-Way Wing',
            attributes: attrs,
            potential: 78,
            jerseyNumber: 20 + idx,
            contract: {
              teamId: club.id,
              annualSalaryM: 0.6,
              yearsRemaining: 2,
              totalYears: 2,
              type: 'Standard',
              option: 'None',
              isEstimated: true,
            },
          });
        }
        idx++;
        roster = getTeamRosterPlayers(next, club.id);
      }
      next.depthCharts[club.id] = buildDepthChartForTeam(roster);
      syncLineupOverrideFromDepthChart(next, club.id);
      syncTeamFinancialPayroll(next, club.id);
    }
  } else {
    // NBA: Run AI Free Agency wave + add future draft picks + generate fresh draft class
    next = runAIFreeAgencyWaveAction(next);

    // Guarantee user & every NBA team have at least 12 players before Tip-Off
    const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
    for (const team of Object.values(next.nbaTeams)) {
      let roster = getTeamRosterPlayers(next, team.id);
      let idx = 0;
      while (roster.length < 12) {
        const faId = next.freeAgentIds.shift();
        if (faId && next.players[faId]) {
          const fa = next.players[faId];
          fa.teamId = team.id;
          fa.league = 'NBA';
          fa.contract = {
            teamId: team.id,
            annualSalaryM: 2.3,
            yearsRemaining: 1,
            totalYears: 1,
            type: 'Minimum',
            option: 'None',
            isEstimated: true,
          };
        } else {
          const pos = positions[idx % 5];
          const pid = `nba_min_${nextYear}_${team.id}_${idx}`;
          const attrs = applyArchetype(pos, 'three_and_d_wing', 71);
          next.players[pid] = createCanonicalGeneratedPlayer({
            id: pid,
            fullName: `Jordan Depth${idx + 1}`,
            position: pos,
            age: 24,
            heightInches: pos === 'C' ? 83 : 78,
            weightLbs: 210,
            nationality: 'USA',
            league: 'NBA',
            teamId: team.id,
            archetype: '3-and-D Wing',
            attributes: attrs,
            potential: 75,
            jerseyNumber: 40 + idx,
            contract: {
              teamId: team.id,
              annualSalaryM: 2.3,
              yearsRemaining: 1,
              totalYears: 1,
              type: 'Minimum',
              option: 'None',
              isEstimated: true,
            },
          });
        }
        idx++;
        roster = getTeamRosterPlayers(next, team.id);
      }
      next.depthCharts[team.id] = buildDepthChartForTeam(roster);
      syncLineupOverrideFromDepthChart(next, team.id);
      syncTeamFinancialPayroll(next, team.id);
    }

    // Add +5 year draft picks so teams always have future tradeable capital
    const newPickYear = nextYear + 4;
    for (const tid of Object.keys(next.nbaTeams)) {
      for (const round of [1, 2] as const) {
        next.draftPicks.push({
          id: `pick_${newPickYear}_r${round}_${tid}`,
          year: newPickYear,
          round,
          originalTeamId: tid,
          ownerTeamId: tid,
          protection: 'Unprotected',
          isSwap: false,
        });
      }
    }

    // Generate next year's scoutable Draft Class
    next.draftClass = generateDraftClassProspects(nextYear, next.seed, next.settings.scoutingFogOfWar);
  }

  // 3. Reset team standings, finances annual counters, and regenerate schedule
  next.seasonYear = nextYear;
  next.seasonLabel = nextSeasonLabel;
  next.currentDay = 1;
  next.currentDate = `${nextYear}-10-20`;
  next.stage = 'TRAINING_CAMP';
  next.trainingCampDone = false;
  next.nbaPlayoffs = null;
  next.marchMadness = null;
  next.intlPlayoffs = null;
  next.boxScores = {};
  next.managerLegacy.seasonsManaged += 1;

  for (const t of Object.values(next.nbaTeams)) {
    t.record = createEmptyTeamRecord();
    t.cupWins = 0;
    t.cupLosses = 0;
    t.cupPointDiff = 0;
  }
  for (const t of Object.values(next.collegeTeams)) {
    t.record = createEmptyTeamRecord();
  }
  for (const c of Object.values(next.intlClubs)) {
    c.record = createEmptyTeamRecord();
    c.continentalRecord = createEmptyTeamRecord();
  }

  for (const fin of Object.values(next.finances)) {
    fin.deadCapM = Number((fin.deadCapM * 0.3).toFixed(2)); // prior dead cap rolls off
    fin.seasonAttendanceTotal = 0;
    fin.homeGamesPlayed = 0;
    fin.sellouts = 0;
    fin.revenue.ticketsM = 0;
    fin.revenue.premiumM = 0;
    fin.revenue.merchandiseM = 0;
  }

  // Regenerate schedule for active league
  if (next.activeLeague === 'NBA') {
    next.schedule = generateNBASchedule(nextYear, next.nbaTeams);
  } else if (next.activeLeague === 'NCAA') {
    next.schedule = generateCollegeSchedule(nextYear, next.collegeConferences, next.collegeTeams);
  } else {
    next.schedule = generateInternationalSchedule(nextYear, next.intlClubs);
  }

  // Refresh owner objectives for new season
  const targetWins = next.activeLeague === 'NBA' ? 44 : next.activeLeague === 'NCAA' ? 21 : 18;
  next.ownerObjectives = [
    {
      id: `obj_wins_${nextYear}`,
      title: `Win at least ${targetWins} games in ${nextSeasonLabel}`,
      targetType: 'WINS',
      targetValue: targetWins,
      currentValue: 0,
      status: 'Active',
      importance: 'High',
      deadlineSeasonYear: nextYear,
    },
    {
      id: `obj_att_${nextYear}`,
      title: 'Maintain 85%+ Home Arena Attendance',
      targetType: 'ATTENDANCE',
      targetValue: 85,
      currentValue: 85,
      status: 'Active',
      importance: 'Medium',
      deadlineSeasonYear: nextYear,
    },
  ];

  if (retiredNames.length > 0) {
    next.news.unshift({
      id: `news_retire_${nextYear}`,
      date: next.currentDate,
      seasonLabel: nextSeasonLabel,
      category: 'Career',
      headline: `${retiredNames.length} veterans announce retirement ahead of ${nextSeasonLabel}`,
      summary: `Notable retirees include ${retiredNames.slice(0, 5).join(', ')}.`,
      author: 'League Wire',
      isSimulatedEvent: true,
    });
  }

  return next;
}
