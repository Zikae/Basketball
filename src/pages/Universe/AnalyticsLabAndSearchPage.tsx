import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  CheckCircle2,
  Play,
  Search,
  Target,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CompetitionRulesetId } from '../../types/basketball';
import {
  CalibrationBenchmarkResult,
  DataProvenanceClass,
  InstalledContentPack,
  StudioAssetsStore,
  UniverseSaveSlot,
  UniverseTabId,
} from '../../types/universe';
import {
  computeAdvancedMetricsFromBoxes,
  runMultiLeagueCalibration,
  runUniversalSearch,
} from '../../engine/challenges/challengeAndCoachingEngine';

interface AnalyticsLabAndSearchPageProps {
  universe: UniverseSaveSlot;
  studio: StudioAssetsStore;
  mods: InstalledContentPack[];
  onNavigateTab: (tab: UniverseTabId) => void;
}

const CALIBRATION_PRESET_RULESETS: CompetitionRulesetId[] = [
  'HS_NFHS',
  'NCAA_W_D1',
  'WNBA_PRO',
  'FIBA_NATIONAL_TEAM',
  'ERA_1970S_PRE3PT',
  'ERA_2000S_DEADBALL',
  'ERA_2020S_MODERN',
];

function provenanceLabel(p: DataProvenanceClass): { text: string; cls: string } {
  switch (p) {
    case 'verified_real_world':
      return { text: 'Verified Real', cls: 'text-emerald-400' };
    case 'historical_verified':
      return { text: 'Historical Verified', cls: 'text-sky-400' };
    case 'estimated_reconstructed':
      return { text: 'Estimated', cls: 'text-amber-300' };
    case 'user_created':
      return { text: 'User Created', cls: 'text-violet-300' };
    case 'mod_provided':
      return { text: 'Mod Pack', cls: 'text-fuchsia-300' };
    default:
      return { text: 'Simulated', cls: 'text-slate-400' };
  }
}

