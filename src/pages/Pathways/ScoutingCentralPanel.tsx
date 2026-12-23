import React, { useMemo, useState } from 'react';
import { Eye, Radar, Search, Star, UserCheck } from 'lucide-react';
import {
  PathwayEcosystemState,
  PathwayLevel,
  ScoutingRegionId,
} from '../../types/pathways';

interface ScoutingCentralPanelProps {
  state: PathwayEcosystemState;
  onToggleWatchlist: (playerId: string) => void;
  onAssignScout: (scoutId: string, playerId: string) => void;
  onDiscoverHidden: () => void;
}

export const ScoutingCentralPanel: React.FC<ScoutingCentralPanelProps> = ({
  state,
  onToggleWatchlist,
  onAssignScout,
  onDiscoverHidden,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [posFilter, setPosFilter] = useState<string>('ALL');
  const [watchlistOnly, setWatchlistOnly] = useState(false);
  const [selectedScoutId, setSelectedScoutId] = useState(state.scouts[0]?.id ?? '');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(state.userPlayerId);

  const prospects = useMemo(() => {
    return Object.values(state.aiLifecycles).filter((lc) => {
      if (watchlistOnly && !state.watchlistPlayerIds.includes(lc.playerId)) return false;
      if (regionFilter !== 'ALL' && lc.region !== regionFilter) return false;
      if (levelFilter !== 'ALL' && lc.currentLevel !== levelFilter) return false;
      if (posFilter !== 'ALL' && lc.position !== posFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !lc.playerName.toLowerCase().includes(q) &&
          !lc.currentOrgName.toLowerCase().includes(q) &&
          !lc.arcTag.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [state.aiLifecycles, state.watchlistPlayerIds, watchlistOnly, regionFilter, levelFilter, posFilter, searchQuery]);

  const hiddenCount = useMemo(
    () => Object.values(state.aiLifecycles).filter((l) => !l.retired && !l.discoveredByUser && l.visibilityScore < 45).length,
    [state.aiLifecycles],
  );

  const reportsForSelected = useMemo(
    () => state.scoutingReports.filter((r) => r.playerId === selectedPlayerId),
    [state.scoutingReports, selectedPlayerId],
  );

  const regions: ScoutingRegionId[] = [
    'US_NORTHEAST',
    'US_SOUTH',
    'US_MIDWEST',
    'US_WEST',
    'CANADA',
    'LATIN_AMERICA',
    'EUROPE_WEST',
    'EUROPE_EAST',
    'AFRICA',
    'ASIA',
    'OCEANIA',
  ];

  const levels: PathwayLevel[] = [
    'GRASSROOTS_CLUB',
    'PREP_SCHOOL',
    'POSTGRAD_PREP',
    'JUCO',
    'NCAA_D3',
    'NAIA',
    'NCAA_D2',
    'NCAA_D1',
    'NCAA_W_D1',
    'INTL_ACADEMY',
    'INTL_RESERVE',
    'INTL_DOMESTIC_PRO',
    'INTL_CONTINENTAL_PRO',
    'G_LEAGUE',
    'NBA',
    'WNBA',
    'RETIRED',
  ];

  return (
    <div className="space-y-6">
      {/* Scouting Controls & Hidden Prospect Discovery Banner */}
      <div className="bg-[#0D1017] border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search prospects, orgs, arcs..."
              className="bg-zinc-950 border border-white/15 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white w-56"
            />
          </div>

          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200"
          >
            <option value="ALL">All Regions</option>
            {regions.map((r) => (
              <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
            ))}
          </select>

          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200"
          >
            <option value="ALL">All Levels</option>
            {levels.map((l) => (
              <option key={l} value={l}>{l.replace(/_/g, ' ')}</option>
            ))}
          </select>

          <select
            value={posFilter}
            onChange={(e) => setPosFilter(e.target.value)}
            className="bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200"
          >
            <option value="ALL">All Pos</option>
            {['PG', 'SG', 'SF', 'PF', 'C'].map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <button
            onClick={() => setWatchlistOnly((w) => !w)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
              watchlistOnly
                ? 'bg-amber-500 text-zinc-950 border-amber-400'
                : 'bg-zinc-900 text-zinc-300 border-white/10'
            }`}
          >
            Watchlist ({state.watchlistPlayerIds.length})
          </button>
        </div>

        <button
          onClick={onDiscoverHidden}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-500 text-zinc-950 hover:bg-sky-400 transition"
        >
          <Radar className="w-3.5 h-3.5" />
          Scan Hidden Prospects ({hiddenCount} Undiscovered)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Global Prospect Board & Autonomous AI Lifecycles */}
        <div className="lg:col-span-7 bg-[#0D1017] border border-white/10 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Global Scouting Board & Autonomous AI Careers</h3>
              <p className="text-xs text-zinc-400">
                Watchlists follow permanent player IDs across transfers, call-ups, and retirements.
              </p>
            </div>
            <button
              onClick={() => setSelectedPlayerId(state.userPlayerId)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                selectedPlayerId === state.userPlayerId
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                  : 'bg-zinc-900 border-white/10 text-zinc-300'
              }`}
            >
              Inspect My Scouting File
            </button>
          </div>

          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="sticky top-0 bg-[#0D1017] border-b border-white/10 text-[11px] uppercase text-zinc-400">
                <tr>
                  <th className="py-2 pr-2">Prospect</th>
                  <th className="py-2 pr-2">Level & Club</th>
                  <th className="py-2 pr-2">Arc / Status</th>
                  <th className="py-2 pr-2 text-right">Age</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {prospects.map((lc) => {
                  const watched = state.watchlistPlayerIds.includes(lc.playerId);
                  const isSel = selectedPlayerId === lc.playerId;
                  return (
                    <tr
                      key={lc.playerId}
                      onClick={() => setSelectedPlayerId(lc.playerId)}
                      className={`cursor-pointer transition ${isSel ? 'bg-amber-500/[0.08]' : 'hover:bg-white/[0.02]'}`}
                    >
                      <td className="py-2.5 pr-2">
                        <div className="font-semibold text-white flex items-center gap-1.5">
                          <span>{lc.playerName}</span>
                          <span className="text-[10px] font-mono text-zinc-400">{lc.position}</span>
                          {!lc.discoveredByUser && lc.visibilityScore < 45 && (
                            <span className="text-[10px] text-sky-400 font-semibold">Sleeper</span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-500">{lc.region.replace(/_/g, ' ')}</div>
                      </td>
                      <td className="py-2.5 pr-2">
                        <div className="text-zinc-200">{lc.currentOrgName}</div>
                        <div className="text-[11px] text-zinc-500">{lc.currentLevel.replace(/_/g, ' ')} · {lc.contractStatus}</div>
                      </td>
                      <td className="py-2.5 pr-2">
                        <div className="text-zinc-300">{lc.retired ? lc.postPlayingRole : lc.arcTag}</div>
                        <div className="text-[11px] text-zinc-500 truncate max-w-[170px]">
                          {lc.careerMoves[lc.careerMoves.length - 1]}
                        </div>
                      </td>
                      <td className="py-2.5 pr-2 text-right text-zinc-300">{lc.age}</td>
                      <td className="py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onToggleWatchlist(lc.playerId)}
                            title="Toggle permanent-ID watchlist"
                            className={`p-1.5 rounded-md border ${
                              watched
                                ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                                : 'bg-zinc-900 border-white/10 text-zinc-400 hover:text-white'
                            }`}
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onAssignScout(selectedScoutId, lc.playerId)}
                            className="px-2 py-1 rounded-md text-[11px] font-semibold bg-zinc-900 border border-white/15 text-sky-300 hover:bg-sky-500/15"
                          >
                            Scout
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Multi-Scout Disagreeing Reports + Uncertainty Bands */}
        <div className="lg:col-span-5 bg-[#0D1017] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                <Eye className="w-4 h-4 text-amber-400" />
                Front-Office Scouting Dossier
              </h4>
              <p className="text-xs text-zinc-400">
                Scouts retain distinct biases and uncertainty bands — hidden ceilings are never leaked as exact numbers.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedScoutId}
              onChange={(e) => setSelectedScoutId(e.target.value)}
              className="flex-1 min-w-0 bg-zinc-950 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200"
            >
              {state.scouts.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name} ({sc.regionSpecialty.replace(/_/g, ' ')} · {sc.biasStyle})
                </option>
              ))}
            </select>
            <button
              onClick={() => onAssignScout(selectedScoutId, selectedPlayerId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 text-zinc-950 hover:bg-amber-400 shrink-0"
            >
              <UserCheck className="w-3.5 h-3.5" />
              File New Report
            </button>
          </div>

          {reportsForSelected.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/15 p-5 text-center text-xs text-zinc-400">
              No scout observations filed for this player yet. Assign a scout above to build an uncertainty-band evaluation.
            </div>
          ) : (
            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
              {reportsForSelected.map((rep) => (
                <div key={rep.id} className="bg-zinc-900/80 border border-white/10 rounded-lg p-3.5 text-xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-white">{rep.scoutName}</div>
                      <div className="text-[11px] text-zinc-400">
                        {rep.organizationName} · Lens: <span className="text-amber-300">{rep.scoutBias}</span>
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px] text-zinc-400">
                      <div>{rep.date}</div>
                      <div>{rep.sampleGamesObserved} GP · {rep.confidencePct}% conf.</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 tabular-nums">
                    <div className="bg-zinc-950/90 border border-white/5 rounded p-2">
                      <div className="text-[10px] uppercase text-zinc-500">Current Ability Band</div>
                      <div className="text-sm font-bold text-white">
                        {rep.abilityRange[0]} – {rep.abilityRange[1]}
                      </div>
                    </div>
                    <div className="bg-zinc-950/90 border border-white/5 rounded p-2">
                      <div className="text-[10px] uppercase text-zinc-500">Projected Potential Band</div>
                      <div className="text-sm font-bold text-sky-300">
                        {rep.potentialRange[0]} – {rep.potentialRange[1]}
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] text-zinc-300">
                    <span className="text-zinc-500">Projected Role:</span> {rep.projectedRole} ({rep.positionalFit})
                  </div>
                  <div className="text-[11px] text-emerald-300">
                    Strengths: {rep.strengths.join(' · ')}
                  </div>
                  <div className="text-[11px] text-rose-300">
                    Concerns: {rep.weaknesses.join(' · ')}
                  </div>
                  <div className="text-[11px] text-zinc-400 leading-relaxed">{rep.notes}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
