import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Binoculars,
  Briefcase,
  Building2,
  ClipboardList,
  FastForward,
  Globe,
  Home,
  LayoutDashboard,
  Play,
  Save,
  Search,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { FranchiseState } from '../../types/franchise';
import { getUnifiedTeamMeta, playerFullName } from '../../engine/franchise/franchiseHelpers';
import {
  advanceToNextFranchiseSeason,
  simFranchiseDays,
  simFranchiseFullPostseason,
  simFranchisePostseasonRound,
  simRemainingRegularSeason,
} from '../../engine/franchise/franchiseSeasonEngine';
import { FrontOfficeOverviewTab } from './FrontOfficeOverviewTab';
import { FranchiseRosterTab } from './FranchiseRosterTab';
import { FranchiseCoachingTab } from './FranchiseCoachingTab';
import { FranchiseTransactionsTab } from './FranchiseTransactionsTab';
import { FranchiseDraftAndFATab } from './FranchiseDraftAndFATab';
import { FranchiseCollegeIntlTab } from './FranchiseCollegeIntlTab';
import { FranchiseBusinessAndSandboxTab } from './FranchiseBusinessAndSandboxTab';
import { FranchiseGameDayModal } from './FranchiseGameDayModal';
import { FrontOfficeIntelligenceView } from '../../components/leagueOps/FrontOfficeIntelligenceView';

interface FranchiseShellPageProps {
  state: FranchiseState;
  onUpdateState: (next: FranchiseState) => void;
  onSaveNow: (next?: FranchiseState) => Promise<void>;
  onReturnToMenu: () => void;
}

type FranchiseTabId =
  | 'overview'
  | 'roster'
  | 'coaching'
  | 'transactions'
  | 'draft_fa'
  | 'league_ops'
  | 'college_intl'
  | 'business'
  | 'standings';

