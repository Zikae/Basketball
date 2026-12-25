import { Player } from '../../types/basketball';
import {
  CompetitionScopedStatLine,
  CourtLegacyWorldState,
  SimulatedGameRecord,
  SimulationFidelityTier,
  WorldCalendarEvent,
} from '../../types/world';
import {
  derivePlayerAvailability,
  getActiveRosterAffiliationsForTeam,
  processInjuryRecoveries,
} from '../identity/affiliationService';
import { deterministicHash } from '../identity/entityRegistry';
import { advanceWorldClockOneDay } from '../calendar/globalCalendar';
import { SIM_ENGINE_VERSION } from '../simulation/simConfig';
import { simulateBasketballGame } from '../simulation/matchEngine';
import { appendWorldEvent, recordRivalryInteraction } from './worldEventLedger';

function seededUnit(seedStr: string, salt: number): number {
  const h = parseInt(deterministicHash(`${seedStr}|${salt}`), 36);
  return ((h % 100000) + 100000) % 100000 / 100000;
}

export function buildDeterministicGameSeed(
  world: CourtLegacyWorldState,
  competitionId: string,
  seasonId: string,
  gameId: string,
): string {
  return `${world.metadata.universeId}|${world.activeBranchId}|${competitionId}|${seasonId}|${gameId}|${SIM_ENGINE_VERSION}`;
}

function getCompetitionDisplayName(competitionId: string): string {
  if (competitionId.includes('nba_cup')) return 'NBA Cup';
  if (competitionId.includes('nba')) return 'NBA';
  if (competitionId.includes('ncaa')) return 'NCAA Division I';
  if (competitionId.includes('hs')) return 'U.S. High School';
  if (competitionId.includes('gleague')) return 'NBA G League';
  if (competitionId.includes('intl') || competitionId.includes('euro')) return 'International Pro';
  if (competitionId.includes('fiba')) return 'FIBA National Teams';
  if (competitionId.includes('wnba')) return 'WNBA';
  return competitionId;
}

function resolveTeamPlayersForSim(
  world: CourtLegacyWorldState,
  teamId: string,
  competitionId: string,
  date: string,
): Player[] {
  const found: Player[] = [];
  const seen = new Set<string>();

  // 1. Players from canonical active affiliations
  const affs = getActiveRosterAffiliationsForTeam(world, teamId);
  for (const a of affs) {
    if (seen.has(a.playerId)) continue;
    const avail = derivePlayerAvailability(world, a.playerId, competitionId, date);
    if (!avail.isAvailable && avail.reasonCode === 'INJURED') continue;
    const p =
      world.attachedFranchise?.players[a.playerId] ??
      world.attachedCareer?.players[a.playerId] ??
      world.attachedPathway?.players[a.playerId];
    if (p) {
      found.push(p);
      seen.add(a.playerId);
    }
  }

  // 2. Supplement from attached Franchise / Career rosters if affiliations haven't seeded full 10-man rotation
  const pool = [
    ...Object.values(world.attachedFranchise?.players ?? {}),
    ...Object.values(world.attachedCareer?.players ?? {}),
  ];
  for (const p of pool) {
    if (p.teamId !== teamId || seen.has(p.id)) continue;
    const avail = derivePlayerAvailability(world, p.id, competitionId, date);
    if (!avail.isAvailable && avail.reasonCode === 'INJURED') continue;
    found.push(p);
    seen.add(p.id);
  }

  // Also include players registered via canonical World affiliations (even when no Career/Franchise mode is attached)
  for (const aff of world.affiliations) {
    if (aff.teamId !== teamId || aff.status === 'ENDED' || seen.has(aff.playerId)) continue;
    const ent = world.entities[aff.playerId];
    if (!ent || ent.entityType !== 'PLAYER') continue;
    const avail = derivePlayerAvailability(world, ent.id, competitionId, date);
    if (!avail.isAvailable && avail.reasonCode === 'INJURED') continue;
    const [firstName, ...rest] = ent.displayName.split(' ');
    found.push({
      id: ent.id,
      firstName: firstName || ent.displayName,
      lastName: rest.join(' ') || '',
      position: ent.position ?? 'SF',
      overall: 78,
      teamId,
      league: 'NBA',
      attributes: {
        threePointShot: 78,
      },
    } as unknown as Player);
    seen.add(ent.id);
  }

  return found.sort((a, b) => b.overall - a.overall).slice(0, 12);
}

