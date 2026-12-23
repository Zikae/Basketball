import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Compass,
  GitBranch,
  Lock,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  PathwayEcosystemState,
  PathwayNode,
  PathwayNodeState,
} from '../../types/pathways';
import { buildPlayerPathwayGraph } from '../../engine/pathways/pathwayEcosystemEngine';
import { computeDeduplicatedCareerSummary } from '../../engine/pathways/pathwayValidator';

interface PathwayGraphViewProps {
  state: PathwayEcosystemState;
  onJumpToOffer: (offerId: string) => void;
  onSimulateSeason: () => void;
  onSimulateClubSeason?: (clubAffId: string) => void;
}

const STATE_STYLES: Record<
  PathwayNodeState,
  { border: string; bg: string; label: string; text: string; icon: React.ReactNode }
> = {
  completed: {
    border: 'border-emerald-500/35',
    bg: 'bg-emerald-500/[0.06]',
    label: 'Completed',
    text: 'text-emerald-400',
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
  },
  current: {
    border: 'border-amber-400/70',
    bg: 'bg-amber-500/[0.10]',
    label: 'Current Stage',
    text: 'text-amber-300',
    icon: <Compass className="w-3.5 h-3.5 text-amber-300" />,
  },
  available: {
    border: 'border-sky-400/45',
    bg: 'bg-sky-500/[0.08]',
    label: 'Open Route',
    text: 'text-sky-300',
    icon: <GitBranch className="w-3.5 h-3.5 text-sky-300" />,
  },
  locked: {
    border: 'border-zinc-700/80',
    bg: 'bg-zinc-900/70',
    label: 'Locked / Ineligible',
    text: 'text-zinc-400',
    icon: <Lock className="w-3.5 h-3.5 text-zinc-400" />,
  },
  expired: {
    border: 'border-zinc-800',
    bg: 'bg-zinc-950/60',
    label: 'Expired',
    text: 'text-zinc-500',
    icon: <Clock className="w-3.5 h-3.5 text-zinc-500" />,
  },
  rejected: {
    border: 'border-rose-500/30',
    bg: 'bg-rose-500/[0.05]',
    label: 'Declined',
    text: 'text-rose-400',
    icon: <XCircle className="w-3.5 h-3.5 text-rose-400" />,
  },
  milestone: {
    border: 'border-violet-400/40',
    bg: 'bg-violet-500/[0.08]',
    label: 'Milestone',
    text: 'text-violet-300',
    icon: <Award className="w-3.5 h-3.5 text-violet-300" />,
  },
};