export const FranchiseShellPage: React.FC<FranchiseShellPageProps> = ({
  state,
  onUpdateState,
  onSaveNow,
  onReturnToMenu,
}) => {
  const [activeTab, setActiveTab] = useState<FranchiseTabId>(
    state.expansionDraft?.active || state.fantasyDraft?.active ? 'business' : 'overview',
  );
  const [coachGameId, setCoachGameId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const team = getUnifiedTeamMeta(state, state.controlledTeamId);
  const unreadInbox = state.inbox.filter((m) => !m.read).length;

  const nextUserGame = useMemo(
    () =>
      state.schedule
        .filter((g) => !g.played && (g.homeTeamId === state.controlledTeamId || g.awayTeamId === state.controlledTeamId))
        .sort((a, b) => a.day - b.day)[0],
    [state.schedule, state.controlledTeamId],
  );

  const standingsRows = useMemo(() => {
    if (state.activeLeague === 'NBA') {
      return Object.values(state.nbaTeams)
        .sort((a, b) => b.record.wins - a.record.wins || b.record.netRating - a.record.netRating)
        .map((t) => ({ id: t.id, name: t.fullName, abbr: t.abbr, group: t.conference, w: t.record.wins, l: t.record.losses, net: t.record.netRating }));
    }
    if (state.activeLeague === 'NCAA') {
      return Object.values(state.collegeTeams)
        .sort((a, b) => b.record.wins - a.record.wins || b.prestige - a.prestige)
        .slice(0, 50)
        .map((t) => ({ id: t.id, name: t.commonName, abbr: t.abbr, group: t.conferenceId.toUpperCase(), w: t.record.wins, l: t.record.losses, net: t.record.netRating }));
    }
    return Object.values(state.intlClubs)
      .sort((a, b) => b.record.wins - a.record.wins || b.prestige - a.prestige)
      .map((c) => ({ id: c.id, name: c.canonicalName, abbr: c.abbr, group: c.countryName, w: c.record.wins, l: c.record.losses, net: c.record.netRating }));
  }, [state]);

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return Object.values(state.players)
      .filter((p) => p.league === state.activeLeague && playerFullName(p).toLowerCase().includes(q))
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 12);
  }, [state.players, state.activeLeague, searchTerm]);

  const handleSave = async () => {
    await onSaveNow(state);
    setSaveToast('Saved');
    setTimeout(() => setSaveToast(null), 2000);
  };

  const navItems: { id: FranchiseTabId; label: string; icon: React.ReactNode; show?: boolean }[] = [
    { id: 'overview', label: 'Front Office Hub', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'roster', label: 'Roster & Depth Chart', icon: <Users className="w-4 h-4" /> },
    { id: 'coaching', label: 'Coaching, Tactics & Staff', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'transactions', label: 'Trades, Cap & Contracts', icon: <ArrowLeftRight className="w-4 h-4" />, show: state.activeLeague !== 'NCAA' },
    { id: 'draft_fa', label: 'Scouting, Draft & FA', icon: <Binoculars className="w-4 h-4" />, show: state.activeLeague !== 'NCAA' },
    { id: 'league_ops', label: 'League Office & AI', icon: <Briefcase className="w-4 h-4" />, show: state.activeLeague === 'NBA' },
    {
      id: 'college_intl',
      label: state.activeLeague === 'NCAA' ? 'Recruiting, Portal & NIL' : 'Intl Transfers & Academy',
      icon: <Globe className="w-4 h-4" />,
      show: state.activeLeague === 'NCAA' || state.activeLeague === 'INTL',
    },
    { id: 'standings', label: 'Standings & Playoffs', icon: <Trophy className="w-4 h-4" /> },
    { id: 'business', label: 'Finances & Sandbox', icon: <Building2 className="w-4 h-4" /> },
  ];

  const isOffseason =
    state.stage === 'OFFSEASON_LOTTERY' ||
    state.stage === 'OFFSEASON_DRAFT' ||
    state.stage === 'OFFSEASON_FREE_AGENCY' ||
    state.stage === 'OFFSEASON_RECRUITING';

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100 flex">
      {/* Left Front Office Sidebar */}
      <aside className="w-60 shrink-0 bg-[#0D1119] border-r border-slate-800/90 hidden md:flex flex-col sticky top-0 h-screen">
        {/* Team Brand Banner */}
        <div
          className="p-4 border-b border-slate-800/90"
          style={{ background: `linear-gradient(135deg, ${team?.primaryColor ?? '#F59E0B'}38, #0D1119 75%)` }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center font-mono font-black text-xs text-white border border-white/20 shrink-0"
              style={{ backgroundColor: team?.primaryColor ?? '#1E293B' }}
            >
              {team?.abbr ?? 'ORG'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">{team?.shortName ?? state.controlledTeamId}</p>
              <p className="text-[11px] font-mono text-slate-300">
                {team?.record.wins ?? 0}–{team?.record.losses ?? 0} · {state.seasonLabel}
              </p>
            </div>
          </div>
          <p className="text-[10px] font-mono uppercase tracking-wider text-amber-400 mt-2 truncate">
            {state.role.replace(/_/g, ' ')} · {state.activeLeague}
          </p>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
          {navItems
            .filter((item) => item.show !== false)
            .map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  data-testid={`nav-${item.id}`}
                  className={`w-full px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-between transition ${
                    active
                      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/40'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.id === 'overview' && unreadInbox > 0 && (
                    <span className="font-mono text-[10px] text-amber-400 font-bold">{unreadInbox}</span>
                  )}
                </button>
              );
            })}
        </nav>

        {/* Bottom Actions */}
        <div className="p-3 border-t border-slate-800 space-y-1.5">
          <button
            onClick={() => setSearchOpen(true)}
            className="w-full px-3 py-2 rounded-lg bg-[#11151E] hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 flex items-center gap-2"
          >
            <Search className="w-3.5 h-3.5 text-slate-400" /> Global League Search
          </button>
          <button
            onClick={onReturnToMenu}
            className="w-full px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs text-slate-400 hover:text-white flex items-center gap-2"
          >
            <Home className="w-3.5 h-3.5" /> Main Menu
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Operations Command Bar */}
        <header className="sticky top-0 z-20 bg-[#0D1119]/95 backdrop-blur border-b border-slate-800/90 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono uppercase tracking-wider px-2.5 py-1 rounded bg-slate-800 text-amber-400 font-bold">
              {state.stage.replace(/_/g, ' ')}
            </span>
            <span className="text-xs font-mono text-slate-300">
              {state.seasonLabel} · Day {state.currentDay} ({state.currentDate})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(state.stage === 'TRAINING_CAMP' || state.stage === 'REGULAR_SEASON') && (
              <>
                {nextUserGame && (
                  <button
                    onClick={() => setCoachGameId(nextUserGame.id)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Coach Next
                  </button>
                )}
                <button
                  onClick={() => onUpdateState(simFranchiseDays(state, 1))}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs"
                >
                  +1 Day
                </button>
                <button
                  onClick={() => onUpdateState(simFranchiseDays(state, 7))}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs"
                >
                  +1 Week
                </button>
                <button
                  onClick={() => onUpdateState(simRemainingRegularSeason(state))}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs flex items-center gap-1"
                >
                  <FastForward className="w-3.5 h-3.5" /> Sim to Playoffs
                </button>
              </>
            )}

            {state.stage === 'PLAYOFFS' && (
              <>
                <button
                  onClick={() => onUpdateState(simFranchisePostseasonRound(state))}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                >
                  Sim Playoff Round
                </button>
                <button
                  onClick={() => onUpdateState(simFranchiseFullPostseason(state))}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs"
                >
                  Sim Full Playoffs
                </button>
              </>
            )}

            {isOffseason && (
              <button
                onClick={() => {
                  onUpdateState(advanceToNextFranchiseSeason(state));
                  setActiveTab('overview');
                }}
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
              >
                Advance to {state.seasonYear + 1}–{String((state.seasonYear + 2) % 100).padStart(2, '0')} Season →
              </button>
            )}

            <button
              onClick={handleSave}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5 text-amber-400" /> {saveToast ?? 'Save'}
            </button>
          </div>
        </header>

        {/* Mobile Tab Strip */}
        <div className="md:hidden flex gap-1.5 overflow-x-auto px-4 py-2 bg-[#0D1119] border-b border-slate-800">
          {navItems.filter((i) => i.show !== false).map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                activeTab === item.id ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Active Tab Viewport */}
        <main className="flex-1 p-5 max-w-[1440px] w-full mx-auto">
          {activeTab === 'overview' && (
            <FrontOfficeOverviewTab
              state={state}
              onUpdateState={onUpdateState}
              onCoachGame={(gid) => setCoachGameId(gid)}
              onSimDays={(d) => onUpdateState(simFranchiseDays(state, d))}
              onNavigateTab={(t) => setActiveTab(t as FranchiseTabId)}
            />
          )}
          {activeTab === 'roster' && <FranchiseRosterTab state={state} onUpdateState={onUpdateState} />}
          {activeTab === 'coaching' && <FranchiseCoachingTab state={state} onUpdateState={onUpdateState} />}
          {activeTab === 'transactions' && <FranchiseTransactionsTab state={state} onUpdateState={onUpdateState} />}
          {activeTab === 'draft_fa' && <FranchiseDraftAndFATab state={state} onUpdateState={onUpdateState} />}
          {activeTab === 'league_ops' && <FrontOfficeIntelligenceView state={state} onUpdateState={onUpdateState} />}
          {activeTab === 'college_intl' && <FranchiseCollegeIntlTab state={state} onUpdateState={onUpdateState} />}
          {activeTab === 'business' && <FranchiseBusinessAndSandboxTab state={state} onUpdateState={onUpdateState} />}
          {activeTab === 'standings' && (
            <div className="space-y-5">
              {/* Playoff / Tournament Bracket Summary */}
              {(state.nbaPlayoffs || state.marchMadness || state.intlPlayoffs) && (
                <div className="bg-[#11151E] border border-amber-500/40 rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">
                    {state.seasonLabel} Postseason Bracket
                  </h2>
                  {state.nbaPlayoffs && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {state.nbaPlayoffs.series.map((s) => (
                        <div key={s.id} className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800 text-xs">
                          <p className="text-[10px] font-mono text-slate-400 uppercase">{s.conference} · R{s.round}</p>
                          <p className="font-semibold text-white mt-1">
                            ({s.highSeed}) {state.nbaTeams[s.highTeamId]?.abbr} <strong className="text-amber-400">{s.highWins}</strong> –{' '}
                            <strong className="text-amber-400">{s.lowWins}</strong> {state.nbaTeams[s.lowTeamId]?.abbr} ({s.lowSeed})
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  {state.marchMadness && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto">
                      {state.marchMadness.matchups.slice(-16).map((m) => (
                        <div key={m.id} className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-xs">
                          <p className="text-[10px] font-mono text-amber-400">{m.roundName}</p>
                          <p className="text-white">
                            {m.teamAId ? state.collegeTeams[m.teamAId]?.commonName : 'TBD'} ({m.scoreA ?? '-'}) vs{' '}
                            {m.teamBId ? state.collegeTeams[m.teamBId]?.commonName : 'TBD'} ({m.scoreB ?? '-'})
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  {state.intlPlayoffs && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {state.intlPlayoffs.continentalMatchups.map((m) => (
                        <div key={m.id} className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-xs">
                          <p className="text-[10px] font-mono text-amber-400">{m.roundName}</p>
                          <p className="text-white">
                            {m.teamAId ? state.intlClubs[m.teamAId]?.shortName : 'TBD'} ({m.scoreA ?? '-'}) vs{' '}
                            {m.teamBId ? state.intlClubs[m.teamBId]?.shortName : 'TBD'} ({m.scoreB ?? '-'})
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="bg-[#11151E] border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">{state.activeLeague} League Standings</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 bg-[#0C1018]">
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Organization</th>
                        <th className="py-2.5 px-2">Group</th>
                        <th className="py-2.5 px-2 text-right">W</th>
                        <th className="py-2.5 px-2 text-right">L</th>
                        <th className="py-2.5 px-2 text-right">Win%</th>
                        <th className="py-2.5 px-3 text-right">Net Rtg</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {standingsRows.map((row, idx) => {
                        const gp = row.w + row.l;
                        const pct = gp > 0 ? (row.w / gp).toFixed(3) : '.000';
                        const isMine = row.id === state.controlledTeamId;
                        return (
                          <tr key={row.id} className={isMine ? 'bg-amber-500/12' : 'hover:bg-slate-800/35'}>
                            <td className="py-2 px-3 font-mono text-slate-400">{idx + 1}</td>
                            <td className="py-2 px-3 font-semibold text-white">
                              {row.name} {isMine && <span className="ml-1 font-mono text-[10px] text-amber-400">(YOU)</span>}
                            </td>
                            <td className="py-2 px-2 text-slate-400">{row.group}</td>
                            <td className="py-2 px-2 text-right font-mono font-bold text-white">{row.w}</td>
                            <td className="py-2 px-2 text-right font-mono text-slate-400">{row.l}</td>
                            <td className="py-2 px-2 text-right font-mono text-slate-300">{pct}</td>
                            <td className={`py-2 px-3 text-right font-mono ${row.net >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {row.net >= 0 ? '+' : ''}{row.net.toFixed(1)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Live Game Coaching Modal */}
      {coachGameId && (
        <FranchiseGameDayModal
          state={state}
          gameId={coachGameId}
          onClose={() => setCoachGameId(null)}
          onComplete={(next) => {
            onUpdateState(next);
            void onSaveNow(next);
          }}
        />
      )}

      {/* Global League Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-start justify-center pt-20 p-4">
          <div className="bg-[#11151E] border border-slate-700 rounded-xl max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="p-3 border-b border-slate-800 flex items-center gap-2">
              <Search className="w-4 h-4 text-amber-400" />
              <input
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={`Search any ${state.activeLeague} player...`}
                className="flex-1 bg-transparent text-sm text-white focus:outline-none"
              />
              <button onClick={() => setSearchOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/60">
              {searchResults.map((p) => (
                <div key={p.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-white">{playerFullName(p)}</p>
                    <p className="text-[11px] text-slate-400">
                      {p.position} · {getUnifiedTeamMeta(state, p.teamId)?.name ?? p.teamId} · Age {p.age}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-amber-400">OVR {p.overall} / POT {p.potential}</span>
                </div>
              ))}
              {searchTerm.trim() && searchResults.length === 0 && (
                <p className="p-4 text-xs text-slate-400">No players found matching "{searchTerm}".</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
