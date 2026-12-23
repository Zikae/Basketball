import React, { useState } from 'react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { Sliders, Sparkles, Target, TrendingUp } from 'lucide-react';
import { AttributeKey } from '../../types/basketball';
import {
  PathwayEcosystemState,
  TrainingFocusTemplateId,
} from '../../types/pathways';
import { TRAINING_FOCUS_TEMPLATES } from '../../engine/pathways/developmentAndScoutingEngine';

interface DevelopmentCenterPanelProps {
  state: PathwayEcosystemState;
  onUpdateFocus: (primary: TrainingFocusTemplateId, secondary: TrainingFocusTemplateId) => void;
  onSandboxUpgrade: (attrKey: AttributeKey, value: number) => void;
  onRunTrainingTick: () => void;
}

const SANDBOX_QUICK_ATTRS: { key: AttributeKey; label: string }[] = [
  { key: 'threePointShot', label: 'Three-Point Shot' },
  { key: 'midRangeShot', label: 'Mid-Range Shot' },
  { key: 'drivingLayup', label: 'Driving Layup' },
  { key: 'ballHandle', label: 'Ball Handle' },
  { key: 'passVision', label: 'Pass Vision' },
  { key: 'perimeterDefense', label: 'Perimeter Defense' },
  { key: 'interiorDefense', label: 'Interior Defense' },
  { key: 'defensiveRebound', label: 'Defensive Rebound' },
  { key: 'speed', label: 'Speed' },
  { key: 'basketballIQ', label: 'Basketball IQ' },
];

