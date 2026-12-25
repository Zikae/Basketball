import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Binoculars, Eye, Gavel, Star, UserCheck } from 'lucide-react';
import { FranchiseState, PlayerOrgRole } from '../../types/franchise';
import { getUnifiedTeamMeta, isFreeAgentPlayer, playerFullName } from '../../engine/franchise/franchiseHelpers';
import {
  assignScoutAction,
  estimateFairMarketSalaryM,
  makeDraftSelectionAction,
  reorderDraftBoardAction,
  runAIFreeAgencyWaveAction,
  runNBADraftLotteryAction,
  runPrivateWorkoutAction,
  simRemainingDraftAction,
  simToNextUserDraftPickAction,
  submitFreeAgentOfferAction,
  toggleProspectWatchlistAction,
} from '../../engine/franchise/franchiseTransactionsEngine';
import { FreeAgencyMarketView } from '../../components/leagueOps/FreeAgencyMarketView';

interface FranchiseDraftAndFATabProps {
  state: FranchiseState;
  onUpdateState: (next: FranchiseState) => void;
}

export const FranchiseDraftAndFATab: React.FC<FranchiseDraftAndFATabProps> = ({ state, onUpdateState }) => {
  const [subTab, setSubTab] = useState<'scouting' | 'draft' | 'fa'>(
    state.stage === 'OFFSEASON_LOTTERY' || state.stage === 'OFFSEASON_DRAFT'
      ? 'draft'
      : state.stage === 'OFFSEASON_FREE_AGENCY'
      ? 'fa'
      : 'scouting',
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedFAId, setSelectedFAId] = useState<string>('');
  const [offerSal, setOfferSal] = useState<number>(8.5);
  const [offerYears, setOfferYears] = useState<number>(2);
  const [offerRole, setOfferRole] = useState<PlayerOrgRole>('Key Rotation');

  const sortedProspects = useMemo(
    () => [...state.draftClass].sort((a, b) => a.userBoardRank - b.userBoardRank),
    [state.draftClass],
  );
  const scouts = useMemo(
    () => Object.values(state.staff).filter((s) => s.teamId === state.controlledTeamId && s.role.toLowerCase().includes('scout')),
    [state],
  );
  const freeAgents = useMemo(
    () =>
      state.freeAgentIds
        .map((id) => state.players[id])
        .filter((p) => Boolean(p) && isFreeAgentPlayer(p))
        .sort((a, b) => b.overall - a.overall),
    [state],
  );

  const selectedFA = (selectedFAId ? state.players[selectedFAId] : undefined) ?? freeAgents[0];

  const onTheClockTeamId =
    state.stage === 'OFFSEASON_DRAFT' && state.draftCurrentPick < state.draftOrder.length
      ? state.draftOrder[state.draftCurrentPick]
      : null;
  const isUserOnClock = onTheClockTeamId === state.controlledTeamId;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#11151E] border border-slate-800/90 rounded-xl p-2.5">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'scouting', label: `Scouting & Big Board (${state.draftClass.length})`, icon: <Binoculars className="w-3.5 h-3.5" /> },
            { id: 'draft', label: 'Draft Lottery & Live Room', icon: <Gavel className="w-3.5 h-3.5" /> },
            { id: 'fa', label: `Free Agency Market (${freeAgents.length})`, icon: <UserCheck className="w-3.5 h-3.5" /> },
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

      {/* 1. SCOUTING BOARD */}
      {subTab === 'scouting' && (
        <div className="space-y-4">
          {/* Scout Assignment Strip */}
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-200">Active Scouting Assignments</p>
              <p className="text-[11px] text-slate-400">
                {state.settings.scoutingFogOfWar
                  ? 'Fog-of-War ON: Assign scouts & run private workouts to narrow OVR/POT ranges.'
                  : 'Fog-of-War OFF: Full prospect ratings visible.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {scouts.slice(0, 2).map((sc) => (
                <div key={sc.id} className="flex items-center gap-1.5 bg-[#0B0F17] border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs">
                  <span className="text-amber-400 font-semibold">{sc.name}:</span>
                  <button
                    onClick={() => {
                      onUpdateState(assignScoutAction(state, sc.id, 'REGION', 'US', 'NCAA / US Region'));
                      setNotice(`${sc.name} assigned to US/NCAA scouting circuit (21 days).`);
                    }}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                  >
                    Scout US
                  </button>
                  <button
                    onClick={() => {
                      onUpdateState(assignScoutAction(state, sc.id, 'REGION', 'INTL', 'International / Euro'));
                      setNotice(`${sc.name} assigned to International scouting circuit (21 days).`);
                    }}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                  >
                    Scout INTL
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 bg-[#0C1018]">
                    <th className="py-2.5 px-3">Rank</th>
                    <th className="py-2.5 px-3">Prospect</th>
                    <th className="py-2.5 px-2">Pos</th>
                    <th className="py-2.5 px-2">Origin</th>
                    <th className="py-2.5 px-2 text-right">Est. OVR</th>
                    <th className="py-2.5 px-2 text-right">Est. POT</th>
                    <th className="py-2.5 px-2 text-right">Scouted</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {sortedProspects.slice(0, 35).map((pr) => (
                    <tr key={pr.playerId} className="hover:bg-slate-800/40">
                      <td className="py-2 px-3 font-mono font-bold text-amber-400">#{pr.userBoardRank}</td>
                      <td className="py-2 px-3">
                        <p className="font-semibold text-white">{pr.name}</p>
                        <p className="text-[10px] text-slate-400">{pr.archetype} · Age {pr.age} · {pr.tier}</p>
                      </td>
                      <td className="py-2 px-2 font-mono text-slate-200">{pr.position}</td>
                      <td className="py-2 px-2 text-slate-400">{pr.originTeamName}</td>
                      <td className="py-2 px-2 text-right font-mono text-white">
                        {pr.scoutingProgress >= 95 || !state.settings.scoutingFogOfWar
                          ? pr.trueOverall
                          : `${pr.estimatedOvrMin}–${pr.estimatedOvrMax}`}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-sky-400">
                        {pr.scoutingProgress >= 95 || !state.settings.scoutingFogOfWar
                          ? pr.truePotential
                          : `${pr.estimatedPotMin}–${pr.estimatedPotMax}`}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-emerald-400">{pr.scoutingProgress}%</td>
                      <td className="py-2 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => onUpdateState(reorderDraftBoardAction(state, pr.playerId, 'UP'))}
                            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                            title="Move Up Big Board"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => onUpdateState(reorderDraftBoardAction(state, pr.playerId, 'DOWN'))}
                            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                            title="Move Down Big Board"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => onUpdateState(toggleProspectWatchlistAction(state, pr.playerId))}
                            className={`p-1 rounded ${pr.watchlisted ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-400'}`}
                            title="Toggle Watchlist"
                          >
                            <Star className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => {
                              onUpdateState(runPrivateWorkoutAction(state, pr.playerId));
                              setNotice(`Hosted private workout for ${pr.name} — scouting fog reduced.`);
                            }}
                            disabled={pr.workoutCompleted}
                            className="px-2 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 text-sky-300 text-[11px] font-semibold flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" /> {pr.workoutCompleted ? 'Worked Out' : 'Workout'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. DRAFT LOTTERY & LIVE ROOM */}
      {subTab === 'draft' && (
        <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">{state.seasonYear} Draft Lottery & Draft Room</h2>
              <p className="text-xs text-slate-400">
                Current Stage: <span className="font-mono text-amber-400">{state.stage.replace(/_/g, ' ')}</span>
                {onTheClockTeamId && ` · Pick #${state.draftCurrentPick + 1} On The Clock: ${getUnifiedTeamMeta(state, onTheClockTeamId)?.name ?? onTheClockTeamId}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {state.stage === 'OFFSEASON_LOTTERY' && (
                <button
                  onClick={() => {
                    onUpdateState(runNBADraftLotteryAction(state));
                    setNotice('NBA Draft Lottery completed! Live Draft Room is now open.');
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                >
                  Run Weighted Draft Lottery
                </button>
              )}
              {state.stage === 'OFFSEASON_DRAFT' && (
                <>
                  <button
                    onClick={() => onUpdateState(simToNextUserDraftPickAction(state))}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs"
                  >
                    Sim to My Pick
                  </button>
                  <button
                    onClick={() => onUpdateState(simRemainingDraftAction(state))}
                    className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                  >
                    Sim Remaining Draft
                  </button>
                </>
              )}
            </div>
          </div>

          {state.stage === 'OFFSEASON_DRAFT' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 space-y-2 max-h-[420px] overflow-y-auto pr-1">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  {isUserOnClock ? 'YOU ARE ON THE CLOCK — Select Your Prospect' : 'Available Prospects'}
                </p>
                {sortedProspects.slice(0, 25).map((pr) => (
                  <div key={pr.playerId} className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-white">#{pr.userBoardRank} {pr.name} <span className="font-mono text-amber-400">{pr.position}</span></p>
                      <p className="text-[11px] text-slate-400">{pr.originTeamName} · Est OVR {pr.estimatedOvrMin}–{pr.estimatedOvrMax} · POT {pr.estimatedPotMin}–{pr.estimatedPotMax}</p>
                    </div>
                    {isUserOnClock && (
                      <button
                        onClick={() => {
                          onUpdateState(makeDraftSelectionAction(state, pr.playerId));
                          setNotice(`Drafted ${pr.name}!`);
                        }}
                        className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                      >
                        Draft Player
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="lg:col-span-5 space-y-2 max-h-[420px] overflow-y-auto pr-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-300">Draft Board Results ({state.draftResults.length})</p>
                {state.draftResults.slice().reverse().map((res) => (
                  <div key={res.pick} className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between text-xs">
                    <span>
                      <span className="font-mono text-amber-400 mr-2">#{res.pick}</span>
                      <strong className="text-white">{res.prospectName}</strong> ({res.position}) → {res.teamId.toUpperCase()}
                    </span>
                    <span className="font-mono text-emerald-400">OVR {res.overall} ({res.grade})</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Complete the regular season and playoffs to enter the Draft Lottery & Live Draft Room. During the season, use the Scouting tab to build your Big Board.
            </p>
          )}
        </div>
      )}

      {/* 3. FREE AGENCY */}
      {subTab === 'fa' &&
        (state.activeLeague === 'NBA' ? (
          <FreeAgencyMarketView state={state} onUpdateState={onUpdateState} />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Unrestricted Free Agents ({freeAgents.length})</h2>
              <button
                onClick={() => {
                  onUpdateState(runAIFreeAgencyWaveAction(state));
                  setNotice('AI teams completed a Free Agency signing wave.');
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
              >
                Sim AI FA Wave
              </button>
            </div>
            <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
              {freeAgents.slice(0, 40).map((p) => {
                const fair = estimateFairMarketSalaryM(p);
                const active = selectedFA?.id === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSelectedFAId(p.id);
                      setOfferSal(fair);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-lg border flex items-center justify-between text-xs ${
                      active ? 'bg-amber-500/12 border-amber-500/70' : 'bg-[#0B0F17] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <span className="font-mono text-amber-400 mr-2">{p.position}</span>
                      <span className="font-semibold text-white">{playerFullName(p)}</span>
                      <span className="ml-2 text-slate-400">Age {p.age} · {p.archetype}</span>
                    </div>
                    <span className="font-mono text-slate-200">
                      OVR <strong>{p.overall}</strong> · Est. ${fair.toFixed(1)}M
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#11151E] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Free Agent Contract Offer</h2>
            {selectedFA ? (
              <div className="space-y-3 bg-[#0B0F17] p-4 rounded-lg border border-slate-800">
                <div>
                  <p className="text-base font-bold text-white">{playerFullName(selectedFA)}</p>
                  <p className="text-xs text-slate-400 font-mono">
                    {selectedFA.position} · Age {selectedFA.age} · OVR {selectedFA.overall} / POT {selectedFA.potential}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-slate-400 flex justify-between">
                    <span>Annual Offer</span>
                    <span className="font-mono font-bold text-amber-400">${offerSal.toFixed(1)}M / yr</span>
                  </label>
                  <input
                    type="range"
                    min={0.5}
                    max={52}
                    step={0.5}
                    value={offerSal}
                    onChange={(e) => setOfferSal(Number(e.target.value))}
                    className="w-full mt-1 accent-amber-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Years</label>
                    <select value={offerYears} onChange={(e) => setOfferYears(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#11151E] border border-slate-700 text-xs text-white">
                      {[1, 2, 3, 4].map((y) => <option key={y} value={y}>{y} Year{y > 1 ? 's' : ''}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Promised Role</label>
                    <select value={offerRole} onChange={(e) => setOfferRole(e.target.value as PlayerOrgRole)} className="w-full px-2.5 py-1.5 rounded bg-[#11151E] border border-slate-700 text-xs text-white">
                      {(['Star', 'Starter', 'Sixth Man', 'Key Rotation', 'Rotation', 'Bench'] as PlayerOrgRole[]).map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  onClick={() => {
                    const res = submitFreeAgentOfferAction(state, selectedFA.id, offerSal, offerYears, offerRole);
                    onUpdateState(res.state);
                    setNotice(res.message);
                  }}
                  className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                >
                  Submit Contract Offer (${(offerSal * offerYears).toFixed(1)}M Total)
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-400">No free agents currently available.</p>
            )}
          </div>
        </div>
        ))}
    </div>
  );
};
