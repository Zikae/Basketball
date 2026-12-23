import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Briefcase, ShieldCheck, Users } from 'lucide-react';
import { Player, Position } from '../../types/basketball';
import { FranchiseState, PlayerOrgRole } from '../../types/franchise';
import { playerFullName } from '../../engine/franchise/franchiseHelpers';
import {
  analyzeRosterNeeds,
  evaluateMultiFactorPlayerValue,
  setPlayerRoleAndPromiseAction,
  toggleAffiliateAssignmentAction,
  toggleInactiveStatusAction,
  updateDepthChartAction,
} from '../../engine/franchise/franchiseTacticsAndRoster';
import { getTeamRosterPlayers, toggleTradeBlockAction } from '../../engine/franchise/franchiseTransactionsEngine';

interface FranchiseRosterTabProps {
  state: FranchiseState;
  onUpdateState: (next: FranchiseState) => void;
}

const POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
const ORG_ROLES: PlayerOrgRole[] = [
  'Franchise Player',
  'Star',
  'Starter',
  'Sixth Man',
  'Key Rotation',
  'Rotation',
  'Developmental Prospect',
  'Bench',
  'Emergency Depth',
];

export const FranchiseRosterTab: React.FC<FranchiseRosterTabProps> = ({ state, onUpdateState }) => {
  const [sortBy, setSortBy] = useState<'overall' | 'potential' | 'age' | 'salary' | 'ppg' | 'value'>('overall');
  const [posFilter, setPosFilter] = useState<string>('ALL');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [lineupPreset, setLineupPreset] = useState<'closing' | 'defensive' | 'smallBall' | 'big' | 'shooting' | 'development'>('closing');

  const teamId = state.controlledTeamId;
  const dc = state.depthCharts[teamId];
  const roster = useMemo(() => getTeamRosterPlayers(state, teamId), [state, teamId]);
  const needs = useMemo(() => analyzeRosterNeeds(roster), [roster]);

  const sortedRoster = useMemo(() => {
    const filtered = posFilter === 'ALL' ? roster : roster.filter((p) => p.position === posFilter);
    return [...filtered].sort((a, b) => {
      if (sortBy === 'overall') return b.overall - a.overall;
      if (sortBy === 'potential') return b.potential - a.potential;
      if (sortBy === 'age') return a.age - b.age;
      if (sortBy === 'salary') return (b.contract?.annualSalaryM ?? 0) - (a.contract?.annualSalaryM ?? 0);
      if (sortBy === 'value') return evaluateMultiFactorPlayerValue(b).tradeMarketValue - evaluateMultiFactorPlayerValue(a).tradeMarketValue;
      const aPpg = a.seasonStats.gamesPlayed ? a.seasonStats.points / a.seasonStats.gamesPlayed : 0;
      const bPpg = b.seasonStats.gamesPlayed ? b.seasonStats.points / b.seasonStats.gamesPlayed : 0;
      return bPpg - aPpg;
    });
  }, [roster, posFilter, sortBy]);

  const inspectedPlayer: Player | undefined =
    (selectedPlayerId ? state.players[selectedPlayerId] : undefined) ?? sortedRoster[0];
  const inspectedVal = inspectedPlayer ? evaluateMultiFactorPlayerValue(inspectedPlayer) : null;

  const setStarterAtPos = (pos: Position, playerId: string) => {
    onUpdateState(
      updateDepthChartAction(state, teamId, (cur) => ({
        ...cur,
        starters: { ...cur.starters, [pos]: playerId },
        minuteTargets: { ...cur.minuteTargets, [playerId]: Math.max(28, cur.minuteTargets[playerId] ?? 30) },
      })),
    );
  };

  const totalTargetMin = roster.reduce((s, p) => s + (dc?.minuteTargets[p.id] ?? 0), 0);

  return (
    <div className="space-y-5">
      {/* Top Row: Starting 5 Depth Chart + Situational Lineups */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" /> Starting Lineup & Rotation Targets
            </h2>
            <span className={`font-mono text-xs ${Math.abs(totalTargetMin - 240) <= 15 ? 'text-emerald-400' : 'text-amber-400'}`}>
              Allocated: {totalTargetMin} / {state.activeLeague === 'NBA' ? 240 : 200} min
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            {POSITIONS.map((pos) => {
              const currentId = dc?.starters[pos] ?? '';
              const p = state.players[currentId];
              return (
                <div key={pos} className="bg-[#0B0F17] border border-slate-800 rounded-lg p-3">
                  <span className="text-[10px] font-mono font-bold text-amber-400 uppercase">{pos} Starter</span>
                  <select
                    value={currentId}
                    onChange={(e) => setStarterAtPos(pos, e.target.value)}
                    className="w-full mt-1.5 px-2 py-1.5 rounded bg-[#11151E] border border-slate-700 text-xs text-white"
                  >
                    {roster.map((cand) => (
                      <option key={cand.id} value={cand.id}>
                        {playerFullName(cand)} ({cand.overall})
                      </option>
                    ))}
                  </select>
                  {p && (
                    <p className="mt-1.5 text-[11px] font-mono text-slate-400">
                      OVR <span className="text-white font-bold">{p.overall}</span> · {dc?.minuteTargets[p.id] ?? 32}m
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Situational Lineups */}
        <div className="lg:col-span-5 bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Situational Lineups</h2>
            <select
              value={lineupPreset}
              onChange={(e) => setLineupPreset(e.target.value as typeof lineupPreset)}
              className="px-2.5 py-1 rounded bg-[#0B0F17] border border-slate-700 text-xs text-white"
            >
              <option value="closing">Closing 5</option>
              <option value="defensive">Defensive Stop Unit</option>
              <option value="smallBall">Small-Ball Pace</option>
              <option value="big">Twin-Tower / Big</option>
              <option value="shooting">5-Out Shooting</option>
              <option value="development">Youth Development</option>
            </select>
          </div>
          <div className="space-y-1.5">
            {(dc?.situationalLineups[lineupPreset] ?? []).map((pid, idx) => {
              const p = state.players[pid];
              if (!p) return null;
              return (
                <div key={`${pid}_${idx}`} className="flex items-center justify-between px-3 py-1.5 rounded bg-[#0B0F17] border border-slate-800/70 text-xs">
                  <span className="text-white font-medium">
                    <span className="font-mono text-amber-400 mr-2">{p.position}</span>
                    {playerFullName(p)}
                  </span>
                  <span className="font-mono text-slate-400">
                    OVR {p.overall} · 3PT {p.attributes.threePointShot} · DEF {Math.round((p.attributes.perimeterDefense + p.attributes.interiorDefense) / 2)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Dense Roster Table + Multi-Factor Valuation Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-[#11151E] border border-slate-800/90 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Active Organization Roster ({roster.length})</h2>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex bg-[#0B0F17] rounded-lg border border-slate-800 p-0.5 text-[11px]">
                {['ALL', ...POSITIONS].map((pos) => (
                  <button
                    key={pos}
                    onClick={() => setPosFilter(pos)}
                    className={`px-2 py-1 rounded font-mono ${posFilter === pos ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'}`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setSortBy(sortBy === 'overall' ? 'value' : sortBy === 'value' ? 'salary' : 'overall')}
                className="px-2.5 py-1.5 rounded-lg bg-[#0B0F17] border border-slate-800 text-xs text-slate-300 flex items-center gap-1"
              >
                <ArrowUpDown className="w-3.5 h-3.5" /> Sort: {sortBy.toUpperCase()}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 bg-[#0C1018]">
                  <th className="py-2.5 px-3">Player</th>
                  <th className="py-2.5 px-2">Pos</th>
                  <th className="py-2.5 px-2 text-right">Age</th>
                  <th className="py-2.5 px-2 text-right">OVR</th>
                  <th className="py-2.5 px-2 text-right">POT</th>
                  <th className="py-2.5 px-2 text-right">Val</th>
                  <th className="py-2.5 px-2 text-right">Min</th>
                  <th className="py-2.5 px-2 text-right">{state.activeLeague === 'NCAA' ? 'Class' : 'Contract'}</th>
                  <th className="py-2.5 px-2 text-right">PPG / RPG / APG</th>
                  <th className="py-2.5 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {sortedRoster.map((p) => {
                  const val = evaluateMultiFactorPlayerValue(p);
                  const gp = Math.max(1, p.seasonStats.gamesPlayed);
                  const ppg = p.seasonStats.gamesPlayed ? (p.seasonStats.points / gp).toFixed(1) : '—';
                  const rpg = p.seasonStats.gamesPlayed ? (p.seasonStats.rebounds / gp).toFixed(1) : '—';
                  const apg = p.seasonStats.gamesPlayed ? (p.seasonStats.assists / gp).toFixed(1) : '—';
                  const isAffiliate = dc?.affiliateIds.includes(p.id);
                  const isInactive = dc?.inactiveIds.includes(p.id);
                  const onBlock = state.tradeBlockPlayerIds.includes(p.id);
                  const active = inspectedPlayer?.id === p.id;

                  return (
                    <tr
                      key={p.id}
                      onClick={() => setSelectedPlayerId(p.id)}
                      className={`cursor-pointer transition ${active ? 'bg-amber-500/10' : 'hover:bg-slate-800/40'}`}
                    >
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-white">{playerFullName(p)}</p>
                        <p className="text-[10px] text-slate-400">{dc?.playerRoles[p.id] ?? p.archetype}</p>
                      </td>
                      <td className="py-2.5 px-2 font-mono text-amber-400">{p.position}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">{p.age}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-white">{p.overall}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-sky-400">{p.potential}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-400">{val.tradeMarketValue}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">{dc?.minuteTargets[p.id] ?? 0}m</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                        {state.activeLeague === 'NCAA'
                          ? p.classYear ?? 'FR'
                          : p.contract
                          ? `$${p.contract.annualSalaryM.toFixed(1)}M (${p.contract.yearsRemaining}y)`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                        {ppg} / {rpg} / {apg}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[10px]">
                        {p.injury ? (
                          <span className="text-rose-400">INJ ({p.injury.gamesRemaining}g)</span>
                        ) : isAffiliate ? (
                          <span className="text-sky-400">AFFILIATE</span>
                        ) : isInactive ? (
                          <span className="text-slate-500">INACTIVE</span>
                        ) : onBlock ? (
                          <span className="text-amber-400">TRADE BLOCK</span>
                        ) : (
                          <span className="text-emerald-400">ACTIVE</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Player Role, Minutes, Affiliate, Trade Block & Multi-Factor Valuation */}
        <div className="lg:col-span-4 space-y-4">
          {inspectedPlayer && inspectedVal && (
            <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[11px] font-mono uppercase text-amber-400">
                    #{inspectedPlayer.jerseyNumber} · {inspectedPlayer.position} · Age {inspectedPlayer.age}
                  </p>
                  <h3 className="text-lg font-bold text-white">{playerFullName(inspectedPlayer)}</h3>
                  <p className="text-xs text-slate-400">{inspectedPlayer.archetype}</p>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-mono font-black text-white">{inspectedPlayer.overall}</span>
                  <span className="block text-[10px] font-mono text-sky-400">POT {inspectedPlayer.potential}</span>
                </div>
              </div>

              {/* Role & Minutes Controls */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Organizational Role</label>
                  <select
                    value={dc?.playerRoles[inspectedPlayer.id] ?? 'Rotation'}
                    onChange={(e) =>
                      onUpdateState(
                        setPlayerRoleAndPromiseAction(
                          state,
                          teamId,
                          inspectedPlayer.id,
                          e.target.value as PlayerOrgRole,
                          dc?.minuteTargets[inspectedPlayer.id] ?? 20,
                          false,
                        ),
                      )
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-white"
                  >
                    {ORG_ROLES.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Target Minutes / Game</span>
                    <span className="font-mono font-bold text-amber-400">{dc?.minuteTargets[inspectedPlayer.id] ?? 18} min</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={dc?.minuteTargets[inspectedPlayer.id] ?? 18}
                    onChange={(e) =>
                      onUpdateState(
                        setPlayerRoleAndPromiseAction(
                          state,
                          teamId,
                          inspectedPlayer.id,
                          dc?.playerRoles[inspectedPlayer.id] ?? 'Rotation',
                          Number(e.target.value),
                          false,
                        ),
                      )
                    }
                    className="w-full accent-amber-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() =>
                      onUpdateState(
                        setPlayerRoleAndPromiseAction(
                          state,
                          teamId,
                          inspectedPlayer.id,
                          dc?.playerRoles[inspectedPlayer.id] ?? 'Starter',
                          dc?.minuteTargets[inspectedPlayer.id] ?? 28,
                          true,
                        ),
                      )
                    }
                    className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-white"
                  >
                    Make Role Promise
                  </button>
                  <button
                    onClick={() => onUpdateState(toggleAffiliateAssignmentAction(state, teamId, inspectedPlayer.id))}
                    className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-sky-300"
                  >
                    {dc?.affiliateIds.includes(inspectedPlayer.id) ? 'Recall from Affiliate' : 'Assign G League / Res.'}
                  </button>
                  <button
                    onClick={() => onUpdateState(toggleInactiveStatusAction(state, teamId, inspectedPlayer.id))}
                    className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-300"
                  >
                    {dc?.inactiveIds.includes(inspectedPlayer.id) ? 'Activate Player' : 'Set Inactive / Rest'}
                  </button>
                  {state.activeLeague !== 'NCAA' && (
                    <button
                      onClick={() => onUpdateState(toggleTradeBlockAction(state, inspectedPlayer.id))}
                      className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold ${
                        state.tradeBlockPlayerIds.includes(inspectedPlayer.id)
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-amber-300'
                      }`}
                    >
                      {state.tradeBlockPlayerIds.includes(inspectedPlayer.id) ? 'On Trade Block ✓' : 'Put on Trade Block'}
                    </button>
                  )}
                </div>
              </div>

              {/* Multi-Factor Trade Valuation Inspector */}
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Multi-Factor Asset Value
                  </span>
                  <span className="font-mono text-sm font-black text-emerald-400">{inspectedVal.tradeMarketValue}/99</span>
                </div>
                <p className="text-xs font-semibold text-white">{inspectedVal.summary}</p>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-[#0B0F17] p-2.5 rounded-lg border border-slate-800">
                  <div>On-Court: <span className="text-white">{inspectedVal.onCourtImpact}</span></div>
                  <div>Upside: <span className="text-sky-400">{inspectedVal.longTermUpside}</span></div>
                  <div>Contract: <span className="text-emerald-400">{inspectedVal.contractValue}</span></div>
                  <div>Durability: <span className="text-amber-400">{inspectedVal.durabilityScore}</span></div>
                </div>
                <ul className="space-y-1 text-[11px] text-slate-400">
                  {inspectedVal.factors.map((f, idx) => (
                    <li key={idx}>• {f}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Positional Balance */}
          <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">Positional Depth & Profile</h3>
            <div className="grid grid-cols-5 gap-2 text-center font-mono text-xs mb-2">
              {POSITIONS.map((pos) => (
                <div key={pos} className="bg-[#0B0F17] border border-slate-800 rounded p-2">
                  <div className="text-slate-500 text-[10px]">{pos}</div>
                  <div className="text-white font-bold">{needs.positionCounts[pos]}</div>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[11px] font-mono text-slate-400">
              <span>Avg Age: {needs.avgAge}</span>
              <span>Spacing: {needs.spacingScore}</span>
              <span>Defense: {needs.defenseScore}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
