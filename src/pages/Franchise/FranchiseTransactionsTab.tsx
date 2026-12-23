import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, CheckCircle2, DollarSign, Search, Sparkles, XCircle } from 'lucide-react';
import { FranchiseState } from '../../types/franchise';
import { getUnifiedTeamMeta, playerFullName } from '../../engine/franchise/franchiseHelpers';
import {
  computeTeamCapSnapshot,
  estimateFairMarketSalaryM,
  findTradesForPlayerAction,
  getTeamRosterPlayers,
  NBA_CBA,
  negotiateContractExtensionAction,
  proposeTradeAction,
  respondToTradeProposalAction,
  TradeFinderPackage,
  validateTradeLegality,
  waiveOrBuyoutPlayerAction,
} from '../../engine/franchise/franchiseTransactionsEngine';

interface FranchiseTransactionsTabProps {
  state: FranchiseState;
  onUpdateState: (next: FranchiseState) => void;
}

export const FranchiseTransactionsTab: React.FC<FranchiseTransactionsTabProps> = ({ state, onUpdateState }) => {
  const [subTab, setSubTab] = useState<'trade' | 'finder' | 'cap' | 'history'>('trade');

  const otherTeams = useMemo(() => {
    if (state.activeLeague === 'NBA') {
      return Object.values(state.nbaTeams)
        .filter((t) => t.id !== state.controlledTeamId)
        .sort((a, b) => a.fullName.localeCompare(b.fullName));
    }
    return Object.values(state.intlClubs)
      .filter((c) => c.id !== state.controlledTeamId)
      .sort((a, b) => a.canonicalName.localeCompare(b.canonicalName));
  }, [state]);

  const [partnerTeamId, setPartnerTeamId] = useState<string>(otherTeams[0]?.id ?? '');
  const [sendPlayerIds, setSendPlayerIds] = useState<string[]>([]);
  const [recvPlayerIds, setRecvPlayerIds] = useState<string[]>([]);
  const [sendPickIds, setSendPickIds] = useState<string[]>([]);
  const [recvPickIds, setRecvPickIds] = useState<string[]>([]);
  const [tradeFeedback, setTradeFeedback] = useState<{ status: string; text: string } | null>(null);

  // Trade Finder state
  const myRoster = useMemo(() => getTeamRosterPlayers(state, state.controlledTeamId).sort((a, b) => b.overall - a.overall), [state]);
  const [finderPlayerId, setFinderPlayerId] = useState<string>(myRoster[0]?.id ?? '');
  const [finderPackages, setFinderPackages] = useState<TradeFinderPackage[]>([]);

  // Contract extension state
  const [extPlayerId, setExtPlayerId] = useState<string>(myRoster[0]?.id ?? '');
  const extPlayer = state.players[extPlayerId] ?? myRoster[0];
  const [extSalary, setExtSalary] = useState<number>(extPlayer ? estimateFairMarketSalaryM(extPlayer) : 12);
  const [extYears, setExtYears] = useState<number>(3);
  const [contractNotice, setContractNotice] = useState<string | null>(null);

  const partnerRoster = useMemo(() => getTeamRosterPlayers(state, partnerTeamId).sort((a, b) => b.overall - a.overall), [state, partnerTeamId]);
  const myPicks = useMemo(() => state.draftPicks.filter((pk) => pk.ownerTeamId === state.controlledTeamId), [state]);
  const partnerPicks = useMemo(() => state.draftPicks.filter((pk) => pk.ownerTeamId === partnerTeamId), [state, partnerTeamId]);

  const validation = useMemo(
    () => validateTradeLegality(state, state.controlledTeamId, partnerTeamId, sendPlayerIds, recvPlayerIds, sendPickIds, recvPickIds),
    [state, partnerTeamId, sendPlayerIds, recvPlayerIds, sendPickIds, recvPickIds],
  );

  const capSnap = computeTeamCapSnapshot(state, state.controlledTeamId);

  const toggleId = (list: string[], id: string, setter: (v: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleProposeTrade = () => {
    const res = proposeTradeAction(state, partnerTeamId, sendPlayerIds, recvPlayerIds, sendPickIds, recvPickIds);
    onUpdateState(res.state);
    setTradeFeedback({ status: res.proposal.status, text: res.proposal.aiEvaluationSummary });
    if (res.proposal.status === 'Accepted') {
      setSendPlayerIds([]);
      setRecvPlayerIds([]);
      setSendPickIds([]);
      setRecvPickIds([]);
    }
  };

  const handleRunFinder = () => {
    if (!finderPlayerId) return;
    setFinderPackages(findTradesForPlayerAction(state, finderPlayerId));
  };

  const handleAcceptFinderPackage = (pkg: TradeFinderPackage) => {
    const res = proposeTradeAction(state, pkg.partnerTeamId, pkg.sendPlayerIds, pkg.receivePlayerIds, pkg.sendPickIds, pkg.receivePickIds);
    onUpdateState(res.state);
    setTradeFeedback({ status: res.proposal.status, text: res.proposal.aiEvaluationSummary });
    setSubTab('trade');
  };

  const activeCounters = state.tradeProposals.filter((p) => p.status === 'Countered');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#11151E] border border-slate-800/90 rounded-xl p-2.5">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'trade', label: 'Trade Machine', icon: <ArrowLeftRight className="w-3.5 h-3.5" /> },
            { id: 'finder', label: 'Trade Finder & Block', icon: <Search className="w-3.5 h-3.5" /> },
            { id: 'cap', label: 'Salary Cap & Contracts', icon: <DollarSign className="w-3.5 h-3.5" /> },
            { id: 'history', label: `Transactions (${state.transactions.length})`, icon: <Sparkles className="w-3.5 h-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                subTab === t.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] font-mono text-slate-400 px-2">
          Modeled CBA Est.: Cap ${NBA_CBA.SALARY_CAP_M}M · Tax ${NBA_CBA.LUXURY_TAX_M}M · 2nd Apron ${NBA_CBA.SECOND_APRON_M}M
        </span>
      </div>

      {/* 1. TRADE MACHINE */}
      {subTab === 'trade' && (
        <div className="space-y-4">
          {tradeFeedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
                tradeFeedback.status === 'Accepted'
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                  : tradeFeedback.status === 'Countered'
                  ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                  : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
              }`}
            >
              <span><strong>{tradeFeedback.status.toUpperCase()}:</strong> {tradeFeedback.text}</span>
              <button onClick={() => setTradeFeedback(null)} className="underline ml-3">Dismiss</button>
            </div>
          )}

          {activeCounters.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Active AI Counteroffers</p>
              {activeCounters.map((cp) => (
                <div key={cp.id} className="flex flex-wrap items-center justify-between gap-2 bg-[#0B0F17] p-3 rounded-lg border border-slate-800">
                  <div className="text-xs">
                    <p className="font-semibold text-white">{getUnifiedTeamMeta(state, cp.toTeamId)?.name ?? cp.toTeamId}</p>
                    <p className="text-slate-300">{cp.counterOffer?.note}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        const r = respondToTradeProposalAction(state, cp.id, true);
                        onUpdateState(r.state);
                        setTradeFeedback({ status: 'Accepted', text: r.message });
                      }}
                      className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                    >
                      Accept Counter
                    </button>
                    <button
                      onClick={() => {
                        const r = respondToTradeProposalAction(state, cp.id, false);
                        onUpdateState(r.state);
                        setTradeFeedback({ status: 'Rejected', text: r.message });
                      }}
                      className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Validation Summary Bar */}
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {validation.legal ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
              )}
              <div>
                <p className="text-xs font-bold text-white font-mono">
                  Outgoing: ${validation.fromOutgoingM.toFixed(1)}M ({sendPlayerIds.length}P, {sendPickIds.length}Pk) ↔ Incoming: ${validation.toOutgoingM.toFixed(1)}M ({recvPlayerIds.length}P, {recvPickIds.length}Pk)
                </p>
                <p className="text-[11px] text-slate-400">
                  {validation.legal ? 'Passes CBA salary-matching & roster rules. Ready to submit.' : validation.reasons.join(' · ')}
                </p>
              </div>
            </div>
            <button
              onClick={handleProposeTrade}
              disabled={!validation.legal}
              data-testid="propose-trade-btn"
              className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs transition"
            >
              Propose Trade to Front Office
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Your Assets */}
            <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Your Assets ({getUnifiedTeamMeta(state, state.controlledTeamId)?.name})
                </h3>
                <span className="font-mono text-[11px] text-slate-400">Payroll ${capSnap.payrollM.toFixed(1)}M</span>
              </div>
              <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                {myRoster.map((p) => {
                  const sel = sendPlayerIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => toggleId(sendPlayerIds, p.id, setSendPlayerIds)}
                      className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between ${
                        sel ? 'bg-amber-500/15 border-amber-500/70 text-white' : 'bg-[#0B0F17] border-slate-800 text-slate-300'
                      }`}
                    >
                      <span>
                        <span className="font-mono text-amber-400 mr-2">{p.position}</span>
                        {playerFullName(p)}
                      </span>
                      <span className="font-mono text-slate-400">
                        OVR {p.overall} · ${(p.contract?.annualSalaryM ?? 0).toFixed(1)}M
                      </span>
                    </button>
                  );
                })}
              </div>
              {myPicks.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-400 mb-1.5">Your Draft Picks</p>
                  <div className="flex flex-wrap gap-1.5">
                    {myPicks.slice(0, 8).map((pk) => {
                      const sel = sendPickIds.includes(pk.id);
                      return (
                        <button
                          key={pk.id}
                          onClick={() => toggleId(sendPickIds, pk.id, setSendPickIds)}
                          className={`px-2 py-1 rounded border text-[11px] font-mono ${
                            sel ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold' : 'bg-[#0B0F17] border-slate-800 text-slate-300'
                          }`}
                        >
                          {pk.year} R{pk.round} ({state.nbaTeams[pk.originalTeamId]?.abbr ?? pk.originalTeamId.replace(/^nba_/i, '').toUpperCase()})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Partner Assets */}
            <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <select
                  value={partnerTeamId}
                  onChange={(e) => {
                    setPartnerTeamId(e.target.value);
                    setRecvPlayerIds([]);
                    setRecvPickIds([]);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs font-semibold text-white"
                >
                  {otherTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {'fullName' in t ? t.fullName : t.canonicalName}
                    </option>
                  ))}
                </select>
                <span className="font-mono text-[11px] text-slate-400">
                  AI Style: {state.aiPhilosophies[partnerTeamId] ?? 'Balanced'}
                </span>
              </div>
              <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                {partnerRoster.map((p) => {
                  const sel = recvPlayerIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => toggleId(recvPlayerIds, p.id, setRecvPlayerIds)}
                      className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between ${
                        sel ? 'bg-sky-500/15 border-sky-500/70 text-white' : 'bg-[#0B0F17] border-slate-800 text-slate-300'
                      }`}
                    >
                      <span>
                        <span className="font-mono text-sky-400 mr-2">{p.position}</span>
                        {playerFullName(p)}
                      </span>
                      <span className="font-mono text-slate-400">
                        OVR {p.overall} · ${(p.contract?.annualSalaryM ?? 0).toFixed(1)}M
                      </span>
                    </button>
                  );
                })}
              </div>
              {partnerPicks.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-400 mb-1.5">Partner Draft Picks</p>
                  <div className="flex flex-wrap gap-1.5">
                    {partnerPicks.slice(0, 8).map((pk) => {
                      const sel = recvPickIds.includes(pk.id);
                      return (
                        <button
                          key={pk.id}
                          onClick={() => toggleId(recvPickIds, pk.id, setRecvPickIds)}
                          className={`px-2 py-1 rounded border text-[11px] font-mono ${
                            sel ? 'bg-sky-500 text-slate-950 border-sky-400 font-bold' : 'bg-[#0B0F17] border-slate-800 text-slate-300'
                          }`}
                        >
                          {pk.year} R{pk.round} ({state.nbaTeams[pk.originalTeamId]?.abbr ?? pk.originalTeamId.replace(/^nba_/i, '').toUpperCase()})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. TRADE FINDER */}
      {subTab === 'finder' && (
        <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={finderPlayerId}
              onChange={(e) => setFinderPlayerId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-white min-w-[240px]"
            >
              {myRoster.map((p) => (
                <option key={p.id} value={p.id}>
                  {playerFullName(p)} ({p.position} · {p.overall} OVR · ${(p.contract?.annualSalaryM ?? 0).toFixed(1)}M)
                </option>
              ))}
            </select>
            <button
              onClick={handleRunFinder}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
            >
              Scan League for Legal Offers
            </button>
          </div>
          {finderPackages.length === 0 ? (
            <p className="text-xs text-slate-400">Select any player on your roster and scan to receive CBA-legal trade offers from opposing front offices.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {finderPackages.map((pkg, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-amber-400">{pkg.partnerTeamName}</p>
                    <p className="text-sm font-bold text-white mt-0.5">{pkg.headline}</p>
                    <p className="text-xs text-slate-400 mt-1">{pkg.rationale}</p>
                    <p className="text-[11px] font-mono text-emerald-400 mt-1">{pkg.salaryMatchNote}</p>
                  </div>
                  <button
                    onClick={() => handleAcceptFinderPackage(pkg)}
                    className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                  >
                    Submit This Package
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. SALARY CAP & CONTRACTS */}
      {subTab === 'cap' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#11151E] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Cap Sheet & Apron Compliance</h2>
              <span className="font-mono text-xs font-bold text-amber-400">{capSnap.apronStatusLabel}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
              <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                <p className="text-[10px] text-slate-400">ACTIVE PAYROLL</p>
                <p className="text-lg font-bold text-white">${capSnap.payrollM.toFixed(1)}M</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                <p className="text-[10px] text-slate-400">DEAD CAP</p>
                <p className="text-lg font-bold text-rose-400">${capSnap.deadCapM.toFixed(1)}M</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                <p className="text-[10px] text-slate-400">CAP SPACE</p>
                <p className="text-lg font-bold text-emerald-400">${capSnap.capSpaceM.toFixed(1)}M</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                <p className="text-[10px] text-slate-400">EST. LUX TAX</p>
                <p className="text-lg font-bold text-amber-400">${capSnap.estimatedTaxBillM.toFixed(1)}M</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px] font-mono">
              {capSnap.availableExceptions.map((ex) => (
                <span key={ex.name} className="px-2.5 py-1 rounded bg-[#0B0F17] border border-slate-800 text-slate-300">
                  {ex.name}: <strong className="text-emerald-400">${ex.amountM.toFixed(1)}M</strong>
                </span>
              ))}
            </div>

            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {myRoster.map((p) => (
                <div key={p.id} className="px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-white">{playerFullName(p)}</span>
                    <span className="ml-2 font-mono text-slate-400">{p.position} · OVR {p.overall}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-amber-400">
                      ${(p.contract?.annualSalaryM ?? 0).toFixed(1)}M / {p.contract?.yearsRemaining ?? 0}yr
                    </span>
                    <button
                      onClick={() => {
                        setExtPlayerId(p.id);
                        setExtSalary(estimateFairMarketSalaryM(p));
                      }}
                      className="text-sky-400 hover:underline font-semibold"
                    >
                      Negotiate
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#11151E] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Contract Extension & Waivers</h2>
            {contractNotice && (
              <div className="p-3 rounded-lg bg-slate-900 border border-amber-500/40 text-xs text-amber-200">{contractNotice}</div>
            )}
            {extPlayer && (
              <div className="space-y-3 bg-[#0B0F17] p-4 rounded-lg border border-slate-800">
                <div>
                  <p className="text-sm font-bold text-white">{playerFullName(extPlayer)}</p>
                  <p className="text-xs text-slate-400 font-mono">
                    Current: ${(extPlayer.contract?.annualSalaryM ?? 0).toFixed(1)}M ({extPlayer.contract?.yearsRemaining ?? 0}y left) · Est. Fair Value: ${estimateFairMarketSalaryM(extPlayer).toFixed(1)}M/yr
                  </p>
                </div>
                <div>
                  <label className="text-xs text-slate-400 flex justify-between">
                    <span>Offered Annual Salary</span>
                    <span className="font-mono text-amber-400 font-bold">${extSalary.toFixed(1)}M / yr</span>
                  </label>
                  <input
                    type="range"
                    min={2.3}
                    max={58}
                    step={0.5}
                    value={extSalary}
                    onChange={(e) => setExtSalary(Number(e.target.value))}
                    className="w-full mt-1 accent-amber-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Contract Length ({extYears} Years)</label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((y) => (
                      <button
                        key={y}
                        onClick={() => setExtYears(y)}
                        className={`py-1.5 rounded text-xs font-mono font-bold ${extYears === y ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
                      >
                        {y}Y
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => {
                    const res = negotiateContractExtensionAction(state, extPlayer.id, extSalary, extYears);
                    onUpdateState(res.state);
                    setContractNotice(res.message);
                  }}
                  className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                >
                  Offer Extension (${(extSalary * extYears).toFixed(1)}M Total)
                </button>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
                  <button
                    onClick={() => {
                      const res = waiveOrBuyoutPlayerAction(state, extPlayer.id, false);
                      onUpdateState(res.state);
                      setContractNotice(res.message);
                    }}
                    className="py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-semibold text-xs"
                  >
                    Waive (Full Dead Cap)
                  </button>
                  <button
                    onClick={() => {
                      const res = waiveOrBuyoutPlayerAction(state, extPlayer.id, true);
                      onUpdateState(res.state);
                      setContractNotice(res.message);
                    }}
                    className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs"
                  >
                    Stretch Waive
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. TRANSACTION LOG */}
      {subTab === 'history' && (
        <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-3">League Transaction Wire</h2>
          {state.transactions.length === 0 ? (
            <p className="text-xs text-slate-400">No completed transactions yet this season.</p>
          ) : (
            <div className="space-y-2 max-h-[440px] overflow-y-auto">
              {state.transactions.map((tx) => (
                <div key={tx.id} className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-mono text-[10px] text-amber-400 mr-2">{tx.date}</span>
                    <span className="text-slate-200">{tx.summary}</span>
                  </div>
                  {tx.involvedUser && <span className="font-mono text-[10px] text-emerald-400 shrink-0">YOUR ORG</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
