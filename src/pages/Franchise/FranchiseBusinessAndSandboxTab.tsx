import React, { useState } from 'react';
import {
  Award,
  Building2,
  Download,
  Hammer,
  Megaphone,
  Sparkles,
  Ticket,
  Upload,
} from 'lucide-react';
import { FranchiseState } from '../../types/franchise';
import { getUnifiedTeamMeta, playerFullName } from '../../engine/franchise/franchiseHelpers';
import {
  autoCompleteExpansionDraftAction,
  autoCompleteFantasyDraftAction,
  computeFinancialSummary,
  holdPressConferenceAction,
  makeExpansionDraftSelectionAction,
  makeFantasyDraftSelectionAction,
  relocateOrRebrandTeamAction,
  retireJerseyAction,
  signSponsorDealAction,
  simToNextUserFantasyPickAction,
  switchControlledTeamAction,
  updateTicketPricingAction,
  upgradeFacilityAction,
} from '../../engine/franchise/franchiseBusinessSandboxEngine';
import { exportFranchiseJson, parseImportedFranchiseJson } from '../../services/saves/franchiseSaveManager';

interface FranchiseBusinessAndSandboxTabProps {
  state: FranchiseState;
  onUpdateState: (next: FranchiseState) => void;
}

export const FranchiseBusinessAndSandboxTab: React.FC<FranchiseBusinessAndSandboxTabProps> = ({
  state,
  onUpdateState,
}) => {
  const [subTab, setSubTab] = useState<'finances' | 'facilities' | 'legacy' | 'sandbox'>(
    state.expansionDraft?.active || state.fantasyDraft?.active ? 'sandbox' : 'finances',
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [sponsorName, setSponsorName] = useState('Summit Cloud Tech');
  const [retireName, setRetireName] = useState('');
  const [retireNum, setRetireNum] = useState(23);
  const [retireHonors, setRetireHonors] = useState('Franchise Icon & All-Time Leader');

  const meta = getUnifiedTeamMeta(state, state.controlledTeamId);
  const fin = state.finances[state.controlledTeamId];
  const summary = computeFinancialSummary(state, state.controlledTeamId);

  // Relocation form
  const [relocCity, setRelocCity] = useState(meta?.city.split(',')[0] ?? 'Las Vegas');
  const [relocName, setRelocName] = useState(meta?.shortName ?? 'Aces');
  const [relocAbbr, setRelocAbbr] = useState(meta?.abbr ?? 'LVA');
  const [relocArena, setRelocArena] = useState(meta?.arena ?? 'Grand Arena');
  const [relocCap, setRelocCap] = useState(fin?.arenaCapacity ?? 19200);
  const [relocColor1, setRelocColor1] = useState(meta?.primaryColor ?? '#B91C1C');
  const [relocColor2, setRelocColor2] = useState(meta?.secondaryColor ?? '#F59E0B');

  const handleExportJson = () => {
    const json = exportFranchiseJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `court-legacy-franchise-${state.controlledTeamId}-${state.seasonYear}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Exported full Franchise Save JSON.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseImportedFranchiseJson(String(reader.result));
        if (parsed.error || !parsed.state) {
          setNotice(`Import failed: ${parsed.error ?? 'Invalid JSON file'}`);
          return;
        }
        onUpdateState(parsed.state);
        setNotice(`Imported franchise save "${parsed.state.saveName}" successfully!`);
      } catch (err) {
        setNotice(`Import failed: ${err instanceof Error ? err.message : 'Invalid JSON file'}`);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#11151E] border border-slate-800/90 rounded-xl p-2.5">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'finances', label: 'Finances, Tickets & Sponsors', icon: <Ticket className="w-3.5 h-3.5" /> },
            { id: 'facilities', label: 'Facilities & Press Podium', icon: <Hammer className="w-3.5 h-3.5" /> },
            { id: 'legacy', label: 'Legacy, Awards & Rafters', icon: <Award className="w-3.5 h-3.5" /> },
            { id: 'sandbox', label: 'Expansion, Fantasy & Relocation', icon: <Sparkles className="w-3.5 h-3.5" /> },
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
        {notice && <span className="text-xs text-emerald-400 px-2">{notice}</span>}
      </div>

      {/* 1. FINANCES & TICKETS */}
      {subTab === 'finances' && fin && (
        <div className="space-y-4">
          <div className="px-4 py-2.5 rounded-lg bg-slate-900/90 border border-slate-800 text-[11px] text-slate-400">
            <strong className="text-slate-200">Estimated Business Simulation Model:</strong> Ticket yield, sponsorship deals, broadcast share, and operating P&L are modeled approximations for franchise gameplay.
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono">
            <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4">
              <p className="text-[10px] text-slate-400">CASH BALANCE</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">${summary.cashBalanceM.toFixed(1)}M</p>
            </div>
            <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4">
              <p className="text-[10px] text-slate-400">EST. TOTAL REVENUE</p>
              <p className="text-2xl font-bold text-white mt-1">${summary.totalRevenueM.toFixed(1)}M</p>
            </div>
            <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4">
              <p className="text-[10px] text-slate-400">EST. TOTAL EXPENSES</p>
              <p className="text-2xl font-bold text-rose-400 mt-1">${summary.totalExpensesM.toFixed(1)}M</p>
            </div>
            <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4">
              <p className="text-[10px] text-slate-400">NET OPERATING INCOME</p>
              <p className={`text-2xl font-bold mt-1 ${summary.netOperatingIncomeM >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {summary.netOperatingIncomeM >= 0 ? '+' : ''}${summary.netOperatingIncomeM.toFixed(1)}M
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Ticket Pricing & Attendance */}
            <div className="lg:col-span-6 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Arena Ticket Pricing & Demand</h2>
              <div className="grid grid-cols-3 gap-2 font-mono text-xs bg-[#0B0F17] p-3 rounded-lg border border-slate-800">
                <div>Avg Att: <strong className="text-white">{summary.avgAttendance.toLocaleString()}</strong></div>
                <div>Capacity: <strong className="text-amber-400">{summary.capacityPct}%</strong></div>
                <div>Sellouts: <strong className="text-emerald-400">{summary.sellouts}</strong></div>
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Standard Ticket Price</span>
                  <span className="font-mono font-bold text-amber-400">${fin.ticketPriceAvg}</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={280}
                  value={fin.ticketPriceAvg}
                  onChange={(e) => onUpdateState(updateTicketPricingAction(state, Number(e.target.value), fin.premiumSeatPrice))}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Courtside / Premium Suite Seat</span>
                  <span className="font-mono font-bold text-sky-400">${fin.premiumSeatPrice}</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={950}
                  step={10}
                  value={fin.premiumSeatPrice}
                  onChange={(e) => onUpdateState(updateTicketPricingAction(state, fin.ticketPriceAvg, Number(e.target.value)))}
                  className="w-full accent-sky-500"
                />
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Fan Price Fairness Rating: <strong className="text-white">{state.fanSentiment.ticketPriceFairness}/100</strong> · Arena Cap: {fin.arenaCapacity.toLocaleString()}
              </p>
            </div>

            {/* Sponsors */}
            <div className="lg:col-span-6 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Active Commercial Sponsors</h2>
              <div className="space-y-2">
                {fin.sponsors.map((sp) => (
                  <div key={sp.id} className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-white">{sp.name}</p>
                      <p className="text-[10px] text-slate-400">{sp.category} · {sp.yearsRemaining} yrs remaining</p>
                    </div>
                    <span className="font-mono font-bold text-emerald-400">${sp.annualValueM.toFixed(1)}M/yr</span>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-slate-800 flex gap-2">
                <input
                  value={sponsorName}
                  onChange={(e) => setSponsorName(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-white"
                  placeholder="New Partner Name"
                />
                <button
                  onClick={() => {
                    onUpdateState(signSponsorDealAction(state, sponsorName, 'Local Partner', state.activeLeague === 'NBA' ? 7.5 : 1.4, 3));
                    setNotice(`Signed 3-year sponsorship deal with ${sponsorName}!`);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                >
                  Sign Local Deal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. FACILITIES & PRESS CONFERENCES */}
      {subTab === 'facilities' && fin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Organization Facilities & Infrastructure</h2>
              <span className="font-mono text-xs text-emerald-400">Cash: ${fin.cashBalanceM.toFixed(1)}M</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {fin.facilities.map((fac) => (
                <div key={fac.id} className="p-4 rounded-xl bg-[#0B0F17] border border-slate-800 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{fac.name}</span>
                      <span className="font-mono text-xs font-bold text-amber-400">LV {fac.level}/5</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{fac.effectSummary}</p>
                    <div className="flex gap-1 mt-2">
                      {[1, 2, 3, 4, 5].map((lv) => (
                        <div key={lv} className={`h-1.5 flex-1 rounded-full ${lv <= fac.level ? 'bg-amber-500' : 'bg-slate-800'}`} />
                      ))}
                    </div>
                  </div>
                  <button
                    disabled={fac.level >= 5 || fac.upgradingDaysRemaining > 0}
                    onClick={() => {
                      const res = upgradeFacilityAction(state, fac.id);
                      onUpdateState(res.state);
                      setNotice(res.message);
                    }}
                    className="w-full py-2 rounded-lg bg-slate-800 hover:bg-amber-500 hover:text-slate-950 disabled:opacity-50 text-xs font-bold text-white transition"
                  >
                    {fac.upgradingDaysRemaining > 0
                      ? `Upgrading (${fac.upgradingDaysRemaining}d left)`
                      : fac.level >= 5
                      ? 'Max Level Reached'
                      : `Upgrade to Lv.${fac.level + 1} ($${fac.upgradeCostM.toFixed(1)}M)`}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-amber-400" /> Media & Press Podium
            </h2>
            <p className="text-xs text-slate-400">
              Address beat reporters to shape locker room culture, fan sentiment, and ownership confidence.
            </p>
            <div className="space-y-2">
              {(
                [
                  'Championship Expectations',
                  'Trust the Process',
                  'Back Coaching Staff',
                  'Accountability & Defense',
                ] as const
              ).map((stance) => (
                <button
                  key={stance}
                  onClick={() => {
                    onUpdateState(holdPressConferenceAction(state, stance));
                    setNotice(`Held press conference: "${stance}".`);
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded-lg bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-white transition"
                >
                  {stance}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. LEGACY, RETIRED JERSEYS & HISTORY */}
      {subTab === 'legacy' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              Executive Legacy — {state.managerLegacy.managerName}
            </h2>
            <div className="grid grid-cols-3 gap-2.5 font-mono text-xs">
              <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                <span className="text-[10px] text-slate-400">RECORD</span>
                <p className="text-lg font-bold text-white">{state.managerLegacy.totalWins}-{state.managerLegacy.totalLosses}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                <span className="text-[10px] text-slate-400">TITLES</span>
                <p className="text-lg font-bold text-amber-400">{state.managerLegacy.championships}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                <span className="text-[10px] text-slate-400">TRADES / PICKS</span>
                <p className="text-lg font-bold text-sky-400">{state.managerLegacy.tradesCompleted} / {state.managerLegacy.draftPicksMade}</p>
              </div>
            </div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 pt-2">Season History ({state.seasonHistory.length})</h3>
            {state.seasonHistory.length === 0 ? (
              <p className="text-xs text-slate-500">Complete your first season to record championship & awards history.</p>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto">
                {state.seasonHistory.map((h, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-xs flex justify-between">
                    <span><strong className="text-amber-400">{h.seasonLabel}</strong> · {h.teamName} ({h.wins}-{h.losses})</span>
                    <span className="text-slate-300">Champ: {h.championName}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Arena Rafters & Retired Jerseys</h2>
            <div className="flex flex-wrap gap-2">
              {(state.retiredJerseys[state.controlledTeamId] ?? []).length === 0 ? (
                <p className="text-xs text-slate-500">No jerseys retired during your tenure yet.</p>
              ) : (
                (state.retiredJerseys[state.controlledTeamId] ?? []).map((rj, i) => (
                  <div key={i} className="px-3.5 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/40 text-center">
                    <p className="font-mono text-lg font-black text-amber-400">#{rj.number}</p>
                    <p className="text-xs font-bold text-white">{rj.playerName}</p>
                    <p className="text-[10px] text-slate-400">{rj.retiredSeason}</p>
                  </div>
                ))
              )}
            </div>
            <div className="pt-3 border-t border-slate-800 grid grid-cols-12 gap-2">
              <input value={retireName} onChange={(e) => setRetireName(e.target.value)} placeholder="Legend Name" className="col-span-6 px-2.5 py-1.5 rounded bg-[#0B0F17] border border-slate-700 text-xs text-white" />
              <input type="number" value={retireNum} onChange={(e) => setRetireNum(Number(e.target.value))} className="col-span-2 px-2 py-1.5 rounded bg-[#0B0F17] border border-slate-700 text-xs font-mono text-white" />
              <button
                onClick={() => {
                  if (!retireName.trim()) return;
                  onUpdateState(retireJerseyAction(state, retireName.trim(), retireNum, retireHonors));
                  setNotice(`Retired #${retireNum} ${retireName.trim()} to the arena rafters!`);
                  setRetireName('');
                }}
                className="col-span-4 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                Retire Jersey
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. EXPANSION DRAFT, FANTASY DRAFT, RELOCATION, MULTI-TEAM & JSON EXPORT */}
      {subTab === 'sandbox' && (
        <div className="space-y-5">
          {/* Active Expansion Draft Room */}
          {state.expansionDraft && state.expansionDraft.active && (
            <div className="bg-[#11151E] border border-amber-500/50 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-amber-400">Expansion Draft Room</h2>
                  <p className="text-xs text-slate-300">
                    Selected {state.expansionDraft.selectedPlayerIds.length} / {state.expansionDraft.picksRequired} players from exposed NBA rosters (max 1 per team).
                  </p>
                </div>
                <button
                  onClick={() => {
                    onUpdateState(autoCompleteExpansionDraftAction(state));
                    setNotice('Auto-completed Expansion Draft! Ready for Training Camp.');
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                >
                  Auto-Complete Remaining Picks
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                {state.expansionDraft.exposedPlayerIds.slice(0, 36).map((pid) => {
                  const p = state.players[pid];
                  if (!p) return null;
                  return (
                    <div key={pid} className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-white">{playerFullName(p)} <span className="font-mono text-amber-400">{p.position}</span></p>
                        <p className="text-[10px] text-slate-400 font-mono">{p.teamId.toUpperCase()} · Age {p.age} · OVR {p.overall} / POT {p.potential}</p>
                      </div>
                      <button
                        onClick={() => onUpdateState(makeExpansionDraftSelectionAction(state, pid))}
                        className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px]"
                      >
                        Select
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Fantasy Draft Room */}
          {state.fantasyDraft && state.fantasyDraft.active && (
            <div className="bg-[#11151E] border border-amber-500/50 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-amber-400">NBA Fantasy Snake Draft Room</h2>
                  <p className="text-xs text-slate-300 font-mono">
                    Round {state.fantasyDraft.currentRound} / {state.fantasyDraft.totalRounds} · Overall Pick #{state.fantasyDraft.currentPickOverall + 1}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => onUpdateState(simToNextUserFantasyPickAction(state))}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs"
                  >
                    Sim to My Pick
                  </button>
                  <button
                    onClick={() => {
                      onUpdateState(autoCompleteFantasyDraftAction(state));
                      setNotice('Fantasy Draft completed across all 30 teams!');
                    }}
                    className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                  >
                    Auto-Complete Draft
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                {state.fantasyDraft.availablePlayerIds.slice(0, 30).map((pid) => {
                  const p = state.players[pid];
                  if (!p) return null;
                  return (
                    <div key={pid} className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-white">{playerFullName(p)} <span className="font-mono text-amber-400">{p.position}</span></p>
                        <p className="text-[10px] text-slate-400 font-mono">Age {p.age} · OVR {p.overall} / POT {p.potential}</p>
                      </div>
                      <button
                        onClick={() => onUpdateState(makeFantasyDraftSelectionAction(state, pid))}
                        className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px]"
                      >
                        Draft
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Relocation & Rebrand + Multi-Team & JSON Backup */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-amber-400" /> Relocation & Rebrand Studio
              </h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-slate-400">City</label>
                  <input value={relocCity} onChange={(e) => setRelocCity(e.target.value)} className="w-full mt-1 px-2.5 py-1.5 rounded bg-[#0B0F17] border border-slate-700 text-white" />
                </div>
                <div>
                  <label className="text-slate-400">Team Name</label>
                  <input value={relocName} onChange={(e) => setRelocName(e.target.value)} className="w-full mt-1 px-2.5 py-1.5 rounded bg-[#0B0F17] border border-slate-700 text-white" />
                </div>
                <div>
                  <label className="text-slate-400">Abbreviation</label>
                  <input value={relocAbbr} maxLength={4} onChange={(e) => setRelocAbbr(e.target.value.toUpperCase())} className="w-full mt-1 px-2.5 py-1.5 rounded bg-[#0B0F17] border border-slate-700 font-mono text-white" />
                </div>
                <div>
                  <label className="text-slate-400">Arena Capacity</label>
                  <input type="number" value={relocCap} onChange={(e) => setRelocCap(Number(e.target.value))} className="w-full mt-1 px-2.5 py-1.5 rounded bg-[#0B0F17] border border-slate-700 font-mono text-white" />
                </div>
                <div className="col-span-2">
                  <label className="text-slate-400">Arena Name</label>
                  <input value={relocArena} onChange={(e) => setRelocArena(e.target.value)} className="w-full mt-1 px-2.5 py-1.5 rounded bg-[#0B0F17] border border-slate-700 text-white" />
                </div>
                <div>
                  <label className="text-slate-400">Primary Color</label>
                  <input type="color" value={relocColor1} onChange={(e) => setRelocColor1(e.target.value)} className="w-full mt-1 h-8 rounded bg-[#0B0F17] border border-slate-700" />
                </div>
                <div>
                  <label className="text-slate-400">Secondary Color</label>
                  <input type="color" value={relocColor2} onChange={(e) => setRelocColor2(e.target.value)} className="w-full mt-1 h-8 rounded bg-[#0B0F17] border border-slate-700" />
                </div>
              </div>
              <button
                onClick={() => {
                  onUpdateState(
                    relocateOrRebrandTeamAction(state, {
                      city: relocCity,
                      name: relocName,
                      abbr: relocAbbr,
                      primaryColor: relocColor1,
                      secondaryColor: relocColor2,
                      arena: relocArena,
                      arenaCapacity: relocCap,
                    }),
                  );
                  setNotice(`Rebranded franchise to ${relocCity} ${relocName}!`);
                }}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                Apply Relocation / Rebrand
              </button>
            </div>

            <div className="lg:col-span-5 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Multi-Team Control & Save Backup</h2>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Switch Active Controlled Organization</label>
                <select
                  value={state.controlledTeamId}
                  onChange={(e) => {
                    onUpdateState(switchControlledTeamAction(state, e.target.value));
                    setNotice(`Switched front-office control to ${e.target.value.toUpperCase()}.`);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-white"
                >
                  {(state.activeLeague === 'NBA'
                    ? Object.values(state.nbaTeams).map((t) => ({ id: t.id, label: t.fullName }))
                    : state.activeLeague === 'NCAA'
                    ? Object.values(state.collegeTeams).slice(0, 60).map((t) => ({ id: t.id, label: t.commonName }))
                    : Object.values(state.intlClubs).map((c) => ({ id: c.id, label: c.canonicalName }))
                  ).map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <button
                  onClick={handleExportJson}
                  className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5" /> Export Franchise Save JSON
                </button>
                <label className="w-full py-2 rounded-lg bg-[#0B0F17] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Import Franchise JSON
                  <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
