import {
  CalendarConflict,
  CalendarEventType,
  CourtLegacyWorldState,
  SimulationFidelityTier,
  WorldCalendarEvent,
} from '../../types/world';
import { addDaysISO, derivePlayerAvailability } from '../identity/affiliationService';
import { deterministicHash } from '../identity/entityRegistry';

export const COMPETITION_DEFAULT_TIMEZONES: Record<string, string> = {
  comp_nba_2025_26: 'America/New_York',
  comp_ncaa_d1_2025_26: 'America/New_York',
  comp_us_hs_2025_26: 'America/Chicago',
  comp_intl_pro_2025_26: 'Europe/Madrid',
  comp_gleague_2025_26: 'America/New_York',
  comp_wnba_2025_26: 'America/New_York',
  comp_fiba_nt_2025_26: 'Europe/Zurich',
};

export function resolveVenueTimeZone(competitionId: string, venueTimeZone?: string): string {
  if (venueTimeZone) return venueTimeZone;
  return COMPETITION_DEFAULT_TIMEZONES[competitionId] ?? 'America/New_York';
}

/**
 * Formats a canonical YYYY-MM-DD schedule date cleanly without browser local-timezone shifting.
 * Prevents a Friday evening game in California from drifting to Saturday in UTC or vice versa!
 */
