import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, DollarSign, Search, Star, Trophy } from 'lucide-react';
import { TeamLogo } from '../../components/common/TeamLogo';
import { formatHeight } from '../../engine/ratings/overall';
import { computePlayerAverages } from '../../engine/statistics/statsEngine';
import { CareerState, NBATeam } from '../../types/basketball';

interface NBAHubPageProps {
  state: CareerState;
  onAdvanceNBAPlayoffs: (full: boolean) => void;
  onRequestTrade: (targetTeamId?: string) => void;
  onSignFreeAgentOffer: (offerId: string) => void;
  onSelectTeam: (teamId: string, league: 'NCAA' | 'NBA') => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectBoxScore: (boxScoreId: string) => void;
}

type NBASubTab = 'standings' | 'franchises' | 'cup' | 'allstar' | 'playoffs' | 'contracts';

export const NBAHubPage: React.FC<NBAHubPageProps> = ({
  state,
  onAdvanceNBAPlayoffs,
  onRequestTrade,
  onSignFreeAgentOffer,
  onSelectTeam,
  onSelectPlayer,
  onSelectBoxScore,
}) => {
  const defaultTab: NBASubTab =
    state.stage === 'NBA_PLAYOFFS'
      ? 'playoffs'
      : state.stage === 'NBA_FREE_AGENCY'
      ? 'contracts'
      : 'standings';

  const [subTab, setSubTab] = useState<NBASubTab>(defaultTab);
  const [playerSearch, setPlayerSearch] = useState('');
  const [tradeDestId, setTradeDestId] = useState<string>('');
  const [playerPage, setPlayerPage] = useState(0);

  const user = state.players[state.myPlayer.playerId];
  const allTeams = useMemo(() => Object.values(state.nbaTeams), [state.nbaTeams]);

  const sortConf = (conf: 'Eastern' | 'Western'): NBATeam[] =>
    allTeams
      .filter((t) => t.conference === conf)
      .sort((a, b) => {
        const pctA = a.record.wins / Math.max(1, a.record.wins + a.record.losses);
        const pctB = b.record.wins / Math.max(1, b.record.wins + b.record.losses);
        if (Math.abs(pctB - pctA) > 0.001) return pctB - pctA;
        return b.record.netRating - a.record.netRating || b.teamOverall - a.teamOverall;
      });

  const eastStandings = useMemo(() => sortConf('Eastern'), [allTeams]);
  const westStandings = useMemo(() => sortConf('Western'), [allTeams]);

  const nbaPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    return Object.values(state.players)
      .filter((p) => p.league === 'NBA')
      .filter((p) => {
        if (!q) return true;
        const team = state.nbaTeams[p.teamId];
        return (
          `${p.firstName} ${p.lastName}`.toLowerCase().includes(q) ||
          p.position.toLowerCase().includes(q) ||
          (team?.fullName.toLowerCase().includes(q) ?? false) ||
          (team?.abbr.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.overall - a.overall);
  }, [state.players, state.nbaTeams, playerSearch]);

  const pageSize = 25;
  const totalPages = Math.max(1, Math.ceil(nbaPlayers.length / pageSize));
  const pagedPlayers = nbaPlayers.slice(playerPage * pageSize, (playerPage + 1) * pageSize);

  const renderStandingsTable = (title: string, teams: NBATeam[]) => (
    <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 overflow-x-auto">
      <h2 className="font-display text-xl font-bold text-white mb-3">{title}</h2>
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="text-slate-400 border-b border-white/10 text-right">
            <th className="py-2 pr-2 text-left">#</th>
            <th className="py-2 px-2 text-left">Franchise</th>
            <th className="py-2 px-2">OVR</th>
            <th className="py-2 px-2 text-white">W</th>
            <th className="py-2 px-2 text-white">L</th>
            <th className="py-2 px-2">PCT</th>
            <th className="py-2 px-2">NET</th>
            <th className="py-2 pl-2">Strk</th>
          </tr>
        </thead>
        <tbody className="font-mono tabular-nums divide-y divide-white/5 text-slate-200">
          {teams.map((t, i) => {
            const gp = t.record.wins + t.record.losses;
            const pct = gp > 0 ? (t.record.wins / gp).toFixed(3).replace(/^0/, '') : '.000';
            const isUserTeam = user?.teamId === t.id;
            const cutoffBorder =
              i === 5
                ? 'border-b-2 border-b-emerald-500/50'
                : i === 9
                ? 'border-b-2 border-b-amber-500/50'
                : '';
            return (
              <tr
                key={t.id}
                onClick={() => onSelectTeam(t.id, 'NBA')}
                className={`cursor-pointer ${cutoffBorder} ${
                  isUserTeam ? 'bg-amber-500/10' : 'hover:bg-white/[0.03]'
                }`}
              >
                <td className="py-2 pr-2 text-left text-slate-400">{i + 1}</td>
                <td className="py-2 px-2 text-left font-sans">
                  <div className="flex items-center gap-2.5">
                    <TeamLogo
                      logoUrl={t.logoUrl}
                      abbr={t.abbr}
                      name={t.fullName}
                      primaryColor={t.primaryColor}
                      secondaryColor={t.secondaryColor}
                      size={24}
                    />
                    <span className="font-semibold text-white">{t.fullName}</span>
                  </div>
                </td>
                <td className="py-2 px-2 text-right text-amber-400">{t.teamOverall}</td>
                <td className="py-2 px-2 text-right font-bold text-white">{t.record.wins}</td>
                <td className="py-2 px-2 text-right">{t.record.losses}</td>
                <td className="py-2 px-2 text-right">{pct}</td>
                <td
                  className={`py-2 px-2 text-right ${
                    t.record.netRating > 0
                      ? 'text-emerald-400'
                      : t.record.netRating < 0
                      ? 'text-rose-400'
                      : 'text-slate-400'
                  }`}
                >
                  {t.record.netRating > 0 ? `+${t.record.netRating}` : t.record.netRating}
                </td>
                <td className="py-2 pl-2 text-right">
                  {t.record.streak > 0
                    ? `W${t.record.streak}`
                    : t.record.streak < 0
                    ? `L${Math.abs(t.record.streak)}`
                    : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="text-[11px] text-slate-500 mt-3">
        Top 6 clinch Playoff berths (green divider) · Seeds 7–10 enter Play-In Tournament (amber divider)
      </div>
    </div>
  );

  const cupGroups = useMemo(() => {
    const groups: Record<string, NBATeam[]> = {};
    for (const t of allTeams) {
      if (!groups[t.cupGroup]) groups[t.cupGroup] = [];
      groups[t.cupGroup].push(t);
    }
    for (const key of Object.keys(groups)) {
      groups[key].sort((a, b) => b.cupWins - a.cupWins || b.cupPointDiff - a.cupPointDiff);
    }
    return groups;
  }, [allTeams]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            National Basketball Association · {state.seasonLabel} · NBA 2K26 Ratings Snapshot
          </div>
          <h1 className="font-display text-3xl font-extrabold text-white tracking-tight mt-0.5">
            NBA League Hub (30 Franchises · {nbaPlayers.length} Players)
          </h1>
        </div>

        <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-white/10">
          {(
            [
              ['standings', 'Standings'],
              ['franchises', '30 Teams & 2K26 Ratings'],
              ['cup', 'NBA Cup'],
              ['allstar', 'All-Star'],
              ['playoffs', 'Play-In & Playoffs'],
              ['contracts', 'Trades & Free Agency'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`whitespace-nowrap px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
                subTab === id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0D1017] border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: STANDINGS */}
      {subTab === 'standings' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {renderStandingsTable('Eastern Conference', eastStandings)}
          {renderStandingsTable('Western Conference', westStandings)}
        </div>
      )}

      {/* TAB 2: 30 FRANCHISES & 2K26 PLAYER DATABASE */}
      {subTab === 'franchises' && (
        <div className="space-y-6">
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
            <h2 className="font-display text-xl font-bold text-white mb-4">All 30 NBA Franchises</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
              {allTeams
                .slice()
                .sort((a, b) => a.fullName.localeCompare(b.fullName))
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTeam(t.id, 'NBA')}
                    className="p-3 rounded-md bg-[#0D1017] border border-white/10 hover:border-amber-500/40 text-left flex items-center gap-2.5 transition-colors"
                  >
                    <TeamLogo
                      logoUrl={t.logoUrl}
                      abbr={t.abbr}
                      name={t.fullName}
                      primaryColor={t.primaryColor}
                      secondaryColor={t.secondaryColor}
                      size={32}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{t.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {t.abbr} · {t.teamOverall}
                      </div>
                    </div>
                  </button>
                ))}
            </div>
          </div>

          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  2025–26 NBA Player Ratings Database
                </h2>
                <p className="text-xs text-slate-400">
                  Flagship launch overalls verified from NBA 2K26 (2025-09-05 snapshot); non-top-40 ratings & sub-attributes transparently labeled as calibrated estimates.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={playerSearch}
                  onChange={(e) => {
                    setPlayerSearch(e.target.value);
                    setPlayerPage(0);
                  }}
                  placeholder="Search player, team, or pos..."
                  className="w-full pl-9 pr-3 py-2 rounded-md bg-[#0D1017] border border-white/10 text-xs text-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-right">
                    <th className="py-2 pr-2 text-left">Player</th>
                    <th className="py-2 px-2 text-left">Team</th>
                    <th className="py-2 px-2 text-left">Pos</th>
                    <th className="py-2 px-2">HT</th>
                    <th className="py-2 px-2 text-amber-400">OVR</th>
                    <th className="py-2 px-2">PPG</th>
                    <th className="py-2 px-2">RPG</th>
                    <th className="py-2 px-2">APG</th>
                    <th className="py-2 pl-2 text-left">Rating Provenance</th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums divide-y divide-white/5 text-slate-200">
                  {pagedPlayers.map((p) => {
                    const team = state.nbaTeams[p.teamId];
                    const avg = computePlayerAverages(p.seasonStats);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => onSelectPlayer(p.id)}
                        className="hover:bg-white/[0.03] cursor-pointer"
                      >
                        <td className="py-2 pr-2 text-left font-sans font-semibold text-white">
                          {p.firstName} {p.lastName} {p.isUser ? '(You)' : ''}
                        </td>
                        <td className="py-2 px-2 text-left text-slate-300">{team?.abbr ?? 'FA'}</td>
                        <td className="py-2 px-2 text-left text-slate-400">{p.position}</td>
                        <td className="py-2 px-2 text-right text-slate-400">{formatHeight(p.heightInches)}</td>
                        <td className="py-2 px-2 text-right font-bold text-amber-400">{p.overall}</td>
                        <td className="py-2 px-2 text-right">{p.seasonStats.gamesPlayed ? avg.ppg : '—'}</td>
                        <td className="py-2 px-2 text-right">{p.seasonStats.gamesPlayed ? avg.rpg : '—'}</td>
                        <td className="py-2 px-2 text-right">{p.seasonStats.gamesPlayed ? avg.apg : '—'}</td>
                        <td className="py-2 pl-2 text-left font-sans text-[11px] text-slate-400">
                          {p.isUser
                            ? 'MyPlayer (Dynamic)'
                            : p.nba2kMeta?.isVerified
                            ? `NBA 2K26 Verified (${p.nba2kMeta.snapshotDate})`
                            : 'NBA 2K26 Calibrated Estimate'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  disabled={playerPage === 0}
                  onClick={() => setPlayerPage((p) => Math.max(0, p - 1))}
                  className="px-3 py-1.5 rounded bg-[#0D1017] border border-white/10 text-xs text-slate-300 disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-xs font-mono text-slate-400">
                  Page {playerPage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={playerPage >= totalPages - 1}
                  onClick={() => setPlayerPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="px-3 py-1.5 rounded bg-[#0D1017] border border-white/10 text-xs text-slate-300 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: NBA CUP */}
      {subTab === 'cup' && (
        <div className="space-y-5">
          {state.nbaCup?.championId && (
            <div className="bg-amber-500/10 border border-amber-500/40 rounded-lg p-5 flex items-center gap-4">
              <Trophy className="w-8 h-8 text-amber-400 shrink-0" />
              <div>
                <div className="text-xs text-amber-400 font-semibold uppercase">
                  {state.nbaCup.seasonLabel} NBA Cup Champion
                </div>
                <div className="font-display text-2xl font-bold text-white">
                  {state.nbaTeams[state.nbaCup.championId]?.fullName}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(cupGroups).map(([groupName, teams]) => (
              <div key={groupName} className="bg-[#11151E] border border-white/10 rounded-lg p-4">
                <h3 className="font-display text-lg font-bold text-amber-400 mb-2">{groupName}</h3>
                <div className="space-y-1.5 text-xs">
                  {teams.map((t) => (
                    <div key={t.id} className="flex items-center justify-between py-1 border-b border-white/5 last:border-0">
                      <span className="text-white font-medium">{t.fullName}</span>
                      <span className="font-mono text-slate-300">
                        {t.cupWins}-{t.cupLosses} ({t.cupPointDiff >= 0 ? `+${t.cupPointDiff}` : t.cupPointDiff})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {state.nbaCup && state.nbaCup.knockoutMatchups.length > 0 && (
            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
              <h3 className="font-display text-xl font-bold text-white mb-3">NBA Cup Knockout Bracket</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {state.nbaCup.knockoutMatchups.map((m) => {
                  const tA = m.teamAId ? state.nbaTeams[m.teamAId] : null;
                  const tB = m.teamBId ? state.nbaTeams[m.teamBId] : null;
                  return (
                    <div key={m.id} className="bg-[#0D1017] border border-white/10 rounded-md p-3 text-xs space-y-1">
                      <div className="text-[10px] text-amber-400 uppercase font-semibold">{m.roundName}</div>
                      <div className="flex justify-between text-white">
                        <span>{tA?.abbr ?? 'TBD'}</span>
                        <span className="font-mono font-bold">{m.scoreA ?? '—'}</span>
                      </div>
                      <div className="flex justify-between text-white">
                        <span>{tB?.abbr ?? 'TBD'}</span>
                        <span className="font-mono font-bold">{m.scoreB ?? '—'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ALL-STAR WEEKEND */}
      {subTab === 'allstar' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-5">
          {!state.allStarWeekend ? (
            <div className="text-center py-10 space-y-2">
              <Star className="w-8 h-8 text-amber-400 mx-auto" />
              <h2 className="font-display text-2xl font-bold text-white">All-Star Weekend Upcoming</h2>
              <p className="text-xs text-slate-400">
                Simulate past mid-February (Day 115) in the NBA season to unlock All-Star Voting, the All-Star Game, 3-Point Contest, and Slam Dunk Contest.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-[#0D1017] border border-amber-500/40 rounded-md p-4">
                  <div className="text-xs text-amber-400 font-semibold">All-Star Game Final</div>
                  <div className="font-mono text-2xl font-extrabold text-white mt-1">
                    East {state.allStarWeekend.gameScore?.east} – West {state.allStarWeekend.gameScore?.west}
                  </div>
                  <div className="text-xs text-slate-300 mt-1">
                    MVP:{' '}
                    {state.allStarWeekend.allStarMvpId && state.players[state.allStarWeekend.allStarMvpId]
                      ? `${state.players[state.allStarWeekend.allStarMvpId].firstName} ${state.players[state.allStarWeekend.allStarMvpId].lastName}`
                      : '—'}
                  </div>
                </div>
                <div className="bg-[#0D1017] border border-white/10 rounded-md p-4">
                  <div className="text-xs text-slate-400 font-semibold">3-Point Contest Champion</div>
                  <div className="font-display text-xl font-bold text-white mt-1">
                    {state.allStarWeekend.threePointWinnerId && state.players[state.allStarWeekend.threePointWinnerId]
                      ? `${state.players[state.allStarWeekend.threePointWinnerId].firstName} ${state.players[state.allStarWeekend.threePointWinnerId].lastName}`
                      : '—'}
                  </div>
                  <div className="text-xs font-mono text-amber-400 mt-0.5">
                    Final Round Score: {state.allStarWeekend.threePointScore ?? 28}
                  </div>
                </div>
                <div className="bg-[#0D1017] border border-white/10 rounded-md p-4">
                  <div className="text-xs text-slate-400 font-semibold">Slam Dunk Contest Champion</div>
                  <div className="font-display text-xl font-bold text-white mt-1">
                    {state.allStarWeekend.dunkWinnerId && state.players[state.allStarWeekend.dunkWinnerId]
                      ? `${state.players[state.allStarWeekend.dunkWinnerId].firstName} ${state.players[state.allStarWeekend.dunkWinnerId].lastName}`
                      : '—'}
                  </div>
                  <div className="text-xs font-mono text-amber-400 mt-0.5">
                    Score: {state.allStarWeekend.dunkScore ?? 99} / 100
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(
                  [
                    ['Eastern Conference All-Stars', state.allStarWeekend.eastStarters, state.allStarWeekend.eastReserves],
                    ['Western Conference All-Stars', state.allStarWeekend.westStarters, state.allStarWeekend.westReserves],
                  ] as const
                ).map(([label, starters, reserves]) => (
                  <div key={label} className="bg-[#0D1017] border border-white/10 rounded-md p-4 space-y-2">
                    <h3 className="font-display text-lg font-bold text-white">{label}</h3>
                    <div className="text-[11px] uppercase tracking-wider text-amber-400">Starters</div>
                    {starters.map((pid) => {
                      const p = state.players[pid];
                      if (!p) return null;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => onSelectPlayer(pid)}
                          className="w-full text-left flex justify-between text-xs text-white hover:text-amber-400 py-0.5"
                        >
                          <span>
                            {p.firstName} {p.lastName} ({p.position})
                          </span>
                          <span className="font-mono text-slate-400">
                            {state.nbaTeams[p.teamId]?.abbr} · {p.overall}
                          </span>
                        </button>
                      );
                    })}
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 pt-2">Reserves</div>
                    {reserves.map((pid) => {
                      const p = state.players[pid];
                      if (!p) return null;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => onSelectPlayer(pid)}
                          className="w-full text-left flex justify-between text-xs text-slate-300 hover:text-amber-400 py-0.5"
                        >
                          <span>
                            {p.firstName} {p.lastName} ({p.position})
                          </span>
                          <span className="font-mono text-slate-500">
                            {state.nbaTeams[p.teamId]?.abbr} · {p.overall}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 5: PLAY-IN & BEST-OF-7 PLAYOFFS */}
      {subTab === 'playoffs' && (
        <div className="space-y-5">
          {!state.nbaPlayoffs ? (
            <div className="bg-[#11151E] border border-white/10 rounded-lg p-10 text-center space-y-2">
              <Trophy className="w-8 h-8 text-amber-400 mx-auto" />
              <h2 className="font-display text-2xl font-bold text-white">NBA Play-In & Playoffs Pending</h2>
              <p className="text-xs text-slate-400">
                Complete the 82-game NBA regular season to seed the Play-In Tournament and 16-team Best-of-7 NBA Playoffs.
              </p>
            </div>
          ) : (
            <>
              <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-amber-400 font-semibold uppercase">
                    {state.nbaPlayoffs.seasonLabel} NBA Postseason
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                    {state.nbaPlayoffs.championId
                      ? `NBA Champions: ${state.nbaTeams[state.nbaPlayoffs.championId]?.fullName}`
                      : 'Best-of-7 Playoff Bracket'}
                  </h2>
                </div>
                {!state.nbaPlayoffs.completed && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onAdvanceNBAPlayoffs(false)}
                      className="px-4 py-2 rounded-md bg-white/15 hover:bg-white/20 text-xs font-semibold text-white"
                    >
                      Sim Next Round
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdvanceNBAPlayoffs(true)}
                      className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                    >
                      Sim Full Playoffs
                    </button>
                  </div>
                )}
              </div>

              {/* Play-In Results */}
              <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
                <h3 className="font-display text-lg font-bold text-white mb-3">NBA Play-In Tournament</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {state.nbaPlayoffs.playInMatchups.map((m) => {
                    const tA = m.teamAId ? state.nbaTeams[m.teamAId] : null;
                    const tB = m.teamBId ? state.nbaTeams[m.teamBId] : null;
                    return (
                      <div key={m.id} className="bg-[#0D1017] border border-white/10 rounded-md p-3 text-xs space-y-1">
                        <div className="flex justify-between text-[10px] text-amber-400">
                          <span>{m.label}</span>
                          {m.boxScoreId && state.boxScores[m.boxScoreId] && (
                            <button
                              type="button"
                              onClick={() => m.boxScoreId && onSelectBoxScore(m.boxScoreId)}
                              className="hover:underline"
                            >
                              Box
                            </button>
                          )}
                        </div>
                        <div className="flex justify-between text-white">
                          <span>{tA?.fullName ?? 'TBD'}</span>
                          <span className="font-mono font-bold">{m.scoreA ?? '—'}</span>
                        </div>
                        <div className="flex justify-between text-white">
                          <span>{tB?.fullName ?? 'TBD'}</span>
                          <span className="font-mono font-bold">{m.scoreB ?? '—'}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Series Rounds */}
              {[4, 3, 2, 1].map((roundNum) => {
                const roundSeries = state.nbaPlayoffs!.series.filter((s) => s.round === roundNum);
                if (roundSeries.length === 0) return null;
                const roundLabel =
                  roundNum === 4
                    ? 'NBA Finals'
                    : roundNum === 3
                    ? 'Conference Finals'
                    : roundNum === 2
                    ? 'Conference Semifinals'
                    : 'First Round';
                return (
                  <div key={roundNum} className="bg-[#11151E] border border-white/10 rounded-lg p-5">
                    <h3 className="font-display text-lg font-bold text-white mb-3">{roundLabel}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                      {roundSeries.map((s) => {
                        const h = state.nbaTeams[s.highTeamId];
                        const l = state.nbaTeams[s.lowTeamId];
                        return (
                          <div key={s.id} className="bg-[#0D1017] border border-white/10 rounded-md p-3 space-y-2 text-xs">
                            <div className="text-[10px] uppercase text-slate-400">{s.conference}</div>
                            <div className="flex justify-between items-center text-white">
                              <span>
                                #{s.highSeed} {h?.name}
                              </span>
                              <span className="font-mono font-bold text-amber-400">{s.highWins}</span>
                            </div>
                            <div className="flex justify-between items-center text-white">
                              <span>
                                #{s.lowSeed} {l?.name}
                              </span>
                              <span className="font-mono font-bold text-amber-400">{s.lowWins}</span>
                            </div>
                            {s.games.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-1 border-t border-white/5">
                                {s.games.map((g) => (
                                  <button
                                    key={g.gameNumber}
                                    type="button"
                                    onClick={() => state.boxScores[g.boxScoreId] && onSelectBoxScore(g.boxScoreId)}
                                    className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-amber-500/20 text-[10px] font-mono text-slate-300"
                                  >
                                    G{g.gameNumber}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}

      {/* TAB 6: CONTRACTS, TRADES & FREE AGENCY */}
      {subTab === 'contracts' && (
        <div className="space-y-5">
          {/* Free Agency Offers if active */}
          {state.stage === 'NBA_FREE_AGENCY' && state.freeAgentOffers.length > 0 && (
            <div className="bg-[#11151E] border border-amber-500/40 rounded-lg p-6 space-y-4">
              <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
                <DollarSign className="w-4 h-4" />
                <span>NBA Free Agency Offers — Choose Your Next Franchise</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {state.freeAgentOffers.map((o) => {
                  const team = state.nbaTeams[o.teamId];
                  return (
                    <div
                      key={o.id}
                      className="bg-[#0D1017] border border-white/10 rounded-md p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-3">
                          {team && (
                            <TeamLogo
                              logoUrl={team.logoUrl}
                              abbr={team.abbr}
                              name={team.fullName}
                              primaryColor={team.primaryColor}
                              secondaryColor={team.secondaryColor}
                              size={40}
                            />
                          )}
                          <div>
                            <div className="font-display text-lg font-bold text-white">{o.teamName}</div>
                            <div className="text-xs font-mono text-emerald-400">
                              {o.years} yr · ${(o.annualSalaryM * o.years).toFixed(1)}M (${o.annualSalaryM}M/yr)
                            </div>
                          </div>
                        </div>
                        <p className="text-xs text-slate-300 mt-3">{o.pitch}</p>
                        <div className="text-[11px] text-slate-400 mt-2">
                          Role: {o.projectedRole} · {o.option}
                        </div>
                        {(o.capMechanism || o.teamStrategy || o.offerTag) && (
                          <div className="text-[10px] font-mono text-amber-300/90 mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5">
                            {o.offerTag && <span>{o.offerTag}</span>}
                            {o.teamStrategy && <span>· {o.teamStrategy}</span>}
                            {o.capMechanism && <span>· {o.capMechanism}</span>}
                            {o.structure && <span>· {o.structure}</span>}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSignFreeAgentOffer(o.id)}
                        className="w-full py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                      >
                        Sign With {team?.name ?? o.teamName}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* MyPlayer Contract & Trade Request */}
          {user && user.league === 'NBA' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
                <h3 className="font-display text-xl font-bold text-white">Your Active NBA Contract</h3>
                {user.contract ? (
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="bg-[#0D1017] p-3 rounded border border-white/10">
                      <div className="text-slate-400">Annual Salary</div>
                      <div className="font-mono text-xl font-bold text-emerald-400 mt-0.5">
                        ${user.contract.annualSalaryM}M / yr
                      </div>
                    </div>
                    <div className="bg-[#0D1017] p-3 rounded border border-white/10">
                      <div className="text-slate-400">Years Remaining</div>
                      <div className="font-mono text-xl font-bold text-white mt-0.5">
                        {user.contract.yearsRemaining} / {user.contract.totalYears} yrs
                      </div>
                    </div>
                    <div className="bg-[#0D1017] p-3 rounded border border-white/10">
                      <div className="text-slate-400">Contract Type</div>
                      <div className="font-semibold text-white mt-0.5">{user.contract.type}</div>
                    </div>
                    <div className="bg-[#0D1017] p-3 rounded border border-white/10">
                      <div className="text-slate-400">Option</div>
                      <div className="font-semibold text-white mt-0.5">{user.contract.option}</div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">Currently unsigned (Free Agent).</p>
                )}
              </div>

              <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
                <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase">
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>Request NBA Trade</span>
                </div>
                <p className="text-xs text-slate-300">
                  Ask your front office for a trade to a preferred destination or let the league market assemble the best package.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={tradeDestId}
                    onChange={(e) => setTradeDestId(e.target.value)}
                    aria-label="Preferred trade destination"
                    className="flex-1 px-3 py-2 rounded-md bg-[#0D1017] border border-white/10 text-xs text-white"
                  >
                    <option value="">Any Interested Contender (Best Offer)</option>
                    {allTeams
                      .filter((t) => t.id !== user.teamId)
                      .sort((a, b) => a.fullName.localeCompare(b.fullName))
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.fullName} ({t.record.wins}-{t.record.losses})
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => onRequestTrade(tradeDestId || undefined)}
                    className="whitespace-nowrap px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                  >
                    Execute Trade Request
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* League Trade Log */}
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <h3 className="font-display text-xl font-bold text-white">League Trade Wire ({state.trades.length})</h3>
            {state.trades.length === 0 ? (
              <p className="text-xs text-slate-400">
                No NBA trades completed yet. AI trade deadline activity occurs around Day 102 of each season.
              </p>
            ) : (
              <div className="space-y-2">
                {state.trades.map((tr) => (
                  <div
                    key={tr.id}
                    className={`p-3 rounded-md border text-xs ${
                      tr.involvedUser
                        ? 'bg-amber-500/10 border-amber-500/40 text-amber-100'
                        : 'bg-[#0D1017] border-white/10 text-slate-300'
                    }`}
                  >
                    <div className="text-[11px] text-slate-400 mb-0.5">
                      {tr.date} · {tr.seasonLabel}
                    </div>
                    <div>{tr.summary}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
