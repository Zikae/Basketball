import React, { useMemo, useState } from 'react';
import { Activity, Award, CheckCircle2, Dumbbell, Flame, Shield, Sparkles, Target } from 'lucide-react';
import {
  buildTeamDevelopmentEnvironment,
  ensureDevelopmentProfile,
  INTENSITY_PLAN_MODIFIERS,
  TRAINING_DRILLS_LIBRARY,
} from '../../engine/player/developmentEngine';
import { TENDENCY_DEVELOPMENT_GOALS } from '../../engine/player/tendenciesEngine';
import {
  CareerState,
  TrainingCategory,
  TrainingIntensityPlan,
} from '../../types/basketball';

interface DevelopmentCenterPanelProps {
  state: CareerState;
  onRunDrill: (drillId: string) => { ok: boolean; reason?: string; summary?: string };
  onSetIntensityPlan: (plan: TrainingIntensityPlan) => void;
  onRunOffseasonCamp: (focusCategory: TrainingCategory) => string;
  onUpdateTendencyGoals: (goalIds: string[]) => void;
}

const CATEGORIES: TrainingCategory[] = [
  'Shooting',
  'Finishing',
  'Ball-Handling & Playmaking',
  'Defense',
  'Rebounding & Physical',
  'Athletic',
  'Mental & Tactical',
  'Recovery',
];

const INTENSITY_PLANS: TrainingIntensityPlan[] = [
  'Balanced Development',
  'Skill-Focused',
  'Athletic Development',
  'Strength-Focused',
  'Recovery-Focused',
  'Light Maintenance',
  'High-Intensity Camp',
  'Custom',
];