export const AnalyticsLabAndSearchPage: React.FC<AnalyticsLabAndSearchPageProps> = ({
  universe,
  studio,
  mods,
  onNavigateTab,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [calResults, setCalResults] = useState<CalibrationBenchmarkResult[]>(() =>
    runMultiLeagueCalibration(CALIBRATION_PRESET_RULESETS, 4, 1201),
  );
  const [calSeed, setCalSeed] = useState(2);

  const searchHits = useMemo(
    () => runUniversalSearch(searchQuery, universe, studio, mods, 30),
    [searchQuery, universe, studio, mods],
  );

  // Collect all real simulated box scores & real ShotEvent records across the Living Universe
  const allBoxes = useMemo(() => {
    const histBoxes = universe.historicalBranches.flatMap((b) => b.lastSimResult?.sampleBoxes ?? []);
    const ntBoxes = universe.tournamentHistory.flatMap((t) => t.boxScores);
    return [...universe.womens.recentBoxes, ...ntBoxes, ...histBoxes, ...universe.auditBoxes];
  }, [universe]);

  const realShots = useMemo(() => {
    const boxShots = allBoxes.flatMap((b) => b.shots ?? []);
    return [...boxShots, ...universe.auditShots].slice(-180);
  }, [allBoxes, universe.auditShots]);

  const advancedMetrics = useMemo(
    () => computeAdvancedMetricsFromBoxes(allBoxes).slice(0, 12),
    [allBoxes],
  );

  const handleRerunCalibration = () => {
    setCalResults(runMultiLeagueCalibration(CALIBRATION_PRESET_RULESETS, 6, 1200 + calSeed * 53));
    setCalSeed((s) => s + 1);
  };

  const unlockedCount = universe.achievements.filter((a) => a.unlocked).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">
            Analytics Lab, Calibration &amp; Universal Provenance Search
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Multi-League Ruleset Calibration · Documented Advanced Metrics (TS%, eFG%, USG%, ORtg/DRtg) · Real-Event Shot Chart · Global Provenance Search
          </p>
        </div>
        <button
          onClick={handleRerunCalibration}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-4 h-4" />
          Run 7-League Calibration Suite (42 Games)
        </button>
      </div>

      {/* UNIVERSAL PROVENANCE SEARCH */}
      <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Search className="w-4 h-4 text-sky-400" />
            Universal Smart Search (All Men&apos;s, Women&apos;s, FIBA, Historical, Custom &amp; Mod Entities)
          </h2>
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Valkyries, Caitlin Clark, Jokić, 1995-96 Bulls, South Carolina, Seattle Emeralds..."
            className="w-full sm:w-96 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 text-xs"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2 max-h-64 overflow-y-auto">
          {searchHits.map((hit) => {
            const prov = provenanceLabel(hit.provenanceClass);
            return (
              <button
                key={`${hit.entityType}_${hit.id}`}
                onClick={() => onNavigateTab(hit.targetTab)}
                className="p-2.5 rounded bg-slate-950/60 hover:bg-slate-800/70 border border-slate-800 text-left flex items-center justify-between gap-2 transition cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100 truncate">{hit.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">{hit.subtitle}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] font-mono tabular-nums text-amber-300">{hit.ratingOrMetric}</div>
                  <div className={`text-[10px] font-medium ${prov.cls}`}>{prov.text}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* MULTI-LEAGUE & ERA STATISTICAL CALIBRATION RUNNER */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-slate-900/75 border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-amber-400" />
              Multi-League &amp; Historical Era Calibration Audit
            </h2>
            <span className="text-xs text-slate-400">Live Engine Output</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-400 border-b border-slate-800 bg-slate-950/40">
                  <th className="py-2 px-3">Ruleset / Era</th>
                  <th className="py-2 px-2 text-right">PPG</th>
                  <th className="py-2 px-2 text-right">Target</th>
                  <th className="py-2 px-2 text-right">FG%</th>
                  <th className="py-2 px-2 text-right">3PA/g</th>
                  <th className="py-2 px-2 text-right">3PT Rate</th>
                  <th className="py-2 px-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                {calResults.map((row) => (
                  <tr key={row.rulesetId}>
                    <td className="py-2 px-3 font-sans font-medium text-slate-100">{row.rulesetId}</td>
                    <td className="py-2 px-2 text-right text-amber-300 font-semibold">{row.avgPpg}</td>
                    <td className="py-2 px-2 text-right text-slate-400">
                      {row.targetPpgRange[0]}–{row.targetPpgRange[1]}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-200">{row.avgFgPct}%</td>
                    <td className="py-2 px-2 text-right text-sky-400">{row.avg3paPerGame}</td>
                    <td className="py-2 px-2 text-right text-slate-300">{row.threePointRatePct}%</td>
                    <td className="py-2 px-3 text-right">
                      <span
                        className={
                          row.status === 'CALIBRATED'
                            ? 'text-emerald-400'
                            : row.status === 'WATCH'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                        }
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Calibration Bar Chart (3PT Rate & PPG Across Eras) */}
        <div className="xl:col-span-5 bg-slate-900/75 border border-slate-800 rounded-lg p-4 flex flex-col">
          <h2 className="text-sm font-semibold text-slate-100 mb-2">
            Scoring &amp; 3-Point Volume Differentiation Across Rulesets
          </h2>
          <p className="text-xs text-slate-400 mb-3">
            Notice 1970s Pre-3PT outputs exactly 0.0% 3PT rate while 2020s Modern &amp; WNBA match their respective rulesets.
          </p>
          <div className="flex-1 min-h-[220px]">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={calResults} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="rulesetId"
                  interval={0}
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  tickFormatter={(v: string) => {
                    const labels: Record<string, string> = {
                      HS_NFHS: 'HS',
                      NCAA_W_D1: 'NCAAW',
                      WNBA_PRO: 'WNBA',
                      FIBA_NATIONAL_TEAM: 'FIBA',
                      ERA_1970S_PRE3PT: "'70s",
                      ERA_2000S_DEADBALL: "'00s",
                      ERA_2020S_MODERN: "'20s",
                    };
                    return labels[v] ?? v.slice(0, 6);
                  }}
                />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', fontSize: 12 }}
                />
                <Bar dataKey="avgPpg" name="Avg PPG" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                <Bar dataKey="threePointRatePct" name="3PT Rate %" fill="#38bdf8" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ADVANCED METRICS TABLE & REAL-EVENT SVG SHOT CHART */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-slate-900/75 border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              Player Advanced Metrics Lab ({allBoxes.length} Simulated Games Audited)
            </h2>
            <span className="text-[11px] text-slate-400">TS% = PTS/(2·(FGA+0.44·FTA))</span>
          </div>
          {advancedMetrics.length === 0 ? (
            <div className="p-5 text-xs text-slate-400">
              Simulate a WNBA season, FIBA tournament, Historical era, or Challenge to populate real box-score derived TS%, eFG%, USG%, ORtg, DRtg, and NetRtg leaders.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-400 border-b border-slate-800 bg-slate-950/40">
                    <th className="py-2 px-3">Player</th>
                    <th className="py-2 px-2 text-right">PPG</th>
                    <th className="py-2 px-2 text-right">TS%</th>
                    <th className="py-2 px-2 text-right">eFG%</th>
                    <th className="py-2 px-2 text-right">USG%</th>
                    <th className="py-2 px-2 text-right">ORtg</th>
                    <th className="py-2 px-3 text-right">NetRtg</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                  {advancedMetrics.map((m) => (
                    <tr key={m.playerId}>
                      <td className="py-2 px-3 font-sans font-medium text-slate-100">
                        {m.playerName} <span className="text-slate-500">· {m.teamAbbr}</span>
                      </td>
                      <td className="py-2 px-2 text-right text-amber-300">{m.ppg}</td>
                      <td className="py-2 px-2 text-right text-slate-200">{m.tsPct}%</td>
                      <td className="py-2 px-2 text-right text-slate-300">{m.efgPct}%</td>
                      <td className="py-2 px-2 text-right text-slate-300">{m.usgPct}%</td>
                      <td className="py-2 px-2 text-right text-emerald-400">{m.ortg}</td>
                      <td className={`py-2 px-3 text-right font-semibold ${m.netRtg >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {m.netRtg >= 0 ? `+${m.netRtg}` : m.netRtg}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Real-Event Half-Court SVG Shot Chart */}
        <div className="xl:col-span-5 bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Target className="w-4 h-4 text-amber-400" />
              Real-Event Shot Chart ({realShots.length} Recorded Shots)
            </h2>
            <span className="text-[11px] text-slate-400">
              {realShots.length < 40 ? 'Low Sample Size' : 'Verified Events'}
            </span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-2">
            <svg viewBox="0 0 200 185" className="w-full h-48">
              <rect x="4" y="4" width="192" height="177" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
              <rect x="68" y="4" width="64" height="76" fill="#0f172a" stroke="#475569" strokeWidth="1.2" />
              <circle cx="100" cy="80" r="24" fill="none" stroke="#475569" strokeWidth="1.2" />
              <path d="M16 4 V48 A88 88 0 0 0 184 48 V4" fill="none" stroke="#64748b" strokeWidth="1.5" />
              <circle cx="100" cy="18" r="5" fill="none" stroke="#f59e0b" strokeWidth="1.8" />
              {realShots.map((s) => {
                const cx = Math.max(8, Math.min(192, (s.x / 100) * 192 + 4));
                const cy = Math.max(10, Math.min(176, (s.y / 40) * 160 + 10));
                return (
                  <circle
                    key={s.id}
                    cx={cx}
                    cy={cy}
                    r="2.8"
                    fill={s.made ? '#10b981' : '#f43f5e'}
                    opacity="0.78"
                  />
                );
              })}
            </svg>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Green = Made Field Goal · Rose = Missed Attempt</span>
            <span>Built strictly from real ShotEvent[] records</span>
          </div>
        </div>
      </div>

      {/* ACHIEVEMENTS & COLLECTIONS ARCHIVE */}
      <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            Living Universe Legacy Achievements ({unlockedCount}/{universe.achievements.length} Unlocked)
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {universe.achievements.map((a) => (
            <div
              key={a.id}
              className={`p-3 rounded-lg border text-xs space-y-1 ${
                a.unlocked
                  ? 'bg-emerald-950/25 border-emerald-700/50'
                  : 'bg-slate-950/50 border-slate-800 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400">{a.category}</span>
                {a.unlocked ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <span className="text-[10px] text-slate-500">Locked</span>
                )}
              </div>
              <div className="font-semibold text-slate-100">{a.title}</div>
              <div className="text-slate-400">{a.description}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