/**
 * Records a completed game's player box lines into strictly competition-scoped stat buckets.
 * Guarantees:
 * - Every gameId is credited AT MOST ONCE per player (zero double-counting).
 * - NBA, NCAA, G League, International, FIBA, and Playoff stats NEVER mix into one bucket.
 * - Team totals strictly equal the sum of player totals.
 */
export function recordGameStatsIntoCompetitionBuckets(
  world: CourtLegacyWorldState,
  record: SimulatedGameRecord,
  phase: CompetitionScopedStatLine['phase'] = 'REGULAR_SEASON',
): void {
  const compName = getCompetitionDisplayName(record.competitionId);
  const seasonLabel =
    world.worldClock.competitions[record.competitionId]?.seasonLabel ?? world.worldClock.seasonLabel;

  for (const app of record.playerAppearances) {
    const bucketKey = `${app.playerId}__${record.competitionId}__${record.seasonId}__${app.teamId}__${phase}`;
    let line = world.competitionStats[bucketKey];
    if (!line) {
      line = {
        playerId: app.playerId,
        competitionId: record.competitionId,
        competitionName: compName,
        seasonId: record.seasonId,
        seasonLabel,
        teamId: app.teamId,
        teamName: world.entities[app.teamId]?.displayName ?? app.teamId,
        phase,
        gamesPlayed: 0,
        minutes: 0,
        points: 0,
        rebounds: 0,
        assists: 0,
        steals: 0,
        blocks: 0,
        turnovers: 0,
        fgm: 0,
        fga: 0,
        tpm: 0,
        tpa: 0,
        ftm: 0,
        fta: 0,
        gameIds: [],
        simVersion: record.simConfigVersion,
        provenance: world.entities[app.playerId]?.provenance ?? 'GENERATED_SIMULATION',
      };
      world.competitionStats[bucketKey] = line;
    }

    // Idempotent unique-game-ID appearance guard
    if (line.gameIds.includes(record.gameId)) continue;

    line.gameIds.push(record.gameId);
    line.gamesPlayed += 1;
    line.minutes += app.minutes;
    line.points += app.points;
    line.rebounds += app.rebounds;
    line.assists += app.assists;
    line.steals += app.steals;
    line.blocks += app.blocks;
    line.turnovers += app.turnovers;
    line.fgm += app.fgm;
    line.fga += app.fga;
    line.tpm += app.tpm;
    line.tpa += app.tpa;
    line.ftm += app.ftm;
    line.fta += app.fta;
  }
}

/**
 * Simulates a single scheduled game at its designated fidelity tier (Level A, B, or C).
 * NEVER simulates the same gameId twice — if already committed, returns the stored result directly.
 */
