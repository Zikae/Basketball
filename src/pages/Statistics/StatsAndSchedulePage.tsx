import React, { useMemo, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Calendar, Filter, TrendingUp } from 'lucide-react';
import { derivePlayerIdentity } from '../../engine/simulation/playerIdentity';
import {
  computeAdvancedAnalytics,
  computePer100Rates,
  computePer36Rates,
  ExpandedAdvancedAnalytics,
  Per100Rates,
  Per36Rates,
} from '../../engine/statistics/statsEngine';
import {
  CareerState,
  CompetitionStatBucket,
  LeagueType,
  Player,
  PlayerOffensiveRole,
  PlayerSeasonStats,
  Position,
} from '../../types/basketball';

interface StatsAndSchedulePageProps {
  state: CareerState;
  onSelectBoxScore: (boxScoreId: string) => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectTeam: (teamId: string, league: LeagueType) => void;
}

type LeaderStat =
  | 'ppg'
  | 'rpg'
  | 'apg'
  | 'spg'
  | 'bpg'
  | 'fgPct'
  | 'tpPct'
  | 'tsPct'
  | 'usgPct'
  | 'astPct'
  | 'trbPct'
  | 'ortg'
  | 'netRtg'
  | 'perEstimate';

type ViewMode = 'per_game' | 'per_36' | 'per_100' | 'totals' | 'adv_offense' | 'adv_defense';
type CompetitionSelection = 'SEASON' | CompetitionStatBucket;

interface CompetitionOption {
  value: CompetitionSelection;
  label: string;
}

const COMPETITION_OPTIONS_BY_LEAGUE: Record<LeagueType, CompetitionOption[]> = {
  NBA: [
    { value: 'SEASON', label: 'Regular Season (82 GP)' },
    { value: 'NBA_PLAYOFFS', label: 'NBA Playoffs' },
    { value: 'NBA_PLAY_IN', label: 'NBA Play-In' },
    { value: 'NBA_CUP', label: 'NBA Cup' },
    { value: 'ALL_STAR', label: 'All-Star Game' },
  ],
  NCAA: [
    { value: 'SEASON', label: 'Full Season' },
    { value: 'NCAA_REGULAR', label: 'Regular Season' },
    { value: 'NCAA_CONF_TOURNAMENT', label: 'Conf. Tournament' },
    { value: 'NCAA_TOURNAMENT', label: 'March Madness' },
  ],
  HS: [
    { value: 'SEASON', label: 'Full Season' },
    { value: 'HS_REGULAR', label: 'Regular Season' },
    { value: 'HS_PLAYOFFS', label: 'State Playoffs' },
  ],
  INTL: [
    { value: 'SEASON', label: 'All Competitions' },
    { value: 'INTL_DOMESTIC', label: 'Domestic League' },
    { value: 'INTL_CONTINENTAL', label: 'EuroLeague / Continental' },
    { value: 'INTL_PLAYOFFS', label: 'Playoffs' },
  ],
};

const STAT_CATEGORIES: { key: LeaderStat; label: string; isPct?: boolean }[] = [
  { key: 'ppg', label: 'PPG' },
  { key: 'rpg', label: 'RPG' },
  { key: 'apg', label: 'APG' },
  { key: 'spg', label: 'SPG' },
  { key: 'bpg', label: 'BPG' },
  { key: 'fgPct', label: 'FG%', isPct: true },
  { key: 'tpPct', label: '3P%', isPct: true },
  { key: 'tsPct', label: 'TS%', isPct: true },
  { key: 'usgPct', label: 'USG%', isPct: true },
  { key: 'astPct', label: 'AST%', isPct: true },
  { key: 'trbPct', label: 'TRB%', isPct: true },
  { key: 'perEstimate', label: 'PER' },
];

function getStatsForCompetition(
  player: Player,
  comp: CompetitionSelection,
): PlayerSeasonStats | null {
  if (comp === 'SEASON') return player.seasonStats;
  return player.competitionStats?.[comp] ?? null;
}

