import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  DollarSign,
  FileText,
  Layers,
  Scale,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { FranchiseState, PlayerOrgRole } from '../../types/franchise';
import { ContractStructureType } from '../../types/leagueOps';
import { playerFullName } from '../../engine/franchise/franchiseHelpers';
import {
  calculateTeamSalaryLedger,
  computeLeagueFinancialAnalytics,
  convertTwoWayContractAction,
  ensureLeagueOperationsState,
  evaluatePlayerMarketValue,
  getSuggestedRoleForPlayer,
  getTeamRoster,
  negotiateContractBuyoutAction,
  releaseAndWaivePlayerAction,
  renounceCapHoldAction,
  resolveContractOptionAction,
  submitStructuredNegotiationOfferAction,
} from '../../engine/leagueOps';

interface SalaryCapAndContractsViewProps {
  state: FranchiseState;
  onUpdateState: (next: FranchiseState) => void;
}

export const SalaryCapAndContractsView: React.FC<SalaryCapAndContractsViewProps> = ({
  state,
  onUpdateState,
}) => {
  const [section, setSection] = useState<'ledger' | 'contracts' | 'league'>('ledger');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const ledger = useMemo(
    () => calculateTeamSalaryLedger(state, state.controlledTeamId),
    [state],
  );
  const ops = useMemo(() => ensureLeagueOperationsState(structuredClone(state)), [state]);
  const cfg = ops.financialConfig;

  const roster = useMemo(
    () =>
      getTeamRoster(state, state.controlledTeamId).sort(
        (a, b) => (b.contract?.annualSalaryM ?? 0) - (a.contract?.annualSalaryM ?? 0),
      ),
    [state],
  );

  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(roster[0]?.id ?? '');
  const selectedPlayer = state.players[selectedPlayerId] ?? roster[0];

  const selectedValuation = useMemo(
    () => (selectedPlayer ? evaluatePlayerMarketValue(state, selectedPlayer) : null),
    [state, selectedPlayer],
  );

  // Extension negotiation controls
  const [extSalary, setExtSalary] = useState<number>(selectedValuation?.expectedAnnualSalaryM ?? 14);
  const [extYears, setExtYears] = useState<number>(selectedValuation?.preferredYears ?? 3);
  const [extStructure, setExtStructure] = useState<ContractStructureType>('Ascending');
  const [extGuaranteedPct, setExtGuaranteedPct] = useState<number>(100);
  const [extOption, setExtOption] = useState<'None' | 'Player Option' | 'Team Option'>('None');
  const [extRole, setExtRole] = useState<PlayerOrgRole>('Starter');
  const [buyoutPct, setBuyoutPct] = useState<number>(20);

  const leagueAnalytics = useMemo(
    () => (section === 'league' ? computeLeagueFinancialAnalytics(state) : null),
    [state, section],
  );

  const handleSelectPlayer = (pid: string) => {
    setSelectedPlayerId(pid);
    const p = state.players[pid];
    if (p) {
      const val = evaluatePlayerMarketValue(state, p);
      setExtSalary(val.expectedAnnualSalaryM);
      setExtYears(val.preferredYears);
      setExtRole(getSuggestedRoleForPlayer(p));
    }
  };

  const runMutation = (fn: (draft: FranchiseState) => { ok: boolean; message: string }) => {
    const draft = structuredClone(state);
    const res = fn(draft);
    onUpdateState(draft);
    setNotice({ ok: res.ok, text: res.message });
  };

  const activeSession = selectedPlayer
    ? ops.negotiationSessions[`Extension_${state.controlledTeamId}_${selectedPlayer.id}`]
    : undefined;

  const playerHistory = selectedPlayer
    ? ops.playerContractHistory[selectedPlayer.id] ?? []
    : [];

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0C1018] border border-slate-800/90 rounded-xl p-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'ledger', label: 'Salary Cap Ledger & 4-Yr Projections', icon: <DollarSign className="w-3.5 h-3.5" /> },
            { id: 'contracts', label: `Contract Profiles & Negotiations (${roster.length})`, icon: <FileText className="w-3.5 h-3.5" /> },
            { id: 'league', label: 'League Financial Analytics (30 Teams)', icon: <BarChart3 className="w-3.5 h-3.5" /> },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setSection(item.id as typeof section)}
              data-testid={`cap-subtab-${item.id}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                section === item.id
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-300 hover:bg-slate-800/80 border border-transparent'
              }`}
            >
              {item.icon} {item.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-mono text-slate-400 px-2">
          {cfg.configName} · Cap ${cfg.salaryCapM.toFixed(1)}M · Tax ${cfg.luxuryTaxM.toFixed(1)}M
        </span>
      </div>

      {notice && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
            notice.ok
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/40 text-amber-200'
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            {notice.text}
          </span>
          <button onClick={() => setNotice(null)} className="underline ml-3 text-[11px]">Dismiss</button>
        </div>
      )}

      {/* SECTION 1: TEAM SALARY CAP LEDGER & 4-YEAR PROJECTIONS */}
      {section === 'ledger' && (
        <div className="space-y-4">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            {[
              { label: 'Active Payroll', value: `$${ledger.activePayrollM.toFixed(1)}M`, sub: `Gtd $${ledger.guaranteedSalaryM.toFixed(1)}M · Non-Gtd $${ledger.nonGuaranteedSalaryM.toFixed(1)}M`, tone: 'text-white' },
              { label: 'Cap Space', value: `$${ledger.availableCapSpaceM.toFixed(1)}M`, sub: `Obligations $${ledger.totalCapObligationsM.toFixed(1)}M`, tone: ledger.availableCapSpaceM > 0 ? 'text-emerald-400' : 'text-slate-300' },
              { label: 'Apron Status', value: ledger.apronStatusLabel, sub: `Tax Space ${ledger.luxuryTaxSpaceM >= 0 ? '+' : ''}$${ledger.luxuryTaxSpaceM.toFixed(1)}M`, tone: ledger.isSecondApron ? 'text-rose-400' : ledger.isFirstApron ? 'text-amber-400' : ledger.isTaxpayer ? 'text-amber-300' : 'text-emerald-400' },
              { label: 'Est. Luxury Tax', value: `$${ledger.estimatedTaxBillM.toFixed(1)}M`, sub: `1st $${cfg.firstApronM.toFixed(1)}M · 2nd $${cfg.secondApronM.toFixed(1)}M`, tone: ledger.estimatedTaxBillM > 0 ? 'text-rose-400' : 'text-slate-300' },
              { label: 'Dead Cap / Holds', value: `$${(ledger.deadCapM + ledger.capHoldsM).toFixed(1)}M`, sub: `Dead $${ledger.deadCapM.toFixed(1)}M · Holds $${ledger.capHoldsM.toFixed(1)}M`, tone: ledger.deadCapM > 0 ? 'text-rose-300' : 'text-slate-300' },
              { label: 'Flexibility Score', value: `${ledger.flexibilityScore}/100`, sub: `Roster ${ledger.activeRosterCount}/${cfg.maxRosterSize} · 2-Way ${ledger.twoWayCount}/${cfg.maxTwoWaySlots}`, tone: ledger.flexibilityScore >= 65 ? 'text-emerald-400' : ledger.flexibilityScore >= 40 ? 'text-amber-300' : 'text-rose-400' },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-[#11151E] border border-slate-800/90 rounded-xl p-3.5">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">{kpi.label}</p>
                <p className={`text-lg font-mono font-bold tabular-nums mt-1 ${kpi.tone}`}>{kpi.value}</p>
                <p className="text-[10px] font-mono text-slate-400 mt-1 truncate">{kpi.sub}</p>
              </div>
            ))}
          </div>

          {/* Active Apron / Floor Restrictions */}
          {ledger.activeRestrictions.length > 0 && (
            <div className="bg-rose-500/5 border border-rose-500/30 rounded-xl p-3.5 space-y-1.5">
              <p className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" /> Active Cap & Apron Restrictions
              </p>
              <ul className="text-xs text-slate-300 space-y-1 list-disc list-inside">
                {ledger.activeRestrictions.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {/* 4-Year Salary Projection Table */}
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-amber-400" /> 4-Year Salary Cap Projection (Annual Growth +{(cfg.annualCapGrowthRate * 100).toFixed(1)}%)
              </h3>
              <span className="text-[11px] font-mono text-slate-400">Expiring This Year: ${ledger.expiringTotalM.toFixed(1)}M</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0C1018] border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 px-4">Season</th>
                    <th className="py-2.5 px-3 text-right">Proj. Cap</th>
                    <th className="py-2.5 px-3 text-right">Guaranteed</th>
                    <th className="py-2.5 px-3 text-right">Non-Gtd</th>
                    <th className="py-2.5 px-3 text-right">Player Opt</th>
                    <th className="py-2.5 px-3 text-right">Team Opt</th>
                    <th className="py-2.5 px-3 text-right">Dead Cap</th>
                    <th className="py-2.5 px-3 text-right">Committed</th>
                    <th className="py-2.5 px-4 text-right">Proj. Space</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {ledger.projections.map((yr) => (
                    <tr key={yr.seasonYear} className="hover:bg-slate-800/30">
                      <td className="py-2.5 px-4 font-sans font-semibold text-white">
                        {yr.seasonLabel} <span className="text-[10px] text-slate-400 font-mono">({yr.activeContractsCount} deals)</span>
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-300">${yr.projectedCapM.toFixed(1)}M</td>
                      <td className="py-2.5 px-3 text-right text-white">${yr.guaranteedM.toFixed(1)}M</td>
                      <td className="py-2.5 px-3 text-right text-slate-400">${yr.nonGuaranteedM.toFixed(1)}M</td>
                      <td className="py-2.5 px-3 text-right text-sky-300">${yr.playerOptionM.toFixed(1)}M</td>
                      <td className="py-2.5 px-3 text-right text-amber-300">${yr.teamOptionM.toFixed(1)}M</td>
                      <td className="py-2.5 px-3 text-right text-rose-300">${yr.deadCapM.toFixed(1)}M</td>
                      <td className="py-2.5 px-3 text-right font-bold text-white">${yr.totalCommittedM.toFixed(1)}M</td>
                      <td className={`py-2.5 px-4 text-right font-bold ${yr.projectedCapSpaceM > 15 ? 'text-emerald-400' : yr.projectedCapSpaceM > 0 ? 'text-emerald-300' : 'text-slate-500'}`}>
                        ${yr.projectedCapSpaceM.toFixed(1)}M
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Exceptions + Cap Holds & Dead Cap 2-Column Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Available Exceptions */}
            <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-400" /> Signing Exceptions & Mechanisms
              </h3>
              <div className="space-y-2">
                {ledger.exceptions.map((exc) => (
                  <div key={exc.id} className="flex items-center justify-between bg-[#0B0F17] border border-slate-800 rounded-lg px-3 py-2 text-xs">
                    <div>
                      <p className={`font-semibold ${exc.available ? 'text-white' : 'text-slate-500'}`}>{exc.name}</p>
                      {exc.blockedReason && <p className="text-[10px] text-slate-500">{exc.blockedReason}</p>}
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <p className={`font-bold ${exc.available ? 'text-emerald-400' : 'text-slate-600'}`}>
                        ${exc.remainingAmountM.toFixed(1)}M
                      </p>
                      <p className="text-[10px] text-slate-500">{exc.available ? 'Available' : 'Unavailable'}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Cap Holds & Dead Cap Breakdown */}
            <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-400" /> Cap Holds & Dead Cap Schedule
              </h3>
              {ledger.capHolds.length === 0 && ledger.deadCapEntries.length === 0 ? (
                <p className="text-xs text-slate-400 bg-[#0B0F17] border border-slate-800 rounded-lg p-3">
                  Clean cap sheet — no active dead cap hits or free-agent cap holds on the books.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {ledger.capHolds.map((h) => (
                    <div key={h.id} className="flex items-center justify-between bg-[#0B0F17] border border-slate-800 rounded-lg px-3 py-2 text-xs">
                      <div>
                        <p className="font-semibold text-white">{h.playerName}</p>
                        <p className="text-[10px] text-slate-400">{h.holdType}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-amber-300">${h.amountM.toFixed(1)}M</span>
                        {h.renounceable && (
                          <button
                            onClick={() => runMutation((d) => renounceCapHoldAction(d, d.controlledTeamId, h.playerId))}
                            className="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-[10px] font-semibold"
                          >
                            Renounce
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {ledger.deadCapEntries.map((d) => (
                    <div key={d.id} className="flex items-center justify-between bg-[#0B0F17] border border-rose-900/40 rounded-lg px-3 py-2 text-xs">
                      <div>
                        <p className="font-semibold text-rose-200">{d.playerName}</p>
                        <p className="text-[10px] text-slate-400">
                          {d.reason} · Schedule:{' '}
                          {Object.entries(d.remainingBySeason)
                            .map(([yr, amt]) => `${yr}: $${amt.toFixed(1)}M`)
                            .join(', ')}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-rose-400">
                        ${(d.remainingBySeason[state.seasonYear] ?? 0).toFixed(1)}M
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: PLAYER CONTRACT PROFILES, COMPARABLES & NEGOTIATION DESK */}
      {section === 'contracts' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Roster Contract Table */}
          <div className="xl:col-span-7 bg-[#11151E] border border-slate-800/90 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">Active Roster Contracts</h3>
              <span className="text-[11px] font-mono text-slate-400">Click any player to inspect & negotiate</span>
            </div>
            <div className="overflow-x-auto max-h-[580px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0C1018] border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 sticky top-0">
                    <th className="py-2 px-3">Player</th>
                    <th className="py-2 px-2">Type / Rights</th>
                    <th className="py-2 px-2 text-right">Salary</th>
                    <th className="py-2 px-2 text-right">Yrs</th>
                    <th className="py-2 px-2 text-right">Market</th>
                    <th className="py-2 px-3 text-right">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {roster.map((p) => {
                    const val = evaluatePlayerMarketValue(state, p);
                    const active = selectedPlayer?.id === p.id;
                    return (
                      <tr
                        key={p.id}
                        onClick={() => handleSelectPlayer(p.id)}
                        className={`cursor-pointer transition ${
                          active ? 'bg-amber-500/15' : 'hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-2 px-3">
                          <p className="font-semibold text-white">{playerFullName(p)}</p>
                          <p className="text-[10px] text-slate-400">
                            {p.position} · {p.overall} OVR · Age {p.age}
                            {p.contract?.option && p.contract.option !== 'None' ? ` · ${p.contract.option}` : ''}
                            {p.contract?.noTradeClause ? ' · NTC' : ''}
                          </p>
                        </td>
                        <td className="py-2 px-2 text-[11px] text-slate-300">
                          <p>{p.contract?.type ?? 'Standard'}</p>
                          <p className="text-[10px] text-slate-500">{p.contract?.birdRights ?? 'None'}</p>
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold text-white tabular-nums">
                          ${(p.contract?.annualSalaryM ?? 0).toFixed(1)}M
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-slate-300">
                          {p.contract?.yearsRemaining ?? 0}y
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-sky-300 tabular-nums">
                          ${val.expectedAnnualSalaryM.toFixed(1)}M
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold">
                          <span
                            className={
                              val.efficiencyGrade.startsWith('A')
                                ? 'text-emerald-400'
                                : val.efficiencyGrade.startsWith('B')
                                  ? 'text-sky-400'
                                  : val.efficiencyGrade.startsWith('C')
                                    ? 'text-amber-300'
                                    : 'text-rose-400'
                            }
                          >
                            {val.efficiencyGrade}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Selected Player Deep Contract Profile & Negotiation Desk */}
          <div className="xl:col-span-5 space-y-4">
            {selectedPlayer && selectedValuation && (
              <>
                <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-white">{playerFullName(selectedPlayer)}</h3>
                      <p className="text-xs text-slate-400">
                        {selectedPlayer.position} · {selectedPlayer.overall} OVR / {selectedPlayer.potential} POT · Age {selectedPlayer.age} · {selectedValuation.tierLabel}
                      </p>
                    </div>
                    <div className="text-right font-mono">
                      <p className="text-sm font-bold text-emerald-400">{selectedValuation.efficiencyGrade}</p>
                      <p className="text-[10px] text-slate-400">{selectedValuation.efficiencyTag}</p>
                    </div>
                  </div>

                  {/* Annual Schedule */}
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">
                      Annual Contract Schedule ({selectedPlayer.contract?.structure ?? 'Flat'} · {selectedPlayer.contract?.birdRights ?? 'None'}
                      {selectedPlayer.contract?.tradeKickerPct ? ` · ${selectedPlayer.contract.tradeKickerPct}% Trade Kicker` : ''}
                      {selectedPlayer.contract?.noTradeClause ? ' · No-Trade Clause' : ''})
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(selectedPlayer.contract?.annualSalariesM ?? []).map((yr) => (
                        <div key={yr.seasonYear} className="bg-[#0B0F17] border border-slate-800 rounded-lg p-2 text-center font-mono">
                          <p className="text-[10px] text-slate-400">{yr.seasonYear}</p>
                          <p className="text-xs font-bold text-white">${yr.salaryM.toFixed(1)}M</p>
                          <p className="text-[9px] text-slate-500">
                            {yr.option !== 'None' ? yr.option : yr.nonGuaranteedM > 0 ? `${Math.round((yr.guaranteedM / yr.salaryM) * 100)}% Gtd` : '100% Gtd'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Option / Two-Way Quick Actions */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {selectedPlayer.contract?.option && selectedPlayer.contract.option !== 'None' && (
                      <>
                        <button
                          onClick={() => runMutation((d) => resolveContractOptionAction(d, selectedPlayer.id, 'Exercise'))}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold"
                        >
                          Exercise {selectedPlayer.contract.option}
                        </button>
                        <button
                          onClick={() => runMutation((d) => resolveContractOptionAction(d, selectedPlayer.id, 'Decline'))}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-[11px] font-semibold"
                        >
                          Decline {selectedPlayer.contract.option}
                        </button>
                      </>
                    )}
                    {selectedPlayer.contract?.type === 'Two-Way' && (
                      <button
                        onClick={() => runMutation((d) => convertTwoWayContractAction(d, d.controlledTeamId, selectedPlayer.id, 2))}
                        className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-[11px] font-semibold"
                      >
                        Convert Two-Way to Standard Deal
                      </button>
                    )}
                  </div>

                  {/* Market Valuation & Preference Weights */}
                  <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3 space-y-2 text-xs">
                    <div className="flex justify-between font-mono">
                      <span className="text-slate-400">Fair Market Value</span>
                      <span className="text-sky-300 font-bold">
                        ${selectedValuation.expectedAnnualSalaryM.toFixed(1)}M/yr × {selectedValuation.preferredYears} yrs
                      </span>
                    </div>
                    <div className="flex justify-between font-mono">
                      <span className="text-slate-400">Surplus Value</span>
                      <span className={selectedValuation.surplusValueM >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                        {selectedValuation.surplusValueM >= 0 ? '+' : ''}${selectedValuation.surplusValueM.toFixed(1)}M/yr
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800/80">
                      Priorities: Money {selectedValuation.preferenceWeights.money}% · Winning {selectedValuation.preferenceWeights.winning}% · Role {selectedValuation.preferenceWeights.role}% · Loyalty {selectedValuation.preferenceWeights.loyalty}% · Dev {selectedValuation.preferenceWeights.development}%
                    </div>
                  </div>

                  {/* Real League Comparables */}
                  {selectedValuation.comparables.length > 0 && (
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Comparable Active League Contracts</p>
                      <div className="space-y-1">
                        {selectedValuation.comparables.slice(0, 4).map((c) => (
                          <div key={c.playerId} className="flex items-center justify-between text-[11px] bg-[#0B0F17] border border-slate-800/70 rounded px-2.5 py-1.5">
                            <span className="text-slate-200 truncate">
                              {c.playerName} <span className="text-slate-500">({c.teamAbbr} · {c.position} · {c.overall} OVR · Age {c.age})</span>
                            </span>
                            <span className="font-mono text-amber-300 shrink-0 ml-2">
                              ${c.annualSalaryM.toFixed(1)}M × {c.totalYears}y
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Multi-Round Extension Negotiation Desk */}
                <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                      Extension Negotiation Desk
                    </h4>
                    <span className="text-[10px] font-mono text-slate-400">
                      {activeSession ? `Round ${activeSession.round}/${activeSession.maxRounds} · ${activeSession.status}` : 'Ready'}
                    </span>
                  </div>

                  {activeSession && (
                    <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-2.5 text-xs space-y-1.5">
                      <p className="text-slate-200">{activeSession.lastResponseText}</p>
                      {activeSession.counterTerms && (
                        <button
                          onClick={() => {
                            setExtSalary(activeSession.counterTerms!.annualSalaryM);
                            setExtYears(activeSession.counterTerms!.years);
                            setExtGuaranteedPct(activeSession.counterTerms!.guaranteedPct);
                            setExtOption(activeSession.counterTerms!.option);
                          }}
                          className="text-[11px] text-amber-400 hover:underline font-semibold"
                        >
                          Load Player Counteroffer Terms (${activeSession.counterTerms.annualSalaryM.toFixed(1)}M × {activeSession.counterTerms.years}y)
                        </button>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="text-[10px] uppercase text-slate-400">Year 1 Salary ($M)</span>
                      <input
                        type="number"
                        step="0.5"
                        min="1.2"
                        max="70"
                        value={extSalary}
                        onChange={(e) => setExtSalary(Number(e.target.value))}
                        className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] uppercase text-slate-400">Extension Years</span>
                      <select
                        value={extYears}
                        onChange={(e) => setExtYears(Number(e.target.value))}
                        className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                      >
                        {[1, 2, 3, 4, 5].map((y) => (
                          <option key={y} value={y}>{y} Year{y > 1 ? 's' : ''}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] uppercase text-slate-400">Structure</span>
                      <select
                        value={extStructure}
                        onChange={(e) => setExtStructure(e.target.value as ContractStructureType)}
                        className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                      >
                        <option value="Ascending">Ascending (+5.5%/yr)</option>
                        <option value="Flat">Flat</option>
                        <option value="Descending">Descending (-5%/yr)</option>
                        <option value="Frontloaded">Frontloaded</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] uppercase text-slate-400">Option / Guarantee</span>
                      <select
                        value={extOption}
                        onChange={(e) => setExtOption(e.target.value as typeof extOption)}
                        className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                      >
                        <option value="None">No Option ({extGuaranteedPct}% Gtd)</option>
                        <option value="Player Option">Player Option</option>
                        <option value="Team Option">Team Option</option>
                      </select>
                    </label>
                  </div>

                  <button
                    onClick={() =>
                      runMutation((d) => {
                        const res = submitStructuredNegotiationOfferAction(
                          d,
                          {
                            teamId: d.controlledTeamId,
                            playerId: selectedPlayer.id,
                            annualSalaryM: extSalary,
                            years: extYears,
                            structure: extStructure,
                            guaranteedPct: extGuaranteedPct,
                            option: extOption,
                            promisedRole: extRole,
                          },
                          'Extension',
                        );
                        return { ok: res.ok, message: res.message };
                      })
                    }
                    className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
                  >
                    Submit Structured Extension Offer (${(extSalary * extYears).toFixed(1)}M Total)
                  </button>

                  {/* Waive / Stretch / Buyout Actions */}
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">Buyout Give-Back Target: <strong className="text-white font-mono">{buyoutPct}%</strong></span>
                      <input
                        type="range"
                        min={5}
                        max={35}
                        value={buyoutPct}
                        onChange={(e) => setBuyoutPct(Number(e.target.value))}
                        className="w-28 accent-amber-500"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => runMutation((d) => releaseAndWaivePlayerAction(d, d.controlledTeamId, selectedPlayer.id, { stretch: false }))}
                        className="py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-[11px] font-semibold"
                      >
                        Waive
                      </button>
                      <button
                        onClick={() => runMutation((d) => releaseAndWaivePlayerAction(d, d.controlledTeamId, selectedPlayer.id, { stretch: true }))}
                        className="py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-200 text-[11px] font-semibold"
                      >
                        Stretch Waive
                      </button>
                      <button
                        onClick={() => runMutation((d) => negotiateContractBuyoutAction(d, d.controlledTeamId, selectedPlayer.id, buyoutPct))}
                        className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold"
                      >
                        Buyout ({buyoutPct}%)
                      </button>
                    </div>
                  </div>

                  {/* Permanent Contract History */}
                  {playerHistory.length > 0 && (
                    <div className="pt-2 border-t border-slate-800">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">Career Contract History</p>
                      <div className="space-y-1">
                        {playerHistory.slice(-4).reverse().map((h, i) => (
                          <div key={`${h.contractId}_${i}`} className="flex justify-between text-[10px] font-mono text-slate-400">
                            <span className="truncate">{h.startSeasonYear}–{h.endSeasonYear} {h.teamName} ({h.source})</span>
                            <span className="text-slate-200 shrink-0 ml-2">${h.annualSalaryM.toFixed(1)}M · {h.outcome}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* SECTION 3: LEAGUE-WIDE FINANCIAL ANALYTICS */}
      {section === 'league' && leagueAnalytics && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            {[
              { label: 'League Avg Salary', value: `$${leagueAnalytics.averageSalaryM.toFixed(1)}M`, sub: `Median $${leagueAnalytics.medianSalaryM.toFixed(1)}M` },
              { label: 'Starter Avg', value: `$${leagueAnalytics.averageStarterSalaryM.toFixed(1)}M`, sub: `Bench $${leagueAnalytics.averageBenchSalaryM.toFixed(1)}M` },
              { label: 'Rookie Avg', value: `$${leagueAnalytics.averageRookieSalaryM.toFixed(1)}M`, sub: `Max $${leagueAnalytics.maxContractM.toFixed(1)}M` },
              { label: 'Under / Over Cap', value: `${leagueAnalytics.teamsUnderCap} / ${leagueAnalytics.teamsOverCap}`, sub: `30 NBA Franchises` },
              { label: 'Tax / 1st / 2nd Apron', value: `${leagueAnalytics.teamsInLuxuryTax} / ${leagueAnalytics.teamsAboveFirstApron} / ${leagueAnalytics.teamsAboveSecondApron}`, sub: `Est. Tax $${leagueAnalytics.totalLuxuryTaxBillM.toFixed(0)}M` },
              { label: 'Positional Avg (PG–C)', value: `$${leagueAnalytics.averageByPositionM.SF.toFixed(1)}M SF`, sub: `PG $${leagueAnalytics.averageByPositionM.PG.toFixed(1)} · C $${leagueAnalytics.averageByPositionM.C.toFixed(1)}` },
            ].map((stat) => (
              <div key={stat.label} className="bg-[#11151E] border border-slate-800/90 rounded-xl p-3">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">{stat.label}</p>
                <p className="text-base font-mono font-bold text-white mt-1 tabular-nums">{stat.value}</p>
                <p className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">{stat.sub}</p>
              </div>
            ))}
          </div>

          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">30-Team League Payroll, Apron & Organizational Posture</h3>
            </div>
            <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0C1018] border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 sticky top-0">
                    <th className="py-2 px-4">Team</th>
                    <th className="py-2 px-3">Strategy</th>
                    <th className="py-2 px-3 text-right">Active Payroll</th>
                    <th className="py-2 px-3 text-right">Dead Cap</th>
                    <th className="py-2 px-3 text-right">Cap Space</th>
                    <th className="py-2 px-3 text-right">Tax Bill</th>
                    <th className="py-2 px-3">Apron Status</th>
                    <th className="py-2 px-4 text-right">Flex</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                  {leagueAnalytics.teamPayrolls.map((row) => (
                    <tr
                      key={row.teamId}
                      className={row.teamId === state.controlledTeamId ? 'bg-amber-500/10' : 'hover:bg-slate-800/30'}
                    >
                      <td className="py-2 px-4 font-sans font-semibold text-white">
                        {row.abbr} <span className="text-slate-400 font-normal">· {row.teamName}</span>
                      </td>
                      <td className="py-2 px-3 font-sans text-slate-300">{row.strategy}</td>
                      <td className="py-2 px-3 text-right text-white">${row.payrollM.toFixed(1)}M</td>
                      <td className="py-2 px-3 text-right text-rose-300">${row.deadCapM.toFixed(1)}M</td>
                      <td className="py-2 px-3 text-right text-emerald-400">${row.capSpaceM.toFixed(1)}M</td>
                      <td className="py-2 px-3 text-right text-amber-300">${row.taxBillM.toFixed(1)}M</td>
                      <td className="py-2 px-3 font-sans">
                        <span
                          className={`text-[11px] font-semibold ${
                            row.apronStatus === 'Second Apron'
                              ? 'text-rose-400'
                              : row.apronStatus === 'First Apron'
                                ? 'text-amber-400'
                                : row.apronStatus === 'Luxury Tax'
                                  ? 'text-amber-300'
                                  : row.apronStatus === 'Under Cap'
                                    ? 'text-emerald-400'
                                    : 'text-slate-300'
                          }`}
                        >
                          {row.apronStatus}
                        </span>
                      </td>
                      <td className="py-2 px-4 text-right text-slate-200">{row.flexibilityScore}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
