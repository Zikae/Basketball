import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Download,
  FlaskConical,
  GitCompare,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CALIBRATED_SIM_CONFIG_V2,
  LEGACY_SIM_CONFIG_V1,
  NBA_REFERENCE_BENCHMARK_2024_25,
  NBA_REFERENCE_BENCHMARK_2025_26,
  SIM_ENGINE_VERSION,
  SimEngineConfig,
} from '../../engine/simulation/simConfig';
import {
  exportSimLabRunToCSV,
  runSimLabBenchmark,
  runSimLabComparison,
  SIM_LAB_PRESETS,
  SimLabHistogramMetric,
  SimLabPresetId,
  SimLabReferenceSeason,
  SimLabRunResult,
} from '../../engine/simulation/simLabEngine';
import { TimelineMode } from '../../types/basketball';

interface SimulationLabPageProps {
  onBack?: () => void;
  embedded?: boolean;
}

type LabViewTab = 'benchmark' | 'distributions' | 'leaders' | 'positions' | 'stars';
type LeaderMetric = 'ppg' | 'rpg' | 'apg' | 'spg' | 'bpg' | 'fgPct' | 'tpPct' | 'tsPct' | 'usgPct' | 'mpg';

const HISTOGRAM_METRICS: { key: SimLabHistogramMetric; label: string }[] = [
  { key: 'ppg', label: 'Player PPG' },
  { key: 'rpg', label: 'Player RPG' },
  { key: 'apg', label: 'Player APG' },
  { key: 'spg', label: 'Player SPG' },
  { key: 'bpg', label: 'Player BPG' },
  { key: 'fgPct', label: 'Player FG%' },
  { key: 'tpPct', label: 'Player 3P%' },
  { key: 'tsPct', label: 'Player TS%' },
  { key: 'usgPct', label: 'Player USG%' },
  { key: 'mpg', label: 'Player MPG' },
  { key: 'teamPpg', label: 'Team Score' },
];

const LEADER_METRICS: { key: LeaderMetric; label: string }[] = [
  { key: 'ppg', label: 'PPG' },
  { key: 'rpg', label: 'RPG' },
  { key: 'apg', label: 'APG' },
  { key: 'spg', label: 'SPG' },
  { key: 'bpg', label: 'BPG' },
  { key: 'fgPct', label: 'FG%' },
  { key: 'tpPct', label: '3P%' },
  { key: 'tsPct', label: 'TS%' },
  { key: 'usgPct', label: 'USG%' },
  { key: 'mpg', label: 'MPG' },
];

interface TuningControl {
  key: keyof SimEngineConfig;
  label: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
}

const TUNING_CONTROLS: TuningControl[] = [
  { key: 'paceScale', label: 'Pace Scale', min: 0.85, max: 1.18, step: 0.01, format: (v) => v.toFixed(2) },
  { key: 'usageExponent', label: 'Usage Exponent', min: 0.8, max: 2.2, step: 0.05, format: (v) => v.toFixed(2) },
  { key: 'threePointRateScale', label: '3PT Rate Scale', min: 0.6, max: 1.6, step: 0.02, format: (v) => v.toFixed(2) },
  { key: 'reboundAttrExponent', label: 'Reb Attr Exp', min: 0.8, max: 2.0, step: 0.05, format: (v) => v.toFixed(2) },
  {
    key: 'teamDeadBallReboundRate',
    label: 'Dead-Ball Reb %',
    min: 0.0,
    max: 0.2,
    step: 0.01,
    format: (v) => `${Math.round(v * 100)}%`,
  },
  { key: 'passerWeightExponent', label: 'Passer Exp', min: 1.0, max: 3.2, step: 0.1, format: (v) => v.toFixed(1) },
  { key: 'stealOfTurnoverRate', label: 'Steal / TOV Share', min: 0.4, max: 0.8, step: 0.02, format: (v) => `${Math.round(v * 100)}%` },
  { key: 'contestStrength', label: 'Contest Strength', min: 0.001, max: 0.006, step: 0.0002, format: (v) => v.toFixed(4) },
];

