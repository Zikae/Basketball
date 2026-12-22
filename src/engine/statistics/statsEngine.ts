import {
  CareerState,
  GameBoxScore,
  LeagueRecordEntry,
  Player,
  PlayerBoxScore,
  PlayerSeasonStats,
  TeamRecord,
} from '../../types/basketball';

export interface DerivedPlayerAverages {
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  tpg: number;
  mpg: number;
  fgPct: number;
  tpPct: number;
  ftPct: number;
  efgPct: number;
  tsPct: number;
  perEstimate: number;
}

export function computePlayerAverages(s: PlayerSeasonStats): DerivedPlayerAverages {
  const g = Math.max(1, s.gamesPlayed);
  const fgPct = s.fga > 0 ? (s.fgm / s.fga) * 100 : 0;
  const tpPct = s.tpa > 0 ? (s.tpm / s.tpa) * 100 : 0;
  const ftPct = s.fta > 0 ? (s.ftm / s.fta) * 100 : 0;
  const efgPct = s.fga > 0 ? ((s.fgm + 0.5 * s.tpm) / s.fga) * 100 : 0;
  const tsDenom = 2 * (s.fga + 0.44 * s.fta);
  const tsPct = tsDenom > 0 ? (s.points / tsDenom) * 100 : 0;

  const perEst =
    s.minutes > 0
      ? ((s.points +
          s.rebounds * 0.85 +
          s.assists * 1.1 +
          s.steals * 1.4 +
          s.blocks * 1.3 -
          (s.fga - s.fgm) * 0.65 -
          (s.fta - s.ftm) * 0.35 -
          s.turnovers * 1.1) /
          s.minutes) *
        28
      : 0;

  return {
    ppg: Number((s.points / g).toFixed(1)),
    rpg: Number((s.rebounds / g).toFixed(1)),
    apg: Number((s.assists / g).toFixed(1)),
    spg: Number((s.steals / g).toFixed(1)),
    bpg: Number((s.blocks / g).toFixed(1)),
    tpg: Number((s.turnovers / g).toFixed(1)),
    mpg: Number((s.minutes / g).toFixed(1)),
    fgPct: Number(fgPct.toFixed(1)),
    tpPct: Number(tpPct.toFixed(1)),
    ftPct: Number(ftPct.toFixed(1)),
    efgPct: Number(efgPct.toFixed(1)),
    tsPct: Number(tsPct.toFixed(1)),
    perEstimate: Number(Math.max(0, perEst).toFixed(1)),
  };
}

export function gradeBoxScore(s: PlayerBoxScore): string {
  const gs = s.gameScore;
  if (gs >= 28) return 'A+';
  if (gs >= 22) return 'A';
  if (gs >= 17) return 'A-';
  if (gs >= 13) return 'B+';
  if (gs >= 9.5) return 'B';
  if (gs >= 6.5) return 'B-';
  if (gs >= 4) return 'C+';
  if (gs >= 1.5) return 'C';
  return 'C-';
}

export function applyBoxScoreToStats(
  target: PlayerSeasonStats,
  line: PlayerBoxScore,
): void {
  target.gamesPlayed += 1;
  if (line.started) target.gamesStarted += 1;
  target.minutes += line.minutes;
  target.points += line.points;
  target.rebounds += line.rebounds;
  target.offensiveRebounds += line.offensiveRebounds;
  target.defensiveRebounds += line.defensiveRebounds;
  target.assists += line.assists;
  target.steals += line.steals;
  target.blocks += line.blocks;
  target.turnovers += line.turnovers;
  target.fouls += line.fouls;
  target.fgm += line.fgm;
  target.fga += line.fga;
  target.tpm += line.tpm;
  target.tpa += line.tpa;
  target.ftm += line.ftm;
  target.fta += line.fta;
  target.plusMinus += line.plusMinus;

  const doubleCats = [line.points, line.rebounds, line.assists, line.steals, line.blocks].filter(
    (v) => v >= 10,
  ).length;
  if (doubleCats >= 2) target.doubleDoubles += 1;
  if (doubleCats >= 3) target.tripleDoubles += 1;
}