export function formatCanonicalDateLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[(m - 1) % 12]} ${d}, ${y}`;
}

export interface ScheduleCalendarEventInput {
  eventType: CalendarEventType;
  date: string;
  timeZone?: string;
  competitionId: string;
  seasonId: string;
  entityIds?: string[];
  teamIds?: string[];
  gameId?: string;
  title: string;
  fidelityTier?: SimulationFidelityTier;
  idempotencyKey?: string;
}

/**
 * Registers a calendar event idempotently. Never schedules duplicate gameIds or duplicate idempotencyKeys.
 */
export function scheduleCalendarEvent(
  world: CourtLegacyWorldState,
  input: ScheduleCalendarEventInput,
): { event: WorldCalendarEvent; duplicated: boolean; conflicts: CalendarConflict[] } {
  const idempotencyKey =
    input.idempotencyKey ??
    (input.gameId
      ? `cal_game_${input.gameId}`
      : `cal_${input.eventType}_${input.competitionId}_${input.date}_${(input.teamIds ?? input.entityIds ?? []).sort().join('_')}`);

  const existing = world.calendarEvents.find(
    (e) => e.idempotencyKey === idempotencyKey || (input.gameId && e.gameId === input.gameId),
  );
  if (existing) {
    return { event: existing, duplicated: true, conflicts: [] };
  }

  const calendarEventId = `cev_${deterministicHash(`${world.metadata.universeId}|${world.activeBranchId}|${idempotencyKey}`)}`;
  const event: WorldCalendarEvent = {
    calendarEventId,
    eventType: input.eventType,
    date: input.date,
    timeZone: resolveVenueTimeZone(input.competitionId, input.timeZone),
    competitionId: input.competitionId,
    seasonId: input.seasonId,
    entityIds: Array.from(new Set(input.entityIds ?? [])),
    teamIds: Array.from(new Set(input.teamIds ?? [])),
    gameId: input.gameId,
    title: input.title,
    status: 'SCHEDULED',
    idempotencyKey,
    fidelityTier:
      input.fidelityTier ??
      world.worldClock.competitions[input.competitionId]?.defaultFidelity ??
      'LEVEL_B_STANDARD',
  };

  world.calendarEvents.push(event);

  const compStatus = world.worldClock.competitions[input.competitionId];
  if (compStatus && input.eventType === 'GAME') {
    compStatus.gamesScheduled += 1;
  }

  const conflicts = validateCalendarConflictsForDate(world, input.date);
  return { event, duplicated: false, conflicts };
}

/**
 * Validates calendar conflicts on a single date or across the entire scheduled calendar:
 * 1. A team cannot play two overlapping games on the same date.
 * 2. A player cannot appear in two games on the same date (including NBA vs FIBA overlap without release).
 * 3. Training cannot overlap an active game for the same player on the same date.
 * 4. Duplicate gameIds cannot exist.
 */
export function validateCalendarConflictsForDate(
  world: CourtLegacyWorldState,
  targetDate?: string,
): CalendarConflict[] {
  const conflicts: CalendarConflict[] = [];
  const relevant = world.calendarEvents.filter(
    (e) => e.status !== 'CANCELLED' && (!targetDate || e.date === targetDate),
  );

  // Check duplicate gameIds
  const gameIdMap = new Map<string, WorldCalendarEvent[]>();
  for (const ev of relevant) {
    if (!ev.gameId) continue;
    const list = gameIdMap.get(ev.gameId) ?? [];
    list.push(ev);
    gameIdMap.set(ev.gameId, list);
  }
  for (const [gameId, list] of gameIdMap.entries()) {
    if (list.length > 1) {
      conflicts.push({
        conflictId: `conf_dup_game_${gameId}`,
        severity: 'ERROR',
        date: list[0].date,
        entityId: gameId,
        eventIds: list.map((e) => e.calendarEventId),
        reason: `Duplicate scheduled gameId ${gameId} detected.`,
      });
    }
  }

  // Group by date for entity/team overlap checks
  const byDate = new Map<string, WorldCalendarEvent[]>();
  for (const ev of relevant) {
    const list = byDate.get(ev.date) ?? [];
    list.push(ev);
    byDate.set(ev.date, list);
  }

  for (const [date, events] of byDate.entries()) {
    const teamGames = new Map<string, WorldCalendarEvent[]>();
    const playerGames = new Map<string, WorldCalendarEvent[]>();
    const playerTraining = new Map<string, WorldCalendarEvent[]>();

    for (const ev of events) {
      if (ev.eventType === 'GAME') {
        for (const tid of ev.teamIds) {
          const arr = teamGames.get(tid) ?? [];
          arr.push(ev);
          teamGames.set(tid, arr);
        }
        for (const pid of ev.entityIds) {
          const arr = playerGames.get(pid) ?? [];
          arr.push(ev);
          playerGames.set(pid, arr);
        }
      } else if (ev.eventType === 'TRAINING' || ev.eventType === 'PRACTICE') {
        for (const pid of ev.entityIds) {
          const arr = playerTraining.get(pid) ?? [];
          arr.push(ev);
          playerTraining.set(pid, arr);
        }
      }
    }

    for (const [teamId, games] of teamGames.entries()) {
      if (games.length > 1) {
        conflicts.push({
          conflictId: `conf_team_${date}_${teamId}`,
          severity: 'ERROR',
          date,
          entityId: teamId,
          eventIds: games.map((g) => g.calendarEventId),
          reason: `Team ${world.entities[teamId]?.displayName ?? teamId} has ${games.length} overlapping games on ${date}.`,
        });
      }
    }

    for (const [playerId, games] of playerGames.entries()) {
      if (games.length > 1) {
        conflicts.push({
          conflictId: `conf_player_games_${date}_${playerId}`,
          severity: 'ERROR',
          date,
          entityId: playerId,
          eventIds: games.map((g) => g.calendarEventId),
          reason: `Player ${world.entities[playerId]?.displayName ?? playerId} is scheduled for ${games.length} simultaneous games on ${date}.`,
        });
      }

      // Check training vs active game overlap
      const trainings = playerTraining.get(playerId);
      if (trainings && trainings.length > 0) {
        conflicts.push({
          conflictId: `conf_player_train_${date}_${playerId}`,
          severity: 'WARNING',
          date,
          entityId: playerId,
          eventIds: [...games.map((g) => g.calendarEventId), ...trainings.map((t) => t.calendarEventId)],
          reason: `Player ${world.entities[playerId]?.displayName ?? playerId} has a training session scheduled on game day (${date}).`,
        });
      }

      // Check injured player scheduled for game
      for (const g of games) {
        const avail = derivePlayerAvailability(world, playerId, g.competitionId, date);
        if (!avail.isAvailable && avail.reasonCode === 'INJURED') {
          conflicts.push({
            conflictId: `conf_injured_${date}_${playerId}_${g.calendarEventId}`,
            severity: 'WARNING',
            date,
            entityId: playerId,
            eventIds: [g.calendarEventId],
            reason: `Injured player ${world.entities[playerId]?.displayName ?? playerId} is listed on game ${g.title} (${avail.explanation}).`,
          });
        }
      }
    }
  }

  return conflicts;
}

/**
 * Advances the authoritative World Clock by 1 day and synchronizes attached competition dates.
 * Does NOT mutate any disconnected branch.
 */
export function advanceWorldClockOneDay(world: CourtLegacyWorldState): string {
  const nextDate = addDaysISO(world.worldClock.currentDate, 1);
  world.worldClock.currentDate = nextDate;
  world.worldClock.dayIndex += 1;

  // Update season year rollover on July 1
  const [yr, mo, dy] = nextDate.split('-').map(Number);
  if (mo === 7 && dy === 1) {
    world.worldClock.seasonYear = yr + 1;
    world.worldClock.seasonLabel = `${yr}–${String(yr + 1).slice(-2)}`;
  }

  for (const comp of Object.values(world.worldClock.competitions)) {
    if (comp.attached) {
      comp.activeDate = nextDate;
    }
  }

  // Keep attached Career & Franchise world dates synchronized!
  if (world.attachedCareer) {
    world.attachedCareer.currentDate = nextDate;
    world.attachedCareer.currentDay += 1;
  }
  if (world.attachedFranchise) {
    world.attachedFranchise.currentDate = nextDate;
    world.attachedFranchise.currentDay += 1;
  }
  if (world.attachedPathway) {
    world.attachedPathway.currentDate = nextDate;
  }

  return nextDate;
}
