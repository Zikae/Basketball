import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Filter,
  Gavel,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { Position } from '../../types/basketball';
import { FranchiseState, PlayerOrgRole } from '../../types/franchise';
import { ContractStructureType, FreeAgentClassification } from '../../types/leagueOps';
import { isFreeAgentPlayer, playerFullName } from '../../engine/franchise/franchiseHelpers';
import {
  advanceOffseasonPhaseAction,
  calculateTeamSalaryLedger,
  ensureLeagueOperationsState,
  evaluatePlayerMarketValue,
  generateOffseasonSummaryReport,
  getMaxLegalOfferForPlayer,
  getSuggestedRoleForPlayer,
  OFFSEASON_PHASE_LABELS,
  OFFSEASON_PHASE_ORDER,
  processLeagueWaiverWire,
  refreshFreeAgentMarket,
  resolveRFAOfferSheetAction,
  runIntelligentAIFreeAgencyWave,
  submitRFAOfferSheetAction,
  submitStructuredNegotiationOfferAction,
  submitWaiverClaimAction,
} from '../../engine/leagueOps';

interface FreeAgencyMarketViewProps {
  state: FranchiseState;
  onUpdateState: (next: FranchiseState) => void;
}

export const FreeAgencyMarketView: React.FC<FreeAgencyMarketViewProps> = ({
  state,
  onUpdateState,
}) => {
  const [subView, setSubView] = useState<'market' | 'waivers' | 'offseason'>('market');
  const [classFilter, setClassFilter] = useState<'ALL' | FreeAgentClassification>('ALL');
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [minOvr, setMinOvr] = useState<number>(68);
  const [maxAge, setMaxAge] = useState<number>(40);
  const [search, setSearch] = useState<string>('');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const hydratedOps = useMemo(() => {
    const clone = structuredClone(state);
    ensureLeagueOperationsState(clone);
    refreshFreeAgentMarket(clone);
    return clone.leagueOps!;
  }, [state]);

  const ledger = useMemo(
    () => calculateTeamSalaryLedger(state, state.controlledTeamId),
    [state],
  );

  const freeAgents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.freeAgentIds
      .map((id) => state.players[id])
      .filter((p) => {
        if (!p || !isFreeAgentPlayer(p)) return false;
        const listing = hydratedOps.freeAgentMarket[p.id];
        const cls = listing?.classification ?? 'UFA';
        if (classFilter !== 'ALL' && cls !== classFilter) return false;
        if (posFilter !== 'ALL' && p.position !== posFilter) return false;
        if (p.overall < minOvr) return false;
        if (p.age > maxAge) return false;
        if (q && !playerFullName(p).toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.overall - a.overall);
  }, [state.freeAgentIds, state.players, hydratedOps, classFilter, posFilter, minOvr, maxAge, search]);

  const [selectedId, setSelectedId] = useState<string>(freeAgents[0]?.id ?? '');
  const selectedPlayer = (selectedId ? state.players[selectedId] : undefined) ?? freeAgents[0];
  const selectedListing = selectedPlayer ? hydratedOps.freeAgentMarket[selectedPlayer.id] : undefined;
  const selectedVal = useMemo(
    () => (selectedPlayer ? evaluatePlayerMarketValue(state, selectedPlayer) : null),
    [state, selectedPlayer],
  );
  const legalOffer = useMemo(
    () => (selectedPlayer ? getMaxLegalOfferForPlayer(state, state.controlledTeamId, selectedPlayer) : null),
    [state, selectedPlayer],
  );

  const [offerSalary, setOfferSalary] = useState<number>(selectedVal?.expectedAnnualSalaryM ?? 8);
  const [offerYears, setOfferYears] = useState<number>(selectedVal?.preferredYears ?? 2);
  const [offerStructure, setOfferStructure] = useState<ContractStructureType>('Ascending');
  const [offerGtdPct, setOfferGtdPct] = useState<number>(100);
  const [offerOption, setOfferOption] = useState<'None' | 'Player Option' | 'Team Option'>('None');
  const [offerRole, setOfferRole] = useState<PlayerOrgRole>('Starter');

  const handleSelectFA = (pid: string) => {
    setSelectedId(pid);
    const p = state.players[pid];
    if (p) {
      const val = evaluatePlayerMarketValue(state, p);
      const leg = getMaxLegalOfferForPlayer(state, state.controlledTeamId, p);
      setOfferSalary(Math.min(leg.maxSalaryM, val.expectedAnnualSalaryM));
      setOfferYears(Math.min(leg.maxYears, val.preferredYears));
      setOfferRole(getSuggestedRoleForPlayer(p));
    }
  };

  const runAction = (fn: (draft: FranchiseState) => { ok: boolean; message: string }) => {
    const draft = structuredClone(state);
    ensureLeagueOperationsState(draft);
    refreshFreeAgentMarket(draft);
    const res = fn(draft);
    onUpdateState(draft);
    setNotice({ ok: res.ok, text: res.message });
  };

  const activeWaivers = hydratedOps.waiverWire.filter((w) => w.status === 'On Waivers');
  const pendingSheets = Object.values(hydratedOps.freeAgentMarket).filter(
    (l) => l.pendingOfferSheet?.status === 'Pending Match',
  );
  const activeNegSession = selectedPlayer
    ? hydratedOps.negotiationSessions[`FreeAgency_${state.controlledTeamId}_${selectedPlayer.id}`]
    : undefined;

  const latestReport = hydratedOps.offseasonReports[0];

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0C1018] border border-slate-800/90 rounded-xl p-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'market', label: `Free Agent Market (${freeAgents.length})`, icon: <UserCheck className="w-3.5 h-3.5" /> },
            { id: 'waivers', label: `League Waiver Wire (${activeWaivers.length})`, icon: <Gavel className="w-3.5 h-3.5" /> },
            { id: 'offseason', label: 'Offseason Calendar & Report', icon: <Calendar className="w-3.5 h-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSubView(tab.id as typeof subView)}
              data-testid={`fa-subtab-${tab.id}`}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                subView === tab.id
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-300 hover:bg-slate-800/80 border border-transparent'
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-slate-300">
            Cap Space: <strong className="text-emerald-400">${ledger.availableCapSpaceM.toFixed(1)}M</strong> · Open Spots:{' '}
            <strong className="text-white">{ledger.remainingRosterSpots}</strong>
          </span>
          <button
            onClick={() =>
              runAction((d) => {
                const wave = runIntelligentAIFreeAgencyWave(d, 10);
                return {
                  ok: true,
                  message: `AI Free Agency wave completed: ${wave.signedCount} signings & RFA actions resolved across the league.`,
                };
              })
            }
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-semibold flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" /> Run AI FA Wave
          </button>
        </div>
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

      {/* Pending RFA Offer Sheet Alert Banner */}
      {pendingSheets.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3.5 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Pending Restricted Free Agent Offer Sheets ({pendingSheets.length})
          </p>
          {pendingSheets.map((listing) => {
            const p = state.players[listing.playerId];
            const sheet = listing.pendingOfferSheet!;
            const offerTeam = state.nbaTeams[sheet.offeringTeamId];
            const origTeam = state.nbaTeams[sheet.originalTeamId];
            return (
              <div key={sheet.id} className="flex flex-wrap items-center justify-between gap-2 bg-[#0B0F17] border border-slate-800 rounded-lg p-3 text-xs">
                <div>
                  <p className="font-semibold text-white">
                    {p ? playerFullName(p) : listing.playerId} (RFA) — {offerTeam?.abbr ?? sheet.offeringTeamId} offered ${sheet.annualSalaryM.toFixed(1)}M × {sheet.years} yrs
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Right of first refusal: {origTeam?.fullName ?? sheet.originalTeamId} (Deadline Day {sheet.matchDeadlineDay})
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => runAction((d) => resolveRFAOfferSheetAction(d, listing.playerId, 'Match'))}
                    className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                  >
                    Match Offer Sheet
                  </button>
                  <button
                    onClick={() => runAction((d) => resolveRFAOfferSheetAction(d, listing.playerId, 'Decline'))}
                    className="px-3 py-1.5 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-semibold text-xs"
                  >
                    Decline
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 1: FREE AGENCY MARKET & NEGOTIATION DESK */}
      {subView === 'market' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-3 flex flex-wrap items-center gap-2.5 text-xs">
            <span className="text-slate-400 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider">
              <Filter className="w-3.5 h-3.5 text-amber-400" /> Filters
            </span>
            <input
              type="text"
              placeholder="Search free agent..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-[#0B0F17] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white w-44"
            />
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value as typeof classFilter)}
              className="bg-[#0B0F17] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            >
              <option value="ALL">All FA Types</option>
              <option value="UFA">Unrestricted (UFA)</option>
              <option value="RFA">Restricted (RFA)</option>
              <option value="Waived">Waived</option>
              <option value="Two-Way Eligible">Two-Way Eligible</option>
            </select>
            <select
              value={posFilter}
              onChange={(e) => setPosFilter(e.target.value as typeof posFilter)}
              className="bg-[#0B0F17] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            >
              <option value="ALL">All Positions</option>
              {(['PG', 'SG', 'SF', 'PF', 'C'] as Position[]).map((pos) => (
                <option key={pos} value={pos}>{pos}</option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
              Min OVR
              <input
                type="number"
                min={60}
                max={95}
                value={minOvr}
                onChange={(e) => setMinOvr(Number(e.target.value))}
                className="w-14 bg-[#0B0F17] border border-slate-700 rounded px-2 py-1 font-mono text-white"
              />
            </label>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
              Max Age
              <input
                type="number"
                min={19}
                max={42}
                value={maxAge}
                onChange={(e) => setMaxAge(Number(e.target.value))}
                className="w-14 bg-[#0B0F17] border border-slate-700 rounded px-2 py-1 font-mono text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Free Agents Table */}
            <div className="xl:col-span-7 bg-[#11151E] border border-slate-800/90 rounded-xl overflow-hidden">
              <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0C1018] border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 sticky top-0">
                      <th className="py-2.5 px-3">Player</th>
                      <th className="py-2.5 px-2">Status</th>
                      <th className="py-2.5 px-2 text-right">OVR / POT</th>
                      <th className="py-2.5 px-2 text-right">Est. Market</th>
                      <th className="py-2.5 px-3">Interested Teams</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {freeAgents.slice(0, 60).map((p) => {
                      const listing = hydratedOps.freeAgentMarket[p.id];
                      const val = evaluatePlayerMarketValue(state, p);
                      const isSel = selectedPlayer?.id === p.id;
                      const interestedAbbrs = (listing?.interestedTeamIds ?? [])
                        .slice(0, 3)
                        .map((tid) => state.nbaTeams[tid]?.abbr ?? tid)
                        .join(', ');
                      return (
                        <tr
                          key={p.id}
                          onClick={() => handleSelectFA(p.id)}
                          className={`cursor-pointer transition ${isSel ? 'bg-amber-500/15' : 'hover:bg-slate-800/40'}`}
                        >
                          <td className="py-2 px-3">
                            <p className="font-semibold text-white">{playerFullName(p)}</p>
                            <p className="text-[10px] text-slate-400">{p.position} · Age {p.age} · {p.archetype}</p>
                          </td>
                          <td className="py-2 px-2">
                            <span
                              className={`text-[10px] font-mono font-bold ${
                                listing?.classification === 'RFA'
                                  ? 'text-amber-400'
                                  : listing?.classification === 'Waived'
                                    ? 'text-rose-400'
                                    : 'text-emerald-400'
                              }`}
                            >
                              {listing?.classification ?? 'UFA'}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-right font-mono">
                            <span className="font-bold text-white">{p.overall}</span>
                            <span className="text-slate-500"> / {p.potential}</span>
                          </td>
                          <td className="py-2 px-2 text-right font-mono text-sky-300 tabular-nums">
                            ${val.expectedAnnualSalaryM.toFixed(1)}M × {val.preferredYears}y
                          </td>
                          <td className="py-2 px-3 text-[11px] font-mono text-slate-400">
                            {interestedAbbrs || 'Quiet market'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Free Agency Negotiation Panel */}
            <div className="xl:col-span-5 bg-[#11151E] border border-slate-800/90 rounded-xl p-4 space-y-3">
              {selectedPlayer && selectedVal && legalOffer ? (
                <>
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-white">{playerFullName(selectedPlayer)}</h3>
                      <p className="text-xs text-slate-400">
                        {selectedPlayer.position} · {selectedPlayer.overall} OVR / {selectedPlayer.potential} POT · Age {selectedPlayer.age} · {selectedListing?.classification ?? 'UFA'}
                      </p>
                    </div>
                    <div className="text-right font-mono">
                      <p className="text-xs font-bold text-sky-300">${selectedVal.expectedAnnualSalaryM.toFixed(1)}M/yr</p>
                      <p className="text-[10px] text-slate-400">{selectedVal.tierLabel}</p>
                    </div>
                  </div>

                  {/* Cap Legality & Player Priorities */}
                  <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3 space-y-1.5 text-xs">
                    <div className="flex justify-between font-mono">
                      <span className="text-slate-400">Your Max Legal Offer</span>
                      <span className="text-emerald-400 font-bold">
                        ${legalOffer.maxSalaryM.toFixed(1)}M × {legalOffer.maxYears}y ({legalOffer.bestMechanism})
                      </span>
                    </div>
                    {selectedListing?.qualifyingOfferM && (
                      <div className="flex justify-between font-mono">
                        <span className="text-slate-400">RFA Qualifying Offer</span>
                        <span className="text-amber-300">${selectedListing.qualifyingOfferM.toFixed(1)}M (Original: {state.nbaTeams[selectedListing.previousTeamId ?? '']?.abbr ?? 'NBA'})</span>
                      </div>
                    )}
                    <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-800/80">
                      Decision Drivers: Money {selectedVal.preferenceWeights.money}% · Winning {selectedVal.preferenceWeights.winning}% · Role {selectedVal.preferenceWeights.role}% · Loyalty {selectedVal.preferenceWeights.loyalty}% · Dev {selectedVal.preferenceWeights.development}%
                    </p>
                  </div>

                  {/* Active Negotiation Feedback */}
                  {activeNegSession && (
                    <div className="bg-[#0B0F17] border border-amber-500/30 rounded-lg p-3 text-xs space-y-1.5">
                      <p className="text-[10px] font-mono uppercase text-amber-400">
                        Negotiation Round {activeNegSession.round}/{activeNegSession.maxRounds} · {activeNegSession.status}
                      </p>
                      <p className="text-slate-200">{activeNegSession.lastResponseText}</p>
                      {activeNegSession.counterTerms && (
                        <button
                          onClick={() => {
                            setOfferSalary(activeNegSession.counterTerms!.annualSalaryM);
                            setOfferYears(activeNegSession.counterTerms!.years);
                            setOfferGtdPct(activeNegSession.counterTerms!.guaranteedPct);
                            setOfferOption(activeNegSession.counterTerms!.option);
                          }}
                          className="text-[11px] text-amber-400 hover:underline font-semibold"
                        >
                          Accept Counter Terms (${activeNegSession.counterTerms.annualSalaryM.toFixed(1)}M × {activeNegSession.counterTerms.years}y)
                        </button>
                      )}
                    </div>
                  )}

                  {/* Offer Builder Controls */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <label className="space-y-1">
                      <span className="text-[10px] uppercase text-slate-400">Year 1 Salary ($M)</span>
                      <input
                        type="number"
                        step="0.5"
                        min="1.2"
                        max={Math.max(65, legalOffer.maxSalaryM)}
                        value={offerSalary}
                        onChange={(e) => setOfferSalary(Number(e.target.value))}
                        className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] uppercase text-slate-400">Years (Max {legalOffer.maxYears})</span>
                      <select
                        value={offerYears}
                        onChange={(e) => setOfferYears(Number(e.target.value))}
                        className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                      >
                        {[1, 2, 3, 4, 5].filter((y) => y <= legalOffer.maxYears).map((y) => (
                          <option key={y} value={y}>{y} Year{y > 1 ? 's' : ''}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] uppercase text-slate-400">Structure</span>
                      <select
                        value={offerStructure}
                        onChange={(e) => setOfferStructure(e.target.value as ContractStructureType)}
                        className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                      >
                        <option value="Ascending">Ascending</option>
                        <option value="Flat">Flat</option>
                        <option value="Descending">Descending</option>
                        <option value="Frontloaded">Frontloaded</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] uppercase text-slate-400">Promised Role</span>
                      <select
                        value={offerRole}
                        onChange={(e) => setOfferRole(e.target.value as PlayerOrgRole)}
                        className="w-full bg-[#0B0F17] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                      >
                        {(['Franchise Player', 'Star', 'Starter', 'Sixth Man', 'Key Rotation', 'Rotation', 'Developmental Prospect', 'Bench'] as PlayerOrgRole[]).map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="flex gap-2">
                    {selectedListing?.classification === 'RFA' &&
                    selectedListing.previousTeamId &&
                    selectedListing.previousTeamId !== state.controlledTeamId ? (
                      <button
                        onClick={() =>
                          runAction((d) =>
                            submitRFAOfferSheetAction(d, {
                              teamId: d.controlledTeamId,
                              playerId: selectedPlayer.id,
                              annualSalaryM: offerSalary,
                              years: Math.max(2, offerYears),
                              structure: offerStructure,
                              guaranteedPct: offerGtdPct,
                              option: offerOption,
                              promisedRole: offerRole,
                              isOfferSheet: true,
                            }),
                          )
                        }
                        className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                      >
                        Submit RFA Offer Sheet (${(offerSalary * Math.max(2, offerYears)).toFixed(1)}M)
                      </button>
                    ) : (
                      <button
                        onClick={() =>
                          runAction((d) => {
                            const res = submitStructuredNegotiationOfferAction(
                              d,
                              {
                                teamId: d.controlledTeamId,
                                playerId: selectedPlayer.id,
                                annualSalaryM: offerSalary,
                                years: offerYears,
                                structure: offerStructure,
                                guaranteedPct: offerGtdPct,
                                option: offerOption,
                                promisedRole: offerRole,
                              },
                              'FreeAgency',
                            );
                            return { ok: res.ok, message: res.message };
                          })
                        }
                        className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                      >
                        Submit Structured Offer (${(offerSalary * offerYears).toFixed(1)}M · {offerStructure})
                      </button>
                    )}
                  </div>

                  {/* Competing Offers */}
                  {selectedListing && selectedListing.competingOffers.length > 0 && (
                    <div className="pt-2 border-t border-slate-800 space-y-1">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">Known Competing Offers</p>
                      {selectedListing.competingOffers.map((co) => (
                        <div key={co.id} className="flex justify-between text-[11px] font-mono text-slate-300 bg-[#0B0F17] px-2.5 py-1 rounded">
                          <span>{state.nbaTeams[co.teamId]?.abbr ?? co.teamId} ({co.role})</span>
                          <span className="text-amber-300">${co.annualSalaryM.toFixed(1)}M × {co.years}y</span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-400">Select a free agent from the market to inspect comparables and negotiate.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: LEAGUE WAIVER WIRE */}
      {subView === 'waivers' && (
        <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400" /> League-Wide 48-Hour Waiver Wire
              </h3>
              <p className="text-xs text-slate-400">
                Claims resolve strictly in reverse-standings priority order across all 30 teams. Unclaimed players clear into Unrestricted Free Agency.
              </p>
            </div>
            <button
              onClick={() =>
                runAction((d) => {
                  const res = processLeagueWaiverWire(d, true);
                  return {
                    ok: true,
                    message: `Waiver wire processed: ${res.claimed} player(s) claimed, ${res.cleared} cleared to UFA.`,
                  };
                })
              }
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white"
            >
              Process Pending Waivers
            </button>
          </div>

          {activeWaivers.length === 0 ? (
            <p className="text-xs text-slate-400 bg-[#0B0F17] border border-slate-800 rounded-lg p-4">
              No players currently on the 48-hour waiver wire. Waived players from any NBA franchise appear here before entering UFA.
            </p>
          ) : (
            <div className="space-y-2">
              {activeWaivers.map((w) => {
                const p = state.players[w.playerId];
                const waivingTeam = state.nbaTeams[w.waivingTeamId];
                const alreadyClaimed = w.claimingTeamIds.includes(state.controlledTeamId);
                return (
                  <div key={w.id} className="flex flex-wrap items-center justify-between gap-3 bg-[#0B0F17] border border-slate-800 rounded-lg p-3 text-xs">
                    <div>
                      <p className="font-semibold text-white">
                        {p ? `${playerFullName(p)} (${p.position} · ${p.overall} OVR · Age ${p.age})` : w.playerId}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Waived by {waivingTeam?.abbr ?? w.waivingTeamId} · Remaining: ${w.remainingSalaryM.toFixed(1)}M × {w.remainingYears}y · Clears Day {w.clearsOnDay} · Claims: {w.claimingTeamIds.length}
                      </p>
                    </div>
                    <button
                      disabled={alreadyClaimed || w.waivingTeamId === state.controlledTeamId}
                      onClick={() => runAction((d) => submitWaiverClaimAction(d, d.controlledTeamId, w.id))}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold text-xs"
                    >
                      {alreadyClaimed ? 'Claim Submitted' : 'Submit Waiver Claim'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: STRUCTURED OFFSEASON CALENDAR & SUMMARY REPORT */}
      {subView === 'offseason' && (
        <div className="space-y-4">
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">Structured NBA Offseason Calendar</h3>
                <p className="text-xs text-slate-400">
                  Current Phase: <strong className="text-amber-400">{hydratedOps.offseasonPhase ? OFFSEASON_PHASE_LABELS[hydratedOps.offseasonPhase] : 'In-Season / Ready for Offseason'}</strong>
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() =>
                    runAction((d) => {
                      const res = advanceOffseasonPhaseAction(d);
                      return { ok: res.ok, message: res.summary };
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                >
                  Advance Offseason Phase
                </button>
                <button
                  onClick={() =>
                    runAction((d) => {
                      generateOffseasonSummaryReport(d);
                      return { ok: true, message: 'Offseason Summary Report refreshed with latest league transactions.' };
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs"
                >
                  Generate Summary Report
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {OFFSEASON_PHASE_ORDER.map((ph, idx) => {
                const done = hydratedOps.completedOffseasonPhases.includes(ph);
                const active = hydratedOps.offseasonPhase === ph;
                return (
                  <div
                    key={ph}
                    className={`rounded-lg border px-3 py-2 text-[11px] ${
                      active
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-300 font-bold'
                        : done
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                          : 'bg-[#0B0F17] border-slate-800 text-slate-400'
                    }`}
                  >
                    <span className="font-mono text-[10px] mr-1.5">{idx + 1}.</span>
                    {OFFSEASON_PHASE_LABELS[ph]}
                  </div>
                );
              })}
            </div>
          </div>

          {latestReport && (
            <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                {latestReport.seasonLabel} League Offseason Summary Report
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3 space-y-1">
                  <p className="font-semibold text-white">Major Signings & RFA Matches</p>
                  {latestReport.majorSignings.length ? (
                    latestReport.majorSignings.slice(0, 5).map((s, i) => <p key={i} className="text-slate-300 text-[11px]">• {s}</p>)
                  ) : (
                    <p className="text-slate-500 text-[11px]">No signings logged yet for this cycle.</p>
                  )}
                </div>
                <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3 space-y-1">
                  <p className="font-semibold text-white">Major Trades & Strategy Pivots</p>
                  {[...latestReport.majorTrades, ...latestReport.strategyPivots].length ? (
                    [...latestReport.majorTrades, ...latestReport.strategyPivots].slice(0, 5).map((s, i) => <p key={i} className="text-slate-300 text-[11px]">• {s}</p>)
                  ) : (
                    <p className="text-slate-500 text-[11px]">No major trades or pivots logged yet.</p>
                  )}
                </div>
                <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3 space-y-1">
                  <p className="font-semibold text-white">Top Draft Selections</p>
                  {latestReport.topDraftPicks.length ? (
                    latestReport.topDraftPicks.slice(0, 5).map((s, i) => <p key={i} className="text-slate-300 text-[11px]">• {s}</p>)
                  ) : (
                    <p className="text-slate-500 text-[11px]">Draft not yet completed for this season.</p>
                  )}
                </div>
                <div className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3 space-y-1">
                  <p className="font-semibold text-white">League Payroll & Tax Leaders</p>
                  {latestReport.majorFinancialShifts.map((s, i) => (
                    <p key={i} className="text-slate-300 font-mono text-[11px]">• {s}</p>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
