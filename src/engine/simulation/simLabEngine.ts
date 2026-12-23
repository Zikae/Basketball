import {
  CoachingStyle,
  CompetitionRulesetId,
  LeagueType,
  Player,
  PlayerOffensiveRole,
  PlayerSeasonStats,
  Position,
  TimelineMode,
} from '../../types/basketball';
import { buildInitialNBATeams } from '../../data/nba/teams';
import { buildInitialNBAPlayers, createEmptyStats } from '../../data/nba/rosters';
import { buildInitialCollegeTeams } from '../../data/college/schools';
import { buildInitialCollegePlayers } from '../../data/college/rosters';
import { buildInitialInternationalClubs } from '../../data/international/clubs';
import { buildInitialInternationalPlayers } from '../../data/international/rosters';
import { generateNBASchedule } from '../scheduling/scheduleEngine';
import { simulateBasketballGame, SimTeamInput } from './matchEngine';
import { derivePlayerIdentity } from './playerIdentity';
import {
  CALIBRATED_SIM_CONFIG_V2,
  LEGACY_SIM_CONFIG_V1,
  NBA_REFERENCE_BENCHMARK_2024_25,
  NBA_REFERENCE_BENCHMARK_2025_26,
  SimEngineConfig,
} from './simConfig';
import {
  applyBoxScoreToStats,
  computeAdvancedAnalytics,
  computePer100Rates,
  computePer36Rates,
} from '../statistics/statsEngine';

export type SimLabPresetId =
  | '1_GAME'
  | '100_GAMES'
  | '1000_GAMES'
  | '1_NBA_SEASON'
  | '5_NBA_SEASONS'
  | '10_NBA_SEASONS'
  | '1_COLLEGE_SEASON'
  | '1_INTL_SEASON';

export interface SimLabPresetMeta {
  id: SimLabPresetId;
  label: string;
  description: string;
  league: LeagueType;
  rulesetId: CompetitionRulesetId;
  approxGames: number;
  seasons: number;
}

export const SIM_LAB_PRESETS: SimLabPresetMeta[] = [
  {
    id: '1_GAME',
    label: '1 Game Sample',
    description: 'Single full 48-min NBA regulation test game with detailed box reconciliation',
    league: 'NBA',
    rulesetId: 'NBA_PRO',
    approxGames: 1,
    seasons: 1,
  },
  {
    id: '100_GAMES',
    label: '100 NBA Games',
    description: 'Fast 100-game cross-league sample across all 30 NBA franchises (~7 games/team)',
    league: 'NBA',
    rulesetId: 'NBA_PRO',
    approxGames: 100,
    seasons: 1,
  },
  {
    id: '1000_GAMES',
    label: '1,000 NBA Games',
    description: 'High-volume 1,000-game sample across all 30 NBA teams (~67 games/team)',
    league: 'NBA',
    rulesetId: 'NBA_PRO',
    approxGames: 1000,
    seasons: 1,
  },
  {
    id: '1_NBA_SEASON',
    label: '1 Full NBA Season (82 GP)',
    description: 'Complete 1,230-game 82-game NBA regular season schedule across all 30 teams',
    league: 'NBA',
    rulesetId: 'NBA_PRO',
    approxGames: 1230,
    seasons: 1,
  },
  {
    id: '5_NBA_SEASONS',
    label: '5 Full NBA Seasons',
    description: '6,150 games across 5 independent 82-game NBA regular seasons (multi-year variance)',
    league: 'NBA',
    rulesetId: 'NBA_PRO',
    approxGames: 6150,
    seasons: 5,
  },
  {
    id: '10_NBA_SEASONS',
    label: '10 Full NBA Seasons',
    description: '12,300 games across 10 independent 82-game NBA seasons (stress stability audit)',
    league: 'NBA',
    rulesetId: 'NBA_PRO',
    approxGames: 12300,
    seasons: 10,
  },
  {
    id: '1_COLLEGE_SEASON',
    label: '1 College Season (NCAA D1)',
    description: '240-game NCAA D1 40-minute season sample with 30-second shot clock ruleset',
    league: 'NCAA',
    rulesetId: 'NCAA_D1',
    approxGames: 240,
    seasons: 1,
  },
  {
    id: '1_INTL_SEASON',
    label: '1 International Season (FIBA)',
    description: '200-game EuroLeague / FIBA 40-minute season sample across international clubs',
    league: 'INTL',
    rulesetId: 'FIBA_PRO',
    approxGames: 200,
    seasons: 1,
  },
];

export type SimLabHistogramMetric =
  | 'ppg'
  | 'rpg'
  | 'apg'
  | 'spg'
  | 'bpg'
  | 'fgPct'
  | 'tpPct'
  | 'tsPct'
  | 'usgPct'
  | 'mpg'
  | 'teamPpg';

export interface SimLabLeaderRow {
  playerId: string;
  name: string;
  teamAbbr: string;
  position: Position;
  offensiveRole: PlayerOffensiveRole;
  gp: number;
  mpg: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  fgPct: number;
  tpPct: number;
  tsPct: number;
  usgPct: number;
  pts36: number;
  reb36: number;
  ast36: number;
  stl36: number;
  blk36: number;
  pts100: number;
  reb100: number;
  ast100: number;
  value: number;
}

