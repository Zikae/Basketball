import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Layers, ShieldCheck } from 'lucide-react';
import { FranchiseState } from '../../types/franchise';
import { evaluateDraftPickTradeValue } from '../../engine/leagueOps';

interface DraftPickManagerViewProps {
  state: FranchiseState;
}

export const DraftPickManagerView: React.FC<DraftPickManagerViewProps> = ({ state }) => {
  const [selectedTeamId, setSelectedTeamId] = useState<string>(state.controlledTeamId);

  const teams = useMemo(
    () => Object.values(state.nbaTeams).sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [state.nbaTeams],
  );

  const ownedPicks = useMemo(
    () =>
      state.draftPicks
        .filter((pk) => pk.ownerTeamId === selectedTeamId && !pk.conveyedSeasonYear && pk.year >= state.seasonYear)
        .sort((a, b) => a.year - b.year || a.round - b.round),
    [state.draftPicks, selectedTeamId, state.seasonYear],
  );

  const owedAwayPicks = useMemo(
    () =>
      state.draftPicks
        .filter(
          (pk) =>
            pk.originalTeamId === selectedTeamId &&
            pk.ownerTeamId !== selectedTeamId &&
            !pk.conveyedSeasonYear &&
            pk.year >= state.seasonYear,
        )
        .sort((a, b) => a.year - b.year || a.round - b.round),
    [state.draftPicks, selectedTeamId, state.seasonYear],
  );

  const acquiredPicks = ownedPicks.filter((pk) => pk.originalTeamId !== selectedTeamId);
  const firstRoundOwned = ownedPicks.filter((pk) => pk.round === 1).length;
  const secondRoundOwned = ownedPicks.filter((pk) => pk.round === 2).length;

  return (
    <div className="space-y-4">
      {/* Header & Team Selector */}
      <div className="bg-[#11151E] border border-slate-800/90 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-400" /> Permanent Draft-Pick Asset Ledger & Protections
          </h3>
          <p className="text-xs text-slate-400">
            Tracks multi-year ownership, Top-3/5/10/Lottery/Top-20 protections, swap rights, and conditional rollovers across seasons.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedTeamId}
            onChange={(e) => setSelectedTeamId(e.target.value)}
            className="bg-[#0B0F17] border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
          >
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.abbr} — {t.fullName} {t.id === state.controlledTeamId ? '(You)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Future 1st-Round Picks', value: String(firstRoundOwned), tone: 'text-amber-400' },
          { label: 'Future 2nd-Round Picks', value: String(secondRoundOwned), tone: 'text-sky-300' },
          { label: 'Acquired Outside Picks', value: String(acquiredPicks.length), tone: 'text-emerald-400' },
          { label: 'Own Picks Owed Out', value: String(owedAwayPicks.length), tone: owedAwayPicks.length > 0 ? 'text-rose-400' : 'text-slate-300' },
        ].map((k) => (
          <div key={k.label} className="bg-[#11151E] border border-slate-800/90 rounded-xl p-3.5">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">{k.label}</p>
            <p className={`text-xl font-mono font-bold mt-1 ${k.tone}`}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Owned Picks Table */}
      <div className="bg-[#11151E] border border-slate-800/90 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" /> Owned Future Draft Capital ({ownedPicks.length})
          </h4>
          <span className="text-[11px] font-mono text-slate-400">Stepien Rule enforced on consecutive 1st-round trades</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0C1018] border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 px-4">Year</th>
                <th className="py-2.5 px-3">Round</th>
                <th className="py-2.5 px-3">Origin</th>
                <th className="py-2.5 px-3">Protection / Swap</th>
                <th className="py-2.5 px-3">Rollover & Provenance Notes</th>
                <th className="py-2.5 px-4 text-right">Trade Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {ownedPicks.map((pk) => {
                const orig = state.nbaTeams[pk.originalTeamId];
                const isExternal = pk.originalTeamId !== selectedTeamId;
                const val = evaluateDraftPickTradeValue(state, pk, selectedTeamId);
                return (
                  <tr key={pk.id} className="hover:bg-slate-800/30">
                    <td className="py-2.5 px-4 font-mono font-bold text-white">{pk.year}</td>
                    <td className="py-2.5 px-3 font-mono text-amber-300">Round {pk.round}</td>
                    <td className="py-2.5 px-3">
                      <span className={isExternal ? 'text-emerald-400 font-semibold' : 'text-slate-300'}>
                        {orig?.abbr ?? pk.originalTeamId} {isExternal ? '(Acquired)' : '(Own)'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-200">
                      {pk.protection}
                      {pk.isSwap && (
                        <span className="ml-2 text-sky-400 font-mono text-[10px]">
                          [SWAP w/ {state.nbaTeams[pk.swapPartnerTeamId ?? '']?.abbr ?? pk.swapPartnerTeamId}]
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-400">
                      {pk.conditionsNote ??
                        (pk.transferHistory?.length
                          ? pk.transferHistory[pk.transferHistory.length - 1].note
                          : 'Standard conveyance')}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-white">{val}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Picks Owed Out */}
      {owedAwayPicks.length > 0 && (
        <div className="bg-[#11151E] border border-rose-900/40 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800">
            <h4 className="text-xs font-bold uppercase tracking-wider text-rose-300 flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4" /> Outgoing Draft Obligations Owed to Other Teams ({owedAwayPicks.length})
            </h4>
          </div>
          <div className="p-3 space-y-2">
            {owedAwayPicks.map((pk) => {
              const owner = state.nbaTeams[pk.ownerTeamId];
              return (
                <div key={pk.id} className="flex items-center justify-between bg-[#0B0F17] border border-slate-800 rounded-lg px-3 py-2 text-xs">
                  <span>
                    <strong className="font-mono text-white">{pk.year} R{pk.round}</strong> owed to{' '}
                    <strong className="text-rose-300">{owner?.fullName ?? pk.ownerTeamId}</strong> ({pk.protection})
                  </span>
                  <span className="text-[11px] text-slate-400">{pk.conditionsNote ?? 'Conveys if protection not triggered'}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