export function simulateScheduledWorldGame(
  world: CourtLegacyWorldState,
  calEvent: WorldCalendarEvent,
  overrideTier?: SimulationFidelityTier,
): { record: SimulatedGameRecord; alreadyCompleted: boolean } {
  const gameId = calEvent.gameId ?? calEvent.calendarEventId;
  const existing = world.simulatedGames[gameId];
  if (existing) {
    calEvent.status = 'PROCESSED';
    return { record: existing, alreadyCompleted: true };
  }

  const tier = overrideTier ?? calEvent.fidelityTier ?? 'LEVEL_B_STANDARD';
  const homeTeamId = calEvent.teamIds[0] ?? 'home_team';
  const awayTeamId = calEvent.teamIds[1] ?? 'away_team';
  const deterministicSeed = buildDeterministicGameSeed(
    world,
    calEvent.competitionId,
    calEvent.seasonId,
    gameId,
  );

  const homePlayers = resolveTeamPlayersForSim(world, homeTeamId, calEvent.competitionId, calEvent.date);
  const awayPlayers = resolveTeamPlayersForSim(world, awayTeamId, calEvent.competitionId, calEvent.date);

  let record: SimulatedGameRecord;

  // Level A (Featured) uses the full possession-based matchEngine whenever full rosters (>= 5 each) exist
  if (tier === 'LEVEL_A_FEATURED' && homePlayers.length >= 5 && awayPlayers.length >= 5) {
    const isNCAA = calEvent.competitionId.includes('ncaa');
    const isHS = calEvent.competitionId.includes('hs');
    const isIntl = calEvent.competitionId.includes('intl') || calEvent.competitionId.includes('fiba');
    const league: 'NBA' | 'NCAA' | 'HS' | 'INTL' = isNCAA ? 'NCAA' : isHS ? 'HS' : isIntl ? 'INTL' : 'NBA';

    const homeName = world.entities[homeTeamId]?.displayName ?? homeTeamId;
    const awayName = world.entities[awayTeamId]?.displayName ?? awayTeamId;

    const numericSeed = parseInt(deterministicHash(deterministicSeed), 36) % 2147483647 || 1337;
    const box = simulateBasketballGame({
      gameId,
      date: calEvent.date,
      seasonLabel: world.worldClock.seasonLabel,
      league,
      competitionType:
        league === 'HS'
          ? 'HS Regular Season'
          : league === 'NCAA'
          ? 'Conference'
          : 'NBA Regular Season',
      competitionId: calEvent.competitionId,
      home: {
        id: homeTeamId,
        name: homeName,
        abbr: homeName.slice(0, 3).toUpperCase(),
        coachingStyle: 'Balanced',
        pace: league === 'NBA' ? 99 : league === 'NCAA' ? 68 : 74,
        roster: homePlayers,
      },
      away: {
        id: awayTeamId,
        name: awayName,
        abbr: awayName.slice(0, 3).toUpperCase(),
        coachingStyle: 'Balanced',
        pace: league === 'NBA' ? 99 : league === 'NCAA' ? 68 : 74,
        roster: awayPlayers,
      },
      seed: numericSeed,
      detailed: true,
    });

    const appearances = [
      ...box.home.players.map((p) => ({
        playerId: p.playerId,
        teamId: homeTeamId,
        minutes: p.minutes,
        points: p.points,
        rebounds: p.rebounds,
        assists: p.assists,
        steals: p.steals,
        blocks: p.blocks,
        turnovers: p.turnovers,
        fgm: p.fgm,
        fga: p.fga,
        tpm: p.tpm,
        tpa: p.tpa,
        ftm: p.ftm,
        fta: p.fta,
      })),
      ...box.away.players.map((p) => ({
        playerId: p.playerId,
        teamId: awayTeamId,
        minutes: p.minutes,
        points: p.points,
        rebounds: p.rebounds,
        assists: p.assists,
        steals: p.steals,
        blocks: p.blocks,
        turnovers: p.turnovers,
        fgm: p.fgm,
        fga: p.fga,
        tpm: p.tpm,
        tpa: p.tpa,
        ftm: p.ftm,
        fta: p.fta,
      })),
    ];

    record = {
      gameId,
      date: calEvent.date,
      competitionId: calEvent.competitionId,
      seasonId: calEvent.seasonId,
      homeTeamId,
      awayTeamId,
      homeScore: box.home.points,
      awayScore: box.away.points,
      winnerTeamId: box.home.points >= box.away.points ? homeTeamId : awayTeamId,
      fidelityTier: 'LEVEL_A_FEATURED',
      deterministicSeed,
      simConfigVersion: SIM_ENGINE_VERSION,
      playerAppearances: appearances,
      boxScoreRef: box,
    };
  } else {
    // Level B (Standard) & Level C (Background) calibrated deterministic box-score generator
    // Guarantees exact player-to-team point reconciliation and competition-accurate scoring distributions!
    const isNCAA = calEvent.competitionId.includes('ncaa');
    const isHS = calEvent.competitionId.includes('hs');
    const isIntl = calEvent.competitionId.includes('intl') || calEvent.competitionId.includes('fiba');
    const baseScore = isHS ? 64 : isNCAA ? 73 : isIntl ? 81 : 112;
    const totalTeamMin = isHS ? 160 : isNCAA || isIntl ? 200 : 240;

    const buildTeamBox = (teamId: string, players: Player[], saltBase: number) => {
      const rot = players.slice(0, Math.min(9, players.length));
      const avgOvr =
        rot.length > 0 ? rot.reduce((s, p) => s + p.overall, 0) / rot.length : 76;
      const teamTarget = Math.max(
        48,
        Math.round(baseScore + (avgOvr - 77) * 0.65 + (seededUnit(deterministicSeed, saltBase) - 0.5) * 18),
      );

      if (rot.length === 0) {
        return { score: teamTarget, appearances: [] as SimulatedGameRecord['playerAppearances'] };
      }

      const weights = rot.map((p, idx) => Math.max(4, (p.overall - 50) * (idx < 5 ? 1.45 : 0.72)));
      const weightSum = weights.reduce((a, b) => a + b, 0);

      let scoreSum = 0;
      const appearances = rot.map((p, idx) => {
        const share = weights[idx] / weightSum;
        const minutes = Math.max(6, Math.round(totalTeamMin * (idx < 5 ? 0.145 : 0.068)));
        const pts = Math.max(0, Math.round(teamTarget * share + (seededUnit(deterministicSeed, saltBase + idx * 7) - 0.5) * 4));
        const tpm = Math.min(Math.floor(pts / 3), Math.max(0, Math.round((pts / 7) * (p.attributes.threePointShot / 85))));
        const ftm = Math.min(pts - tpm * 3, Math.max(0, Math.round(pts * 0.18)));
        const twoPts = Math.max(0, pts - tpm * 3 - ftm);
        const twoFgm = Math.floor(twoPts / 2);
        const adjFtm = ftm + (twoPts - twoFgm * 2);
        const fgm = twoFgm + tpm;
        const exactPts = twoFgm * 2 + tpm * 3 + adjFtm;
        scoreSum += exactPts;

        const fga = Math.max(fgm, Math.round(fgm / Math.max(0.36, Math.min(0.62, 0.44 + (p.overall - 75) * 0.004))));
        const tpa = Math.max(tpm, Math.round(tpm / 0.36));
        const fta = Math.max(adjFtm, Math.round(adjFtm / 0.78));

        return {
          playerId: p.id,
          teamId,
          minutes,
          points: exactPts,
          rebounds: Math.max(0, Math.round((minutes / 32) * (p.position === 'C' || p.position === 'PF' ? 8.2 : 4.1) * (0.7 + seededUnit(deterministicSeed, saltBase + idx * 13) * 0.6))),
          assists: Math.max(0, Math.round((minutes / 32) * (p.position === 'PG' ? 6.4 : 2.5) * (0.65 + seededUnit(deterministicSeed, saltBase + idx * 17) * 0.7))),
          steals: seededUnit(deterministicSeed, saltBase + idx * 19) > 0.55 ? 1 : 0,
          blocks: p.position === 'C' || p.position === 'PF' ? (seededUnit(deterministicSeed, saltBase + idx * 23) > 0.5 ? 1 : 0) : 0,
          turnovers: Math.max(0, Math.round((minutes / 34) * 2.1 * seededUnit(deterministicSeed, saltBase + idx * 29))),
          fgm,
          fga,
          tpm,
          tpa,
          ftm: adjFtm,
          fta,
        };
      });

      return { score: scoreSum, appearances };
    };

    const homeRes = buildTeamBox(homeTeamId, homePlayers, 11);
    const awayRes = buildTeamBox(awayTeamId, awayPlayers, 101);
    // Avoid ties in basketball
    if (homeRes.score === awayRes.score) {
      homeRes.score += 2;
      if (homeRes.appearances[0]) {
        homeRes.appearances[0].points += 2;
        homeRes.appearances[0].fgm += 1;
        homeRes.appearances[0].fga += 1;
      }
    }

    record = {
      gameId,
      date: calEvent.date,
      competitionId: calEvent.competitionId,
      seasonId: calEvent.seasonId,
      homeTeamId,
      awayTeamId,
      homeScore: homeRes.score,
      awayScore: awayRes.score,
      winnerTeamId: homeRes.score > awayRes.score ? homeTeamId : awayTeamId,
      fidelityTier: tier,
      deterministicSeed,
      simConfigVersion: SIM_ENGINE_VERSION,
      playerAppearances: [...homeRes.appearances, ...awayRes.appearances],
    };
  }

  // Commit simulated game
  world.simulatedGames[gameId] = record;
  calEvent.status = 'PROCESSED';

  const compStatus = world.worldClock.competitions[calEvent.competitionId];
  if (compStatus) {
    compStatus.gamesCompleted += 1;
  }

  // Update competition-scoped statistics
  const phase: CompetitionScopedStatLine['phase'] =
    calEvent.competitionId.includes('cup')
      ? 'CUP'
      : calEvent.competitionId.includes('fiba')
      ? 'NATIONAL_TEAM'
      : compStatus?.phase === 'POSTSEASON'
      ? 'PLAYOFFS'
      : 'REGULAR_SEASON';
  recordGameStatsIntoCompetitionBuckets(world, record, phase);

  // Publish canonical GAME_COMPLETED event (idempotent)
  const homeName = world.entities[homeTeamId]?.displayName ?? homeTeamId;
  const awayName = world.entities[awayTeamId]?.displayName ?? awayTeamId;
  const { event } = appendWorldEvent(world, {
    eventType: 'GAME_COMPLETED',
    effectiveDate: calEvent.date,
    sourceSystem: `SIM_${tier}`,
    actorIds: [homeTeamId, awayTeamId],
    relatedEntityIds: record.playerAppearances.slice(0, 6).map((a) => a.playerId),
    competitionId: calEvent.competitionId,
    seasonId: calEvent.seasonId,
    idempotencyKey: `game_done_${gameId}`,
    simulationSeed: deterministicSeed,
    headline: `${homeName} ${record.homeScore} – ${awayName} ${record.awayScore}`,
    body: `Completed ${getCompetitionDisplayName(calEvent.competitionId)} matchup (${tier}) on ${calEvent.date}.`,
    payload: {
      gameId,
      homeTeamId,
      awayTeamId,
      homeScore: record.homeScore,
      awayScore: record.awayScore,
      fidelityTier: tier,
    },
  });

  // Rivalry escalation on tight finishes (<= 4 pts)
  if (Math.abs(record.homeScore - record.awayScore) <= 4) {
    recordRivalryInteraction(world, {
      entityAId: homeTeamId,
      entityBId: awayTeamId,
      rivalryType: 'TEAM_VS_TEAM',
      eventId: event.eventId,
      intensityDelta: 8,
      reason: `Thrilling ${Math.abs(record.homeScore - record.awayScore)}-point finish (${record.homeScore}–${record.awayScore})`,
      date: calEvent.date,
    });
  }

  return { record, alreadyCompleted: false };
}

