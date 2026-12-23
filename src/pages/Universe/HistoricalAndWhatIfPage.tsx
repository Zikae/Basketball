import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, GitBranch, History, Play, Scale, Sparkles } from 'lucide-react';
import { CompetitionRulesetId } from '../../types/basketball';
import { HistoricalEraId, UniverseBranch } from '../../types/universe';
import { HISTORICAL_ERAS, WHAT_IF_SCENARIOS } from '../../data/historical/historicalErasData';
import {
  applyTimelineMovePlayer,
  applyTimelineRatingShift,
  applyTimelineRulesetChange,
  cloneUniverseBranch,
  compareTimelines,
  createBaseHistoricalBranch,
  createBranchFromWhatIfScenario,
  simulateHistoricalBranchSeason,
} from '../../engine/historical/historicalAndWhatIfEngine';

interface HistoricalAndWhatIfPageProps {
  branches: UniverseBranch[];
  activeBranchId: string;
  onUpdateBranches: (nextBranches: UniverseBranch[], nextActiveId: string, unlockAchId?: string) => void;
}

export const HistoricalAndWhatIfPage: React.FC<HistoricalAndWhatIfPageProps> = ({
  branches,
  activeBranchId,
  onUpdateBranches,
}) => {
  const [simSeed, setSimSeed] = useState(1);
  const [compareBranchId, setCompareBranchId] = useState<string>('');
  const [editPlayerId, setEditPlayerId] = useState<string>('');
  const [editTargetTeamId, setEditTargetTeamId] = useState<string>('');
  const [editRatingDelta, setEditRatingDelta] = useState<number>(6);

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === activeBranchId) ?? branches[0],
    [branches, activeBranchId],
  );

  const eraMeta = useMemo(
    () => HISTORICAL_ERAS.find((e) => e.id === activeBranch?.eraId) ?? HISTORICAL_ERAS[2],
    [activeBranch],
  );

  const branchTeams = useMemo(() => (activeBranch ? Object.values(activeBranch.teams) : []), [activeBranch]);
  const branchStars = useMemo(
    () =>
      activeBranch
        ? Object.values(activeBranch.players)
            .filter((p) => p.provenanceClass === 'historical_verified')
            .sort((a, b) => b.overall - a.overall)
        : [],
    [activeBranch],
  );

  const selectedEditPlayer =
    (activeBranch && activeBranch.players[editPlayerId]) ? activeBranch.players[editPlayerId] : branchStars[0];
  const selectedTargetTeam =
    (activeBranch && activeBranch.teams[editTargetTeamId]) ? activeBranch.teams[editTargetTeamId] : branchTeams[0];

  const handleLoadEra = (eraId: HistoricalEraId) => {
    const existing = branches.find((b) => b.eraId === eraId && b.parentBranchId === null);
    if (existing) {
      onUpdateBranches(branches, existing.id);
      return;
    }
    const created = createBaseHistoricalBranch(eraId);
    onUpdateBranches([created, ...branches], created.id);
  };

  const handleSimulateActive = () => {
    if (!activeBranch) return;
    const { updatedBranch } = simulateHistoricalBranchSeason(activeBranch, 700 + simSeed * 23);
    setSimSeed((s) => s + 1);
    onUpdateBranches(
      branches.map((b) => (b.id === updatedBranch.id ? updatedBranch : b)),
      updatedBranch.id,
    );
  };

  const handleCloneBranch = () => {
    if (!activeBranch) return;
    const cloned = cloneUniverseBranch(activeBranch, `${activeBranch.name} — Alt #${branches.length + 1}`);
    onUpdateBranches([cloned, ...branches], cloned.id, 'ach_what_if_branch');
  };

  const handleLaunchWhatIf = (scenarioId: string) => {
    const scenario = WHAT_IF_SCENARIOS.find((s) => s.id === scenarioId);
    if (!scenario) return;
    // Ensure base branch exists and is simulated for instant side-by-side comparison!
    let nextBranches = [...branches];
    let base = nextBranches.find((b) => b.eraId === scenario.eraId && b.parentBranchId === null);
    if (!base) {
      base = createBaseHistoricalBranch(scenario.eraId);
      nextBranches = [base, ...nextBranches];
    }
    if (!base.lastSimResult) {
      const simBase = simulateHistoricalBranchSeason(base, 711);
      base = simBase.updatedBranch;
      nextBranches = nextBranches.map((b) => (b.id === base!.id ? base! : b));
    }

    const altRaw = createBranchFromWhatIfScenario(scenarioId, base);
    const { updatedBranch: altSim } = simulateHistoricalBranchSeason(altRaw, 711);
    nextBranches = [altSim, ...nextBranches];
    setCompareBranchId(base.id);
    onUpdateBranches(nextBranches, altSim.id, 'ach_what_if_branch');
  };

  const handleMovePlayer = () => {
    if (!activeBranch || !selectedEditPlayer || !selectedTargetTeam) return;
    const edited = applyTimelineMovePlayer(activeBranch, selectedEditPlayer.id, selectedTargetTeam.id);
    onUpdateBranches(
      branches.map((b) => (b.id === edited.id ? edited : b)),
      edited.id,
    );
  };

  const handleShiftRating = () => {
    if (!activeBranch || !selectedEditPlayer) return;
    const edited = applyTimelineRatingShift(activeBranch, selectedEditPlayer.id, editRatingDelta);
    onUpdateBranches(
      branches.map((b) => (b.id === edited.id ? edited : b)),
      edited.id,
    );
  };

  const handleSwitchRuleset = (rid: CompetitionRulesetId) => {
    if (!activeBranch) return;
    const edited = applyTimelineRulesetChange(activeBranch, rid);
    onUpdateBranches(
      branches.map((b) => (b.id === edited.id ? edited : b)),
      edited.id,
    );
  };

  const comparePeer = useMemo(() => {
    if (!activeBranch) return null;
    if (compareBranchId) {
      const found = branches.find((b) => b.id === compareBranchId);
      if (found && found.id !== activeBranch.id) return found;
    }
    if (activeBranch.parentBranchId) {
      return branches.find((b) => b.id === activeBranch.parentBranchId) ?? null;
    }
    return branches.find((b) => b.id !== activeBranch.id && b.eraId === activeBranch.eraId) ?? null;
  }, [branches, activeBranch, compareBranchId]);

  const divergence = useMemo(() => {
    if (!activeBranch || !comparePeer) return null;
    return compareTimelines(comparePeer, activeBranch);
  }, [activeBranch, comparePeer]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">
            Historical Eras &amp; What-If Alternate Universes
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Era-Authentic Rulesets (incl. 1976–77 Zero-3PT) · Season-Specific Ratings · Isolated Timeline Branching &amp; Divergence Comparison
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={handleSimulateActive}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Sim Active Timeline
          </button>
          <button
            onClick={handleCloneBranch}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-sm font-medium transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GitBranch className="w-4 h-4 text-sky-400" />
            Branch Independent Timeline
          </button>
        </div>
      </div>

      {/* Era Picker Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {HISTORICAL_ERAS.map((era) => {
          const isCurrent = activeBranch?.eraId === era.id;
          return (
            <button
              key={era.id}
              onClick={() => handleLoadEra(era.id)}
              className={`p-2.5 rounded-lg border text-left transition cursor-pointer ${
                isCurrent
                  ? 'bg-amber-500/10 border-amber-500/50 text-amber-200'
                  : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="text-[11px] font-mono tabular-nums text-slate-400">{era.seasonLabel}</div>
              <div className="text-[13px] font-semibold text-slate-100 mt-0.5 leading-snug">
                {era.label.replace(/^\d{4}–\d{2}\s+/, '')}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {era.threePointLineActive ? `3PT Rate ${era.targetThreeRatePct}%` : 'No 3-Point Line'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Branch Selector + Curated What-If Templates */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 space-y-4">
          {/* Active Timeline Card */}
          {activeBranch && (
            <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <div className="text-xs text-slate-400">
                    Active Universe Branch · Ruleset: <span className="text-amber-300 font-mono">{activeBranch.rulesetId}</span>
                  </div>
                  <h2 className="text-base font-bold text-slate-100 mt-0.5">{activeBranch.name}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">{eraMeta.rulesSummary}</p>
                </div>
                <select
                  value={activeBranch.id}
                  onChange={(e) => onUpdateBranches(branches, e.target.value)}
                  className="px-3 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100 text-xs max-w-[240px]"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.rulesetId})
                    </option>
                  ))}
                </select>
              </div>

              {/* Season Simulation Output */}
              {activeBranch.lastSimResult ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
                    <div className="p-3 rounded bg-slate-950/60 border border-slate-800">
                      <div className="text-[11px] font-sans text-slate-400">Champion</div>
                      <div className="text-xs font-sans font-bold text-amber-300 mt-0.5 truncate">
                        {activeBranch.lastSimResult.championTeamName}
                      </div>
                    </div>
                    <div className="p-3 rounded bg-slate-950/60 border border-slate-800">
                      <div className="text-[11px] font-sans text-slate-400">Season MVP</div>
                      <div className="text-xs font-sans font-bold text-slate-100 mt-0.5 truncate">
                        {activeBranch.lastSimResult.mvpName}
                      </div>
                    </div>
                    <div className="p-3 rounded bg-slate-950/60 border border-slate-800">
                      <div className="text-[11px] font-sans text-slate-400">League Avg PPG</div>
                      <div className="text-sm font-bold text-emerald-400 mt-0.5">
                        {activeBranch.lastSimResult.leagueAvgPpg}
                      </div>
                    </div>
                    <div className="p-3 rounded bg-slate-950/60 border border-slate-800">
                      <div className="text-[11px] font-sans text-slate-400">3PA Rate / 3PA-g</div>
                      <div className="text-sm font-bold text-sky-400 mt-0.5">
                        {activeBranch.lastSimResult.leagueThreeRatePct}% ({activeBranch.lastSimResult.leagueAvg3pa})
                      </div>
                    </div>
                  </div>

                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-400 border-b border-slate-800">
                        <th className="py-2">Franchise</th>
                        <th className="py-2 text-right">Sim W–L</th>
                        <th className="py-2 text-right">Real Hist W</th>
                        <th className="py-2 text-right">Delta</th>
                        <th className="py-2 text-right">PPG</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                      {activeBranch.lastSimResult.standings.map((row) => (
                        <tr key={row.teamId}>
                          <td className="py-2 font-sans font-medium text-slate-100">{row.teamName}</td>
                          <td className="py-2 text-right text-slate-100">{row.wins}–{row.losses}</td>
                          <td className="py-2 text-right text-slate-400">{row.historicalWins}</td>
                          <td
                            className={`py-2 text-right ${
                              row.winDelta > 0 ? 'text-emerald-400' : row.winDelta < 0 ? 'text-rose-400' : 'text-slate-400'
                            }`}
                          >
                            {row.winDelta > 0 ? `+${row.winDelta}` : row.winDelta}
                          </td>
                          <td className="py-2 text-right text-slate-300">{row.ppg}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-slate-400">
                    Click &ldquo;Sim Active Timeline&rdquo; to simulate this era under <strong>{activeBranch.rulesetId}</strong> rules and compare projected records against real history.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {branchTeams.map((t) => (
                      <div key={t.id} className="p-2.5 rounded bg-slate-950/60 border border-slate-800 text-xs flex justify-between">
                        <div>
                          <div className="font-semibold text-slate-100">{t.fullName}</div>
                          <div className="text-slate-500">Real {t.historicalWins}–{t.historicalLosses} · {t.historicalResult}</div>
                        </div>
                        <span className="font-mono tabular-nums text-amber-300 font-bold">{t.teamOverall}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Timeline Editor */}
              <div className="pt-3 border-t border-slate-800 space-y-3">
                <h3 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-sky-400" />
                  Timeline Editor (Edits Active Branch Only — Parent Branch Remains Untouched)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={selectedEditPlayer?.id ?? ''}
                    onChange={(e) => setEditPlayerId(e.target.value)}
                    className="px-2.5 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 text-xs"
                  >
                    {branchStars.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.firstName} {p.lastName} ({p.overall} OVR · {activeBranch.teams[p.teamId]?.abbr})
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedTargetTeam?.id ?? ''}
                    onChange={(e) => setEditTargetTeamId(e.target.value)}
                    className="px-2.5 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 text-xs"
                  >
                    {branchTeams.map((t) => (
                      <option key={t.id} value={t.id}>Move to {t.fullName}</option>
                    ))}
                  </select>
                  <button
                    onClick={handleMovePlayer}
                    className="px-3 py-2 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium cursor-pointer"
                  >
                    Apply Player Move
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-400">Health / Rating Shift:</span>
                  <input
                    type="number"
                    min={-15}
                    max={15}
                    value={editRatingDelta}
                    onChange={(e) => setEditRatingDelta(Number(e.target.value))}
                    className="w-16 px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100 font-mono tabular-nums"
                  />
                  <button
                    onClick={handleShiftRating}
                    className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 cursor-pointer"
                  >
                    Shift OVR
                  </button>
                  <span className="text-slate-400 ml-2">Era Ruleset:</span>
                  <select
                    value={activeBranch.rulesetId}
                    onChange={(e) => handleSwitchRuleset(e.target.value as CompetitionRulesetId)}
                    className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  >
                    <option value="ERA_1970S_PRE3PT">1970s Pre-3PT (0 3PA)</option>
                    <option value="ERA_1980S_NBA">1980s Golden Era</option>
                    <option value="ERA_1990S_PHYSICAL">1990s Physical Era</option>
                    <option value="ERA_2000S_DEADBALL">2000s Deadball Era</option>
                    <option value="ERA_2010S_PACE_SPACE">2010s Pace &amp; Space</option>
                    <option value="ERA_2020S_MODERN">2020s Modern Five-Out</option>
                  </select>
                </div>
                <div className="text-[11px] text-slate-500 space-y-0.5">
                  {activeBranch.divergenceLog.slice(-3).map((entry, idx) => (
                    <div key={idx}>• {entry}</div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Curated What-If Scenarios & Side-by-Side Comparison */}
        <div className="xl:col-span-5 space-y-4">
          {/* Side-by-Side Comparison */}
          <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Scale className="w-4 h-4 text-emerald-400" />
              Side-by-Side Timeline Divergence Comparison
            </h2>
            {divergence ? (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded bg-slate-950/60 border border-slate-800">
                    <div className="text-slate-400">Baseline</div>
                    <div className="font-semibold text-slate-100 truncate">{divergence.baseBranchName}</div>
                    <div className="text-amber-300 mt-1">Champ: {divergence.baseChampion}</div>
                    <div className="text-slate-400">MVP: {divergence.baseMvp}</div>
                  </div>
                  <div className="p-2.5 rounded bg-emerald-950/30 border border-emerald-700/40">
                    <div className="text-emerald-400">Alternate Timeline</div>
                    <div className="font-semibold text-slate-100 truncate">{divergence.altBranchName}</div>
                    <div className="text-amber-300 mt-1">Champ: {divergence.altChampion}</div>
                    <div className="text-slate-400">MVP: {divergence.altMvp}</div>
                  </div>
                </div>
                <div className="space-y-1 text-slate-300">
                  {divergence.narrativePoints.map((pt, i) => (
                    <div key={i}>• {pt}</div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Launch any What-If scenario below (or simulate two branches of the same era) to inspect exact championship, MVP, win-total, and 3PT-rate divergence side by side.
              </p>
            )}
          </div>

          {/* Curated What-If Templates */}
          <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              Curated What-If Scenario Templates
            </h2>
            <div className="space-y-2.5">
              {WHAT_IF_SCENARIOS.map((sc) => (
                <div
                  key={sc.id}
                  className="p-3 rounded bg-slate-950/60 border border-slate-800 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-slate-100">{sc.title}</div>
                    <div className="text-[11px] text-slate-400">{sc.summary}</div>
                    <div className="text-[11px] text-sky-400">{sc.divergenceNote}</div>
                  </div>
                  <button
                    onClick={() => handleLaunchWhatIf(sc.id)}
                    className="px-2.5 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Run What-If
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-3.5 text-xs text-slate-400 flex items-start gap-2">
            <History className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <span>{eraMeta.provenanceNotes}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