export interface SimLabPositionalAverage {
  position: Position;
  count: number;
  mpg: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  fgPct: number;
  tpPct: number;
  tsPct: number;
  usgPct: number;
}

export interface SimLabPercentileRow {
  metric: string;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  p99: number;
}

export interface SimLabThresholdCounts {
  apg10Plus: number;
  apg9Plus: number;
  ppg30Plus: number;
  ppg28Plus: number;
  bpg2Plus: number;
  spg2Plus: number;
  usg35Plus: number;
}

export interface SimLabHistoricalAbsenceNote {
  playerId: string;
  name: string;
  teamAbbr: string;
  status: string;
  detail: string;
  gamesPlayedInRun: number;
  sourceName: string;
  sourceUrl: string;
}

export type SimLabReferenceSeason = '2025-26' | '2024-25';

export interface SimLabRunOptions {
  timelineMode?: TimelineMode;
  referenceSeason?: SimLabReferenceSeason;
}

export interface SimLabHistogramBucket {
  label: string;
  min: number;
  max: number;
  count: number;
  pct: number;
}

export interface SimLabBenchmarkRow {
  key: string;
  label: string;
  category: 'Team' | 'Shooting' | 'Leaders';
  simulated: number;
  reference: number;
  delta: number;
  unit: string;
  status: 'ON_TARGET' | 'CLOSE' | 'OFF';
}

export interface SimLabStarDiagnostic {
  name: string;
  position: Position;
  teamAbbr: string;
  gp: number;
  mpg: number;
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  fgPct: number;
  tpPct: number;
  tsPct: number;
  usgPct: number;
}

export interface SimLabRunResult {
  configId: string;
  configLabel: string;
  engineVersion: string;
  preset: SimLabPresetId;
  league: LeagueType;
  rulesetId: CompetitionRulesetId;
  timelineMode: TimelineMode;
  referenceSeason: SimLabReferenceSeason;
  seed: number;
  gamesSimulated: number;
  seasonsSimulated: number;
  durationMs: number;
  teamAverages: {
    ppg: number;
    rpg: number;
    oreb: number;
    dreb: number;
    teamDeadBallReb: number;
    apg: number;
    spg: number;
    bpg: number;
    tpg: number;
    pf: number;
    fga: number;
    tpa: number;
    fta: number;
    fgPct: number;
    tpPct: number;
    ftPct: number;
    tsPct: number;
    efgPct: number;
    pace: number;
    pointsStdDev: number;
  };
  leaderboards: Record<
    'ppg' | 'rpg' | 'apg' | 'spg' | 'bpg' | 'fgPct' | 'tpPct' | 'tsPct' | 'usgPct' | 'mpg',
    SimLabLeaderRow[]
  >;
  positionalAverages: SimLabPositionalAverage[];
  percentiles: SimLabPercentileRow[];
  thresholdCounts: SimLabThresholdCounts;
  historicalAbsences: SimLabHistoricalAbsenceNote[];
  histograms: Record<SimLabHistogramMetric, SimLabHistogramBucket[]>;
  benchmarkComparison: SimLabBenchmarkRow[];
  starDiagnostics: SimLabStarDiagnostic[];
  gpIntegrity: {
    maxPlayerGp: number;
    playersOver82: number;
    expectedMaxGp: number;
  };
}

export interface SimLabComparisonResult {
  resultA: SimLabRunResult;
  resultB: SimLabRunResult;
}

const TRACKED_STAR_LAST_NAMES = [
  'Wembanyama',
  'Turner',
  'Markkanen',
  'Williamson',
  'Banchero',
  'Durant',
  'Jokic',
  'Sengun',
  'Mitchell',
  'Booker',
  'Gilgeous-Alexander',
  'Doncic',
  'Curry',
  'Tatum',
  'Edwards',
];

const TRACKED_STAR_MATCHERS: { label: string; first: string; last: string }[] = [
  { label: 'Victor Wembanyama', first: 'Victor', last: 'Wembanyama' },
  { label: 'Myles Turner', first: 'Myles', last: 'Turner' },
  { label: 'Lauri Markkanen', first: 'Lauri', last: 'Markkanen' },
  { label: 'Zion Williamson', first: 'Zion', last: 'Williamson' },
  { label: 'Paolo Banchero', first: 'Paolo', last: 'Banchero' },
  { label: 'Kevin Durant', first: 'Kevin', last: 'Durant' },
  { label: 'Nikola Jokic', first: 'Nikola', last: 'Jokic' },
  { label: 'Alperen Sengun', first: 'Alperen', last: 'Sengun' },
  { label: 'Donovan Mitchell', first: 'Donovan', last: 'Mitchell' },
  { label: 'Devin Booker', first: 'Devin', last: 'Booker' },
  { label: 'Shai Gilgeous-Alexander', first: 'Shai', last: 'Gilgeous-Alexander' },
  { label: 'Luka Doncic', first: 'Luka', last: 'Doncic' },
  { label: 'Stephen Curry', first: 'Stephen', last: 'Curry' },
  { label: 'Jayson Tatum', first: 'Jayson', last: 'Tatum' },
  { label: 'Anthony Edwards', first: 'Anthony', last: 'Edwards' },
];