export const DevelopmentCenterPanel: React.FC<DevelopmentCenterPanelProps> = ({
  state,
  onRunDrill,
  onSetIntensityPlan,
  onRunOffseasonCamp,
  onUpdateTendencyGoals,
}) => {
  const user = state.players[state.myPlayer.playerId];
  const [selectedCategory, setSelectedCategory] = useState<TrainingCategory>('Shooting');
  const [campFocus, setCampFocus] = useState<TrainingCategory>('Shooting');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const dev = useMemo(
    () => (user ? ensureDevelopmentProfile({ ...user }, state) : null),
    [user, state],
  );
  const env = useMemo(
    () => (user ? buildTeamDevelopmentEnvironment(state, user) : null),
    [state, user],
  );

  if (!user || !dev || !env) return null;

  const activePlan = dev.intensityPlan;
  const planMeta = INTENSITY_PLAN_MODIFIERS[activePlan] ?? INTENSITY_PLAN_MODIFIERS['Balanced Development'];
  const budget = planMeta.workloadBudget;
  const used = dev.weeklyWorkloadUsed;
  const pctUsed = Math.min(100, Math.round((used / Math.max(1, budget)) * 100));
  const careerMode = state.careerMode ?? state.myPlayer.careerMode ?? 'STANDARD';

  const drillsInCat = TRAINING_DRILLS_LIBRARY.filter((d) => d.category === selectedCategory);
  const activeGoalIds = (dev.tendencyGoals ?? []).map((g) => g.id);
  const campDoneThisSeason = dev.offseasonBlockCompletedSeason === state.seasonLabel;

  const handleRun = (drillId: string) => {
    const res = onRunDrill(drillId);
    setFeedback({
      ok: res.ok,
      text: res.ok ? (res.summary ?? 'Drill completed.') : (res.reason ?? 'Could not run drill.'),
    });
  };

  const toggleGoal = (goalId: string) => {
    if (activeGoalIds.includes(goalId)) {
      onUpdateTendencyGoals(activeGoalIds.filter((id) => id !== goalId));
    } else if (activeGoalIds.length < 3) {
      onUpdateTendencyGoals([...activeGoalIds, goalId]);
    }
  };

  const handleCamp = () => {
    const summary = onRunOffseasonCamp(campFocus);
    setFeedback({ ok: true, text: summary });
  };

  return (
    <div className="space-y-6" data-testid="development-center-panel">
      {/* Top Status Strip: Workload, Fatigue, Facility, Plan */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-400 uppercase tracking-wider">
              <Dumbbell className="w-3.5 h-3.5" />
              Weekly Workload
            </span>
            <span className="font-mono tabular-nums text-white font-bold">
              {used} / {budget}
            </span>
          </div>
          <div className="h-2 bg-[#090B10] rounded overflow-hidden mt-3 border border-white/10">
            <div
              className={`h-full transition-all ${pctUsed >= 85 ? 'bg-rose-500' : 'bg-amber-500'}`}
              style={{ width: `${pctUsed}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-400 mt-2">
            Resets automatically each 7-day cycle when advancing the calendar.
          </div>
        </div>

        <div className="bg-[#11151E] border border-white/10 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-sky-400 uppercase tracking-wider">
              <Activity className="w-3.5 h-3.5" />
              Fatigue &amp; Readiness
            </span>
            <span className="font-mono tabular-nums text-white font-bold">{user.fatigue}%</span>
          </div>
          <div className="h-2 bg-[#090B10] rounded overflow-hidden mt-3 border border-white/10">
            <div
              className={`h-full transition-all ${
                user.fatigue >= 45 ? 'bg-rose-500' : user.fatigue >= 25 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.min(100, user.fatigue * 1.6)}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-400 mt-2">
            High fatigue reduces drill gains; use Recovery sessions to stay sharp.
          </div>
        </div>

        <div className="bg-[#11151E] border border-white/10 rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400 uppercase tracking-wider">
              <Shield className="w-3.5 h-3.5" />
              Facility &amp; Staff
            </span>
            <span className="font-mono tabular-nums text-emerald-400 font-bold">
              {env.facilityQuality}/99
            </span>
          </div>
          <div className="text-xs text-slate-200 font-semibold mt-2 truncate">
            {env.staff.length} Specialist Coaches Active
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {careerMode === 'STANDARD'
              ? 'Standard Mode: Build caps & plateaus enforced.'
              : 'Sandbox Mode: Accelerated caps enabled.'}
          </div>
        </div>

        <div className="bg-[#11151E] border border-white/10 rounded-lg p-4">
          <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-1.5">
            Weekly Intensity Plan
          </div>
          <select
            aria-label="Weekly Training Intensity Plan"
            value={activePlan}
            onChange={(e) => onSetIntensityPlan(e.target.value as TrainingIntensityPlan)}
            className="w-full bg-[#090B10] border border-white/15 rounded px-2.5 py-2 text-xs text-white"
          >
            {INTENSITY_PLANS.map((plan) => (
              <option key={plan} value={plan}>
                {plan}
              </option>
            ))}
          </select>
          <div className="text-[11px] text-slate-400 mt-1.5">
            XP ×{planMeta.xpMult.toFixed(2)} · Fatigue ×{planMeta.fatigueMult.toFixed(2)}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          data-testid="drill-feedback-banner"
          className={`px-4 py-3 rounded-md border text-xs font-medium flex items-center justify-between ${
            feedback.ok
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-white ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Split: Drill Library (Left 8 cols) + Staff, Tendency Goals & Offseason Camp (Right 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          {/* Drill Library */}
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Individual Training &amp; Skill Drills
                </h2>
                <p className="text-xs text-slate-400">
                  Earn attribute XP, sharpen role mastery, and shift gameplay tendencies through focused reps.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-400">
                {dev.sessionHistory.length} Sessions Logged
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                    selectedCategory === cat
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#0D1017] border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {drillsInCat.map((drill) => {
                const canAfford = used + drill.workloadCost <= budget;
                const staffCoach = env.staff.find((s) => s.specialty === drill.category);
                return (
                  <div
                    key={drill.id}
                    className="bg-[#0D1017] border border-white/10 rounded-md p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-bold text-white">{drill.name}</div>
                        <span className="font-mono tabular-nums text-[11px] text-amber-400 shrink-0">
                          {drill.workloadCost} pts
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">{drill.description}</p>
                      <div className="flex flex-wrap gap-1.5 mt-2.5 text-[11px] font-mono">
                        {drill.targetAttributes.map((attr) => (
                          <span
                            key={attr}
                            className="px-1.5 py-0.5 rounded bg-white/5 text-slate-200 border border-white/10"
                          >
                            {attr
                              .replace(/([A-Z])/g, ' $1')
                              .replace(/^./, (c) => c.toUpperCase())
                              .trim()}{' '}
                            ({user.attributes[attr]})
                          </span>
                        ))}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-2 flex items-center justify-between">
                        <span>
                          Fatigue:{' '}
                          <span className={drill.fatigueCost < 0 ? 'text-emerald-400' : 'text-amber-300'}>
                            {drill.fatigueCost > 0 ? `+${drill.fatigueCost}` : drill.fatigueCost}
                          </span>
                        </span>
                        {staffCoach && (
                          <span className="truncate ml-2">
                            Coach: {staffCoach.name} ({staffCoach.rating})
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      data-testid={`run-drill-${drill.id}`}
                      onClick={() => handleRun(drill.id)}
                      className={`w-full py-2 px-3 rounded text-xs font-bold transition-colors ${
                        canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-white/5 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {canAfford ? 'Run Training Session' : 'Weekly Workload Full'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Session Telemetry Log */}
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-400" />
              Recent Drill Telemetry &amp; Coach Notes
            </h3>
            {dev.sessionHistory.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">
                No sessions completed yet. Run any drill above to log live drill telemetry, XP progress, and coach feedback.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {dev.sessionHistory.slice(0, 12).map((log) => (
                  <div
                    key={log.id}
                    className="bg-[#0D1017] border border-white/10 rounded-md p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        {log.drillName} <span className="text-slate-400 font-normal">· {log.category}</span>
                      </span>
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <span className="text-slate-400">{log.date}</span>
                        <span className="text-amber-400 font-bold">Grade {log.grade}</span>
                      </div>
                    </div>
                    <div className="text-slate-300">{log.telemetrySummary}</div>
                    <div className="text-[11px] text-slate-400">{log.coachComment}</div>
                    {Object.keys(log.attributeGains).length > 0 && (
                      <div className="text-[11px] font-mono text-emerald-400 pt-0.5">
                        Gains:{' '}
                        {Object.entries(log.attributeGains)
                          .map(([k, v]) => `${k} +${v}`)
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Tendency Goals, Offseason Camp, Specialist Staff, Yearly Reports */}
        <div className="lg:col-span-4 space-y-5">
          {/* Tendency Development Goals */}
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-1.5">
                <Target className="w-4 h-4 text-amber-400" />
                Habit &amp; Tendency Goals
              </h3>
              <span className="font-mono text-xs text-slate-400">{activeGoalIds.length}/3</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Select up to 3 behavioral habits to cultivate organically during training sessions without needing cheats.
            </p>
            <div className="space-y-1.5">
              {TENDENCY_DEVELOPMENT_GOALS.map((goal) => {
                const active = activeGoalIds.includes(goal.id);
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => toggleGoal(goal.id)}
                    className={`w-full text-left p-2.5 rounded border text-xs transition-colors ${
                      active
                        ? 'bg-amber-500/15 border-amber-500/50 text-white'
                        : 'bg-[#0D1017] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>{goal.label}</span>
                      {active && <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{goal.summary}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Offseason Training Camp */}
          <div className="bg-[#11151E] border border-amber-500/30 rounded-lg p-5 space-y-3">
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-400" />
              Summer Development Camp
            </h3>
            <p className="text-xs text-slate-400">
              Complete one intensive 4-week seasonal training block focused on a chosen discipline.
            </p>
            <select
              aria-label="Summer Camp Focus Category"
              value={campFocus}
              onChange={(e) => setCampFocus(e.target.value as TrainingCategory)}
              className="w-full bg-[#090B10] border border-white/15 rounded px-3 py-2 text-xs text-white"
            >
              {CATEGORIES.filter((c) => c !== 'Recovery').map((c) => (
                <option key={c} value={c}>
                  {c} Specialization Block
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={campDoneThisSeason}
              onClick={handleCamp}
              className={`w-full py-2.5 rounded text-xs font-bold transition-colors ${
                campDoneThisSeason
                  ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {campDoneThisSeason
                ? `Completed for ${state.seasonLabel}`
                : `Run ${campFocus} Camp Block`}
            </button>
          </div>

          {/* Specialist Team Coaching Staff */}
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-2.5">
            <h3 className="font-display text-lg font-bold text-white">Team Specialist Staff</h3>
            <div className="space-y-1.5">
              {env.staff.map((coach) => (
                <div
                  key={coach.role}
                  className="flex items-center justify-between text-xs bg-[#0D1017] border border-white/10 rounded px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="text-slate-200 font-medium truncate">{coach.role}</div>
                    <div className="text-[11px] text-slate-500 truncate">{coach.name}</div>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-amber-400 ml-2">
                    {coach.rating}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Yearly Development Reports */}
          {dev.yearlyReports.length > 0 && (
            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-400" />
                Yearly Development Reports
              </h3>
              <div className="space-y-2">
                {dev.yearlyReports.slice(0, 4).map((rep) => (
                  <div
                    key={rep.seasonLabel}
                    className="bg-[#0D1017] border border-white/10 rounded p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-semibold text-white">
                      <span>{rep.seasonLabel}</span>
                      <span className="font-mono text-amber-400">
                        {rep.startingOverall} → {rep.endingOverall} OVR
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300">{rep.coachEvaluation}</p>
                    {rep.biggestImprovements.length > 0 && (
                      <div className="text-[11px] font-mono text-emerald-400">
                        Top Gains: {rep.biggestImprovements.map((g) => `${g.key} +${g.delta}`).join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