export const PathwayGraphView: React.FC<PathwayGraphViewProps> = ({
  state,
  onJumpToOffer,
  onSimulateSeason,
  onSimulateClubSeason,
}) => {
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>('horizontal');
  const [stageFilter, setStageFilter] = useState<'ALL' | 'ACTIVE_PATH' | 'BRANCHES' | 'MILESTONES'>('ALL');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const user = state.players[state.userPlayerId];
  const elig = state.eligibility[state.userPlayerId];
  const userAffs = state.affiliations[state.userPlayerId] ?? [];
  const secondaryClubAff = userAffs.find(
    (a) => a.status === 'Active' && a.level === 'GRASSROOTS_CLUB' && a.isSecondaryConcurrent,
  );

  const graph = useMemo(() => buildPlayerPathwayGraph(state, state.userPlayerId), [state]);
  const statSummary = useMemo(
    () => computeDeduplicatedCareerSummary(state.seasonStats[state.userPlayerId] ?? []),
    [state.seasonStats, state.userPlayerId],
  );

  const visibleNodes = useMemo(() => {
    if (stageFilter === 'ACTIVE_PATH') {
      return graph.nodes.filter((n) => n.state === 'completed' || n.state === 'current');
    }
    if (stageFilter === 'BRANCHES') {
      return graph.nodes.filter(
        (n) => n.state === 'available' || n.state === 'locked' || n.state === 'expired' || n.state === 'rejected',
      );
    }
    if (stageFilter === 'MILESTONES') {
      return graph.nodes.filter((n) => n.state === 'milestone');
    }
    return graph.nodes;
  }, [graph.nodes, stageFilter]);

  const selectedNode: PathwayNode | null =
    visibleNodes.find((n) => n.id === selectedNodeId) ??
    visibleNodes.find((n) => n.state === 'current') ??
    visibleNodes[0] ??
    null;

  return (
    <div className="space-y-6">
      {/* Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0D1017] border border-white/10 rounded-xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'ACTIVE_PATH', 'BRANCHES', 'MILESTONES'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setStageFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition ${
                stageFilter === f
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800 border border-white/10'
              }`}
            >
              {f === 'ALL'
                ? `All Nodes (${graph.nodes.length})`
                : f === 'ACTIVE_PATH'
                ? 'Active Career Path'
                : f === 'BRANCHES'
                ? 'Routes & Locks'
                : 'Milestones'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setOrientation((o) => (o === 'horizontal' ? 'vertical' : 'horizontal'))}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-white/10 text-zinc-300 hover:text-white"
          >
            Layout: {orientation === 'horizontal' ? 'Horizontal' : 'Vertical'}
          </button>
          {secondaryClubAff && onSimulateClubSeason && (
            <button
              onClick={() => onSimulateClubSeason(secondaryClubAff.id)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/15 border border-sky-400/40 text-sky-300 hover:bg-sky-500/25"
            >
              Sim Summer Club ({secondaryClubAff.organizationName})
            </button>
          )}
          <button
            onClick={onSimulateSeason}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
          >
            Simulate Current Level Season
          </button>
        </div>
      </div>

      {/* Interactive Node Graph Canvas */}
      <div className="bg-[#0D1017] border border-white/10 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-white/10">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Global Player Pathway Map — {user.firstName} {user.lastName}
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Permanent ID <span className="font-mono text-zinc-300">{user.id}</span> · Age {elig.age} ·{' '}
              {elig.gender === 'W' ? "Women's Pathway" : "Men's Pathway"} · Click any node to inspect stats, role, or lock criteria.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-zinc-400">
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-400" />Completed</span>
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400" />Current</span>
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-sky-400" />Open Route</span>
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-zinc-500" />Locked</span>
          </div>
        </div>

        <div
          className={
            orientation === 'horizontal'
              ? 'flex items-stretch gap-3 overflow-x-auto pb-2'
              : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3'
          }
        >
          {visibleNodes.map((node, idx) => {
            const st = STATE_STYLES[node.state];
            const isSelected = selectedNode?.id === node.id;
            return (
              <React.Fragment key={node.id}>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`text-left rounded-xl border p-3.5 transition ${st.border} ${st.bg} ${
                    orientation === 'horizontal' ? 'min-w-[235px] max-w-[255px] shrink-0' : ''
                  } ${isSelected ? 'ring-2 ring-amber-400/70' : 'hover:border-white/30'}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider ${st.text}`}>
                      {st.icon}
                      {st.label}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-400">{node.level.replace(/_/g, ' ')}</span>
                  </div>
                  <div className="text-sm font-semibold text-white leading-snug">{node.label}</div>
                  <div className="text-xs text-zinc-400 mt-0.5 truncate">{node.competitionName}</div>
                  <div className="mt-2.5 pt-2 border-t border-white/10 text-[11px] text-zinc-300 flex items-center justify-between">
                    <span className="font-mono">{node.dateRange}</span>
                    {node.contractStatus && (
                      <span className="text-zinc-400">{node.contractStatus}</span>
                    )}
                  </div>
                </button>
                {orientation === 'horizontal' && idx < visibleNodes.length - 1 && (
                  <div className="flex items-center shrink-0 text-zinc-600">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Selected Node Inspector + Strictly Separated Multi-Level Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-[#0D1017] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Selected Stage Details
            </h4>
            {selectedNode && (
              <span className={`text-xs font-semibold ${STATE_STYLES[selectedNode.state].text}`}>
                {STATE_STYLES[selectedNode.state].label}
              </span>
            )}
          </div>

          {selectedNode ? (
            <div className="space-y-3">
              <div>
                <div className="text-base font-bold text-white">{selectedNode.label}</div>
                <div className="text-xs text-zinc-400">
                  {selectedNode.competitionName} · {selectedNode.dateRange}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-zinc-900/80 border border-white/5 rounded-lg p-2.5">
                  <div className="text-zinc-500">Competition Level</div>
                  <div className="text-zinc-100 font-semibold mt-0.5">{selectedNode.level.replace(/_/g, ' ')}</div>
                </div>
                <div className="bg-zinc-900/80 border border-white/5 rounded-lg p-2.5">
                  <div className="text-zinc-500">Contract / Status</div>
                  <div className="text-zinc-100 font-semibold mt-0.5">{selectedNode.contractStatus ?? 'Eligibility Gate'}</div>
                </div>
              </div>

              {selectedNode.role && (
                <div className="text-xs bg-zinc-900/70 border border-white/5 rounded-lg p-2.5">
                  <span className="text-zinc-500">Tactical Role: </span>
                  <span className="text-amber-300 font-semibold">{selectedNode.role}</span>
                </div>
              )}

              {selectedNode.statSummary && (
                <div className="text-xs bg-zinc-900/70 border border-white/5 rounded-lg p-2.5 text-zinc-200 font-mono">
                  {selectedNode.statSummary}
                </div>
              )}

              {selectedNode.reason && (
                <div className="text-xs bg-zinc-900/90 border border-white/10 rounded-lg p-3 text-zinc-300 leading-relaxed">
                  {selectedNode.reason}
                </div>
              )}

              {selectedNode.state === 'available' && selectedNode.offerId && (
                <button
                  onClick={() => onJumpToOffer(selectedNode.offerId!)}
                  className="w-full py-2 rounded-lg text-xs font-semibold bg-sky-500 text-zinc-950 hover:bg-sky-400 transition"
                >
                  Compare & Respond in Opportunity Inbox
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-zinc-500">Select a node on the pathway map to inspect full stage records.</p>
          )}
        </div>

        {/* Deduplicated Competition-Separated Career Statistics */}
        <div className="lg:col-span-7 bg-[#0D1017] border border-white/10 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h4 className="text-sm font-semibold text-white">Competition-Separated Career Ledger</h4>
              <p className="text-xs text-zinc-400">
                Each level (Club, Scholastic, JUCO, D2/D3/NAIA, D1, G League, Summer League, Intl, NBA/WNBA) stays strictly isolated — zero double counting.
              </p>
            </div>
            <div className="text-right font-mono text-xs text-zinc-300 tabular-nums">
              {statSummary.totalGames} Total GP · {statSummary.totalPoints} PTS
            </div>
          </div>

          {statSummary.uniqueSeasonLines.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/15 p-6 text-center">
              <Sparkles className="w-5 h-5 text-amber-400 mx-auto mb-2" />
              <div className="text-sm font-medium text-zinc-200">No Completed Seasons Logged Yet</div>
              <p className="text-xs text-zinc-400 mt-1">
                Simulate your current level season or a summer grassroots circuit to record isolated official-format statistics.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 text-zinc-400 uppercase text-[11px]">
                    <th className="py-2 pr-3">Season</th>
                    <th className="py-2 pr-3">Organization</th>
                    <th className="py-2 pr-3">Level / Rules</th>
                    <th className="py-2 pr-2 text-right">GP</th>
                    <th className="py-2 pr-2 text-right">PPG</th>
                    <th className="py-2 pr-2 text-right">RPG</th>
                    <th className="py-2 pr-2 text-right">APG</th>
                    <th className="py-2 text-right">FG%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-zinc-200">
                  {statSummary.uniqueSeasonLines.map((line) => (
                    <tr key={line.id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-3 font-mono text-zinc-300">{line.seasonLabel}</td>
                      <td className="py-2.5 pr-3 font-medium text-white">{line.organizationName}</td>
                      <td className="py-2.5 pr-3 text-zinc-400">
                        {line.level.replace(/_/g, ' ')} · <span className="font-mono text-[10px]">{line.rulesetId}</span>
                      </td>
                      <td className="py-2.5 pr-2 text-right">{line.gamesPlayed}</td>
                      <td className="py-2.5 pr-2 text-right font-semibold text-amber-300">{line.ppg.toFixed(1)}</td>
                      <td className="py-2.5 pr-2 text-right">{line.rpg.toFixed(1)}</td>
                      <td className="py-2.5 pr-2 text-right">{line.apg.toFixed(1)}</td>
                      <td className="py-2.5 text-right">{(line.fgPct * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Career Timeline & Pathway Honors */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#0D1017] border border-white/10 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-white mb-3">Career History Timeline</h4>
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {state.timeline.slice(0, 14).map((ev) => (
              <div key={ev.id} className="flex items-start gap-3 text-xs border-b border-white/5 pb-2.5 last:border-0">
                <span className="font-mono text-[11px] text-zinc-500 shrink-0 w-20">{ev.date}</span>
                <div className="min-w-0">
                  <div className="font-semibold text-zinc-100">{ev.title}</div>
                  <div className="text-zinc-400 mt-0.5 leading-relaxed">{ev.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0D1017] border border-white/10 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-semibold text-white">Pathway Milestones & Honors</h4>
            <span className="text-[11px] text-zinc-500">Sim Awards Labeled</span>
          </div>
          <div className="space-y-2 mb-4">
            {state.milestones.map((ms) => (
              <div
                key={ms.id}
                className={`flex items-center justify-between text-xs px-3 py-2 rounded-lg border ${
                  ms.achieved
                    ? 'bg-emerald-500/[0.08] border-emerald-500/30 text-emerald-200'
                    : 'bg-zinc-900/60 border-white/5 text-zinc-400'
                }`}
              >
                <div>
                  <div className="font-semibold">{ms.title}</div>
                  <div className="text-[11px] opacity-80">{ms.description}</div>
                </div>
                <span className="font-mono text-[10px] shrink-0 ml-2">
                  {ms.achieved ? ms.achievedDate ?? 'Achieved' : 'Open'}
                </span>
              </div>
            ))}
          </div>

          {state.pathwayHonors.length > 0 && (
            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                Pathway Honors (Game-Created Awards)
              </div>
              {state.pathwayHonors.slice(0, 4).map((h) => (
                <div key={h.id} className="text-xs bg-amber-500/[0.07] border border-amber-500/25 rounded-lg p-2.5">
                  <div className="font-semibold text-amber-200">{h.awardTitle} · {h.seasonLabel}</div>
                  <div className="text-zinc-300 mt-0.5">{h.summary}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