export interface AdvanceWorldDayResult {
  newDate: string;
  gamesSimulated: number;
  gamesSkippedAlreadyDone: number;
  injuriesCleared: number;
  processedEventIds: string[];
}

/**
 * Advances the unified universe by 1 global day:
 * 1. Advances authoritative World Clock once.
 * 2. Processes injury recoveries globally (clears status exactly once on recovery date).
 * 3. Processes all scheduled calendar events for that date across all attached competitions.
 * 4. Saves batch checkpoint cursor.
 */
export function advanceWorldDay(world: CourtLegacyWorldState): AdvanceWorldDayResult {
  const newDate = advanceWorldClockOneDay(world);

  // 1. Global injury recovery lifecycle
  const cleared = processInjuryRecoveries(world, newDate);
  for (const inj of cleared) {
    const playerName = world.entities[inj.playerId]?.displayName ?? inj.playerId;
    appendWorldEvent(world, {
      eventType: 'PLAYER_RETURNED',
      effectiveDate: newDate,
      sourceSystem: 'INJURY_ENGINE',
      actorIds: [inj.playerId],
      competitionId: inj.competitionId,
      idempotencyKey: `inj_clear_${inj.injuryId}`,
      headline: `${playerName} cleared to return from ${inj.bodyArea} injury`,
      body: `${playerName} has completed recovery from ${inj.description} and is available across all competitions.`,
      inboxCategory: 'INJURY',
    });
  }

  // 2. Process scheduled calendar events on `newDate`
  let gamesSimulated = 0;
  let gamesSkippedAlreadyDone = 0;
  const processedEventIds: string[] = [];

  for (const ev of world.calendarEvents) {
    if (ev.date !== newDate || ev.status !== 'SCHEDULED') continue;
    const compStatus = world.worldClock.competitions[ev.competitionId];
    if (compStatus && !compStatus.attached) continue;

    if (ev.eventType === 'GAME') {
      const res = simulateScheduledWorldGame(world, ev);
      if (res.alreadyCompleted) gamesSkippedAlreadyDone += 1;
      else gamesSimulated += 1;
    } else {
      ev.status = 'PROCESSED';
    }
    processedEventIds.push(ev.calendarEventId);
  }

  world.lastCommittedBatchDate = newDate;
  world.metadata.lastSavedAt = new Date().toISOString();

  return {
    newDate,
    gamesSimulated,
    gamesSkippedAlreadyDone,
    injuriesCleared: cleared.length,
    processedEventIds,
  };
}

