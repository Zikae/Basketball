import React, { useMemo, useState } from 'react';
import {
  Activity,
  Briefcase,
  Building2,
  History,
  RefreshCw,
  Shield,
  TrendingUp,
} from 'lucide-react';
import { FranchiseState } from '../../types/franchise';
import { LeagueTransactionCategory } from '../../types/leagueOps';
import {
  calculateTeamSalaryLedger,
  ensureLeagueOperationsState,
  refreshLeagueStrategiesAndJobSecurity,
  runAutonomousAITradeOperations,
} from '../../engine/leagueOps';

interface FrontOfficeIntelligenceViewProps {
  state: FranchiseState;
  onUpdateState: (next: FranchiseState) => void;
}

export const FrontOfficeIntelligenceView: React.FC<FrontOfficeIntelligenceViewProps> = ({
  state,
  onUpdateState,
}) => {
  const [subTab, setSubTab] = useState<'my_org' | 'league_fos' | 'tx_log'>('my_org');
  const [txFilter, setTxFilter] = useState<'ALL' | LeagueTransactionCategory>('ALL');
  const [notice, setNotice] = useState<string | null>(null);

  const ops = useMemo(() => {
    const clone = structuredClone(state);
    return ensureLeagueOperationsState(clone);
  }, [state]);

  const myFO = ops.frontOffices[state.controlledTeamId];
  const myTeam = state.nbaTeams[state.controlledTeamId];

  const allFrontOffices = useMemo(() => {
    return Object.values(state.nbaTeams)
      .map((team) => ({
        team,
        fo: ops.frontOffices[team.id],
        ledger: calculateTeamSalaryLedger(state, team.id),
      }))
      .sort((a, b) => b.team.record.wins - a.team.record.wins || b.ledger.activePayrollM - a.ledger.activePayrollM);
  }, [state, ops]);

  const filteredTransactions = useMemo(() => {
    return ops.transactionLog.filter((t) => txFilter === 'ALL' || t.category === txFilter);
  }, [ops.transactionLog, txFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#11151E] border border-slate-800/90 rounded-xl p-2.5">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'my_org', label: 'GM, Owner & Strategy Profile', icon: <Briefcase className="w-3.5 h-3.5" /> },
            { id: 'league_fos', label: '30-Team Front Office AI Matrix', icon: <Building2 className="w-3.5 h-3.5" /> },
            { id: 'tx_log', label: `Permanent League Ledger (${ops.transactionLog.length})`, icon: <History className="w-3.5 h-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id as typeof subTab)}
              data-testid={`fo-subtab-${tab.id}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                subTab === tab.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              const draft = structuredClone(state);
              const res = refreshLeagueStrategiesAndJobSecurity(draft, true);
              onUpdateState(draft);
              setNotice(`Re-evaluated all 30 front offices (${res.pivots.length} strategic pivot${res.pivots.length === 1 ? '' : 's'} detected).`);
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Strategies
          </button>
          <button
            onClick={() => {
              const draft = structuredClone(state);
              const res = runAutonomousAITradeOperations(draft, 2);
              onUpdateState(draft);
              setNotice(
                res.executedDeals > 0
                  ? `AI Front Offices completed ${res.executedDeals} strategy-aligned trade(s).`
                  : 'AI Front Offices evaluated trade opportunities and held firm (no high-confidence deal cleared threshold).',
              );
            }}
            className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs text-amber-300 font-semibold flex items-center gap-1.5"
          >
            <Activity className="w-3.5 h-3.5" /> Run AI Trade Sweep
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="underline text-[11px]">Dismiss</button>
        </div>
      )}

      {/* 1. CONTROLLED TEAM GM, OWNER & STRATEGY */}
      {subTab === 'my_org' && myFO && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-amber-400">Executive Office</p>
                <h3 className="text-base font-bold text-white mt-0.5">
                  {state.managerLegacy.managerName} · {myTeam?.fullName}
                </h3>
                <p className="text-xs text-slate-400">
                  Strategy: <strong className="text-white">{myFO.strategy}</strong> · GM Style: {myFO.gm.personalityArchetype}
                </p>
              </div>
              <div className="text-right font-mono">
                <p className="text-[10px] uppercase text-slate-400">Job Security</p>
                <p className={`text-xl font-bold ${myFO.gm.jobSecurity >= 65 ? 'text-emerald-400' : myFO.gm.jobSecurity >= 45 ? 'text-amber-300' : 'text-rose-400'}`}>
                  {myFO.gm.jobSecurity}/100
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-300 bg-[#0B0F17] border border-slate-800 rounded-lg p-3">
              {myFO.strategyRationale}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono">
              {[
                { label: 'Reputation', val: myFO.gm.reputation },
                { label: 'Transactions', val: myFO.gm.transactionScore },
                { label: 'Drafting', val: myFO.gm.draftScore },
                { label: 'Financial', val: myFO.gm.financialScore },
              ].map((s) => (
                <div key={s.label} className="bg-[#0B0F17] border border-slate-800 rounded-lg p-2.5 text-center">
                  <p className="text-[10px] uppercase text-slate-400 font-sans">{s.label}</p>
                  <p className="text-base font-bold text-white mt-0.5">{s.val}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-sky-400">Ownership Board</p>
                <h3 className="text-base font-bold text-white mt-0.5">{myFO.owner.name}</h3>
                <p className="text-xs text-slate-400">Owner Satisfaction: <strong className="text-white font-mono">{myFO.gm.ownerSatisfaction}/100</strong></p>
              </div>
              <Shield className="w-5 h-5 text-sky-400" />
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Competitive Expectation', val: myFO.owner.competitiveExpectation, color: 'bg-amber-500' },
                { label: 'Luxury Tax Willingness', val: myFO.owner.luxuryTaxWillingness, color: 'bg-emerald-500' },
                { label: 'Organizational Patience', val: myFO.owner.patience, color: 'bg-sky-500' },
                { label: 'Rebuild Willingness', val: myFO.owner.rebuildWillingness, color: 'bg-indigo-400' },
                { label: 'Star Acquisition Preference', val: myFO.owner.starAcquisitionPreference, color: 'bg-amber-400' },
              ].map((bar) => (
                <div key={bar.label} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-300">{bar.label}</span>
                    <span className="font-mono font-bold text-white">{bar.val}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className={`h-full ${bar.color}`} style={{ width: `${bar.val}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent AI Decision Reasoning Audit */}
          <div className="lg:col-span-2 bg-[#11151E] border border-slate-800/90 rounded-xl p-4 space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-400" /> League AI Front-Office Decision Log ({ops.aiDecisionLog.length})
            </h4>
            {ops.aiDecisionLog.length === 0 ? (
              <p className="text-xs text-slate-400 bg-[#0B0F17] border border-slate-800 rounded-lg p-3">
                No autonomous AI trade or signing evaluations logged yet. Advance the season or run an AI sweep to see confidence-scored executive reasoning.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {ops.aiDecisionLog.slice(0, 20).map((d) => (
                  <div key={d.id} className="flex items-start justify-between gap-3 bg-[#0B0F17] border border-slate-800 rounded-lg px-3 py-2 text-xs">
                    <div>
                      <span className="font-mono font-bold text-amber-400 mr-2">
                        {state.nbaTeams[d.teamId]?.abbr ?? d.teamId} · {d.actionType}
                      </span>
                      <span className="text-slate-300">{d.explanation}</span>
                    </div>
                    <span className="font-mono text-[11px] text-emerald-400 shrink-0">
                      Conf {d.decisionScore}/{d.threshold}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. 30-TEAM LEAGUE FRONT OFFICE MATRIX */}
      {subTab === 'league_fos' && (
        <div className="bg-[#11151E] border border-slate-800/90 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              All 30 NBA Franchises — Strategy, GM Archetype, Ownership Posture & Cap Health
            </h3>
          </div>
          <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0C1018] border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 sticky top-0">
                  <th className="py-2.5 px-3">Team</th>
                  <th className="py-2.5 px-2 text-right">W–L</th>
                  <th className="py-2.5 px-3">Strategy</th>
                  <th className="py-2.5 px-3">GM & Archetype</th>
                  <th className="py-2.5 px-2 text-right">Tax Will</th>
                  <th className="py-2.5 px-2 text-right">Payroll</th>
                  <th className="py-2.5 px-2">Apron</th>
                  <th className="py-2.5 px-3 text-right">Job Sec</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {allFrontOffices.map(({ team, fo, ledger }) => (
                  <tr
                    key={team.id}
                    className={team.id === state.controlledTeamId ? 'bg-amber-500/10' : 'hover:bg-slate-800/30'}
                  >
                    <td className="py-2 px-3 font-semibold text-white">
                      {team.abbr} <span className="text-slate-400 font-normal">· {team.name}</span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-slate-300">
                      {team.record.wins}–{team.record.losses}
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className={`text-[11px] font-semibold ${
                          fo?.strategy === 'Championship Push'
                            ? 'text-amber-400'
                            : fo?.strategy.includes('Rebuild')
                              ? 'text-sky-400'
                              : fo?.strategy === 'Financial Reset'
                                ? 'text-rose-300'
                                : 'text-emerald-300'
                        }`}
                      >
                        {fo?.strategy ?? 'Balanced'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-300">
                      {fo?.gm.name ?? 'GM'} <span className="text-[10px] text-slate-500">({fo?.gm.personalityArchetype})</span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-slate-300">{fo?.owner.luxuryTaxWillingness ?? 50}</td>
                    <td className="py-2 px-2 text-right font-mono text-white tabular-nums">${ledger.activePayrollM.toFixed(1)}M</td>
                    <td className="py-2 px-2 text-[11px] text-slate-300">{ledger.apronStatusLabel}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-emerald-400">{fo?.gm.jobSecurity ?? 75}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. PERMANENT LEAGUE TRANSACTION LEDGER */}
      {subTab === 'tx_log' && (
        <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Permanent League Transaction & Financial Impact Ledger
            </h3>
            <select
              value={txFilter}
              onChange={(e) => setTxFilter(e.target.value as typeof txFilter)}
              className="bg-[#0B0F17] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            >
              <option value="ALL">All Categories ({ops.transactionLog.length})</option>
              {(
                [
                  'Trade',
                  'Free Agent Signing',
                  'Extension',
                  'RFA Offer Sheet',
                  'RFA Matched',
                  'Waiver Placement',
                  'Waiver Claim',
                  'Buyout',
                  'Option Exercised',
                  'Option Declined',
                  'Two-Way Conversion',
                  'Strategy Pivot',
                ] as LeagueTransactionCategory[]
              ).map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {filteredTransactions.length === 0 ? (
            <p className="text-xs text-slate-400 bg-[#0B0F17] border border-slate-800 rounded-lg p-4">
              No league transactions recorded under this filter yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {filteredTransactions.slice(0, 80).map((tx) => (
                <div key={tx.id} className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-amber-400 font-bold">
                      {tx.category} · {tx.seasonLabel} · {tx.date}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{tx.rosterBeforeAfterSummary}</span>
                  </div>
                  <p className="text-white font-medium">{tx.description}</p>
                  <p className="text-[11px] font-mono text-emerald-400/90">{tx.financialImpactSummary}</p>
                  {tx.aiReasoning && <p className="text-[11px] text-slate-400 italic">AI Rationale: {tx.aiReasoning}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