export function applyGameToTeamRecord(
  record: TeamRecord,
  ptsFor: number,
  ptsAgainst: number,
  possessions: number,
  location: 'home' | 'away' | 'neutral',
  isConferenceGame: boolean,
): void {
  const won = ptsFor > ptsAgainst;
  if (won) {
    record.wins += 1;
    if (isConferenceGame) record.confWins += 1;
    if (location === 'home') record.homeWins += 1;
    else if (location === 'away') record.awayWins += 1;
    else record.neutralWins += 1;
    record.streak = record.streak > 0 ? record.streak + 1 : 1;
    record.last10 = [...record.last10.slice(-9), 'W'];
  } else {
    record.losses += 1;
    if (isConferenceGame) record.confLosses += 1;
    if (location === 'home') record.homeLosses += 1;
    else if (location === 'away') record.awayLosses += 1;
    else record.neutralLosses += 1;
    record.streak = record.streak < 0 ? record.streak - 1 : -1;
    record.last10 = [...record.last10.slice(-9), 'L'];
  }

  record.pointsFor += ptsFor;
  record.pointsAgainst += ptsAgainst;
  const totalGames = Math.max(1, record.wins + record.losses);
  const estPoss = Math.max(60, possessions);
  const gameOff = (ptsFor / estPoss) * 100;
  const gameDef = (ptsAgainst / estPoss) * 100;
  record.offRating = Number(((record.offRating * (totalGames - 1) + gameOff) / totalGames).toFixed(1));
  record.defRating = Number(((record.defRating * (totalGames - 1) + gameDef) / totalGames).toFixed(1));
  record.netRating = Number((record.offRating - record.defRating).toFixed(1));
}

export function createBaselineRecords(): LeagueRecordEntry[] {
  return [
    {
      id: 'rec_nba_pts_game',
      scope: 'NBA',
      category: 'Single Game',
      metric: 'Points',
      value: 100,
      displayValue: '100 PTS',
      holderId: 'hist_wilt',
      holderName: 'Wilt Chamberlain',
      teamAbbr: 'PHI',
      seasonLabel: '1961–62',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_nba_ast_game',
      scope: 'NBA',
      category: 'Single Game',
      metric: 'Assists',
      value: 30,
      displayValue: '30 AST',
      holderId: 'hist_skiles',
      holderName: 'Scott Skiles',
      teamAbbr: 'ORL',
      seasonLabel: '1990–91',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_nba_reb_game',
      scope: 'NBA',
      category: 'Single Game',
      metric: 'Rebounds',
      value: 55,
      displayValue: '55 REB',
      holderId: 'hist_wilt',
      holderName: 'Wilt Chamberlain',
      teamAbbr: 'PHI',
      seasonLabel: '1960–61',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_nba_3pm_game',
      scope: 'NBA',
      category: 'Single Game',
      metric: 'Three-Pointers Made',
      value: 14,
      displayValue: '14 3PM',
      holderId: 'hist_klay',
      holderName: 'Klay Thompson',
      teamAbbr: 'GSW',
      seasonLabel: '2018–19',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_nba_blk_game',
      scope: 'NBA',
      category: 'Single Game',
      metric: 'Blocks',
      value: 17,
      displayValue: '17 BLK',
      holderId: 'hist_elmore',
      holderName: 'Elmore Smith',
      teamAbbr: 'LAL',
      seasonLabel: '1973–74',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_ncaa_pts_game',
      scope: 'NCAA',
      category: 'Single Game',
      metric: 'Points (D1 Sim Record)',
      value: 52,
      displayValue: '52 PTS',
      holderId: 'hist_ncaa_pts',
      holderName: 'D1 Modern Benchmark',
      teamAbbr: 'NCAA',
      seasonLabel: 'Baseline',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_ncaa_ast_game',
      scope: 'NCAA',
      category: 'Single Game',
      metric: 'Assists (D1 Sim Record)',
      value: 18,
      displayValue: '18 AST',
      holderId: 'hist_ncaa_ast',
      holderName: 'D1 Modern Benchmark',
      teamAbbr: 'NCAA',
      seasonLabel: 'Baseline',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_ncaa_reb_game',
      scope: 'NCAA',
      category: 'Single Game',
      metric: 'Rebounds (D1 Sim Record)',
      value: 24,
      displayValue: '24 REB',
      holderId: 'hist_ncaa_reb',
      holderName: 'D1 Modern Benchmark',
      teamAbbr: 'NCAA',
      seasonLabel: 'Baseline',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_nba_sim_pts_game',
      scope: 'NBA',
      category: 'Single Game',
      metric: 'Career Universe Game High (PTS)',
      value: 0,
      displayValue: '0 PTS',
      holderId: '',
      holderName: 'Unclaimed',
      teamAbbr: '—',
      seasonLabel: '—',
    },
    {
      id: 'rec_ncaa_sim_pts_game',
      scope: 'NCAA',
      category: 'Single Game',
      metric: 'Career Universe Game High (PTS)',
      value: 0,
      displayValue: '0 PTS',
      holderId: '',
      holderName: 'Unclaimed',
      teamAbbr: '—',
      seasonLabel: '—',
    },
  ];
}

