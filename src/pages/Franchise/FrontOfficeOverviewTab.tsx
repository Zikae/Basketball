import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Mail,
  Pin,
  Play,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { FranchiseState } from '../../types/franchise';
import { getUnifiedTeamMeta } from '../../engine/franchise/franchiseHelpers';
import { analyzeRosterNeeds } from '../../engine/franchise/franchiseTacticsAndRoster';
import { computeTeamCapSnapshot, getTeamRosterPlayers } from '../../engine/franchise/franchiseTransactionsEngine';
import { computeFinancialSummary, handleInboxAction, toggleDashboardWidgetAction } from '../../engine/franchise/franchiseBusinessSandboxEngine';
import { getCollegeScholarshipSummary } from '../../engine/franchise/franchiseCollegeIntlEngine';

interface FrontOfficeOverviewTabProps {
  state: FranchiseState;
  onUpdateState: (next: FranchiseState) => void;
  onCoachGame: (gameId: string) => void;
  onSimDays: (days: number) => void;
  onNavigateTab: (tab: string) => void;
}

export const FrontOfficeOverviewTab: React.FC<FrontOfficeOverviewTabProps> = ({
  state,
  onUpdateState,
  onCoachGame,
  onSimDays,
  onNavigateTab,
}) => {
  const [inboxNotice, setInboxNotice] = useState<string | null>(null);
  const team = getUnifiedTeamMeta(state, state.controlledTeamId);
  const roster = getTeamRosterPlayers(state, state.controlledTeamId);
  const needs = analyzeRosterNeeds(roster);
  const finSummary = computeFinancialSummary(state, state.controlledTeamId);
  const capSnap = state.activeLeague === 'NBA' ? computeTeamCapSnapshot(state, state.controlledTeamId) : null;
  const collegeSnap = state.activeLeague === 'NCAA' ? getCollegeScholarshipSummary(state, state.controlledTeamId) : null;

  const upcomingGames = state.schedule
    .filter((g) => !g.played && (g.homeTeamId === state.controlledTeamId || g.awayTeamId === state.controlledTeamId))
    .sort((a, b) => a.day - b.day)
    .slice(0, 5);

  const nextGame = upcomingGames[0];
  const nextOppId = nextGame
    ? nextGame.homeTeamId === state.controlledTeamId
      ? nextGame.awayTeamId
      : nextGame.homeTeamId
    : null;
  const nextOpp = nextOppId ? getUnifiedTeamMeta(state, nextOppId) : null;

  const injuredPlayers = roster.filter((p) => Boolean(p.injury));

  const onInboxAct = (msgId: string, actId: string) => {
    const res = handleInboxAction(state, msgId, actId);
    onUpdateState(res.state);
    setInboxNotice(res.notice);
  };

  const cultureEntries: [string, number][] = [
    ['Accountability', state.culture.accountability],
    ['Player Dev', state.culture.playerDevelopment],
    ['Defense First', state.culture.defenseFirst],
    ['Team First', state.culture.teamFirst],
    ['Locker Trust', state.culture.lockerRoomTrust],
    ['Stability', state.culture.stability],
    ['Youth Trust', state.culture.youthConfidence],
    ['Vet Leadership', state.culture.veteranLeadership],
  ];

  return (
    <div className="space-y-5">
      {inboxNotice && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between">
          <span>{inboxNotice}</span>
          <button onClick={() => setInboxNotice(null)} className="text-emerald-200 hover:text-white font-semibold">Dismiss</button>
        </div>
      )}

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Season Record</p>
          <p className="text-2xl font-mono font-bold text-white tabular-nums mt-1">
            {team?.record.wins ?? 0}–{team?.record.losses ?? 0}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
            Net {team && team.record.netRating >= 0 ? '+' : ''}{team?.record.netRating.toFixed(1) ?? '0.0'} · L10 {team?.record.last10.filter((x) => x === 'W').length ?? 0}-{team?.record.last10.filter((x) => x === 'L').length ?? 0}
          </p>
        </div>

        <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">
            {state.activeLeague === 'NBA' ? 'Cap / Apron Status' : state.activeLeague === 'NCAA' ? 'Scholarships / NIL' : 'Transfer Budget'}
          </p>
          <p className="text-2xl font-mono font-bold text-amber-400 tabular-nums mt-1">
            {capSnap
              ? `$${capSnap.totalCapHitM.toFixed(1)}M`
              : collegeSnap
              ? `${collegeSnap.openScholarships} Open`
              : `$${(state.finances[state.controlledTeamId]?.transferBudgetM ?? 0).toFixed(1)}M`}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {capSnap
              ? `${capSnap.apronStatusLabel} (Est. CBA)`
              : collegeSnap
              ? `Sim NIL: $${collegeSnap.nilCollectiveBudgetM.toFixed(2)}M`
              : `Payroll: $${(state.finances[state.controlledTeamId]?.payrollM ?? 0).toFixed(1)}M`}
          </p>
        </div>

        <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Owner Patience</p>
          <p className={`text-2xl font-mono font-bold tabular-nums mt-1 ${state.ownerPatience >= 65 ? 'text-emerald-400' : state.ownerPatience >= 45 ? 'text-amber-400' : 'text-rose-400'}`}>
            {state.ownerPatience}/100
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5 truncate">{state.philosophy}</p>
        </div>

        <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Fan Excitement</p>
          <p className="text-2xl font-mono font-bold text-sky-400 tabular-nums mt-1">{state.fanSentiment.excitement}/100</p>
          <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
            Att: {finSummary.capacityPct}% ({finSummary.avgAttendance.toLocaleString()})
          </p>
        </div>

        <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4">
          <p className="text-[11px] uppercase tracking-wider text-slate-400">Roster Balance</p>
          <p className="text-2xl font-mono font-bold text-white tabular-nums mt-1">{needs.overallBalanceScore}/100</p>
          <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
            {roster.length} Players · {injuredPlayers.length} Injured
          </p>
        </div>
      </div>

      {/* Main 12-Col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 cols: Next Fixture + Actionable Manager Inbox */}
        <div className="lg:col-span-7 space-y-5">
          {/* Next Game Operations Card */}
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Next Scheduled Fixture</h2>
              </div>
              <span className="text-xs font-mono text-slate-400">Day {state.currentDay} · {state.currentDate}</span>
            </div>

            {nextGame && nextOpp ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0B0F17] border border-slate-800 rounded-lg p-4">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
                    {nextGame.date} · {nextGame.homeTeamId === state.controlledTeamId ? 'HOME' : 'AWAY'} · {nextGame.competitionType}
                  </p>
                  <p className="text-lg font-bold text-white mt-0.5">
                    {nextGame.homeTeamId === state.controlledTeamId ? 'vs' : '@'} {nextOpp.name}
                  </p>
                  <p className="text-xs text-slate-400 font-mono">
                    Opponent Record: {nextOpp.record.wins}-{nextOpp.record.losses} · Team OVR {nextOpp.teamOverall} · Coach {nextOpp.headCoach}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onCoachGame(nextGame.id)}
                    data-testid="coach-next-game-btn"
                    className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Coach Live Game
                  </button>
                  <button
                    onClick={() => onSimDays(1)}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition"
                  >
                    Sim Day
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-4 text-xs text-slate-300">
                Regular season schedule complete — use the top simulation controls to advance through {state.stage.replace(/_/g, ' ')}.
              </div>
            )}

            {upcomingGames.length > 1 && (
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {upcomingGames.slice(1).map((g) => {
                  const oppId = g.homeTeamId === state.controlledTeamId ? g.awayTeamId : g.homeTeamId;
                  const opp = getUnifiedTeamMeta(state, oppId);
                  return (
                    <div key={g.id} className="px-2.5 py-2 rounded bg-[#0C1018] border border-slate-800/70 text-[11px]">
                      <span className="font-mono text-slate-500">{g.date.slice(5)}</span>
                      <p className="font-semibold text-slate-200 truncate">
                        {g.homeTeamId === state.controlledTeamId ? 'vs ' : '@ '}{opp?.abbr ?? oppId}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Actionable Manager Inbox */}
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Front Office Inbox</h2>
                <span className="font-mono text-xs text-amber-400">
                  ({state.inbox.filter((m) => !m.read).length} unread)
                </span>
              </div>
              <button
                onClick={() => onUpdateState(toggleDashboardWidgetAction(state, 'inbox', 'pin'))}
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                title="Pin widget"
              >
                <Pin className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {state.inbox.slice(0, 12).map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3.5 rounded-lg border ${
                    msg.read ? 'bg-[#0B0F17] border-slate-800/70' : 'bg-[#131A27] border-amber-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-mono uppercase text-amber-400">{msg.senderRole} · {msg.sender}</span>
                    <span className="text-[11px] font-mono text-slate-500">{msg.date}</span>
                  </div>
                  <p className="text-sm font-semibold text-white">{msg.subject}</p>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">{msg.body}</p>
                  {msg.resolvedChoiceLabel ? (
                    <p className="mt-2 text-[11px] text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Resolved: {msg.resolvedChoiceLabel}
                    </p>
                  ) : msg.actions && msg.actions.length > 0 ? (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {msg.actions.map((act) => (
                        <button
                          key={act.id}
                          onClick={() => onInboxAct(msg.id, act.id)}
                          className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-xs font-semibold text-slate-200 transition"
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 5 cols: Owner Objectives, Roster Needs, Culture, Timeline */}
        <div className="lg:col-span-5 space-y-5">
          {/* Owner Objectives */}
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" /> Ownership Objectives
              </h2>
              <button onClick={() => onNavigateTab('business')} className="text-xs text-amber-400 hover:underline">
                Finances & Board →
              </button>
            </div>
            <div className="space-y-2.5">
              {state.ownerObjectives.map((obj) => (
                <div key={obj.id} className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800/80 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-white">{obj.title}</p>
                    <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                      Progress: {obj.currentValue} / {obj.targetValue} · Priority: {obj.importance}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-mono font-bold ${
                      obj.status === 'Completed'
                        ? 'text-emerald-400'
                        : obj.status === 'At Risk'
                        ? 'text-rose-400'
                        : 'text-amber-400'
                    }`}
                  >
                    {obj.status.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Roster Needs Diagnostic */}
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400" /> Front Office Roster Audit
              </h2>
              <button onClick={() => onNavigateTab('roster')} className="text-xs text-amber-400 hover:underline">
                Manage Roster →
              </button>
            </div>
            {needs.needs.length === 0 ? (
              <p className="text-xs text-emerald-400">Balanced rotation across spacing, playmaking, and rim protection.</p>
            ) : (
              <div className="space-y-2">
                {needs.needs.slice(0, 4).map((n, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800/80 flex items-start gap-2.5">
                    <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${n.severity === 'High' ? 'text-rose-400' : 'text-amber-400'}`} />
                    <div>
                      <p className="text-xs font-semibold text-white">{n.title}</p>
                      <p className="text-[11px] text-slate-400">{n.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Culture Matrix */}
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-3">Organizational Culture</h2>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {cultureEntries.map(([label, val]) => (
                <div key={label}>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-400">{label}</span>
                    <span className="font-mono font-bold text-slate-200">{val}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500"
                      style={{ width: `${Math.min(100, val)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Organizational Timeline */}
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-3">Franchise Timeline</h2>
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {state.timeline.slice(0, 8).map((ev) => (
                <div key={ev.id} className="border-l-2 border-amber-500/50 pl-3 py-0.5">
                  <p className="text-[10px] font-mono text-slate-500">{ev.date} · {ev.category}</p>
                  <p className="text-xs font-semibold text-slate-200">{ev.title}</p>
                  <p className="text-[11px] text-slate-400">{ev.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