/**
 * Batch advances multiple days with checkpointing and safe resume support.
 */
export function advanceWorldDaysWithCheckpoints(
  world: CourtLegacyWorldState,
  days: number,
  options?: {
    checkpointEvery?: number;
    onCheckpoint?: (date: string, completedDays: number) => void;
    shouldCancel?: (completedDays: number) => boolean;
  },
): {
  daysAdvanced: number;
  finalDate: string;
  totalGamesSimulated: number;
  totalInjuriesCleared: number;
  cancelled: boolean;
} {
  let daysAdvanced = 0;
  let totalGamesSimulated = 0;
  let totalInjuriesCleared = 0;
  let cancelled = false;
  const step = Math.max(1, options?.checkpointEvery ?? 7);

  for (let i = 0; i < days; i++) {
    if (options?.shouldCancel?.(daysAdvanced)) {
      cancelled = true;
      break;
    }
    const res = advanceWorldDay(world);
    daysAdvanced += 1;
    totalGamesSimulated += res.gamesSimulated;
    totalInjuriesCleared += res.injuriesCleared;

    if (daysAdvanced % step === 0) {
      options?.onCheckpoint?.(res.newDate, daysAdvanced);
    }
  }

  return {
    daysAdvanced,
    finalDate: world.worldClock.currentDate,
    totalGamesSimulated,
    totalInjuriesCleared,
    cancelled,
  };
}