function stripDiacritics(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function r1(v: number): number {
  return Number.isFinite(v) ? Number(v.toFixed(1)) : 0;
}

function r2(v: number): number {
  return Number.isFinite(v) ? Number(v.toFixed(2)) : 0;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * (p / 100);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function buildHistogram(
  values: number[],
  edges: number[],
  suffix = '',
): SimLabHistogramBucket[] {
  const buckets: SimLabHistogramBucket[] = [];
  const total = Math.max(1, values.length);
  for (let i = 0; i < edges.length - 1; i++) {
    const min = edges[i];
    const max = edges[i + 1];
    const isLast = i === edges.length - 2;
    const count = values.filter((v) => (isLast ? v >= min && v <= max + 999 : v >= min && v < max)).length;
    buckets.push({
      label: isLast ? `${min}+${suffix}` : `${min}–${max}${suffix}`,
      min,
      max,
      count,
      pct: r1((count / total) * 100),
    });
  }
  return buckets;
}

function buildWorldFixture(league: LeagueType): {
  teams: { id: string; name: string; abbr: string; pace: number; coachingStyle: CoachingStyle }[];
  rostersByTeam: Record<string, Player[]>;
  playerMeta: Record<string, { player: Player; teamAbbr: string }>;
  schedulePairs: { homeId: string; awayId: string }[];
} {
  if (league === 'NCAA') {
    const teamsObj = buildInitialCollegeTeams();
    const playersObj = buildInitialCollegePlayers(teamsObj);
    const allTeams = Object.values(teamsObj).slice(0, 48);
    const rostersByTeam: Record<string, Player[]> = {};
    const playerMeta: Record<string, { player: Player; teamAbbr: string }> = {};
    for (const t of allTeams) rostersByTeam[t.id] = [];
    for (const p of Object.values(playersObj)) {
      if (rostersByTeam[p.teamId]) {
        rostersByTeam[p.teamId].push(p);
        playerMeta[p.id] = { player: p, teamAbbr: teamsObj[p.teamId]?.abbr ?? p.teamId };
      }
    }
    const validTeams = allTeams.filter((t) => rostersByTeam[t.id].length >= 8);
    const schedulePairs: { homeId: string; awayId: string }[] = [];
    for (let i = 0; i < validTeams.length; i++) {
      for (let j = i + 1; j < validTeams.length && schedulePairs.length < 300; j++) {
        schedulePairs.push({ homeId: validTeams[i].id, awayId: validTeams[j].id });
      }
    }
    return {
      teams: validTeams.map((t) => ({
        id: t.id,
        name: `${t.commonName} ${t.mascot}`,
        abbr: t.abbr,
        pace: t.pace,
        coachingStyle: t.coachingStyle,
      })),
      rostersByTeam,
      playerMeta,
      schedulePairs,
    };
  }

  if (league === 'INTL') {
    const clubsObj = buildInitialInternationalClubs();
    const playersObj = buildInitialInternationalPlayers(clubsObj);
    const allClubs = Object.values(clubsObj).slice(0, 32);
    const rostersByTeam: Record<string, Player[]> = {};
    const playerMeta: Record<string, { player: Player; teamAbbr: string }> = {};
    for (const c of allClubs) rostersByTeam[c.id] = [];
    for (const p of Object.values(playersObj)) {
      if (rostersByTeam[p.teamId]) {
        rostersByTeam[p.teamId].push(p);
        playerMeta[p.id] = { player: p, teamAbbr: clubsObj[p.teamId]?.abbr ?? p.teamId };
      }
    }
    const validClubs = allClubs.filter((c) => rostersByTeam[c.id].length >= 8);
    const schedulePairs: { homeId: string; awayId: string }[] = [];
    for (let i = 0; i < validClubs.length; i++) {
      for (let j = i + 1; j < validClubs.length && schedulePairs.length < 240; j++) {
        schedulePairs.push({ homeId: validClubs[i].id, awayId: validClubs[j].id });
      }
    }
    return {
      teams: validClubs.map((c) => ({
        id: c.id,
        name: c.canonicalName,
        abbr: c.abbr,
        pace: c.pace,
        coachingStyle: c.coachingStyle,
      })),
      rostersByTeam,
      playerMeta,
      schedulePairs,
    };
  }

  // NBA
  const nbaTeamsObj = buildInitialNBATeams();
  const nbaPlayersObj = buildInitialNBAPlayers();
  const teams = Object.values(nbaTeamsObj);
  const rostersByTeam: Record<string, Player[]> = {};
  const playerMeta: Record<string, { player: Player; teamAbbr: string }> = {};
  for (const t of teams) rostersByTeam[t.id] = [];
  for (const p of Object.values(nbaPlayersObj)) {
    if (rostersByTeam[p.teamId]) {
      rostersByTeam[p.teamId].push(p);
      playerMeta[p.id] = { player: p, teamAbbr: nbaTeamsObj[p.teamId]?.abbr ?? p.teamId };
    }
  }
  const sched = generateNBASchedule(2026, nbaTeamsObj);
  return {
    teams: teams.map((t) => ({
      id: t.id,
      name: t.fullName,
      abbr: t.abbr,
      pace: t.pace,
      coachingStyle: t.coachingStyle,
    })),
    rostersByTeam,
    playerMeta,
    schedulePairs: sched.map((g) => ({ homeId: g.homeTeamId, awayId: g.awayTeamId })),
  };
}

export function runSimLabBenchmark(
  presetId: SimLabPresetId,
  config: SimEngineConfig = CALIBRATED_SIM_CONFIG_V2,
  seed = 202601,
  options: SimLabRunOptions = {},
): SimLabRunResult {
  const startMs = Date.now();
  const timelineMode: TimelineMode = options.timelineMode ?? 'HISTORICAL_ACCURACY';
  const referenceSeason: SimLabReferenceSeason = options.referenceSeason ?? '2025-26';
  const presetMeta = SIM_LAB_PRESETS.find((p) => p.id === presetId) ?? SIM_LAB_PRESETS[1];
  const fixture = buildWorldFixture(presetMeta.league);
  const teamById = new Map(fixture.teams.map((t) => [t.id, t]));

  const seasons = presetMeta.seasons;
  const gamesPerSeason =
    presetId === '1_GAME'
      ? 1
      : presetId === '100_GAMES'
      ? 100
      : presetId === '1000_GAMES'
      ? 1000
      : presetId === '1_COLLEGE_SEASON'
      ? Math.min(240, fixture.schedulePairs.length)
      : presetId === '1_INTL_SEASON'
      ? Math.min(200, fixture.schedulePairs.length)
      : fixture.schedulePairs.length;

  // Accumulate player stats across all simulated games
  const playerTotals: Record<string, PlayerSeasonStats> = {};
  for (const pid of Object.keys(fixture.playerMeta)) {
    playerTotals[pid] = createEmptyStats();
  }

  let teamGames = 0;
  let totalTeamPts = 0;
  let totalTeamReb = 0;
  let totalTeamOreb = 0;
  let totalTeamDreb = 0;
  let totalDeadBallReb = 0;
  let totalTeamAst = 0;
  let totalTeamStl = 0;
  let totalTeamBlk = 0;
  let totalTeamTov = 0;
  let totalTeamPf = 0;
  let totalTeamFgm = 0;
  let totalTeamFga = 0;
  let totalTeamTpm = 0;
  let totalTeamTpa = 0;
  let totalTeamFtm = 0;
  let totalTeamFta = 0;
  let totalPoss = 0;
  const teamScoreSamples: number[] = [];

  let maxPlayerGpSingleSeason = 0;
  let playersOver82SingleSeason = 0;

  for (let sIdx = 0; sIdx < seasons; sIdx++) {
    const seasonGpCounter: Record<string, number> = {};
    for (let gIdx = 0; gIdx < gamesPerSeason; gIdx++) {
      const pair = fixture.schedulePairs[gIdx % fixture.schedulePairs.length];
      const home = teamById.get(pair.homeId);
      const away = teamById.get(pair.awayId);
      if (!home || !away) continue;

      const homeInput: SimTeamInput = {
        id: home.id,
        name: home.name,
        abbr: home.abbr,
        pace: home.pace,
        coachingStyle: home.coachingStyle,
        roster: fixture.rostersByTeam[home.id] ?? [],
      };
      const awayInput: SimTeamInput = {
        id: away.id,
        name: away.name,
        abbr: away.abbr,
        pace: away.pace,
        coachingStyle: away.coachingStyle,
        roster: fixture.rostersByTeam[away.id] ?? [],
      };

      const box = simulateBasketballGame({
        gameId: `lab_${presetId}_s${sIdx}_g${gIdx}`,
        date: '2026-01-15',
        seasonLabel: '2025-26',
        league: presetMeta.league,
        competitionType:
          presetMeta.league === 'NBA'
            ? 'NBA Regular Season'
            : presetMeta.league === 'NCAA'
            ? 'Conference'
            : 'EuroLeague',
        rulesetId: presetMeta.rulesetId,
        home: homeInput,
        away: awayInput,
        seed: seed + sIdx * 100003 + gIdx * 17,
        detailed: false,
        simConfig: config,
        timelineMode,
      });

      for (const side of [box.home, box.away]) {
        teamGames += 1;
        totalTeamPts += side.points;
        totalTeamReb += side.rebounds;
        totalTeamOreb += side.offensiveRebounds;
        totalTeamDreb += side.defensiveRebounds;
        totalDeadBallReb += side.teamRebounds ?? 0;
        totalTeamAst += side.assists;
        totalTeamStl += side.steals;
        totalTeamBlk += side.blocks;
        totalTeamTov += side.turnovers;
        totalTeamPf += side.fouls;
        totalTeamFgm += side.fgm;
        totalTeamFga += side.fga;
        totalTeamTpm += side.tpm;
        totalTeamTpa += side.tpa;
        totalTeamFtm += side.ftm;
        totalTeamFta += side.fta;
        totalPoss += side.possessions;
        teamScoreSamples.push(side.points);

        for (const line of side.players) {
          const target = playerTotals[line.playerId];
          if (target) {
            applyBoxScoreToStats(target, line);
          }
          seasonGpCounter[line.playerId] = (seasonGpCounter[line.playerId] ?? 0) + 1;
        }
      }
    }

    for (const gp of Object.values(seasonGpCounter)) {
      if (gp > maxPlayerGpSingleSeason) maxPlayerGpSingleSeason = gp;
      if (presetMeta.league === 'NBA' && gp > 82) playersOver82SingleSeason += 1;
    }
  }

  const tg = Math.max(1, teamGames);
  const meanTeamPts = totalTeamPts / tg;
  const varianceTeamPts =
    teamScoreSamples.reduce((acc, v) => acc + (v - meanTeamPts) * (v - meanTeamPts), 0) /
    Math.max(1, teamScoreSamples.length);

  const teamFgPct = totalTeamFga > 0 ? (totalTeamFgm / totalTeamFga) * 100 : 0;
  const teamTpPct = totalTeamTpa > 0 ? (totalTeamTpm / totalTeamTpa) * 100 : 0;
  const teamFtPct = totalTeamFta > 0 ? (totalTeamFtm / totalTeamFta) * 100 : 0;
  const teamEfgPct = totalTeamFga > 0 ? ((totalTeamFgm + 0.5 * totalTeamTpm) / totalTeamFga) * 100 : 0;
  const tsDen = 2 * (totalTeamFga + 0.44 * totalTeamFta);
  const teamTsPct = tsDen > 0 ? (totalTeamPts / tsDen) * 100 : 0;

  const teamAverages = {
    ppg: r1(meanTeamPts),
    rpg: r1(totalTeamReb / tg),
    oreb: r1(totalTeamOreb / tg),
    dreb: r1(totalTeamDreb / tg),
    teamDeadBallReb: r1(totalDeadBallReb / tg),
    apg: r1(totalTeamAst / tg),
    spg: r1(totalTeamStl / tg),
    bpg: r1(totalTeamBlk / tg),
    tpg: r1(totalTeamTov / tg),
    pf: r1(totalTeamPf / tg),
    fga: r1(totalTeamFga / tg),
    tpa: r1(totalTeamTpa / tg),
    fta: r1(totalTeamFta / tg),
    fgPct: r1(teamFgPct),
    tpPct: r1(teamTpPct),
    ftPct: r1(teamFtPct),
    tsPct: r1(teamTsPct),
    efgPct: r1(teamEfgPct),
    pace: r1(totalPoss / tg),
    pointsStdDev: r1(Math.sqrt(varianceTeamPts)),
  };

  // Build qualified player rows (with offensive role + Per-36 + Per-100)
  const allRows: SimLabLeaderRow[] = [];
  let maxGpTotal = 0;
  for (const [pid, totals] of Object.entries(playerTotals)) {
    if (totals.gamesPlayed > maxGpTotal) maxGpTotal = totals.gamesPlayed;
    if (totals.gamesPlayed <= 0) continue;
    const meta = fixture.playerMeta[pid];
    if (!meta) continue;
    const adv = computeAdvancedAnalytics(totals);
    const p36 = computePer36Rates(totals);
    const p100 = computePer100Rates(totals);
    const identity = derivePlayerIdentity(meta.player);
    allRows.push({
      playerId: pid,
      name: `${meta.player.firstName} ${meta.player.lastName}`,
      teamAbbr: meta.teamAbbr,
      position: meta.player.position,
      offensiveRole: identity.role,
      gp: totals.gamesPlayed,
      mpg: adv.mpg,
      ppg: adv.ppg,
      rpg: adv.rpg,
      apg: adv.apg,
      spg: adv.spg,
      bpg: adv.bpg,
      fgPct: adv.fgPct,
      tpPct: adv.tpPct,
      tsPct: adv.tsPct,
      usgPct: adv.usgPct,
      pts36: p36.pts36,
      reb36: p36.reb36,
      ast36: p36.ast36,
      stl36: p36.stl36,
      blk36: p36.blk36,
      pts100: p100.pts100,
      reb100: p100.reb100,
      ast100: p100.ast100,
      value: adv.ppg,
    });
  }

  const minQualGp = presetId === '1_GAME' ? 1 : Math.max(1, Math.floor(maxGpTotal * 0.55));
  const minQualMpg = presetId === '1_GAME' ? 10 : 16;
  const qualified = allRows.filter((r) => r.gp >= minQualGp && r.mpg >= minQualMpg);
  const pool = qualified.length >= 15 ? qualified : allRows;

  const makeTop = (
    key: 'ppg' | 'rpg' | 'apg' | 'spg' | 'bpg' | 'fgPct' | 'tpPct' | 'tsPct' | 'usgPct' | 'mpg',
  ): SimLabLeaderRow[] => {
    let filtered = pool;
    if (key === 'fgPct') {
      filtered = pool.filter((r) => {
        const s = playerTotals[r.playerId];
        return s && s.fga / Math.max(1, s.gamesPlayed) >= 5.0;
      });
    } else if (key === 'tpPct') {
      filtered = pool.filter((r) => {
        const s = playerTotals[r.playerId];
        return s && s.tpa / Math.max(1, s.gamesPlayed) >= 2.5;
      });
    } else if (key === 'tsPct') {
      filtered = pool.filter((r) => r.ppg >= 12);
    }
    if (filtered.length < 5) filtered = pool;
    return [...filtered]
      .sort((a, b) => b[key] - a[key])
      .slice(0, 50)
      .map((r) => ({ ...r, value: r[key] }));
  };

  const leaderboards = {
    ppg: makeTop('ppg'),
    rpg: makeTop('rpg'),
    apg: makeTop('apg'),
    spg: makeTop('spg'),
    bpg: makeTop('bpg'),
    fgPct: makeTop('fgPct'),
    tpPct: makeTop('tpPct'),
    tsPct: makeTop('tsPct'),
    usgPct: makeTop('usgPct'),
    mpg: makeTop('mpg'),
  };

  // Positional Averages (rotation players >= 12 MPG)
  const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const rotationPool = allRows.filter((r) => r.gp >= Math.max(1, Math.floor(maxGpTotal * 0.35)) && r.mpg >= 12);
  const posPool = rotationPool.length >= 10 ? rotationPool : allRows;

  const positionalAverages: SimLabPositionalAverage[] = positions.map((pos) => {
    const group = posPool.filter((r) => r.position === pos);
    const n = Math.max(1, group.length);
    return {
      position: pos,
      count: group.length,
      mpg: r1(group.reduce((a, r) => a + r.mpg, 0) / n),
      ppg: r1(group.reduce((a, r) => a + r.ppg, 0) / n),
      rpg: r1(group.reduce((a, r) => a + r.rpg, 0) / n),
      apg: r1(group.reduce((a, r) => a + r.apg, 0) / n),
      spg: r2(group.reduce((a, r) => a + r.spg, 0) / n),
      bpg: r2(group.reduce((a, r) => a + r.bpg, 0) / n),
      fgPct: r1(group.reduce((a, r) => a + r.fgPct, 0) / n),
      tpPct: r1(group.reduce((a, r) => a + r.tpPct, 0) / n),
      tsPct: r1(group.reduce((a, r) => a + r.tsPct, 0) / n),
      usgPct: r1(group.reduce((a, r) => a + r.usgPct, 0) / n),
    };
  });

  // Percentiles (P10 / P25 / P50 / P75 / P90 / P95 / P99)
  const buildPctRow = (label: string, vals: number[]): SimLabPercentileRow => {
    const sorted = [...vals].sort((a, b) => a - b);
    return {
      metric: label,
      p10: r1(percentile(sorted, 10)),
      p25: r1(percentile(sorted, 25)),
      p50: r1(percentile(sorted, 50)),
      p75: r1(percentile(sorted, 75)),
      p90: r1(percentile(sorted, 90)),
      p95: r1(percentile(sorted, 95)),
      p99: r1(percentile(sorted, 99)),
    };
  };

  const percentiles: SimLabPercentileRow[] = [
    buildPctRow('PPG', posPool.map((r) => r.ppg)),
    buildPctRow('RPG', posPool.map((r) => r.rpg)),
    buildPctRow('APG', posPool.map((r) => r.apg)),
    buildPctRow('SPG', posPool.map((r) => r.spg)),
    buildPctRow('BPG', posPool.map((r) => r.bpg)),
    buildPctRow('FG%', posPool.map((r) => r.fgPct)),
    buildPctRow('TS%', posPool.map((r) => r.tsPct)),
    buildPctRow('USG%', posPool.map((r) => r.usgPct)),
    buildPctRow('MPG', posPool.map((r) => r.mpg)),
  ];

  const thresholdCounts: SimLabThresholdCounts = {
    apg10Plus: pool.filter((r) => r.apg >= 10.0).length,
    apg9Plus: pool.filter((r) => r.apg >= 9.0).length,
    ppg30Plus: pool.filter((r) => r.ppg >= 30.0).length,
    ppg28Plus: pool.filter((r) => r.ppg >= 28.0).length,
    bpg2Plus: pool.filter((r) => r.bpg >= 2.0).length,
    spg2Plus: pool.filter((r) => r.spg >= 2.0).length,
    usg35Plus: pool.filter((r) => r.usgPct >= 35.0).length,
  };

  // Verified 2025-26 historical absence audit across the run
  const historicalAbsences: SimLabHistoricalAbsenceNote[] = [];
  if (presetMeta.league === 'NBA') {
    for (const [pid, meta] of Object.entries(fixture.playerMeta)) {
      const ha = meta.player.historicalAvailability;
      if (
        ha &&
        (ha.historicalInjuryStatus === 'OUT_FOR_SEASON' ||
          ha.historicalInjuryStatus === 'WAIVED_REHAB')
      ) {
        historicalAbsences.push({
          playerId: pid,
          name: `${meta.player.firstName} ${meta.player.lastName}`,
          teamAbbr: meta.teamAbbr,
          status: `${ha.historicalRosterStatus.replace(/_/g, ' ')} / ${ha.historicalInjuryStatus.replace(/_/g, ' ')}`,
          detail: ha.historicalInjuryDetail ?? 'Out for the 2025–26 NBA regular season.',
          gamesPlayedInRun: playerTotals[pid]?.gamesPlayed ?? 0,
          sourceName: ha.historicalSourceName,
          sourceUrl: ha.historicalSourceUrl,
        });
      }
    }
  }

  // Histograms
  const histograms: Record<SimLabHistogramMetric, SimLabHistogramBucket[]> = {
    ppg: buildHistogram(posPool.map((r) => r.ppg), [0, 5, 10, 15, 20, 25, 30, 35]),
    rpg: buildHistogram(posPool.map((r) => r.rpg), [0, 2, 4, 6, 8, 10, 12, 15]),
    apg: buildHistogram(posPool.map((r) => r.apg), [0, 1, 2, 4, 6, 8, 10, 12]),
    spg: buildHistogram(posPool.map((r) => r.spg), [0, 0.3, 0.6, 0.9, 1.2, 1.5, 2.0, 2.5]),
    bpg: buildHistogram(posPool.map((r) => r.bpg), [0, 0.3, 0.6, 1.0, 1.5, 2.0, 2.5, 3.0]),
    fgPct: buildHistogram(posPool.map((r) => r.fgPct), [30, 38, 42, 46, 50, 54, 60, 68], '%'),
    tpPct: buildHistogram(
      posPool.filter((r) => (playerTotals[r.playerId]?.tpa ?? 0) > 0).map((r) => r.tpPct),
      [0, 25, 30, 34, 38, 42, 46, 50],
      '%',
    ),
    tsPct: buildHistogram(posPool.map((r) => r.tsPct), [40, 48, 52, 56, 60, 64, 68, 72], '%'),
    usgPct: buildHistogram(posPool.map((r) => r.usgPct), [8, 14, 18, 22, 26, 30, 34, 38], '%'),
    mpg: buildHistogram(posPool.map((r) => r.mpg), [8, 14, 20, 24, 28, 32, 36, 40]),
    teamPpg: buildHistogram(teamScoreSamples, [75, 90, 100, 108, 116, 124, 132, 140]),
  };

  // Real NBA Benchmark Comparison (2025-26 default or 2024-25 reference)
  const ref =
    referenceSeason === '2025-26'
      ? NBA_REFERENCE_BENCHMARK_2025_26
      : NBA_REFERENCE_BENCHMARK_2024_25;
  const topScorer = leaderboards.ppg[0]?.ppg ?? 0;
  const top5ScorersAvg =
    leaderboards.ppg.slice(0, 5).reduce((a, r) => a + r.ppg, 0) /
    Math.max(1, Math.min(5, leaderboards.ppg.length));
  const topReb = leaderboards.rpg[0]?.rpg ?? 0;
  const topAst = leaderboards.apg[0]?.apg ?? 0;
  const topStl = leaderboards.spg[0]?.spg ?? 0;
  const topBlk = leaderboards.bpg[0]?.bpg ?? 0;

  const makeBench = (
    key: string,
    label: string,
    category: 'Team' | 'Shooting' | 'Leaders',
    simVal: number,
    refVal: number,
    tolGood: number,
    tolClose: number,
    unit = '',
  ): SimLabBenchmarkRow => {
    const delta = r1(simVal - refVal);
    const absD = Math.abs(delta);
    return {
      key,
      label,
      category,
      simulated: r1(simVal),
      reference: r1(refVal),
      delta,
      unit,
      status: absD <= tolGood ? 'ON_TARGET' : absD <= tolClose ? 'CLOSE' : 'OFF',
    };
  };

  const benchmarkComparison: SimLabBenchmarkRow[] =
    presetMeta.league === 'NBA'
      ? [
          makeBench('teamPpg', 'Team PPG', 'Team', teamAverages.ppg, ref.teamAverages.ppg, 3.0, 6.0),
          makeBench('teamRpg', 'Team Player RPG', 'Team', teamAverages.rpg, ref.teamAverages.rpg, 2.0, 4.0),
          makeBench('teamApg', 'Team APG', 'Team', teamAverages.apg, ref.teamAverages.apg, 1.8, 3.5),
          makeBench('teamSpg', 'Team SPG', 'Team', teamAverages.spg, ref.teamAverages.spg, 0.9, 1.8),
          makeBench('teamBpg', 'Team BPG', 'Team', teamAverages.bpg, ref.teamAverages.bpg, 1.3, 2.2),
          makeBench('teamTpg', 'Team TPG', 'Team', teamAverages.tpg, ref.teamAverages.tpg, 1.5, 3.0),
          makeBench('teamTpa', 'Team 3PA / G', 'Shooting', teamAverages.tpa, ref.teamAverages.tpa, 3.5, 7.0),
          makeBench('teamFta', 'Team FTA / G', 'Shooting', teamAverages.fta, ref.teamAverages.fta, 2.2, 4.5),
          makeBench('fgPct', 'League FG%', 'Shooting', teamAverages.fgPct, ref.teamAverages.fgPct, 1.2, 2.5, '%'),
          makeBench('tpPct', 'League 3P%', 'Shooting', teamAverages.tpPct, ref.teamAverages.tpPct, 1.2, 2.5, '%'),
          makeBench('ftPct', 'League FT%', 'Shooting', teamAverages.ftPct, ref.teamAverages.ftPct, 1.5, 3.5, '%'),
          makeBench('tsPct', 'League TS%', 'Shooting', teamAverages.tsPct, ref.teamAverages.tsPct, 1.2, 2.5, '%'),
          makeBench('topPpg', 'Scoring Leader PPG', 'Leaders', topScorer, ref.leaderBenchmarks.topScorerPPG, 3.5, 6.5),
          makeBench('top5Ppg', 'Top 5 Scorers Avg', 'Leaders', top5ScorersAvg, ref.leaderBenchmarks.top5ScorersAvgPPG, 3.0, 5.5),
          makeBench('topRpg', 'Rebound Leader RPG', 'Leaders', topReb, ref.leaderBenchmarks.topRebounderRPG, 2.0, 3.5),
          makeBench('topApg', 'Assist Leader APG', 'Leaders', topAst, ref.leaderBenchmarks.topAssisterAPG, 1.8, 3.5),
          makeBench('topSpg', 'Steals Leader SPG', 'Leaders', topStl, ref.leaderBenchmarks.topStealerSPG, 0.8, 1.4),
          makeBench('topBpg', 'Blocks Leader BPG', 'Leaders', topBlk, ref.leaderBenchmarks.topBlockerBPG, 1.0, 1.8),
        ]
      : [];

  // Tracked 15-Star Diagnostic Table (NBA presets)
  const starDiagnostics: SimLabStarDiagnostic[] = [];
  if (presetMeta.league === 'NBA') {
    for (const matcher of TRACKED_STAR_MATCHERS) {
      const targetFirst = stripDiacritics(matcher.first);
      const targetLast = stripDiacritics(matcher.last);
      const found = allRows.find((r) => {
        const clean = stripDiacritics(r.name);
        return clean.includes(targetFirst) && clean.includes(targetLast);
      });
      if (found) {
        starDiagnostics.push({
          name: found.name,
          position: found.position,
          teamAbbr: found.teamAbbr,
          gp: Math.round(found.gp / seasons),
          mpg: found.mpg,
          ppg: found.ppg,
          rpg: found.rpg,
          apg: found.apg,
          spg: found.spg,
          bpg: found.bpg,
          fgPct: found.fgPct,
          tpPct: found.tpPct,
          tsPct: found.tsPct,
          usgPct: found.usgPct,
        });
      }
    }
  }

  return {
    configId: config.id,
    configLabel: config.label,
    engineVersion: config.version,
    preset: presetId,
    league: presetMeta.league,
    rulesetId: presetMeta.rulesetId,
    timelineMode,
    referenceSeason,
    seed,
    gamesSimulated: Math.round(teamGames / 2),
    seasonsSimulated: seasons,
    durationMs: Math.max(1, Date.now() - startMs),
    teamAverages,
    leaderboards,
    positionalAverages,
    percentiles,
    thresholdCounts,
    historicalAbsences,
    histograms,
    benchmarkComparison,
    starDiagnostics,
    gpIntegrity: {
      maxPlayerGp: maxPlayerGpSingleSeason,
      playersOver82: playersOver82SingleSeason,
      expectedMaxGp: presetMeta.league === 'NBA' ? 82 : gamesPerSeason,
    },
  };
}

export function runSimLabComparison(
  presetId: SimLabPresetId,
  configA: SimEngineConfig = CALIBRATED_SIM_CONFIG_V2,
  configB: SimEngineConfig = LEGACY_SIM_CONFIG_V1,
  seed = 202601,
  options: SimLabRunOptions = {},
): SimLabComparisonResult {
  return {
    resultA: runSimLabBenchmark(presetId, configA, seed, options),
    resultB: runSimLabBenchmark(presetId, configB, seed, options),
  };
}

export function exportSimLabRunToCSV(result: SimLabRunResult, leaderKey: keyof SimLabRunResult['leaderboards'] = 'ppg'): string {
  const rows = result.leaderboards[leaderKey] ?? [];
  const header = [
    'Rank',
    'Player',
    'Team',
    'Pos',
    'OffensiveRole',
    'GP',
    'MPG',
    'PPG',
    'RPG',
    'APG',
    'SPG',
    'BPG',
    'FG%',
    '3P%',
    'TS%',
    'USG%',
    'PTS/36',
    'REB/36',
    'AST/36',
    'PTS/100',
    'AST/100',
  ];
  const lines = [
    `# Court Legacy Simulation Lab Export | Engine v${result.engineVersion} | Preset=${result.preset} | Timeline=${result.timelineMode} | Ref=${result.referenceSeason} | Seed=${result.seed}`,
    header.join(','),
    ...rows.map((r, i) =>
      [
        i + 1,
        `"${r.name.replace(/"/g, '""')}"`,
        r.teamAbbr,
        r.position,
        `"${r.offensiveRole}"`,
        r.gp,
        r.mpg.toFixed(1),
        r.ppg.toFixed(1),
        r.rpg.toFixed(1),
        r.apg.toFixed(1),
        r.spg.toFixed(1),
        r.bpg.toFixed(1),
        r.fgPct.toFixed(1),
        r.tpPct.toFixed(1),
        r.tsPct.toFixed(1),
        r.usgPct.toFixed(1),
        r.pts36.toFixed(1),
        r.reb36.toFixed(1),
        r.ast36.toFixed(1),
        r.pts100.toFixed(1),
        r.ast100.toFixed(1),
      ].join(','),
    ),
  ];
  return lines.join('\n');
}

export { TRACKED_STAR_LAST_NAMES };