export const SimulationLabPage: React.FC<SimulationLabPageProps> = ({
  onBack,
  embedded = false,
}) => {
  const [preset, setPreset] = useState<SimLabPresetId>('100_GAMES');
  const [seed, setSeed] = useState<number>(202601);
  const [timelineMode, setTimelineMode] = useState<TimelineMode>('HISTORICAL_ACCURACY');
  const [referenceSeason, setReferenceSeason] = useState<SimLabReferenceSeason>('2025-26');
  const [compareEnabled, setCompareEnabled] = useState<boolean>(true);
  const [configA, setConfigA] = useState<SimEngineConfig>({ ...CALIBRATED_SIM_CONFIG_V2 });
  const [configBBase, setConfigBBase] = useState<'legacy_v1' | 'calibrated_v2'>('legacy_v1');
  const [showTuning, setShowTuning] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<LabViewTab>('benchmark');
  const [histMetric, setHistMetric] = useState<SimLabHistogramMetric>('ppg');
  const [leaderMetric, setLeaderMetric] = useState<LeaderMetric>('ppg');
  const [leaderRateMode, setLeaderRateMode] = useState<'per_game' | 'per_36' | 'per_100'>('per_game');
  const [leaderLimit, setLeaderLimit] = useState<15 | 50>(15);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  const [resultA, setResultA] = useState<SimLabRunResult | null>(null);
  const [resultB, setResultB] = useState<SimLabRunResult | null>(null);

  const executeRun = (
    targetPreset: SimLabPresetId,
    targetCompare: boolean,
    cfgA: SimEngineConfig,
    cfgBKind: 'legacy_v1' | 'calibrated_v2',
    runSeed: number,
    runTimeline: TimelineMode = timelineMode,
    runRefSeason: SimLabReferenceSeason = referenceSeason,
  ) => {
    setIsRunning(true);
    setTimeout(() => {
      try {
        const opts = { timelineMode: runTimeline, referenceSeason: runRefSeason };
        if (targetCompare) {
          const cfgB =
            cfgBKind === 'legacy_v1'
              ? { ...LEGACY_SIM_CONFIG_V1 }
              : {
                  ...CALIBRATED_SIM_CONFIG_V2,
                  id: 'calibrated_v2_ref',
                  label: `Calibrated v${SIM_ENGINE_VERSION} (Default Ref)`,
                };
          const { resultA: rA, resultB: rB } = runSimLabComparison(targetPreset, cfgA, cfgB, runSeed, opts);
          setResultA(rA);
          setResultB(rB);
        } else {
          const rA = runSimLabBenchmark(targetPreset, cfgA, runSeed, opts);
          setResultA(rA);
          setResultB(null);
        }
      } finally {
        setIsRunning(false);
      }
    }, 16);
  };

  // Run initial fast 100-game A/B comparison on first load so workbench is immediately populated
  useEffect(() => {
    executeRun('100_GAMES', true, CALIBRATED_SIM_CONFIG_V2, 'legacy_v1', 202601, 'HISTORICAL_ACCURACY', '2025-26');
  }, []);

  const handleParamChange = (key: keyof SimEngineConfig, val: number) => {
    setConfigA((prev) => ({
      ...prev,
      id: 'calibrated_v2_custom',
      label: `Calibrated Engine v${SIM_ENGINE_VERSION} (Custom)`,
      [key]: val,
    }));
  };

  const handleResetTuning = () => {
    setConfigA({ ...CALIBRATED_SIM_CONFIG_V2 });
    setTimelineMode('HISTORICAL_ACCURACY');
    setReferenceSeason('2025-26');
    setSeed(202601);
  };

  const handleExportJSON = () => {
    if (!resultA) return;
    const blob = new Blob([JSON.stringify({ resultA, resultB }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `court-legacy-simlab-${resultA.preset.toLowerCase()}-v${resultA.engineVersion}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    if (!resultA) return;
    const csv = exportSimLabRunToCSV(resultA, leaderMetric);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `court-legacy-simlab-${resultA.preset.toLowerCase()}-${leaderMetric}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const histogramChartData = useMemo(() => {
    if (!resultA) return [];
    const bucketsA = resultA.histograms[histMetric] ?? [];
    const bucketsB = resultB?.histograms[histMetric] ?? [];
    return bucketsA.map((b, idx) => ({
      bucket: b.label,
      configA: b.count,
      configB: bucketsB[idx]?.count ?? 0,
    }));
  }, [resultA, resultB, histMetric]);

  const starComparisonRows = useMemo(() => {
    if (!resultA) return [];
    const mapB = new Map((resultB?.starDiagnostics ?? []).map((s) => [s.name, s]));
    return resultA.starDiagnostics.map((a) => ({
      a,
      b: mapB.get(a.name) ?? null,
    }));
  }, [resultA, resultB]);

  const activePresetMeta = SIM_LAB_PRESETS.find((p) => p.id === preset);

  return (
    <div className={embedded ? 'space-y-5' : 'min-h-screen bg-[#090B10] text-slate-100'}>
      <div className={embedded ? 'space-y-5' : 'max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5'}>
        {/* Header Bar */}
        <header className="bg-[#11151E] border border-white/10 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              <FlaskConical className="w-4 h-4" />
              <span>Basketball Simulation Lab · Engine v{SIM_ENGINE_VERSION}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              Statistical Calibration, Distributions &amp; A/B Workbench
            </h1>
            <p className="text-xs text-slate-400 max-w-2xl">
              Deterministic multi-game and multi-season simulation auditing against real NBA reference distributions, positional profiles, and legacy v1.0 baselines.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportJSON}
              disabled={!resultA}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#0D1017] border border-white/10 hover:border-white/25 text-xs font-semibold text-slate-300 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              JSON
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={!resultA}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#0D1017] border border-white/10 hover:border-white/25 text-xs font-semibold text-slate-300 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => setShowTuning((v) => !v)}
              className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold border transition-colors ${
                showTuning
                  ? 'bg-white/15 border-white/25 text-white'
                  : 'bg-[#0D1017] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Tuning
            </button>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => executeRun(preset, false, configA, configBBase, seed, timelineMode, referenceSeason)}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0D1017] border border-white/15 hover:border-amber-500/50 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              Run Single
            </button>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => {
                setCompareEnabled(true);
                executeRun(preset, true, configA, configBBase, seed, timelineMode, referenceSeason);
              }}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold disabled:opacity-50"
            >
              <GitCompare className="w-3.5 h-3.5" />
              {isRunning ? 'Simulating...' : 'Run A vs B'}
            </button>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0D1017] border border-white/10 hover:border-white/25 text-xs font-semibold text-slate-300"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}
          </div>
        </header>

        {/* Control Deck */}
        <section className="bg-[#11151E] border border-white/10 rounded-lg p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Simulation Preset
              </label>
              <select
                value={preset}
                onChange={(e) => setPreset(e.target.value as SimLabPresetId)}
                className="w-full bg-[#0D1017] border border-white/10 rounded px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                {SIM_LAB_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Timeline Mode
              </label>
              <select
                value={timelineMode}
                onChange={(e) => setTimelineMode(e.target.value as TimelineMode)}
                className="w-full bg-[#0D1017] border border-white/10 rounded px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                <option value="HISTORICAL_ACCURACY">2025–26 Historical Accuracy</option>
                <option value="ALTERNATE_UNIVERSE">Alternate Universe (All Healthy)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                NBA Benchmark Ref
              </label>
              <select
                value={referenceSeason}
                onChange={(e) => setReferenceSeason(e.target.value as SimLabReferenceSeason)}
                className="w-full bg-[#0D1017] border border-white/10 rounded px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                <option value="2025-26">2025–26 NBA Ref (Primary)</option>
                <option value="2024-25">2024–25 NBA Ref (Baseline)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Config A (Primary)
              </label>
              <select
                value={configA.mode}
                onChange={(e) =>
                  setConfigA(
                    e.target.value === 'legacy_v1'
                      ? { ...LEGACY_SIM_CONFIG_V1 }
                      : { ...CALIBRATED_SIM_CONFIG_V2 },
                  )
                }
                className="w-full bg-[#0D1017] border border-white/10 rounded px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                <option value="calibrated_v2">Calibrated Engine v{SIM_ENGINE_VERSION}</option>
                <option value="legacy_v1">Legacy Engine v1.0</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Config B (Compare)
              </label>
              <select
                value={compareEnabled ? configBBase : 'none'}
                onChange={(e) => {
                  if (e.target.value === 'none') {
                    setCompareEnabled(false);
                  } else {
                    setCompareEnabled(true);
                    setConfigBBase(e.target.value as 'legacy_v1' | 'calibrated_v2');
                  }
                }}
                className="w-full bg-[#0D1017] border border-white/10 rounded px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              >
                <option value="legacy_v1">Legacy Engine v1.0</option>
                <option value="calibrated_v2">Calibrated v{SIM_ENGINE_VERSION} Ref</option>
                <option value="none">Disabled (Single Run)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Seed
              </label>
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value) || 202601)}
                className="w-full bg-[#0D1017] border border-white/10 rounded px-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {activePresetMeta && (
            <div className="text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5">
              <span>
                {activePresetMeta.description} · Mode:{' '}
                <strong className="text-slate-200">
                  {timelineMode === 'HISTORICAL_ACCURACY' ? '2025–26 Historical Accuracy' : 'Alternate Universe'}
                </strong>
              </span>
              {resultA && (
                <span className="font-mono text-slate-300">
                  Last run: {resultA.gamesSimulated.toLocaleString()} games in {resultA.durationMs}ms
                  {resultB ? ` (+ B in ${resultB.durationMs}ms)` : ''}
                </span>
              )}
            </div>
          )}

          {/* Collapsible Calibration Sliders */}
          {showTuning && (
            <div className="pt-3 border-t border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-white">
                  Config A Live Parameter Overrides
                </div>
                <button
                  type="button"
                  onClick={handleResetTuning}
                  className="inline-flex items-center gap-1 text-xs text-amber-400 hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restore Known-Good v{SIM_ENGINE_VERSION} Defaults
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {TUNING_CONTROLS.map((ctrl) => {
                  const val = Number(configA[ctrl.key]);
                  return (
                    <div
                      key={String(ctrl.key)}
                      className="bg-[#0D1017] border border-white/10 rounded p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">{ctrl.label}</span>
                        <span className="font-mono font-semibold text-amber-400">
                          {ctrl.format(val)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={ctrl.min}
                        max={ctrl.max}
                        step={ctrl.step}
                        value={val}
                        onChange={(e) => handleParamChange(ctrl.key, Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Top Summary KPI Strip */}
        {resultA && (
          <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-[#11151E] border border-white/10 rounded-lg p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Team PPG</div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-xl font-bold text-white">{resultA.teamAverages.ppg.toFixed(1)}</span>
                {resultB && (
                  <span className="text-xs text-sky-400">
                    vs {resultB.teamAverages.ppg.toFixed(1)}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {resultA.league === 'NBA' ? 'NBA Ref: 113.8' : `Pace: ${resultA.teamAverages.pace}`}
              </div>
            </div>

            <div className="bg-[#11151E] border border-white/10 rounded-lg p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Team RPG</div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-xl font-bold text-white">{resultA.teamAverages.rpg.toFixed(1)}</span>
                {resultB && (
                  <span className="text-xs text-sky-400">
                    vs {resultB.teamAverages.rpg.toFixed(1)}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Top Reb: {resultA.leaderboards.rpg[0]?.rpg.toFixed(1) ?? '—'} RPG
              </div>
            </div>

            <div className="bg-[#11151E] border border-white/10 rounded-lg p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Team APG</div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-xl font-bold text-white">{resultA.teamAverages.apg.toFixed(1)}</span>
                {resultB && (
                  <span className="text-xs text-sky-400">
                    vs {resultB.teamAverages.apg.toFixed(1)}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Top Ast: {resultA.leaderboards.apg[0]?.apg.toFixed(1) ?? '—'} APG
              </div>
            </div>

            <div className="bg-[#11151E] border border-white/10 rounded-lg p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">League FG% / TS%</div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-xl font-bold text-white">
                  {resultA.teamAverages.fgPct.toFixed(1)}%
                </span>
                <span className="text-xs text-amber-400">
                  {resultA.teamAverages.tsPct.toFixed(1)}% TS
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                3P%: {resultA.teamAverages.tpPct.toFixed(1)}% ({resultA.teamAverages.tpa.toFixed(1)} 3PA)
              </div>
            </div>

            <div className="bg-[#11151E] border border-white/10 rounded-lg p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">GP Integrity</div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-xl font-bold text-emerald-400">
                  {resultA.gpIntegrity.maxPlayerGp}
                </span>
                <span className="text-xs text-slate-400">max GP/szn</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Over 82 GP: {resultA.gpIntegrity.playersOver82}
              </div>
            </div>
          </section>
        )}

        {/* Workbench Tabs */}
        <nav className="flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
          {(
            [
              ['benchmark', 'Benchmark vs Real NBA'],
              ['distributions', 'Distributions & Histograms'],
              ['leaders', 'Leaderboards'],
              ['positions', 'Positional Averages'],
              ['stars', '15-Star Realism Tracker'],
            ] as const
          ).map(([tabKey, tabLabel]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
                activeTab === tabKey
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#11151E] border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {tabLabel}
            </button>
          ))}
        </nav>

        {/* TAB 1: BENCHMARK VS REAL NBA */}
        {activeTab === 'benchmark' && resultA && (
          <section className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  {resultA.league === 'NBA'
                    ? `Simulated vs ${
                        resultA.referenceSeason === '2025-26'
                          ? NBA_REFERENCE_BENCHMARK_2025_26.seasonLabel
                          : NBA_REFERENCE_BENCHMARK_2024_25.seasonLabel
                      }`
                    : `${resultA.league} (${resultA.rulesetId}) Team & League Summary`}
                </h2>
                <p className="text-xs text-slate-400">
                  {resultA.league === 'NBA'
                    ? resultA.referenceSeason === '2025-26'
                      ? NBA_REFERENCE_BENCHMARK_2025_26.sourceNote
                      : NBA_REFERENCE_BENCHMARK_2024_25.sourceNote
                    : 'Non-NBA league benchmark summary (NBA reference rows apply to NBA presets).'}
                </p>
              </div>
              <div className="text-xs font-mono text-slate-400">
                Config A: <span className="text-amber-400">{resultA.configLabel}</span>
                {resultB && (
                  <>
                    {' '}· Config B: <span className="text-sky-400">{resultB.configLabel}</span>
                  </>
                )}
              </div>
            </div>

            {/* Threshold Calibration Scorecard & Historical Availability Audit */}
            {resultA.league === 'NBA' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-[#0D1017] border border-white/10 rounded-md p-3.5 space-y-2">
                  <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider">
                    Distribution Tail &amp; Threshold Counts (Qualified Players)
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 text-center font-mono tabular-nums text-xs">
                    {[
                      ['10+ APG', resultA.thresholdCounts.apg10Plus, resultB?.thresholdCounts.apg10Plus],
                      ['9+ APG', resultA.thresholdCounts.apg9Plus, resultB?.thresholdCounts.apg9Plus],
                      ['30+ PPG', resultA.thresholdCounts.ppg30Plus, resultB?.thresholdCounts.ppg30Plus],
                      ['28+ PPG', resultA.thresholdCounts.ppg28Plus, resultB?.thresholdCounts.ppg28Plus],
                      ['2+ BPG', resultA.thresholdCounts.bpg2Plus, resultB?.thresholdCounts.bpg2Plus],
                      ['2+ SPG', resultA.thresholdCounts.spg2Plus, resultB?.thresholdCounts.spg2Plus],
                      ['35%+ USG', resultA.thresholdCounts.usg35Plus, resultB?.thresholdCounts.usg35Plus],
                    ].map(([lbl, valA, valB]) => (
                      <div key={String(lbl)} className="bg-[#11151E] border border-white/10 rounded px-2 py-1.5">
                        <div className="text-[10px] text-slate-400 font-sans">{lbl}</div>
                        <div className="text-sm font-bold text-white mt-0.5">{valA}</div>
                        {valB !== undefined && (
                          <div className="text-[10px] text-sky-400">B: {valB}</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {resultA.historicalAbsences.length > 0 && (
                  <div className="bg-[#0D1017] border border-amber-500/30 rounded-md p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 uppercase tracking-wider">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>2025–26 Verified Historical Absences ({resultA.timelineMode === 'HISTORICAL_ACCURACY' ? 'Enforced' : 'Alternate Universe'})</span>
                      </div>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {resultA.historicalAbsences.map((ha) => (
                        <div key={ha.playerId} className="flex flex-wrap items-center justify-between gap-2 bg-[#11151E] border border-white/10 rounded px-2.5 py-1.5">
                          <div>
                            <span className="font-semibold text-white">{ha.name}</span>
                            <span className="text-slate-400 ml-1.5 text-[11px]">({ha.status})</span>
                          </div>
                          <div className="flex items-center gap-2 font-mono">
                            <span className={ha.gamesPlayedInRun === 0 ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                              {ha.gamesPlayedInRun} GP
                            </span>
                            <a
                              href={ha.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="font-sans text-[11px] text-amber-400 hover:underline"
                            >
                              {ha.sourceName}
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {resultA.benchmarkComparison.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="text-slate-400 border-b border-white/10 text-right">
                      <th className="py-2 pr-3 text-left">Metric</th>
                      <th className="py-2 px-2 text-left">Group</th>
                      <th className="py-2 px-2">Real NBA Ref</th>
                      <th className="py-2 px-2 text-amber-400">Config A (v2)</th>
                      <th className="py-2 px-2">A Delta</th>
                      <th className="py-2 px-2 text-left">A Status</th>
                      {resultB && (
                        <>
                          <th className="py-2 px-2 text-sky-400">Config B</th>
                          <th className="py-2 pl-2">B Delta</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums divide-y divide-white/5 text-slate-200">
                    {resultA.benchmarkComparison.map((row, idx) => {
                      const rowB = resultB?.benchmarkComparison[idx];
                      return (
                        <tr key={row.key} className="hover:bg-white/[0.03]">
                          <td className="py-2 pr-3 text-left font-sans font-medium text-white">
                            {row.label}
                          </td>
                          <td className="py-2 px-2 text-left font-sans text-slate-400">
                            {row.category}
                          </td>
                          <td className="py-2 px-2 text-right text-slate-300">
                            {row.reference.toFixed(1)}
                            {row.unit}
                          </td>
                          <td className="py-2 px-2 text-right font-bold text-white">
                            {row.simulated.toFixed(1)}
                            {row.unit}
                          </td>
                          <td
                            className={`py-2 px-2 text-right ${
                              row.status === 'ON_TARGET'
                                ? 'text-emerald-400'
                                : row.status === 'CLOSE'
                                ? 'text-amber-400'
                                : 'text-rose-400'
                            }`}
                          >
                            {row.delta >= 0 ? '+' : ''}
                            {row.delta.toFixed(1)}
                            {row.unit}
                          </td>
                          <td
                            className={`py-2 px-2 text-left font-sans text-[11px] font-semibold ${
                              row.status === 'ON_TARGET'
                                ? 'text-emerald-400'
                                : row.status === 'CLOSE'
                                ? 'text-amber-400'
                                : 'text-rose-400'
                            }`}
                          >
                            {row.status === 'ON_TARGET'
                              ? 'ON TARGET'
                              : row.status === 'CLOSE'
                              ? 'CLOSE'
                              : 'OFF TARGET'}
                          </td>
                          {resultB && rowB && (
                            <>
                              <td className="py-2 px-2 text-right text-sky-300">
                                {rowB.simulated.toFixed(1)}
                                {rowB.unit}
                              </td>
                              <td
                                className={`py-2 pl-2 text-right ${
                                  rowB.status === 'ON_TARGET'
                                    ? 'text-emerald-400'
                                    : rowB.status === 'CLOSE'
                                    ? 'text-amber-400'
                                    : 'text-rose-400'
                                }`}
                              >
                                {rowB.delta >= 0 ? '+' : ''}
                                {rowB.delta.toFixed(1)}
                                {rowB.unit}
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
                <div className="bg-[#0D1017] border border-white/10 rounded p-3">
                  <div className="text-slate-400">Team PPG</div>
                  <div className="text-lg font-bold text-white mt-1">{resultA.teamAverages.ppg}</div>
                </div>
                <div className="bg-[#0D1017] border border-white/10 rounded p-3">
                  <div className="text-slate-400">Team RPG (OREB/DREB)</div>
                  <div className="text-lg font-bold text-white mt-1">
                    {resultA.teamAverages.rpg} ({resultA.teamAverages.oreb}/{resultA.teamAverages.dreb})
                  </div>
                </div>
                <div className="bg-[#0D1017] border border-white/10 rounded p-3">
                  <div className="text-slate-400">Team APG / TPG</div>
                  <div className="text-lg font-bold text-white mt-1">
                    {resultA.teamAverages.apg} / {resultA.teamAverages.tpg}
                  </div>
                </div>
                <div className="bg-[#0D1017] border border-white/10 rounded p-3">
                  <div className="text-slate-400">FG% / 3P% / FT%</div>
                  <div className="text-lg font-bold text-white mt-1">
                    {resultA.teamAverages.fgPct}% / {resultA.teamAverages.tpPct}% / {resultA.teamAverages.ftPct}%
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: DISTRIBUTIONS & HISTOGRAMS */}
        {activeTab === 'distributions' && resultA && (
          <section className="space-y-5">
            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-amber-400" />
                  <h2 className="font-display text-lg font-bold text-white">
                    Distribution Histogram
                  </h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {HISTOGRAM_METRICS.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setHistMetric(m.key)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold ${
                        histMetric === m.key
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#0D1017] border border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-72 w-full bg-[#0D1017] border border-white/10 rounded-md p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={histogramChartData} margin={{ top: 10, right: 16, left: -8, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="bucket" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#11151E',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '6px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="configA" name={resultA.configLabel} fill="#F59E0B" radius={[3, 3, 0, 0]} />
                    {resultB && (
                      <Bar dataKey="configB" name={resultB.configLabel} fill="#38BDF8" radius={[3, 3, 0, 0]} />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Percentiles Table */}
            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-white">
                Rotation Player Percentiles (Config A)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="text-slate-400 border-b border-white/10 text-right">
                      <th className="py-2 pr-3 text-left">Metric</th>
                      <th className="py-2 px-2">P10</th>
                      <th className="py-2 px-2">P25</th>
                      <th className="py-2 px-2 text-amber-400">P50 (Median)</th>
                      <th className="py-2 px-2">P75</th>
                      <th className="py-2 px-2">P90</th>
                      <th className="py-2 px-2">P95</th>
                      <th className="py-2 pl-2">P99</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums divide-y divide-white/5 text-slate-200">
                    {resultA.percentiles.map((row) => (
                      <tr key={row.metric} className="hover:bg-white/[0.03]">
                        <td className="py-2 pr-3 text-left font-sans font-semibold text-white">
                          {row.metric}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-400">{row.p10.toFixed(1)}</td>
                        <td className="py-2 px-2 text-right">{row.p25.toFixed(1)}</td>
                        <td className="py-2 px-2 text-right font-bold text-amber-300">{row.p50.toFixed(1)}</td>
                        <td className="py-2 px-2 text-right">{row.p75.toFixed(1)}</td>
                        <td className="py-2 px-2 text-right">{row.p90.toFixed(1)}</td>
                        <td className="py-2 px-2 text-right text-slate-200">{row.p95.toFixed(1)}</td>
                        <td className="py-2 pl-2 text-right font-semibold text-white">{row.p99.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: LEADERBOARDS */}
        {activeTab === 'leaders' && resultA && (
          <section className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Simulated Qualified Leaders — Top {leaderLimit} ({leaderMetric.toUpperCase()})
                </h2>
                <p className="text-xs text-slate-400">
                  Switch between Per-Game, Per-36, and Per-100 Possessions; view emergent offensive initiator roles.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1">
                  {(
                    [
                      ['per_game', 'Per Game'],
                      ['per_36', 'Per 36'],
                      ['per_100', 'Per 100'],
                    ] as const
                  ).map(([rk, rl]) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => setLeaderRateMode(rk)}
                      className={`whitespace-nowrap shrink-0 px-2.5 py-1 rounded text-xs font-semibold ${
                        leaderRateMode === rk
                          ? 'bg-white/15 text-white border border-white/20'
                          : 'bg-[#0D1017] border border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {rl}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  {([15, 50] as const).map((lim) => (
                    <button
                      key={lim}
                      type="button"
                      onClick={() => setLeaderLimit(lim)}
                      className={`whitespace-nowrap shrink-0 px-2.5 py-1 rounded text-xs font-semibold ${
                        leaderLimit === lim
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#0D1017] border border-white/10 text-slate-300'
                      }`}
                    >
                      Top {lim}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {LEADER_METRICS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setLeaderMetric(m.key)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold ${
                    leaderMetric === m.key
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#0D1017] border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className={`grid grid-cols-1 ${resultB ? 'xl:grid-cols-2' : ''} gap-5`}>
              {/* Config A Table */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-amber-400">
                  Config A: {resultA.configLabel}
                </div>
                <div className="overflow-x-auto bg-[#0D1017] border border-white/10 rounded-md p-2 max-h-[600px] overflow-y-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="text-slate-400 border-b border-white/10 text-right">
                        <th className="py-1.5 pr-2 text-left">#</th>
                        <th className="py-1.5 px-2 text-left">Player &amp; Role</th>
                        <th className="py-1.5 px-1.5 text-left">Pos</th>
                        <th className="py-1.5 px-1.5">MPG</th>
                        <th className="py-1.5 px-1.5">
                          {leaderRateMode === 'per_36' ? 'PTS/36' : leaderRateMode === 'per_100' ? 'PTS/100' : 'PPG'}
                        </th>
                        <th className="py-1.5 px-1.5">
                          {leaderRateMode === 'per_36' ? 'REB/36' : leaderRateMode === 'per_100' ? 'REB/100' : 'RPG'}
                        </th>
                        <th className="py-1.5 px-1.5">
                          {leaderRateMode === 'per_36' ? 'AST/36' : leaderRateMode === 'per_100' ? 'AST/100' : 'APG'}
                        </th>
                        <th className="py-1.5 px-1.5">{leaderRateMode === 'per_36' ? 'STL/36' : 'SPG'}</th>
                        <th className="py-1.5 px-1.5">{leaderRateMode === 'per_36' ? 'BLK/36' : 'BPG'}</th>
                        <th className="py-1.5 px-1.5">USG%</th>
                        <th className="py-1.5 pl-1.5">TS%</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono tabular-nums text-right divide-y divide-white/5 text-slate-200">
                      {resultA.leaderboards[leaderMetric].slice(0, leaderLimit).map((r, i) => (
                        <tr key={r.playerId} className="hover:bg-white/[0.03]">
                          <td className="py-1.5 pr-2 text-left text-slate-500">{i + 1}</td>
                          <td className="py-1.5 px-2 text-left font-sans whitespace-nowrap">
                            <div className="font-medium text-white">
                              {r.name} <span className="text-slate-500 text-[11px]">{r.teamAbbr}</span>
                            </div>
                            <div className="text-[10px] text-slate-400">{r.offensiveRole}</div>
                          </td>
                          <td className="py-1.5 px-1.5 text-left text-slate-400">{r.position}</td>
                          <td className="py-1.5 px-1.5 text-slate-400">{r.mpg.toFixed(1)}</td>
                          <td className={`py-1.5 px-1.5 ${leaderMetric === 'ppg' ? 'font-bold text-amber-300' : ''}`}>
                            {(leaderRateMode === 'per_36' ? r.pts36 : leaderRateMode === 'per_100' ? r.pts100 : r.ppg).toFixed(1)}
                          </td>
                          <td className={`py-1.5 px-1.5 ${leaderMetric === 'rpg' ? 'font-bold text-amber-300' : ''}`}>
                            {(leaderRateMode === 'per_36' ? r.reb36 : leaderRateMode === 'per_100' ? r.reb100 : r.rpg).toFixed(1)}
                          </td>
                          <td className={`py-1.5 px-1.5 ${leaderMetric === 'apg' ? 'font-bold text-amber-300' : ''}`}>
                            {(leaderRateMode === 'per_36' ? r.ast36 : leaderRateMode === 'per_100' ? r.ast100 : r.apg).toFixed(1)}
                          </td>
                          <td className={`py-1.5 px-1.5 ${leaderMetric === 'spg' ? 'font-bold text-amber-300' : ''}`}>
                            {(leaderRateMode === 'per_36' ? r.stl36 : r.spg).toFixed(1)}
                          </td>
                          <td className={`py-1.5 px-1.5 ${leaderMetric === 'bpg' ? 'font-bold text-amber-300' : ''}`}>
                            {(leaderRateMode === 'per_36' ? r.blk36 : r.bpg).toFixed(1)}
                          </td>
                          <td className={`py-1.5 px-1.5 ${leaderMetric === 'usgPct' ? 'font-bold text-amber-300' : 'text-slate-400'}`}>
                            {r.usgPct.toFixed(1)}%
                          </td>
                          <td className={`py-1.5 pl-1.5 ${leaderMetric === 'tsPct' ? 'font-bold text-amber-300' : ''}`}>
                            {r.tsPct.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Config B Table */}
              {resultB && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-sky-400">
                    Config B: {resultB.configLabel}
                  </div>
                  <div className="overflow-x-auto bg-[#0D1017] border border-white/10 rounded-md p-2 max-h-[600px] overflow-y-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="text-slate-400 border-b border-white/10 text-right">
                          <th className="py-1.5 pr-2 text-left">#</th>
                          <th className="py-1.5 px-2 text-left">Player</th>
                          <th className="py-1.5 px-1.5 text-left">Pos</th>
                          <th className="py-1.5 px-1.5">MPG</th>
                          <th className="py-1.5 px-1.5">PPG</th>
                          <th className="py-1.5 px-1.5">RPG</th>
                          <th className="py-1.5 px-1.5">APG</th>
                          <th className="py-1.5 px-1.5">SPG</th>
                          <th className="py-1.5 px-1.5">BPG</th>
                          <th className="py-1.5 px-1.5">USG%</th>
                          <th className="py-1.5 pl-1.5">TS%</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono tabular-nums text-right divide-y divide-white/5 text-slate-200">
                        {resultB.leaderboards[leaderMetric].slice(0, leaderLimit).map((r, i) => (
                          <tr key={r.playerId} className="hover:bg-white/[0.03]">
                            <td className="py-1.5 pr-2 text-left text-slate-500">{i + 1}</td>
                            <td className="py-1.5 px-2 text-left font-sans font-medium text-white whitespace-nowrap">
                              {r.name} <span className="text-slate-500 text-[11px]">{r.teamAbbr}</span>
                            </td>
                            <td className="py-1.5 px-1.5 text-left text-slate-400">{r.position}</td>
                            <td className="py-1.5 px-1.5 text-slate-400">{r.mpg.toFixed(1)}</td>
                            <td className={`py-1.5 px-1.5 ${leaderMetric === 'ppg' ? 'font-bold text-sky-300' : ''}`}>
                              {r.ppg.toFixed(1)}
                            </td>
                            <td className={`py-1.5 px-1.5 ${leaderMetric === 'rpg' ? 'font-bold text-sky-300' : ''}`}>
                              {r.rpg.toFixed(1)}
                            </td>
                            <td className={`py-1.5 px-1.5 ${leaderMetric === 'apg' ? 'font-bold text-sky-300' : ''}`}>
                              {r.apg.toFixed(1)}
                            </td>
                            <td className={`py-1.5 px-1.5 ${leaderMetric === 'spg' ? 'font-bold text-sky-300' : ''}`}>
                              {r.spg.toFixed(1)}
                            </td>
                            <td className={`py-1.5 px-1.5 ${leaderMetric === 'bpg' ? 'font-bold text-sky-300' : ''}`}>
                              {r.bpg.toFixed(1)}
                            </td>
                            <td className={`py-1.5 px-1.5 ${leaderMetric === 'usgPct' ? 'font-bold text-sky-300' : 'text-slate-400'}`}>
                              {r.usgPct.toFixed(1)}%
                            </td>
                            <td className={`py-1.5 pl-1.5 ${leaderMetric === 'tsPct' ? 'font-bold text-sky-300' : ''}`}>
                              {r.tsPct.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 4: POSITIONAL AVERAGES */}
        {activeTab === 'positions' && resultA && (
          <section className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-white">
              Positional Averages (Rotation Players &ge; 12 MPG)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-right">
                    <th className="py-2 pr-3 text-left">Position</th>
                    <th className="py-2 px-2">Players</th>
                    <th className="py-2 px-2">MPG</th>
                    <th className="py-2 px-2">PPG</th>
                    <th className="py-2 px-2">RPG (NBA Ref)</th>
                    <th className="py-2 px-2">APG (NBA Ref)</th>
                    <th className="py-2 px-2">SPG (NBA Ref)</th>
                    <th className="py-2 px-2">BPG</th>
                    <th className="py-2 px-2">FG%</th>
                    <th className="py-2 px-2">3P%</th>
                    <th className="py-2 pl-2">TS%</th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums text-right divide-y divide-white/5 text-slate-200">
                  {resultA.positionalAverages.map((p) => {
                    const ref = NBA_REFERENCE_BENCHMARK_2024_25.positionalAverages[p.position];
                    return (
                      <tr key={p.position} className="hover:bg-white/[0.03]">
                        <td className="py-2.5 pr-3 text-left font-sans font-bold text-amber-400">
                          {p.position}
                        </td>
                        <td className="py-2.5 px-2 text-slate-400">{p.count}</td>
                        <td className="py-2.5 px-2">{p.mpg.toFixed(1)}</td>
                        <td className="py-2.5 px-2 font-semibold text-white">{p.ppg.toFixed(1)}</td>
                        <td className="py-2.5 px-2">
                          {p.rpg.toFixed(1)}{' '}
                          {resultA.league === 'NBA' && (
                            <span className="text-slate-500">({ref.rpg.toFixed(1)})</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          {p.apg.toFixed(1)}{' '}
                          {resultA.league === 'NBA' && (
                            <span className="text-slate-500">({ref.apg.toFixed(1)})</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          {p.spg.toFixed(2)}{' '}
                          {resultA.league === 'NBA' && (
                            <span className="text-slate-500">({ref.spg.toFixed(1)})</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2">{p.bpg.toFixed(2)}</td>
                        <td className="py-2.5 px-2">{p.fgPct.toFixed(1)}%</td>
                        <td className="py-2.5 px-2">{p.tpPct.toFixed(1)}%</td>
                        <td className="py-2.5 pl-2">{p.tsPct.toFixed(1)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 5: 15-STAR REALISM TRACKER */}
        {activeTab === 'stars' && resultA && (
          <section className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                15-Star Archetype &amp; Realism Diagnostic Tracker
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Tracks rebounding bigs, stretch bigs, playmaking centers, high-usage guards, and two-way wings across Config A (and Legacy Config B when enabled) — all emergent from attributes and roles.
              </p>
            </div>

            {starComparisonRows.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">
                Select an NBA preset to inspect the 15 tracked NBA stars.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="text-slate-400 border-b border-white/10 text-right">
                      <th className="py-2 pr-2 text-left">Player</th>
                      <th className="py-2 px-1.5 text-left">Pos</th>
                      <th className="py-2 px-1.5">MPG</th>
                      <th className="py-2 px-1.5 text-amber-400">PPG</th>
                      <th className="py-2 px-1.5">RPG</th>
                      <th className="py-2 px-1.5">APG</th>
                      <th className="py-2 px-1.5">SPG</th>
                      <th className="py-2 px-1.5">BPG</th>
                      <th className="py-2 px-1.5">FG%</th>
                      <th className="py-2 px-1.5">TS%</th>
                      {resultB && (
                        <>
                          <th className="py-2 px-2 text-sky-400 border-l border-white/10">B PPG</th>
                          <th className="py-2 px-1.5 text-sky-400">B RPG</th>
                          <th className="py-2 px-1.5 text-sky-400">B APG</th>
                          <th className="py-2 px-1.5 text-sky-400">B SPG</th>
                          <th className="py-2 pl-1.5 text-sky-400">B TS%</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums text-right divide-y divide-white/5 text-slate-200">
                    {starComparisonRows.map(({ a, b }) => (
                      <tr key={a.name} className="hover:bg-white/[0.03]">
                        <td className="py-2 pr-2 text-left font-sans font-semibold text-white whitespace-nowrap">
                          {a.name}{' '}
                          <span className="text-[11px] font-mono text-slate-500">{a.teamAbbr}</span>
                        </td>
                        <td className="py-2 px-1.5 text-left text-slate-400">{a.position}</td>
                        <td className="py-2 px-1.5 text-slate-400">{a.mpg.toFixed(1)}</td>
                        <td className="py-2 px-1.5 font-bold text-white">{a.ppg.toFixed(1)}</td>
                        <td className="py-2 px-1.5">{a.rpg.toFixed(1)}</td>
                        <td className="py-2 px-1.5">{a.apg.toFixed(1)}</td>
                        <td className="py-2 px-1.5">{a.spg.toFixed(1)}</td>
                        <td className="py-2 px-1.5">{a.bpg.toFixed(1)}</td>
                        <td className="py-2 px-1.5">{a.fgPct.toFixed(1)}%</td>
                        <td className="py-2 px-1.5">{a.tsPct.toFixed(1)}%</td>
                        {resultB && b && (
                          <>
                            <td className="py-2 px-2 text-right text-sky-300 border-l border-white/10">
                              {b.ppg.toFixed(1)}
                            </td>
                            <td className="py-2 px-1.5 text-right text-sky-300">{b.rpg.toFixed(1)}</td>
                            <td className="py-2 px-1.5 text-right text-sky-300">{b.apg.toFixed(1)}</td>
                            <td className="py-2 px-1.5 text-right text-sky-300">{b.spg.toFixed(1)}</td>
                            <td className="py-2 pl-1.5 text-right text-sky-300">{b.tsPct.toFixed(1)}%</td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