export const DevelopmentCenterPanel: React.FC<DevelopmentCenterPanelProps> = ({
  state,
  onUpdateFocus,
  onSandboxUpgrade,
  onRunTrainingTick,
}) => {
  const user = state.players[state.userPlayerId];
  const dev = state.development[state.userPlayerId];
  const [showSandbox, setShowSandbox] = useState(false);

  if (!user || !dev) return null;

  const t = dev.tendencies;
  const tendencyBars = [
    { label: 'Three-Point Rate', value: t.threePointRate },
    { label: 'Rim Attack Freq', value: t.rimAttackFreq },
    { label: 'Catch & Shoot', value: t.catchAndShootFreq },
    { label: 'Pull-Up Creation', value: t.pullUpFreq },
    { label: 'PnR Ball Handler', value: t.pnrBallHandlerFreq },
    { label: 'Transition Involvement', value: t.transitionFreq },
    { label: 'Switch Willingness', value: t.switchWillingness },
    { label: 'Help Defense Aggr.', value: t.helpDefenseAggression },
  ];

  return (
    <div className="space-y-6">
      {/* Top Role Identity & Development Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-[#0D1017] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                Scouting Identity Card
              </div>
              <h3 className="text-lg font-bold text-white mt-0.5">
                {user.firstName} {user.lastName} · {user.position}
              </h3>
              <p className="text-xs text-zinc-400">
                Archetype Profile: {dev.archetype.replace(/_/g, ' ')}
              </p>
            </div>
            <div className="text-right tabular-nums">
              <div className="text-2xl font-black text-white">{user.overall}</div>
              <div className="text-[11px] text-zinc-400">Current OVR</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-zinc-900/80 border border-white/5 rounded-lg p-3">
              <div className="text-zinc-500">Primary Role</div>
              <div className="font-semibold text-amber-300 mt-0.5">{dev.primaryRole}</div>
            </div>
            <div className="bg-zinc-900/80 border border-white/5 rounded-lg p-3">
              <div className="text-zinc-500">Secondary Role</div>
              <div className="font-semibold text-zinc-100 mt-0.5">{dev.secondaryRole}</div>
            </div>
            <div className="bg-zinc-900/80 border border-white/5 rounded-lg p-3">
              <div className="text-zinc-500">Defensive Matchup Role</div>
              <div className="font-semibold text-zinc-100 mt-0.5">{dev.defensiveMatchupRole}</div>
            </div>
            <div className="bg-zinc-900/80 border border-white/5 rounded-lg p-3">
              <div className="text-zinc-500">System Role Fit</div>
              <div className="font-semibold text-emerald-400 mt-0.5 tabular-nums">{dev.roleFitScore} / 100</div>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-zinc-300 mb-2">Signature Skill Packages</div>
            <div className="space-y-1.5">
              {dev.signaturePackages.map((pkg) => (
                <div
                  key={pkg}
                  className="text-xs bg-zinc-900/70 border border-white/5 rounded-lg px-3 py-1.5 text-zinc-200 flex items-center gap-2"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{pkg}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Individual Development Plan & Focus Selector */}
        <div className="lg:col-span-7 bg-[#0D1017] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-400" />
                Individual Development Plan (IDP)
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Targeted skill progression with diminishing returns above 84 — hidden ceiling is never guaranteed.
              </p>
            </div>
            <button
              onClick={onRunTrainingTick}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 transition"
            >
              Run Focused Training Block
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                Primary Training Focus
              </label>
              <select
                value={dev.plan.primaryFocus}
                onChange={(e) => onUpdateFocus(e.target.value as TrainingFocusTemplateId, dev.plan.secondaryFocus)}
                className="w-full bg-zinc-950 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
              >
                {Object.values(TRAINING_FOCUS_TEMPLATES).map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.label} ({tpl.targetGroup})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-zinc-400 mt-1.5">
                {TRAINING_FOCUS_TEMPLATES[dev.plan.primaryFocus].description}
              </p>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                Secondary Training Focus
              </label>
              <select
                value={dev.plan.secondaryFocus}
                onChange={(e) => onUpdateFocus(dev.plan.primaryFocus, e.target.value as TrainingFocusTemplateId)}
                className="w-full bg-zinc-950 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
              >
                {Object.values(TRAINING_FOCUS_TEMPLATES).map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.label} ({tpl.targetGroup})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-zinc-400 mt-1.5">
                {TRAINING_FOCUS_TEMPLATES[dev.plan.secondaryFocus].description}
              </p>
            </div>
          </div>

          <div className="bg-zinc-900/70 border border-white/5 rounded-lg p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-zinc-300">
              <span className="font-semibold">Objective Progress</span>
              <span className="font-mono text-emerald-400">{dev.plan.progressPct}%</span>
            </div>
            <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-400" style={{ width: `${dev.plan.progressPct}%` }} />
            </div>
            <div className="text-zinc-300 pt-1">{dev.plan.staffAssessment}</div>
          </div>
        </div>
      </div>

      {/* Skill History Chart + Tendencies */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#0D1017] border border-white/10 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-400" />
                Skill Progression History ({dev.skillHistory.length} checkpoints)
              </h4>
              <p className="text-xs text-zinc-400">
                Tracks actual measured attribute blocks over time without fabricating unrecorded points.
              </p>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dev.skillHistory} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="date" tick={{ fill: '#9ca3af', fontSize: 11 }} />
                <YAxis domain={[50, 99]} tick={{ fill: '#9ca3af', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#090B10',
                    border: '1px solid rgba(255,255,255,0.15)',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line type="monotone" dataKey="overall" name="OVR" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="shooting" name="Shooting" stroke="#38bdf8" strokeWidth={1.8} dot={false} />
                <Line type="monotone" dataKey="defense" name="Defense" stroke="#10b981" strokeWidth={1.8} dot={false} />
                <Line type="monotone" dataKey="iq" name="IQ" stroke="#a78bfa" strokeWidth={1.8} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0D1017] border border-white/10 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-semibold text-white">Behavioral Tendency Profile</h4>
            <span className="text-[11px] font-mono text-zinc-400">
              {t.sampleGames} GP · {t.confidencePct}% conf.
            </span>
          </div>
          <div className="space-y-2.5">
            {tendencyBars.map((bar) => (
              <div key={bar.label} className="text-xs">
                <div className="flex justify-between text-zinc-300 mb-1 tabular-nums">
                  <span>{bar.label}</span>
                  <span className="font-mono text-zinc-400">{bar.value}</span>
                </div>
                <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                  <div className="h-full bg-sky-400/80" style={{ width: `${bar.value}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Staff Development Reports + Preserved Unlimited Sandbox Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#0D1017] border border-white/10 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-white mb-3">Coaching & Development Staff Reports</h4>
          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {dev.reports.map((rep) => (
              <div key={rep.id} className="bg-zinc-900/70 border border-white/5 rounded-lg p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-zinc-400">{rep.date} · {rep.seasonLabel}</span>
                  <span className="font-semibold text-emerald-400">
                    Grade {rep.practiceGrade} · {rep.roleEffectiveness}
                  </span>
                </div>
                <div className="text-zinc-200">{rep.outlook}</div>
                <div className="text-[11px] text-zinc-400">
                  <span className="text-emerald-300">Improved:</span> {rep.improvedAreas.join(', ')}
                  {rep.plateauOrRegressed.length > 0 && (
                    <>
                      {' · '}
                      <span className="text-rose-400">Plateau/Dip:</span> {rep.plateauOrRegressed.join(', ')}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0D1017] border border-white/10 rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-400" />
                Unlimited Sandbox Upgrades
              </h4>
              <p className="text-xs text-zinc-400 mt-0.5">
                Preserved from Parts 1–5 — customize any skill directly alongside natural progression.
              </p>
            </div>
            <button
              onClick={() => setShowSandbox((v) => !v)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 border border-white/15 text-amber-300 hover:bg-zinc-800"
            >
              {showSandbox ? 'Hide Sliders' : 'Open Sliders'}
            </button>
          </div>

          {showSandbox && (
            <div className="space-y-2.5 mt-3 max-h-60 overflow-y-auto pr-1">
              {SANDBOX_QUICK_ATTRS.map((item) => {
                const val = user.attributes[item.key];
                return (
                  <div key={item.key} className="text-xs">
                    <div className="flex justify-between text-zinc-300 mb-1 tabular-nums">
                      <span>{item.label}</span>
                      <span className="font-mono text-amber-300 font-semibold">{val}</span>
                    </div>
                    <input
                      type="range"
                      min={35}
                      max={99}
                      value={val}
                      onChange={(e) => onSandboxUpgrade(item.key, Number(e.target.value))}
                      className="w-full accent-amber-400"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
