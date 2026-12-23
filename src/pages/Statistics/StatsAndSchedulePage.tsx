import React, { useMemo, useState } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Calendar, TrendingUp } from 'lucide-react';
import { computePlayerAverages } from '../../engine/statistics/statsEngine';
import { CareerState, LeagueType } from '../../types/basketball';

interface StatsAndSchedulePageProps {
  state: CareerState;
  onSelectBoxScore: (boxScoreId: string) => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectTeam: (teamId: string, league: LeagueType) => void;
}

type LeaderStat = 'ppg' | 'rpg' | 'apg' | 'spg' | 'bpg' | 'tsPct';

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
  const [onlyMyTeam, setOnlyMyTeam] = useState<boolean>(true);
  const [statCat, setStatCat] = useState<LeaderStat>('ppg');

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

  const leaders = useMemo(() => {
    return Object.values(state.players)
      .filter((p) => p.league === leagueFilter && p.seasonStats.gamesPlayed > 0)
      .map((p) => ({
        player: p,
        avg: computePlayerAverages(p.seasonStats),
      }))
      .sort((a, b) => b.avg[statCat] - a.avg[statCat])
      .slice(0, 25);
  }, [state.players, leagueFilter, statCat]);

  const chartData = useMemo(
    () =>
      leaders.slice(0, 10).map((item) => ({
        name: `${item.player.firstName[0]}. ${item.player.lastName}`,
        value: item.avg[statCat],
      })),
    [leaders, statCat],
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
              onClick={() => setLeagueFilter(lg)}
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
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-white">
                {leagueFilter} Statistical Leaders ({statCat.toUpperCase()})
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['ppg', 'PPG'],
                    ['rpg', 'RPG'],
                    ['apg', 'APG'],
                    ['spg', 'SPG'],
                    ['bpg', 'BPG'],
                    ['tsPct', 'TS%'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setStatCat(k)}
                    className={`px-3 py-1.5 rounded text-xs font-semibold ${
                      statCat === k
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0D1017] border border-white/10 text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {leaders.length === 0 ? (
              <p className="text-sm text-slate-400 py-10 text-center">
                Simulate at least 1 day of the {leagueFilter} season to compute live league leaders.
              </p>
            ) : (
              <>
                <div className="h-56 w-full bg-[#0D1017] border border-white/10 rounded-md p-3">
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
                      <tr className="text-slate-400 border-b border-white/10 text-right">
                        <th className="py-2 pr-2 text-left">#</th>
                        <th className="py-2 px-2 text-left">Player</th>
                        <th className="py-2 px-2 text-left">Team</th>
                        <th className="py-2 px-2">GP</th>
                        <th className="py-2 px-2 text-amber-400">PPG</th>
                        <th className="py-2 px-2">RPG</th>
                        <th className="py-2 px-2">APG</th>
                        <th className="py-2 px-2">SPG</th>
                        <th className="py-2 px-2">BPG</th>
                        <th className="py-2 px-2">FG%</th>
                        <th className="py-2 pl-2">TS%</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono tabular-nums divide-y divide-white/5 text-slate-200">
                      {leaders.map(({ player, avg }, idx) => (
                        <tr
                          key={player.id}
                          onClick={() => onSelectPlayer(player.id)}
                          className={`cursor-pointer ${
                            player.isUser ? 'bg-amber-500/10' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <td className="py-2 pr-2 text-left text-slate-500">{idx + 1}</td>
                          <td className="py-2 px-2 text-left font-sans font-semibold text-white">
                            {player.firstName} {player.lastName}
                          </td>
                          <td className="py-2 px-2 text-left text-slate-400">
                            {getTeamAbbr(player.teamId, player.league)}
                          </td>
                          <td className="py-2 px-2 text-right">{player.seasonStats.gamesPlayed}</td>
                          <td className="py-2 px-2 text-right font-bold text-white">{avg.ppg}</td>
                          <td className="py-2 px-2 text-right">{avg.rpg}</td>
                          <td className="py-2 px-2 text-right">{avg.apg}</td>
                          <td className="py-2 px-2 text-right">{avg.spg}</td>
                          <td className="py-2 px-2 text-right">{avg.bpg}</td>
                          <td className="py-2 px-2 text-right">{avg.fgPct}%</td>
                          <td className="py-2 pl-2 text-right">{avg.tsPct}%</td>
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