export function updateLeagueRecordsFromBoxScore(
  state: CareerState,
  box: GameBoxScore,
): void {
  const allLines: { line: PlayerBoxScore; teamAbbr: string }[] = [
    ...box.home.players.map((line) => ({ line, teamAbbr: box.home.teamAbbr })),
    ...box.away.players.map((line) => ({ line, teamAbbr: box.away.teamAbbr })),
  ];

  for (const { line, teamAbbr } of allLines) {
    for (const rec of state.records) {
      if (rec.scope !== box.league || rec.category !== 'Single Game') continue;
      let val = 0;
      let suffix = '';
      if (rec.metric.includes('Points') || rec.metric.includes('PTS')) {
        val = line.points;
        suffix = 'PTS';
      } else if (rec.metric.includes('Assists')) {
        val = line.assists;
        suffix = 'AST';
      } else if (rec.metric.includes('Rebounds')) {
        val = line.rebounds;
        suffix = 'REB';
      } else if (rec.metric.includes('Three-Pointers')) {
        val = line.tpm;
        suffix = '3PM';
      } else if (rec.metric.includes('Blocks')) {
        val = line.blocks;
        suffix = 'BLK';
      }
      if (val > rec.value) {
        rec.value = val;
        rec.displayValue = `${val} ${suffix}`;
        rec.holderId = line.playerId;
        rec.holderName = line.playerName;
        rec.teamAbbr = teamAbbr;
        rec.seasonLabel = box.seasonLabel;
        rec.date = box.date;
        rec.isHistoricalBaseline = false;
      }
    }
  }
}

export function findPlayerComparisons(
  subject: Player,
  allPlayers: Record<string, Player>,
  limit = 5,
): { player: Player; similarity: number }[] {
  const candidates = Object.values(allPlayers).filter(
    (p) => p.id !== subject.id && p.league === 'NBA' && p.position === subject.position,
  );

  const keys: (keyof Player['attributes'])[] = [
    'threePointShot',
    'midRangeShot',
    'drivingLayup',
    'drivingDunk',
    'ballHandle',
    'passVision',
    'perimeterDefense',
    'interiorDefense',
    'defensiveRebound',
    'block',
    'steal',
    'speed',
  ];

  return candidates
    .map((p) => {
      let diff = 0;
      for (const k of keys) {
        diff += Math.abs(subject.attributes[k] - p.attributes[k]);
      }
      diff += Math.abs(subject.heightInches - p.heightInches) * 3;
      const similarity = Math.max(50, Math.min(99, Math.round(100 - diff / (keys.length * 1.45))));
      return { player: p, similarity };
    })
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);
}