export const StatsAndSchedulePage: React.FC<StatsAndSchedulePageProps> = ({
  state,
  onSelectBoxScore,
  onSelectPlayer,
  onSelectTeam,
}) => {
  const user = state.players[state.myPlayer.playerId];
  const defaultLeague: LeagueType = user?.league ?? 'NCAA';

  const [subTab, setSubTab] = useState<'schedule' | 'leaders'>('schedule');
  const [leagueFilter, setLeagueFilter] = useState<LeagueType>(defaultLeague);
  const [competitionFilter, setCompetitionFilter] = useState<CompetitionSelection>('SEASON');
  const [positionFilter, setPositionFilter] = useState<'ALL' | Position>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [qualifiedOnly, setQualifiedOnly] = useState<boolean>(true);
  const [minGpOverride, setMinGpOverride] = useState<string>('');
  const [minMpgOverride, setMinMpgOverride] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('per_game');
  const [onlyMyTeam, setOnlyMyTeam] = useState<boolean>(true);
  const [statCat, setStatCat] = useState<LeaderStat>('ppg');

  const handleLeagueChange = (lg: LeagueType) => {
    setLeagueFilter(lg);
    setCompetitionFilter('SEASON');
    setTeamFilter('ALL');
    setMinGpOverride('');
  };

  const scheduleGames = useMemo(() => {
    const raw =
      leagueFilter === 'NBA'
        ? state.nbaSchedule
        : leagueFilter === 'HS'
        ? state.highSchoolSchedule ?? []
        : leagueFilter === 'INTL'
        ? state.intlSchedule ?? []
        : state.collegeSchedule;
    if (onlyMyTeam && user && user.league === leagueFilter && user.teamId !== 'uncommitted') {
      return raw.filter((g) => g.homeTeamId === user.teamId || g.awayTeamId === user.teamId);
    }
    return raw.slice(0, 120);
  }, [
    leagueFilter,
    state.nbaSchedule,
    state.collegeSchedule,
    state.highSchoolSchedule,
    state.intlSchedule,
    onlyMyTeam,
    user,
  ]);

  const teamOptions = useMemo(() => {
    if (leagueFilter === 'NBA') {
      return Object.values(state.nbaTeams)
        .map((t) => ({ id: t.id, label: `${t.abbr} — ${t.fullName}` }))
        .sort((a, b) => a.label.localeCompare(b.label));
    }
    if (leagueFilter === 'HS') {
      return Object.values(state.highSchoolTeams ?? {})
        .map((t) => ({ id: t.id, label: `${t.abbr} — ${t.commonName}` }))
        .sort((a, b) => a.label.localeCompare(b.label));
    }
    if (leagueFilter === 'INTL') {
      return Object.values(state.intlClubs ?? {})
        .map((t) => ({ id: t.id, label: `${t.abbr} — ${t.shortName}` }))
        .sort((a, b) => a.label.localeCompare(b.label));
    }
    return Object.values(state.collegeTeams)
      .map((t) => ({ id: t.id, label: `${t.abbr} — ${t.commonName}` }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [leagueFilter, state.nbaTeams, state.highSchoolTeams, state.intlClubs, state.collegeTeams]);

  // Compute dynamic qualification baseline based on max GP played so far in that competition
  const qualificationInfo = useMemo(() => {
    const leaguePlayers = Object.values(state.players).filter((p) => p.league === leagueFilter);
    let maxGp = 0;
    for (const p of leaguePlayers) {
      const s = getStatsForCompetition(p, competitionFilter);
      if (s && s.gamesPlayed > maxGp) maxGp = s.gamesPlayed;
    }

    const isShortComp =
      competitionFilter === 'NBA_PLAY_IN' ||
      competitionFilter === 'ALL_STAR' ||
      competitionFilter === 'NBA_CUP' ||
      competitionFilter === 'NCAA_CONF_TOURNAMENT' ||
      competitionFilter === 'NCAA_TOURNAMENT' ||
      competitionFilter === 'HS_PLAYOFFS';

    const autoMinGp =
      maxGp <= 1
        ? 1
        : isShortComp
        ? Math.max(1, Math.floor(maxGp * 0.5))
        : leagueFilter === 'NBA' && competitionFilter === 'SEASON'
        ? Math.min(58, Math.max(1, Math.floor(maxGp * 0.7)))
        : Math.max(1, Math.floor(maxGp * 0.65));

    const autoMinMpg = isShortComp ? 10 : maxGp >= 5 ? 15 : 8;
    const minGp = minGpOverride.trim() !== '' ? Math.max(1, Number(minGpOverride) || 1) : autoMinGp;
    const minMpg = minMpgOverride.trim() !== '' ? Math.max(0, Number(minMpgOverride) || 0) : autoMinMpg;

    return {
      maxGp,
      minGp,
      minMpg,
      ruleText:
        leagueFilter === 'NBA' && competitionFilter === 'SEASON'
          ? `Qualified: >= ${minGp} GP (70% of ${maxGp} max GP, 58 GP full season) & >= ${minMpg} MPG`
          : `Qualified: >= ${minGp} GP & >= ${minMpg} MPG (max ${maxGp} GP played)`,
    };
  }, [state.players, leagueFilter, competitionFilter, minGpOverride, minMpgOverride]);

  const leaders = useMemo(() => {
    const { minGp, minMpg } = qualificationInfo;
    const rows: {
      player: Player;
      stats: PlayerSeasonStats;
      adv: ExpandedAdvancedAnalytics;
      per36: Per36Rates;
      per100: Per100Rates;
      offensiveRole: PlayerOffensiveRole;
      sortValue: number;
      rank: number;
      isTied: boolean;
      splitCount: number;
      splitTooltip: string;
    }[] = [];

    for (const p of Object.values(state.players)) {
      if (p.league !== leagueFilter) continue;
      if (positionFilter !== 'ALL' && p.position !== positionFilter) continue;
      if (teamFilter !== 'ALL' && p.teamId !== teamFilter) continue;

      const stats = getStatsForCompetition(p, competitionFilter);
      if (!stats || stats.gamesPlayed <= 0) continue;

      const adv = computeAdvancedAnalytics(stats);
      const per36 = computePer36Rates(stats);
      const per100 = computePer100Rates(stats);
      const offensiveRole = derivePlayerIdentity(p).role;

      if (qualifiedOnly) {
        if (stats.gamesPlayed < minGp) continue;
        if (adv.mpg < minMpg) continue;
        if (statCat === 'fgPct' && stats.fga / stats.gamesPlayed < 3.5) continue;
        if (statCat === 'tpPct' && stats.tpa / stats.gamesPlayed < 1.5) continue;
        if (statCat === 'tsPct' && (stats.fga + 0.44 * stats.fta) / stats.gamesPlayed < 4.5) continue;
      }

      const sortValue =
        viewMode === 'totals'
          ? statCat === 'ppg'
            ? stats.points
            : statCat === 'rpg'
            ? stats.rebounds
            : statCat === 'apg'
            ? stats.assists
            : statCat === 'spg'
            ? stats.steals
            : statCat === 'bpg'
            ? stats.blocks
            : adv[statCat]
          : viewMode === 'per_36'
          ? statCat === 'ppg'
            ? per36.pts36
            : statCat === 'rpg'
            ? per36.reb36
            : statCat === 'apg'
            ? per36.ast36
            : statCat === 'spg'
            ? per36.stl36
            : statCat === 'bpg'
            ? per36.blk36
            : adv[statCat]
          : viewMode === 'per_100'
          ? statCat === 'ppg'
            ? per100.pts100
            : statCat === 'rpg'
            ? per100.reb100
            : statCat === 'apg'
            ? per100.ast100
            : statCat === 'spg'
            ? per100.stl100
            : statCat === 'bpg'
            ? per100.blk100
            : adv[statCat]
          : adv[statCat];

      const splits = p.teamSplits ? Object.entries(p.teamSplits) : [];
      const splitCount = competitionFilter === 'SEASON' ? splits.length : 1;
      const splitTooltip =
        splitCount > 1
          ? splits
              .map(([tid, ts]) => {
                const abbr =
                  p.league === 'NBA'
                    ? state.nbaTeams[tid]?.abbr ?? tid
                    : p.league === 'NCAA'
                    ? state.collegeTeams[tid]?.abbr ?? tid
                    : tid;
                const gp = Math.max(1, ts.gamesPlayed);
                return `${abbr}: ${ts.gamesPlayed} GP, ${(ts.points / gp).toFixed(1)} PPG`;
              })
              .join(' | ')
          : '';

      rows.push({
        player: p,
        stats,
        adv,
        per36,
        per100,
        offensiveRole,
        sortValue,
        rank: 1,
        isTied: false,
        splitCount,
        splitTooltip,
      });
    }

    rows.sort((a, b) => {
      if (b.sortValue !== a.sortValue) return b.sortValue - a.sortValue;
      if (b.adv.ppg !== a.adv.ppg) return b.adv.ppg - a.adv.ppg;
      return b.stats.minutes - a.stats.minutes;
    });

    const sliced = rows.slice(0, 50);
    // Standard competition ranking (1, 2, 2, 4) with tie indicator
    for (let i = 0; i < sliced.length; i++) {
      if (i > 0 && Math.abs(sliced[i].sortValue - sliced[i - 1].sortValue) < 1e-6) {
        sliced[i].rank = sliced[i - 1].rank;
        sliced[i].isTied = true;
        sliced[i - 1].isTied = true;
      } else {
        sliced[i].rank = i + 1;
      }
    }
    return sliced;
  }, [
    state.players,
    state.nbaTeams,
    state.collegeTeams,
    leagueFilter,
    competitionFilter,
    positionFilter,
    teamFilter,
    qualifiedOnly,
    qualificationInfo,
    statCat,
    viewMode,
  ]);

  const chartData = useMemo(
    () =>
      leaders.slice(0, 10).map((item) => ({
        name: `${item.player.firstName[0]}. ${item.player.lastName}`,
        value: item.sortValue,
      })),
    [leaders],
  );

  const getTeamLabel = (id: string, league: LeagueType) => {
    if (league === 'NBA') return state.nbaTeams[id]?.fullName ?? id;
    if (league === 'HS') return state.highSchoolTeams?.[id]?.commonName ?? id;
    if (league === 'INTL') return state.intlClubs?.[id]?.shortName ?? id;
    return state.collegeTeams[id]?.commonName ?? id;
  };

  const getTeamAbbr = (id: string, league: LeagueType) => {
    if (league === 'NBA') return state.nbaTeams[id]?.abbr ?? 'NBA';
    if (league === 'HS') return state.highSchoolTeams?.[id]?.abbr ?? 'HS';
    if (league === 'INTL') return state.intlClubs?.[id]?.abbr ?? 'INTL';
    return state.collegeTeams[id]?.abbr ?? 'NCAA';
  };

  const historicalOutNbaPlayers = useMemo(
    () =>
      leagueFilter === 'NBA'
        ? Object.values(state.players).filter(
            (p) =>
              p.league === 'NBA' &&
              p.historicalAvailability &&
              (p.historicalAvailability.historicalInjuryStatus === 'OUT_FOR_SEASON' ||
                p.historicalAvailability.historicalInjuryStatus === 'WAIVED_REHAB') &&
              p.seasonStats.gamesPlayed === 0,
          )
        : [],
    [leagueFilter, state.players],
  );

  const activeStatMeta = STAT_CATEGORIES.find((c) => c.key === statCat);

  return (
    <div className="space-y-6">
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            {state.seasonLabel} Season Center
          </div>
          <h1 className="font-display text-3xl font-extrabold text-white mt-0.5">
            Schedule & Statistical Leaders
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('schedule')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold ${
              subTab === 'schedule'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#0D1017] border border-white/10 text-slate-300'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Schedule
          </button>
          <button
            type="button"
            onClick={() => setSubTab('leaders')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold ${
              subTab === 'leaders'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#0D1017] border border-white/10 text-slate-300'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            League Leaders
          </button>
          <div className="h-5 w-px bg-white/10 mx-1" />
          {(['HS', 'NCAA', 'INTL', 'NBA'] as const).map((lg) => (
            <button
              key={lg}
              type="button"
              onClick={() => handleLeagueChange(lg)}
              className={`px-3 py-2 rounded-md text-xs font-semibold ${
                leagueFilter === lg
                  ? 'bg-white/15 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {lg}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'schedule' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-semibold text-white">
              {leagueFilter} Schedule ({scheduleGames.length} games shown)
            </div>
            {user && user.league === leagueFilter && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyMyTeam}
                  onChange={(e) => setOnlyMyTeam(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>My Team Schedule Only</span>
              </label>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-slate-400 border-b border-white/10 text-left">
                  <th className="py-2 pr-2">Date</th>
                  <th className="py-2 px-2">Type</th>
                  <th className="py-2 px-2">Away</th>
                  <th className="py-2 px-2">Home</th>
                  <th className="py-2 px-2 text-right">Score</th>
                  <th className="py-2 pl-2 text-right">Box</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {scheduleGames.map((g) => {
                  const hasBox = Boolean(g.boxScoreId && state.boxScores[g.boxScoreId]);
                  return (
                    <tr key={g.id} className="hover:bg-white/[0.03]">
                      <td className="py-2 pr-2 font-mono text-slate-400">{g.date}</td>
                      <td className="py-2 px-2 text-slate-400">{g.competitionType}</td>
                      <td className="py-2 px-2">
                        <button
                          type="button"
                          onClick={() => onSelectTeam(g.awayTeamId, g.league)}
                          className="hover:text-amber-400 font-medium"
                        >
                          {getTeamLabel(g.awayTeamId, g.league)}
                        </button>
                      </td>
                      <td className="py-2 px-2">
                        <button
                          type="button"
                          onClick={() => onSelectTeam(g.homeTeamId, g.league)}
                          className="hover:text-amber-400 font-medium"
                        >
                          {getTeamLabel(g.homeTeamId, g.league)}
                        </button>
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">
                        {g.played ? (
                          <span className="text-white font-semibold">
                            {g.awayScore} – {g.homeScore}
                          </span>
                        ) : (
                          <span className="text-slate-500">Scheduled</span>
                        )}
                      </td>
                      <td className="py-2 pl-2 text-right">
                        {hasBox ? (
                          <button
                            type="button"
                            onClick={() => g.boxScoreId && onSelectBoxScore(g.boxScoreId)}
                            className="text-amber-400 hover:underline font-medium"
                          >
                            Box Score
                          </button>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'leaders' && (
        <div className="space-y-5">
          {/* Competition, Position, Team, Qualification & View Controls */}
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  {leagueFilter} Statistical Leaders — {activeStatMeta?.label ?? statCat.toUpperCase()}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {qualifiedOnly
                    ? qualificationInfo.ruleText
                    : `Showing all players with >= 1 GP (${leaders.length} displayed)`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['per_game', 'Per-Game'],
                    ['per_36', 'Per-36'],
                    ['per_100', 'Per-100 Poss'],
                    ['totals', 'Totals'],
                    ['adv_offense', 'Adv Offense'],
                    ['adv_defense', 'Adv Def & Reb'],
                  ] as const
                ).map(([modeKey, modeLabel]) => (
                  <button
                    key={modeKey}
                    type="button"
                    onClick={() => setViewMode(modeKey)}
                    className={`whitespace-nowrap shrink-0 px-3 py-1.5 rounded text-xs font-semibold ${
                      viewMode === modeKey
                        ? 'bg-white/15 text-white border border-white/20'
                        : 'bg-[#0D1017] border border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {modeLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[#0D1017] border border-white/10 rounded-md p-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Filter className="w-3 h-3" /> Competition
                </label>
                <select
                  value={competitionFilter}
                  onChange={(e) => setCompetitionFilter(e.target.value as CompetitionSelection)}
                  className="w-full bg-[#11151E] border border-white/10 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  {COMPETITION_OPTIONS_BY_LEAGUE[leagueFilter].map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Position
                </label>
                <select
                  value={positionFilter}
                  onChange={(e) => setPositionFilter(e.target.value as 'ALL' | Position)}
                  className="w-full bg-[#11151E] border border-white/10 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="ALL">All Positions</option>
                  {(['PG', 'SG', 'SF', 'PF', 'C'] as const).map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Team
                </label>
                <select
                  value={teamFilter}
                  onChange={(e) => setTeamFilter(e.target.value)}
                  className="w-full bg-[#11151E] border border-white/10 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="ALL">All Teams</option>
                  {teamOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Qualification
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQualifiedOnly(true)}
                    className={`flex-1 py-1.5 rounded text-xs font-semibold ${
                      qualifiedOnly
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#11151E] border border-white/10 text-slate-400'
                    }`}
                  >
                    Qualified
                  </button>
                  <button
                    type="button"
                    onClick={() => setQualifiedOnly(false)}
                    className={`flex-1 py-1.5 rounded text-xs font-semibold ${
                      !qualifiedOnly
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#11151E] border border-white/10 text-slate-400'
                    }`}
                  >
                    All Players
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Min GP
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={82}
                    placeholder={String(qualificationInfo.minGp)}
                    value={minGpOverride}
                    onChange={(e) => setMinGpOverride(e.target.value)}
                    disabled={!qualifiedOnly}
                    className="w-full bg-[#11151E] border border-white/10 rounded px-2 py-1.5 text-xs font-mono text-white disabled:opacity-40 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Min MPG
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={48}
                    placeholder={String(qualificationInfo.minMpg)}
                    value={minMpgOverride}
                    onChange={(e) => setMinMpgOverride(e.target.value)}
                    disabled={!qualifiedOnly}
                    className="w-full bg-[#11151E] border border-white/10 rounded px-2 py-1.5 text-xs font-mono text-white disabled:opacity-40 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>

            {/* Category Selector */}
            <div className="flex flex-wrap gap-1.5">
              {STAT_CATEGORIES.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatCat(key)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold ${
                    statCat === key
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#0D1017] border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {historicalOutNbaPlayers.length > 0 && competitionFilter === 'SEASON' && (
              <div className="bg-[#0D1017] border border-amber-500/30 rounded-md px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    <strong className="text-amber-300">Not Qualified — 0 GP (2025–26 Historical Accuracy):</strong>{' '}
                    {historicalOutNbaPlayers
                      .map(
                        (p) =>
                          `${p.firstName} ${p.lastName} (${
                            p.historicalAvailability?.historicalInjuryStatus === 'WAIVED_REHAB'
                              ? 'Waived / Rehab'
                              : 'Out for Season'
                          })`,
                      )
                      .join(' · ')}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">Verified via NBA.com primary reports</span>
              </div>
            )}

            {leaders.length === 0 ? (
              <p className="text-sm text-slate-400 py-10 text-center">
                No players match the current {leagueFilter} competition and qualification filters yet.
                {qualifiedOnly ? ' Try switching to "All Players" or simulate more games.' : ''}
              </p>
            ) : (
              <>
                <div className="h-52 w-full bg-[#0D1017] border border-white/10 rounded-md p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                      <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#11151E',
                          border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: '6px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="value" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      {viewMode === 'per_game' && (
                        <tr className="text-slate-400 border-b border-white/10 text-right">
                          <th className="py-2 pr-2 text-left">#</th>
                          <th className="py-2 px-2 text-left">Player &amp; Role</th>
                          <th className="py-2 px-2 text-left">Pos</th>
                          <th className="py-2 px-2 text-left">Team</th>
                          <th className="py-2 px-2">GP</th>
                          <th className="py-2 px-2">MPG</th>
                          <th className="py-2 px-2 text-amber-400">PPG</th>
                          <th className="py-2 px-2">RPG</th>
                          <th className="py-2 px-2">APG</th>
                          <th className="py-2 px-2">SPG</th>
                          <th className="py-2 px-2">BPG</th>
                          <th className="py-2 px-2">TOV</th>
                          <th className="py-2 px-2">FG%</th>
                          <th className="py-2 px-2">3P%</th>
                          <th className="py-2 pl-2">TS%</th>
                        </tr>
                      )}
                      {viewMode === 'per_36' && (
                        <tr className="text-slate-400 border-b border-white/10 text-right">
                          <th className="py-2 pr-2 text-left">#</th>
                          <th className="py-2 px-2 text-left">Player &amp; Role</th>
                          <th className="py-2 px-2 text-left">Pos</th>
                          <th className="py-2 px-2 text-left">Team</th>
                          <th className="py-2 px-2">GP</th>
                          <th className="py-2 px-2">MPG</th>
                          <th className="py-2 px-2 text-amber-400">PTS/36</th>
                          <th className="py-2 px-2">REB/36</th>
                          <th className="py-2 px-2">AST/36</th>
                          <th className="py-2 px-2">STL/36</th>
                          <th className="py-2 px-2">BLK/36</th>
                          <th className="py-2 px-2">TOV/36</th>
                          <th className="py-2 px-2">FGA/36</th>
                          <th className="py-2 px-2">3PA/36</th>
                          <th className="py-2 pl-2">TS%</th>
                        </tr>
                      )}
                      {viewMode === 'per_100' && (
                        <tr className="text-slate-400 border-b border-white/10 text-right">
                          <th className="py-2 pr-2 text-left">#</th>
                          <th className="py-2 px-2 text-left">Player &amp; Role</th>
                          <th className="py-2 px-2 text-left">Pos</th>
                          <th className="py-2 px-2 text-left">Team</th>
                          <th className="py-2 px-2">GP</th>
                          <th className="py-2 px-2">MPG</th>
                          <th className="py-2 px-2 text-amber-400">PTS/100</th>
                          <th className="py-2 px-2">REB/100</th>
                          <th className="py-2 px-2">AST/100</th>
                          <th className="py-2 px-2">STL/100</th>
                          <th className="py-2 px-2">BLK/100</th>
                          <th className="py-2 px-2">TOV/100</th>
                          <th className="py-2 px-2">USG%</th>
                          <th className="py-2 px-2">ORtg</th>
                          <th className="py-2 pl-2">TS%</th>
                        </tr>
                      )}
                      {viewMode === 'totals' && (
                        <tr className="text-slate-400 border-b border-white/10 text-right">
                          <th className="py-2 pr-2 text-left">#</th>
                          <th className="py-2 px-2 text-left">Player &amp; Role</th>
                          <th className="py-2 px-2 text-left">Pos</th>
                          <th className="py-2 px-2 text-left">Team</th>
                          <th className="py-2 px-2">GP</th>
                          <th className="py-2 px-2">MIN</th>
                          <th className="py-2 px-2 text-amber-400">PTS</th>
                          <th className="py-2 px-2">REB</th>
                          <th className="py-2 px-2">AST</th>
                          <th className="py-2 px-2">STL</th>
                          <th className="py-2 px-2">BLK</th>
                          <th className="py-2 px-2">FGM/A</th>
                          <th className="py-2 px-2">3PM/A</th>
                          <th className="py-2 pl-2">FTM/A</th>
                        </tr>
                      )}
                      {viewMode === 'adv_offense' && (
                        <tr className="text-slate-400 border-b border-white/10 text-right">
                          <th className="py-2 pr-2 text-left">#</th>
                          <th className="py-2 px-2 text-left">Player &amp; Role</th>
                          <th className="py-2 px-2 text-left">Pos</th>
                          <th className="py-2 px-2 text-left">Team</th>
                          <th className="py-2 px-2">GP</th>
                          <th className="py-2 px-2 text-amber-400">USG%</th>
                          <th className="py-2 px-2">eFG%</th>
                          <th className="py-2 px-2">TS%</th>
                          <th className="py-2 px-2">AST%</th>
                          <th className="py-2 px-2">AST/TO</th>
                          <th className="py-2 px-2">Pot AST</th>
                          <th className="py-2 px-2">Rim%</th>
                          <th className="py-2 px-2">3PAr</th>
                          <th className="py-2 px-2">ORtg</th>
                          <th className="py-2 pl-2">PER</th>
                        </tr>
                      )}
                      {viewMode === 'adv_defense' && (
                        <tr className="text-slate-400 border-b border-white/10 text-right">
                          <th className="py-2 pr-2 text-left">#</th>
                          <th className="py-2 px-2 text-left">Player &amp; Role</th>
                          <th className="py-2 px-2 text-left">Pos</th>
                          <th className="py-2 px-2 text-left">Team</th>
                          <th className="py-2 px-2">GP</th>
                          <th className="py-2 px-2">DRtg</th>
                          <th className="py-2 px-2 text-amber-400">NetRtg</th>
                          <th className="py-2 px-2">STL%</th>
                          <th className="py-2 px-2">BLK%</th>
                          <th className="py-2 px-2">TRB%</th>
                          <th className="py-2 px-2">OREB</th>
                          <th className="py-2 px-2">DREB</th>
                          <th className="py-2 px-2">Reb Conv%</th>
                          <th className="py-2 pl-2">Opp FG%</th>
                        </tr>
                      )}
                    </thead>
                    <tbody className="font-mono tabular-nums divide-y divide-white/5 text-slate-200">
                      {leaders.map(
                        ({ player, stats, adv, per36, per100, offensiveRole, rank, isTied, splitCount, splitTooltip }) => (
                        <tr
                          key={player.id}
                          onClick={() => onSelectPlayer(player.id)}
                          className={`cursor-pointer ${
                            player.isUser ? 'bg-amber-500/10' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <td className="py-2 pr-2 text-left text-slate-500">
                            {isTied ? `T${rank}` : rank}
                          </td>
                          <td className="py-2 px-2 text-left font-sans whitespace-nowrap">
                            <div className="font-semibold text-white">
                              {player.firstName} {player.lastName}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {offensiveRole}
                              {player.dataProvenance === 'verified_real' ? ' · Verified' : ''}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-left text-slate-400">{player.position}</td>
                          <td
                            className="py-2 px-2 text-left text-slate-400 whitespace-nowrap"
                            title={splitTooltip || undefined}
                          >
                            {getTeamAbbr(player.teamId, player.league)}
                            {splitCount > 1 && (
                              <span className="ml-1.5 text-[10px] text-amber-400">
                                ({splitCount}TM)
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right">{stats.gamesPlayed}</td>

                          {viewMode === 'per_game' && (
                            <>
                              <td className="py-2 px-2 text-right text-slate-400">{adv.mpg.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right font-bold text-white">{adv.ppg.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{adv.rpg.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{adv.apg.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{adv.spg.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{adv.bpg.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right text-slate-400">{adv.tpg.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{adv.fgPct.toFixed(1)}%</td>
                              <td className="py-2 px-2 text-right">{adv.tpPct.toFixed(1)}%</td>
                              <td className="py-2 pl-2 text-right">{adv.tsPct.toFixed(1)}%</td>
                            </>
                          )}

                          {viewMode === 'per_36' && (
                            <>
                              <td className="py-2 px-2 text-right text-slate-400">{adv.mpg.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right font-bold text-white">{per36.pts36.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{per36.reb36.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{per36.ast36.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{per36.stl36.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{per36.blk36.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right text-slate-400">{per36.tov36.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right text-slate-300">{per36.fga36.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right text-slate-300">{per36.tpa36.toFixed(1)}</td>
                              <td className="py-2 pl-2 text-right">{adv.tsPct.toFixed(1)}%</td>
                            </>
                          )}

                          {viewMode === 'per_100' && (
                            <>
                              <td className="py-2 px-2 text-right text-slate-400">{adv.mpg.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right font-bold text-white">{per100.pts100.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{per100.reb100.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{per100.ast100.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{per100.stl100.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right">{per100.blk100.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right text-slate-400">{per100.tov100.toFixed(1)}</td>
                              <td className="py-2 px-2 text-right text-amber-300">{adv.usgPct.toFixed(1)}%</td>
                              <td className="py-2 px-2 text-right">{adv.ortg.toFixed(1)}</td>
                              <td className="py-2 pl-2 text-right">{adv.tsPct.toFixed(1)}%</td>
                            </>
                          )}

                          {viewMode === 'totals' && (
                            <>
                              <td className="py-2 px-2 text-right text-slate-400">{stats.minutes}</td>
                              <td className="py-2 px-2 text-right font-bold text-white">{stats.points}</td>
                              <td className="py-2 px-2 text-right">{stats.rebounds}</td>
                              <td className="py-2 px-2 text-right">{stats.assists}</td>
                              <td className="py-2 px-2 text-right">{stats.steals}</td>
                              <td className="py-2 px-2 text-right">{stats.blocks}</td>
                              <td className="py-2 px-2 text-right text-slate-300">
                                {stats.fgm}/{stats.fga}
                              </td>
                              <td className="py-2 px-2 text-right text-slate-300">
                                {stats.tpm}/{stats.tpa}
                              </td>
                              <td className="py-2 pl-2 text-right text-slate-300">
                                {stats.ftm}/{stats.fta}
                              </td>
                            </>
                          )}

                          {viewMode === 'adv_offense' && (
                            <>
                              <td className="py-2 px-2 text-right font-bold text-amber-300">
                                {adv.usgPct.toFixed(1)}%
                              </td>
                              <td className="py-2 px-2 text-right">{adv.efgPct.toFixed(1)}%</td>
                              <td className="py-2 px-2 text-right">{adv.tsPct.toFixed(1)}%</td>
                              <td className="py-2 px-2 text-right">{adv.astPct.toFixed(1)}%</td>
                              <td className="py-2 px-2 text-right">{adv.astToTov.toFixed(2)}</td>
                              <td className="py-2 px-2 text-right text-slate-300">
                                {adv.potentialAstPg.toFixed(1)}
                              </td>
                              <td className="py-2 px-2 text-right">{adv.rimPct.toFixed(1)}%</td>
                              <td className="py-2 px-2 text-right text-slate-300">
                                {adv.threePAr.toFixed(1)}%
                              </td>
                              <td className="py-2 px-2 text-right">{adv.ortg.toFixed(1)}</td>
                              <td className="py-2 pl-2 text-right font-semibold text-white">
                                {adv.perEstimate.toFixed(1)}
                              </td>
                            </>
                          )}

                          {viewMode === 'adv_defense' && (
                            <>
                              <td className="py-2 px-2 text-right">{adv.drtg.toFixed(1)}</td>
                              <td
                                className={`py-2 px-2 text-right font-bold ${
                                  adv.netRtg >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {adv.netRtg >= 0 ? '+' : ''}
                                {adv.netRtg.toFixed(1)}
                              </td>
                              <td className="py-2 px-2 text-right">{adv.stlPct.toFixed(1)}%</td>
                              <td className="py-2 px-2 text-right">{adv.blkPct.toFixed(1)}%</td>
                              <td className="py-2 px-2 text-right">{adv.trbPct.toFixed(1)}%</td>
                              <td className="py-2 px-2 text-right text-slate-300">
                                {adv.orebPg.toFixed(1)}
                              </td>
                              <td className="py-2 px-2 text-right text-slate-300">
                                {adv.drebPg.toFixed(1)}
                              </td>
                              <td className="py-2 px-2 text-right">{adv.rebConversionPct.toFixed(1)}%</td>
                              <td className="py-2 pl-2 text-right">{adv.oppFgPct.toFixed(1)}%</td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
