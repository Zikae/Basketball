import {
  CollegeConference,
  CollegeTeam,
  NBATeam,
  ScheduledGame,
} from '../../types/basketball';

function addDays(startIso: string, days: number): string {
  const d = new Date(`${startIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Generates a realistic 2025-26 style NCAA Division I schedule for all 362 schools:
 * - ~10 Nonconference games (Nov – Dec)
 * - ~18 Conference games within each school's real Division I conference (Jan – early Mar)
 * Every team gets a balanced home/away slate with zero duplicate self-matchups.
 */
export function generateCollegeSchedule(
  seasonYear: number,
  conferences: CollegeConference[],
  teams: Record<string, CollegeTeam>,
): ScheduledGame[] {
  const games: ScheduledGame[] = [];
  const startDate = `${seasonYear - 1}-11-04`;
  let gid = 1;

  const allTeamList = Object.values(teams);
  const byConf: Record<string, CollegeTeam[]> = {};
  for (const t of allTeamList) {
    if (!byConf[t.conferenceId]) byConf[t.conferenceId] = [];
    byConf[t.conferenceId].push(t);
  }

  // 1. Nonconference rounds (10 rounds across days 1..55, spaced every 5 days, distinct opponents)
  const nonConfPool = [...allTeamList].sort((a, b) => b.prestige - a.prestige);
  const usedNonConfPairs = new Set<string>();
  const pairKey = (id1: string, id2: string) => (id1 < id2 ? `${id1}|${id2}` : `${id2}|${id1}`);

  for (let round = 0; round < 10; round++) {
    const day = 1 + round * 5;
    const date = addDays(startDate, day);
    const offset = (round * 37 + 11) % nonConfPool.length;
    const rotated = [...nonConfPool.slice(offset), ...nonConfPool.slice(0, offset)];
    const paired = new Set<string>();

    for (let i = 0; i < rotated.length; i++) {
      const tA = rotated[i];
      if (paired.has(tA.id)) continue;
      let oppIdx = -1;
      const startGap = 1 + (round % 5) * 3;
      for (let step = 0; step < Math.min(rotated.length - i - 1, 70); step++) {
        const j = i + 1 + ((step + startGap) % Math.max(1, Math.min(rotated.length - i - 1, 70)));
        const cand = rotated[j];
        if (
          cand &&
          !paired.has(cand.id) &&
          cand.conferenceId !== tA.conferenceId &&
          !usedNonConfPairs.has(pairKey(tA.id, cand.id))
        ) {
          oppIdx = j;
          break;
        }
      }
      if (oppIdx === -1) {
        for (let j = i + 1; j < rotated.length; j++) {
          const cand = rotated[j];
          if (!paired.has(cand.id) && !usedNonConfPairs.has(pairKey(tA.id, cand.id))) {
            oppIdx = j;
            break;
          }
        }
      }
      if (oppIdx === -1) continue;
      const tB = rotated[oppIdx];
      paired.add(tA.id);
      paired.add(tB.id);
      usedNonConfPairs.add(pairKey(tA.id, tB.id));

      const flip = (round + i) % 2 === 1;
      const isNeutral = round === 4 || round === 5; // Holiday MTE tournaments
      games.push({
        id: `ncaa_g_${seasonYear}_${gid++}`,
        day,
        date,
        league: 'NCAA',
        homeTeamId: flip ? tB.id : tA.id,
        awayTeamId: flip ? tA.id : tB.id,
        isConferenceGame: false,
        neutralSite: isNeutral,
        competitionType: 'Nonconference',
        played: false,
      });
    }
  }

  // 2. Conference games (18 rounds across days 58..118, every 3-4 days)
  for (const conf of conferences) {
    const members = [...(byConf[conf.id] ?? [])].sort((a, b) => a.id.localeCompare(b.id));
    if (members.length < 2) continue;

    // Circle method round-robin schedule
    const list: (CollegeTeam | null)[] = [...members];
    if (list.length % 2 === 1) list.push(null); // bye slot
    const n = list.length;
    const targetRounds = 18;

    for (let r = 0; r < targetRounds; r++) {
      const day = 58 + Math.round((r * 60) / targetRounds);
      const date = addDays(startDate, day);
      const cycle = Math.floor(r / (n - 1));

      for (let i = 0; i < n / 2; i++) {
        const a = list[i];
        const b = list[n - 1 - i];
        if (!a || !b) continue;
        const flip = (r + i + cycle) % 2 === 1;
        games.push({
          id: `ncaa_g_${seasonYear}_${gid++}`,
          day,
          date,
          league: 'NCAA',
          homeTeamId: flip ? b.id : a.id,
          awayTeamId: flip ? a.id : b.id,
          isConferenceGame: true,
          neutralSite: false,
          competitionType: 'Conference',
          played: false,
        });
      }

      // Rotate all except index 0
      const last = list.pop()!;
      list.splice(1, 0, last);
    }
  }

  return games.sort((a, b) => a.day - b.day);
}

/**
 * Generates a full, balanced 82-game NBA regular season schedule for all 30 franchises
 * (1,230 total games across ~172 days) with embedded NBA Cup Group Play games in November.
 */
export function generateNBASchedule(
  seasonYear: number,
  nbaTeams: Record<string, NBATeam>,
): ScheduledGame[] {
  const teams = Object.values(nbaTeams).sort((a, b) => a.id.localeCompare(b.id));
  const startDate = `${seasonYear - 1}-10-21`;
  const games: ScheduledGame[] = [];
  let gid = 1;

  // Step 1: NBA Cup Group Play (each 5-team group plays 4 single round-robin games = 60 games total)
  const byGroup: Record<string, NBATeam[]> = {};
  for (const t of teams) {
    if (!byGroup[t.cupGroup]) byGroup[t.cupGroup] = [];
    byGroup[t.cupGroup].push(t);
  }

  const cupPairs = new Set<string>();
  const cupDays = [14, 21, 28, 35, 39];
  for (const groupTeams of Object.values(byGroup)) {
    const list: (NBATeam | null)[] = [...groupTeams];
    if (list.length % 2 === 1) list.push(null);
    const n = list.length;
    for (let r = 0; r < n - 1; r++) {
      const day = cupDays[r % cupDays.length];
      for (let i = 0; i < n / 2; i++) {
        const a = list[i];
        const b = list[n - 1 - i];
        if (!a || !b) continue;
        const home = (r + i) % 2 === 0 ? a : b;
        const away = (r + i) % 2 === 0 ? b : a;
        cupPairs.add([a.id, b.id].sort().join('|'));
        games.push({
          id: `nba_g_${seasonYear}_${gid++}`,
          day,
          date: addDays(startDate, day),
          league: 'NBA',
          homeTeamId: home.id,
          awayTeamId: away.id,
          isCupGame: true,
          competitionType: 'NBA Cup',
          played: false,
        });
      }
      const last = list.pop()!;
      list.splice(1, 0, last);
    }
  }

  // Step 2: Fill remaining games up to exactly 82 per team using circle-method rounds
  // 30 teams => each circle round has 15 games (1 game per team).
  // After 4 Cup games per team, we need 78 more rounds!
  const list = [...teams];
  const n = list.length; // 30
  let roundCounter = 0;
  for (let r = 0; r < 78; r++) {
    // Spread 78 rounds across days 1..172 avoiding cup days
    let day = Math.max(1, Math.round((r / 78) * 170) + 1);
    while (cupDays.includes(day)) day++;
    const date = addDays(startDate, day);

    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      const flip = (r + i + Math.floor(r / 29)) % 2 === 1;
      games.push({
        id: `nba_g_${seasonYear}_${gid++}`,
        day,
        date,
        league: 'NBA',
        homeTeamId: flip ? b.id : a.id,
        awayTeamId: flip ? a.id : b.id,
        isCupGame: false,
        competitionType: 'NBA Regular Season',
        played: false,
      });
    }

    const last = list.pop()!;
    list.splice(1, 0, last);
    roundCounter++;
  }

  // Keep variable referenced cleanly
  void roundCounter;
  void cupPairs;

  return games.sort((a, b) => a.day - b.day);
}
