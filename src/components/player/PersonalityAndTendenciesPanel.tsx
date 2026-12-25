import React, { useMemo, useState } from 'react';
import { AlertTriangle, Brain, Lock, Sliders, Sparkles } from 'lucide-react';
import {
  buildPersonalityPreview,
  computePersonalityEffects,
  createDefaultPersonalityProfile,
  PERSONALITY_TRAIT_META,
  RoleConflictResolutionChoice,
} from '../../engine/player/personalityEngine';
import {
  buildSignaturePlaystyleProfile,
  createDefaultTendencyProfile,
  TENDENCY_CATEGORIES,
  TendencyKey,
} from '../../engine/player/tendenciesEngine';
import { CareerState } from '../../types/basketball';

interface PersonalityAndTendenciesPanelProps {
  state: CareerState;
  onUpdateCheatTendency: (key: TendencyKey, value: number) => void;
  onResolveRoleConflict: (conflictId: string, choice: RoleConflictResolutionChoice) => string;
}

export const PersonalityAndTendenciesPanel: React.FC<PersonalityAndTendenciesPanelProps> = ({
  state,
  onUpdateCheatTendency,
  onResolveRoleConflict,
}) => {
  const user = state.players[state.myPlayer.playerId];
  const [activeTendencyGroup, setActiveTendencyGroup] = useState(TENDENCY_CATEGORIES[0].id);
  const [conflictToast, setConflictToast] = useState<string | null>(null);

  const isCheatMode = (state.careerMode ?? state.myPlayer.careerMode ?? 'STANDARD') === 'CHEAT_SANDBOX';

  const personality = useMemo(
    () => (user ? (user.personalityProfile ?? createDefaultPersonalityProfile(user)) : null),
    [user],
  );
  const tendencies = useMemo(
    () =>
      user
        ? (user.tendencyProfile ?? createDefaultTendencyProfile(user.position, user.attributes, user.archetype))
        : null,
    [user],
  );
  const effects = useMemo(
    () => (personality ? computePersonalityEffects(personality) : null),
    [personality],
  );
  const preview = useMemo(
    () => (personality ? buildPersonalityPreview(personality) : null),
    [personality],
  );
  const signature = useMemo(
    () => (user ? buildSignaturePlaystyleProfile(user) : null),
    [user],
  );

  if (!user || !personality || !tendencies || !effects || !preview || !signature) return null;

  const openConflicts = (state.myPlayer.activeRoleConflicts ?? []).filter((c) => !c.resolved);
  const activeGroup =
    TENDENCY_CATEGORIES.find((g) => g.id === activeTendencyGroup) ?? TENDENCY_CATEGORIES[0];

  const handleResolve = (conflictId: string, choice: RoleConflictResolutionChoice) => {
    const summary = onResolveRoleConflict(conflictId, choice);
    setConflictToast(summary);
  };

  return (
    <div className="space-y-6" data-testid="personality-tendencies-panel">
      {/* Active Role / Coach Conflict Banner */}
      {openConflicts.length > 0 && (
        <div className="bg-amber-950/35 border border-amber-500/45 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
            <AlertTriangle className="w-4 h-4" />
            Active Locker-Room / Role Tension ({openConflicts.length})
          </div>
          {openConflicts.map((c) => (
            <div key={c.id} className="bg-[#0D1017] border border-white/10 rounded-md p-4 space-y-3">
              <div>
                <div className="text-sm font-bold text-white">
                  {c.title} · <span className="text-amber-300">{c.severity} Priority</span>
                </div>
                <p className="text-xs text-slate-300 mt-1">{c.description}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['coach_meeting', 'Hold Coach Meeting'],
                    ['film_alignment', 'Complete Film Alignment'],
                    ['accept_role', 'Commit to Team Role'],
                    ['push_usage', 'Push for More Touches'],
                  ] as [RoleConflictResolutionChoice, string][]
                ).map(([choice, label]) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => handleResolve(c.id, choice)}
                    className="px-3 py-1.5 rounded bg-white/10 hover:bg-amber-500 hover:text-slate-950 text-xs font-semibold text-white transition-colors"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {conflictToast && (
        <div className="px-4 py-3 rounded-md bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200 flex items-center justify-between">
          <span>{conflictToast}</span>
          <button type="button" onClick={() => setConflictToast(null)} className="text-slate-400 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      {/* 16-Dimension Personality Profile */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Brain className="w-4 h-4" />
              16-Dimension Personality &amp; Behavioral Profile
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              {preview.leadershipStyle}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{preview.lockerRoomStyle}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono tabular-nums shrink-0">
            <div className="bg-[#0D1017] border border-white/10 rounded px-3 py-2">
              <div className="text-[10px] text-slate-400 font-sans">Training Gain</div>
              <div className="text-sm font-bold text-emerald-400">
                ×{effects.trainingAdherenceMultiplier.toFixed(2)}
              </div>
            </div>
            <div className="bg-[#0D1017] border border-white/10 rounded px-3 py-2">
              <div className="text-[10px] text-slate-400 font-sans">Role Learning</div>
              <div className="text-sm font-bold text-sky-400">
                ×{effects.roleLearningSpeedMultiplier.toFixed(2)}
              </div>
            </div>
            <div className="bg-[#0D1017] border border-white/10 rounded px-3 py-2">
              <div className="text-[10px] text-slate-400 font-sans">Interview Mod</div>
              <div className="text-sm font-bold text-amber-400">
                {effects.mediaInterviewBonus >= 0 ? '+' : ''}
                {effects.mediaInterviewBonus}
              </div>
            </div>
            <div className="bg-[#0D1017] border border-white/10 rounded px-3 py-2">
              <div className="text-[10px] text-slate-400 font-sans">Conflict Risk</div>
              <div className="text-sm font-bold text-rose-300">
                {Math.round(effects.roleConflictRisk * 100)}%
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {PERSONALITY_TRAIT_META.map((meta) => {
            const val = personality[meta.key];
            return (
              <div
                key={meta.key}
                className="bg-[#0D1017] border border-white/10 rounded-md p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">{meta.label}</span>
                  <span
                    className={`font-mono tabular-nums font-bold ${
                      val >= 82 ? 'text-amber-400' : val >= 68 ? 'text-emerald-400' : 'text-slate-300'
                    }`}
                  >
                    {val}
                  </span>
                </div>
                <div className="h-1.5 bg-[#090B10] rounded overflow-hidden">
                  <div className="h-full bg-amber-500" style={{ width: `${val}%` }} />
                </div>
                <div className="text-[10px] text-slate-500 flex justify-between">
                  <span>{meta.lowLabel}</span>
                  <span>{meta.highLabel}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10 text-xs">
          <div className="space-y-1.5">
            <div className="text-emerald-400 font-semibold uppercase tracking-wider text-[11px]">
              Training &amp; Coaching Fit
            </div>
            <p className="text-slate-300">• {preview.trainingStrengths}</p>
            <p className="text-slate-300">• {preview.preferredCoachingEnvironment}</p>
          </div>
          <div className="space-y-1.5">
            <div className="text-amber-400 font-semibold uppercase tracking-wider text-[11px]">
              Role Expectations &amp; Watchouts
            </div>
            <p className="text-slate-300">• {preview.roleExpectations}</p>
            <p className="text-slate-300">• {preview.potentialChallenges}</p>
          </div>
        </div>
      </div>

      {/* Signature Playstyle & Tendencies 2.0 */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Sliders className="w-4 h-4" />
              Tendencies 2.0 · Possession Decision Profile
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              {signature.primaryScoringZone} · {signature.passingStyle}
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {signature.preferredShotType} · {signature.preferredFinishingMethod} · {signature.defensiveIdentity}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px] shrink-0">
            <div className="px-2.5 py-1.5 rounded bg-[#0D1017] border border-white/10 text-slate-300">
              Glass: <span className="text-white font-semibold">{signature.reboundingHabit}</span>
            </div>
            <div className="px-2.5 py-1.5 rounded bg-[#0D1017] border border-amber-500/35 text-amber-300 font-semibold">
              {signature.clutchProfile}
            </div>
          </div>
        </div>

        {!isCheatMode && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-md bg-[#0D1017] border border-white/10 text-xs text-slate-300">
            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong className="text-white">Standard Mode:</strong> Direct tendency sliders are locked after creation. Shape your on-court habits organically using <strong className="text-amber-300">Habit &amp; Tendency Goals</strong> in the Development Center.
            </span>
          </div>
        )}

        {isCheatMode && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-md bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>Cheat / Sandbox Mode Active:</strong> Live tendency sliders are unlocked and directly modify possession simulation decisions.
            </span>
          </div>
        )}

        {/* Tendency Category Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {TENDENCY_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveTendencyGroup(cat.id)}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                activeTendencyGroup === cat.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0D1017] border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {cat.label} ({cat.sliders.length})
            </button>
          ))}
        </div>

        {/* Sliders / Gauges Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {activeGroup.sliders.map((spec) => {
            const val = tendencies[spec.key];
            return (
              <div
                key={spec.key}
                className="bg-[#0D1017] border border-white/10 rounded-md p-3 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{spec.label}</span>
                  <span className="font-mono tabular-nums font-bold text-amber-400">{val}</span>
                </div>
                {isCheatMode ? (
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={val}
                    aria-label={spec.label}
                    onChange={(e) => onUpdateCheatTendency(spec.key, Number(e.target.value))}
                    className="w-full attr-slider"
                  />
                ) : (
                  <div className="h-1.5 bg-[#090B10] rounded overflow-hidden">
                    <div className="h-full bg-sky-400" style={{ width: `${val}%` }} />
                  </div>
                )}
                <div className="text-[10px] text-slate-500">{spec.description}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
