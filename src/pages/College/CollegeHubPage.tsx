import React, { useMemo, useState } from 'react';
import { Award, Search, Trophy } from 'lucide-react';
import { TeamLogo } from '../../components/common/TeamLogo';
import { CareerState, CollegeTeam, TournamentMatchup } from '../../types/basketball';

interface CollegeHubPageProps {
  state: CareerState;
  onRunConfTourneys: () => void;
  onAdvanceMarchMadness: (full: boolean) => void;
  onSelectTeam: (teamId: string, league: 'NCAA' | 'NBA') => void;
  onSelectBoxScore: (boxScoreId: string) => void;
}

type CollegeSubTab = 'standings' | 'conftourney' | 'marchmadness';

export const CollegeHubPage: React.FC<CollegeHubPageProps> = ({
  state,
  onRunConfTourneys,
  onAdvanceMarchMadness,
  onSelectTeam,
  onSelectBoxScore,
}) => {
  const defaultTab: CollegeSubTab =
    state.stage === 'COLLEGE_MARCH_MADNESS'
      ? 'marchmadness'
      : state.stage === 'COLLEGE_CONF_TOURNAMENT'
      ? 'conftourney'
      : 'standings';

  const [subTab, setSubTab] = useState<CollegeSubTab>(defaultTab);
  const [selectedConfId, setSelectedConfId] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);

  const user = state.players[state.myPlayer.playerId];
  const userSchool = user && user.league === 'NCAA' ? state.collegeTeams[user.teamId] : null;
  const [tourneyConfId, setTourneyConfId] = useState<string>(
    userSchool?.conferenceId ?? state.collegeConferences[0]?.id ?? 'acc',
  );
  const [mmRegion, setMmRegion] = useState<'Overview' | 'First Four' | 'East' | 'West' | 'South' | 'Midwest' | 'Final Four'>('Overview');

  const confById = useMemo(
    () => Object.fromEntries(state.collegeConferences.map((c) => [c.id, c])),
    [state.collegeConferences],
  );

  const standingsList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.values(state.collegeTeams)
      .filter((t) => {
        if (selectedConfId !== 'ALL' && t.conferenceId !== selectedConfId) return false;
        if (!q) return true;
        return (
          t.commonName.toLowerCase().includes(q) ||
          t.officialName.toLowerCase().includes(q) ||
          t.mascot.toLowerCase().includes(q) ||
          t.state.toLowerCase().includes(q) ||
          t.abbr.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const confPctA = a.record.confWins / Math.max(1, a.record.confWins + a.record.confLosses);
        const confPctB = b.record.confWins / Math.max(1, b.record.confWins + b.record.confLosses);
        const pctA = a.record.wins / Math.max(1, a.record.wins + a.record.losses);
        const pctB = b.record.wins / Math.max(1, b.record.wins + b.record.losses);
        if (selectedConfId !== 'ALL' && Math.abs(confPctB - confPctA) > 0.001) return confPctB - confPctA;
        if (Math.abs(pctB - pctA) > 0.001) return pctB - pctA;
        return b.record.netRating - a.record.netRating || b.teamOverall - a.teamOverall;
      });
  }, [state.collegeTeams, selectedConfId, search]);

  const pageSize = 30;
  const totalPages = Math.max(1, Math.ceil(standingsList.length / pageSize));
  const pagedStandings = standingsList.slice(page * pageSize, (page + 1) * pageSize);

  const renderMatchupCard = (m: TournamentMatchup) => {
    const tA = m.teamAId ? state.collegeTeams[m.teamAId] : null;
    const tB = m.teamBId ? state.collegeTeams[m.teamBId] : null;
    const hasBox = Boolean(m.boxScoreId && state.boxScores[m.boxScoreId]);
    const isUserInvolved = user && (m.teamAId === user.teamId || m.teamBId === user.teamId);

    const row = (team: CollegeTeam | null, seed: number | undefined, score: number | undefined, isWinner: boolean) => (
      <div
        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs ${
          isWinner ? 'text-white font-semibold bg-amber-500/10' : 'text-slate-300'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {seed !== undefined && (
            <span className="font-mono text-[10px] text-slate-500 w-4 text-right shrink-0">#{seed}</span>
          )}
          {team ? (
            <>
              <TeamLogo
                logoUrl={team.logoUrl}
                abbr={team.abbr}
                name={team.commonName}
                primaryColor={team.primaryColor}
                secondaryColor={team.secondaryColor}
                size={18}
              />
              <span className="truncate">{team.commonName}</span>
            </>
          ) : (
            <span className="text-slate-500 italic">TBD</span>
          )}
        </div>
        <span className="font-mono tabular-nums font-bold shrink-0">
          {score !== undefined ? score : '—'}
        </span>
      </div>
    );

    return (
      <div
        key={m.id}
        className={`rounded-md border overflow-hidden bg-[#0D1017] ${
          isUserInvolved ? 'border-amber-500/60' : 'border-white/10'
        }`}
      >
        <div className="px-2.5 py-1 bg-white/[0.03] border-b border-white/5 flex items-center justify-between text-[10px] text-slate-400">
          <span>{m.roundName}</span>
          {hasBox && (
            <button
              type="button"
              onClick={() => m.boxScoreId && onSelectBoxScore(m.boxScoreId)}
              className="text-amber-400 hover:underline font-medium"
            >
              Box Score
            </button>
          )}
        </div>
        <div className="divide-y divide-white/5">
          {row(tA, m.seedA, m.scoreA, Boolean(m.winnerId && m.winnerId === m.teamAId))}
          {row(tB, m.seedB, m.scoreB, Boolean(m.winnerId && m.winnerId === m.teamBId))}
        </div>
      </div>
    );
  };

  const activeConfTourney = state.conferenceTournaments[tourneyConfId];

  return (
    <div className="space-y-6">
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            NCAA Division I Basketball · {state.seasonLabel}
          </div>
          <h1 className="font-display text-3xl font-extrabold text-white tracking-tight mt-0.5">
            College Basketball Hub ({Object.keys(state.collegeTeams).length} Programs · {state.collegeConferences.length} Conferences)
          </h1>
        </div>
        <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-white/10">
          {(
            [
              ['standings', 'Conferences & Standings'],
              ['conftourney', 'Conference Tournaments (31)'],
              ['marchmadness', 'March Madness (68-Team)'],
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

      {/* TAB 1: CONFERENCES & 362 SCHOOLS STANDINGS */}
      {subTab === 'standings' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder={`Search all ${Object.keys(state.collegeTeams).length} D1 schools by name, mascot, state, or abbr...`}
                className="w-full pl-9 pr-3 py-2 rounded-md bg-[#0D1017] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>
            <select
              value={selectedConfId}
              onChange={(e) => {
                setSelectedConfId(e.target.value);
                setPage(0);
              }}
              aria-label="Filter NCAA conference"
              className="px-3 py-2 rounded-md bg-[#0D1017] border border-white/10 text-sm text-white"
            >
              <option value="ALL">All 31 D1 Conferences ({Object.keys(state.collegeTeams).length})</option>
              {state.collegeConferences.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.tier})
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-slate-400 border-b border-white/10 text-right">
                  <th className="py-2 pr-2 text-left">#</th>
                  <th className="py-2 px-2 text-left">School</th>
                  <th className="py-2 px-2 text-left">Conf</th>
                  <th className="py-2 px-2">OVR</th>
                  <th className="py-2 px-2 text-white">W-L</th>
                  <th className="py-2 px-2">Conf W-L</th>
                  <th className="py-2 px-2">Home</th>
                  <th className="py-2 px-2">Away</th>
                  <th className="py-2 px-2">PPG</th>
                  <th className="py-2 px-2">OPPG</th>
                  <th className="py-2 px-2">NET</th>
                  <th className="py-2 pl-2">Strk</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums divide-y divide-white/5 text-slate-200">
                {pagedStandings.map((t, idx) => {
                  const gp = Math.max(1, t.record.wins + t.record.losses);
                  const ppg = (t.record.pointsFor / gp).toFixed(1);
                  const oppg = (t.record.pointsAgainst / gp).toFixed(1);
                  const conf = confById[t.conferenceId];
                  const isUserTeam = user?.teamId === t.id;
                  return (
                    <tr
                      key={t.id}
                      onClick={() => onSelectTeam(t.id, 'NCAA')}
                      className={`cursor-pointer ${
                        isUserTeam ? 'bg-amber-500/10' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <td className="py-2 pr-2 text-left text-slate-500">{page * pageSize + idx + 1}</td>
                      <td className="py-2 px-2 text-left font-sans">
                        <div className="flex items-center gap-2.5">
                          <TeamLogo
                            logoUrl={t.logoUrl}
                            abbr={t.abbr}
                            name={t.commonName}
                            primaryColor={t.primaryColor}
                            secondaryColor={t.secondaryColor}
                            size={24}
                          />
                          <div>
                            <div className="font-semibold text-white">
                              {t.commonName} {t.mascot}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {t.city}, {t.state}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-left font-sans text-slate-300">{conf?.shortName}</td>
                      <td className="py-2 px-2 text-right text-amber-400 font-semibold">{t.teamOverall}</td>
                      <td className="py-2 px-2 text-right font-bold text-white">
                        {t.record.wins}-{t.record.losses}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {t.record.confWins}-{t.record.confLosses}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-400">
                        {t.record.homeWins}-{t.record.homeLosses}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-400">
                        {t.record.awayWins}-{t.record.awayLosses}
                      </td>
                      <td className="py-2 px-2 text-right">{t.record.wins + t.record.losses > 0 ? ppg : '—'}</td>
                      <td className="py-2 px-2 text-right">{t.record.wins + t.record.losses > 0 ? oppg : '—'}</td>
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
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="px-3 py-1.5 rounded bg-[#0D1017] border border-white/10 text-xs text-slate-300 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs font-mono text-slate-400">
                Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, standingsList.length)} of{' '}
                {standingsList.length} schools
              </span>
              <button
                type="button"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="px-3 py-1.5 rounded bg-[#0D1017] border border-white/10 text-xs text-slate-300 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ALL 31 CONFERENCE TOURNAMENTS */}
      {subTab === 'conftourney' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Championship Week — All 31 Conference Tournaments
              </h2>
              <p className="text-xs text-slate-400">
                Every conference champion earns an automatic qualifier (AQ) bid into the 68-team NCAA Tournament.
              </p>
            </div>
            {state.stage === 'COLLEGE_CONF_TOURNAMENT' && (
              <button
                type="button"
                onClick={onRunConfTourneys}
                className="whitespace-nowrap px-4 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
              >
                Simulate All 31 Tournaments & Selection Sunday
              </button>
            )}
          </div>

          {Object.keys(state.conferenceTournaments).length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-400 border border-dashed border-white/10 rounded-md">
              Conference tournament brackets unlock automatically once the NCAA regular season concludes.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={tourneyConfId}
                  onChange={(e) => setTourneyConfId(e.target.value)}
                  aria-label="Select conference tournament"
                  className="px-3 py-2 rounded-md bg-[#0D1017] border border-white/10 text-sm text-white"
                >
                  {state.collegeConferences.map((c) => {
                    const ct = state.conferenceTournaments[c.id];
                    const champ = ct?.championId ? state.collegeTeams[ct.championId]?.commonName : 'In Progress';
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} — {champ}
                      </option>
                    );
                  })}
                </select>
                {activeConfTourney?.championId && (
                  <div className="inline-flex items-center gap-2 text-xs text-amber-300 font-semibold">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    AQ Champion: {state.collegeTeams[activeConfTourney.championId]?.commonName}{' '}
                    {state.collegeTeams[activeConfTourney.championId]?.mascot}
                  </div>
                )}
              </div>

              {activeConfTourney && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {activeConfTourney.matchups.map((m) => renderMatchupCard(m))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: MARCH MADNESS 68-TEAM BRACKET */}
      {subTab === 'marchmadness' && (
        <div className="space-y-5">
          {!state.marchMadness ? (
            <div className="bg-[#11151E] border border-white/10 rounded-lg p-10 text-center space-y-2">
              <Trophy className="w-8 h-8 text-amber-400 mx-auto" />
              <h2 className="font-display text-2xl font-bold text-white">Selection Sunday Pending</h2>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Complete the NCAA regular season and all 31 conference tournaments to reveal the 68-team field, 31 Automatic Qualifiers, 37 At-Large selections, Last Four In, and First Four Out.
              </p>
            </div>
          ) : (
            <>
              <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    {state.marchMadness.seasonLabel} NCAA Division I Tournament · 68 Teams
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                    {state.marchMadness.championId
                      ? `National Champion: ${state.collegeTeams[state.marchMadness.championId]?.commonName} ${state.collegeTeams[state.marchMadness.championId]?.mascot}`
                      : 'March Madness Live Bracket'}
                  </h2>
                  {state.marchMadness.mopPlayerId && state.players[state.marchMadness.mopPlayerId] && (
                    <div className="text-xs text-emerald-400 mt-1 flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5" />
                      Most Outstanding Player: {state.players[state.marchMadness.mopPlayerId].firstName}{' '}
                      {state.players[state.marchMadness.mopPlayerId].lastName}
                    </div>
                  )}
                </div>

                {!state.marchMadness.completed && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onAdvanceMarchMadness(false)}
                      className="px-4 py-2 rounded-md bg-white/15 hover:bg-white/20 text-xs font-semibold text-white"
                    >
                      Sim Next Round
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdvanceMarchMadness(true)}
                      className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                    >
                      Sim Full Tournament
                    </button>
                  </div>
                )}
              </div>

              {/* Region Filter Pills */}
              <div className="flex flex-wrap gap-1.5">
                {(['Overview', 'First Four', 'East', 'West', 'South', 'Midwest', 'Final Four'] as const).map(
                  (r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setMmRegion(r)}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        mmRegion === r
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#11151E] border border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {r}
                    </button>
                  ),
                )}
              </div>

              {mmRegion === 'Overview' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
                    <h3 className="font-display text-lg font-bold text-white">Selection Sunday Bubble Watch</h3>
                    <div>
                      <div className="text-xs font-semibold text-emerald-400 mb-1.5">Last Four In</div>
                      <div className="grid grid-cols-2 gap-2">
                        {state.marchMadness.selection.lastFourIn.map((id) => {
                          const t = state.collegeTeams[id];
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => onSelectTeam(id, 'NCAA')}
                              className="text-left p-2 rounded bg-[#0D1017] border border-white/10 text-xs text-white hover:border-amber-500/40"
                            >
                              {t?.commonName} ({t?.record.wins}-{t?.record.losses})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-rose-400 mb-1.5">First Four Out</div>
                      <div className="grid grid-cols-2 gap-2">
                        {state.marchMadness.selection.firstFourOut.map((id) => {
                          const t = state.collegeTeams[id];
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => onSelectTeam(id, 'NCAA')}
                              className="text-left p-2 rounded bg-[#0D1017] border border-white/10 text-xs text-slate-300 hover:border-white/25"
                            >
                              {t?.commonName} ({t?.record.wins}-{t?.record.losses})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
                    <h3 className="font-display text-lg font-bold text-white">Final Four & National Championship</h3>
                    <div className="space-y-2.5">
                      {state.marchMadness.matchups
                        .filter((m) => m.region === 'Final Four')
                        .map((m) => renderMatchupCard(m))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
                  <h3 className="font-display text-xl font-bold text-white mb-4">{mmRegion} Bracket</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    {state.marchMadness.matchups
                      .filter((m) => m.region === mmRegion)
                      .sort((a, b) => a.round - b.round || a.slot - b.slot)
                      .map((m) => renderMatchupCard(m))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
