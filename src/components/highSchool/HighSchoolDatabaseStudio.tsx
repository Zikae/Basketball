import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Database,
  ExternalLink,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { HighSchoolTeam, ScheduledGame } from '../../types/basketball';
import {
  buildHighSchoolDatabaseAuditReport,
  HIGH_SCHOOL_PRE_PART9_BASELINE,
} from '../../data/highSchool/researchLedger';
import {
  buildOpponentPoolForSchool,
  getSchoolScheduleGeographySummary,
} from '../../engine/highSchool/highSchoolScheduleEngine';
import { ScheduleGeographyMap } from './ScheduleGeographyMap';
import { TeamLogo } from '../common/TeamLogo';

interface HighSchoolDatabaseStudioProps {
  schools: Record<string, HighSchoolTeam>;
  schedule: ScheduledGame[];
  onInspectSchool: (schoolId: string) => void;
}

const ARCHETYPE_BENCHMARK_IDS = [
  'hs_east_anchorage_ak',
  'hs_punahou_hi',
  'hs_duncanville_tx',
  'hs_springs_valley_in',
  'hs_sierra_canyon_ca',
  'hs_paul_vi_va',
  'hs_calvary_christian_fl',
  'hs_montverde_fl',
];

export const HighSchoolDatabaseStudio: React.FC<HighSchoolDatabaseStudioProps> = ({
  schools,
  schedule,
  onInspectSchool,
}) => {
  const [inspectorSchoolId, setInspectorSchoolId] = useState<string>('hs_east_anchorage_ak');
  const [queueSearch, setQueueSearch] = useState('');
  const [queueTier, setQueueTier] = useState<'ALL' | '1' | '2' | '3' | '4' | '5' | '6'>('ALL');
  const [queueStatus, setQueueStatus] = useState<
    'ALL' | 'verified_complete' | 'verified_partial' | 'roster_unavailable'
  >('ALL');
  const [queueState, setQueueState] = useState<string>('ALL');

  const report = useMemo(
    () => buildHighSchoolDatabaseAuditReport(schools, schedule),
    [schools, schedule],
  );

  const schoolList = useMemo(() => Object.values(schools), [schools]);
  const stateOptions = useMemo(
    () => Array.from(new Set(schoolList.map((s) => s.stateCode))).sort(),
    [schoolList],
  );

  const activeSchool = schools[inspectorSchoolId] ?? schoolList[0];

  const activePool = useMemo(() => {
    if (!activeSchool) return [];
    return buildOpponentPoolForSchool(activeSchool, schoolList);
  }, [activeSchool, schoolList]);

  const poolTierCounts = useMemo(() => {
    const counts = { district: 0, inState: 0, bordering: 0, showcase: 0 };
    for (const c of activePool) {
      if (c.reason === 'DISTRICT_LEAGUE') counts.district++;
      else if (c.reason === 'IN_STATE_LOCAL' || c.reason === 'SAME_CLASSIFICATION') counts.inState++;
      else if (c.reason === 'BORDER_STATE_REGIONAL') counts.bordering++;
      else counts.showcase++;
    }
    return counts;
  }, [activePool]);

  const filteredQueue = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return report.queue.filter((row) => {
      if (queueTier !== 'ALL' && String(row.priorityTier) !== queueTier) return false;
      if (queueStatus !== 'ALL' && row.rosterAuditStatus !== queueStatus) return false;
      if (queueState !== 'ALL' && row.stateCode !== queueState) return false;
      if (q) {
        const hay = `${row.officialName} ${row.commonName} ${row.city} ${row.stateCode} ${row.districtOrLeague} ${row.programType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [report.queue, queueSearch, queueTier, queueStatus, queueState]);

  const baseline = HIGH_SCHOOL_PRE_PART9_BASELINE;
  const audit = report.scheduleAudit;

  return (
    <div className="space-y-5">
      {/* Before vs After Audit Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Canonical Real Schools
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-2xl font-extrabold text-white">{report.totalSchools}</span>
            <span className="text-xs text-emerald-400 font-semibold">
              was {baseline.totalSchools}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {report.statesCovered}/51 jurisdictions · {report.statesWithMultipleSchools}/51 multi-school
          </div>
        </div>

        <div className="bg-[#11151E] border border-white/10 rounded-lg p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Verified 2025–26 Players
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-2xl font-extrabold text-emerald-400">{report.verifiedPlayers}</span>
            <span className="text-xs text-slate-400">was {baseline.verifiedPlayers}</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {report.completeRosterSchools} complete · {report.partialRosterSchools} partial · 0 fabricated
          </div>
        </div>

        <div className="bg-[#11151E] border border-white/10 rounded-lg p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Same / Bordering State Slate
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-2xl font-extrabold text-amber-400">
              {audit.overall.borderingOrSameStatePct}%
            </span>
            <span className="text-[11px] text-emerald-400 font-semibold whitespace-nowrap">
              {audit.overall.sameStatePct}% in-state (was {baseline.sameStatePct}%)
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            Traditional: {audit.traditionalSchools.borderingOrSameStatePct}% · AK {audit.remoteStateSchools.akSameStatePct}% · HI {audit.remoteStateSchools.hiSameStatePct}%
          </div>
        </div>

        <div className="bg-[#11151E] border border-white/10 rounded-lg p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Schedule Conflict Validator
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <ShieldCheck
              className={`w-5 h-5 ${
                audit.validation.isValid ? 'text-emerald-400' : 'text-rose-400'
              }`}
            />
            <span
              className={`text-lg font-extrabold font-mono ${
                audit.validation.isValid ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {audit.validation.isValid ? 'PASSED' : 'ISSUES'}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {audit.totalGames} games · {audit.validation.sameDayConflicts} conflicts · {audit.validation.impossibleBackToBacks} bad B2Bs · {audit.overall.longDistanceWithEventReasonPct}% explained
          </div>
        </div>
      </div>

      {/* Live Geography & Opponent Pool Inspector */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
              <Compass className="w-3.5 h-3.5" />
              Live Schedule Validation &amp; Opponent Pool Inspector
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Select any archetype benchmark or school below to verify travel arcs, local district matchups, and opponent pool tiers.
            </p>
          </div>
          <select
            aria-label="Inspect school geography"
            value={activeSchool?.id ?? ''}
            onChange={(e) => setInspectorSchoolId(e.target.value)}
            className="bg-[#090B10] border border-white/15 rounded-md px-3 py-2 text-xs text-white min-w-[240px]"
          >
            {[...schoolList]
              .sort((a, b) => a.stateCode.localeCompare(b.stateCode) || a.commonName.localeCompare(b.commonName))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  [{s.stateCode}] {s.commonName} ({s.programType ?? 'Traditional'})
                </option>
              ))}
          </select>
        </div>

        {/* Archetype Quick Benchmarks */}
        <div className="flex flex-wrap gap-1.5">
          {ARCHETYPE_BENCHMARK_IDS.filter((id) => Boolean(schools[id])).map((id) => {
            const s = schools[id];
            const sum = getSchoolScheduleGeographySummary(id, schedule, schools);
            const active = activeSchool?.id === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setInspectorSchoolId(id)}
                className={`px-2.5 py-1.5 rounded-md border text-xs transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-500 font-bold'
                    : 'bg-[#0D1017] text-slate-300 border-white/10 hover:border-white/25'
                }`}
              >
                {s.commonName.includes(`(${s.stateCode})`) ? s.commonName : `${s.commonName} (${s.stateCode})`} · {sum.sameStatePct}% In-State · {sum.avgTravelMiles} mi
              </button>
            );
          })}
        </div>

        {activeSchool && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-8">
              <ScheduleGeographyMap
                school={activeSchool}
                schools={schools}
                schedule={schedule}
                onSelectOpponent={(oppId) => setInspectorSchoolId(oppId)}
              />
            </div>

            <div className="xl:col-span-4 bg-[#0D1017] border border-slate-800/80 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5 min-w-0">
                  <TeamLogo
                    logoUrl={activeSchool.logoMeta.logoUrl ?? undefined}
                    abbr={activeSchool.abbr}
                    name={activeSchool.commonName}
                    primaryColor={activeSchool.primaryColor}
                    secondaryColor={activeSchool.secondaryColor}
                    size={36}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {activeSchool.officialName}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {activeSchool.city}, {activeSchool.stateCode} · {activeSchool.programType}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectSchool(activeSchool.id)}
                  className="text-xs text-amber-400 hover:underline whitespace-nowrap shrink-0"
                >
                  Open Profile
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
                <div className="bg-[#11151E] border border-white/5 rounded p-2.5">
                  <div className="text-[10px] text-slate-400">District / League Pool</div>
                  <div className="text-base font-bold text-emerald-400">{poolTierCounts.district}</div>
                </div>
                <div className="bg-[#11151E] border border-white/5 rounded p-2.5">
                  <div className="text-[10px] text-slate-400">In-State Opponents</div>
                  <div className="text-base font-bold text-sky-400">{poolTierCounts.inState}</div>
                </div>
                <div className="bg-[#11151E] border border-white/5 rounded p-2.5">
                  <div className="text-[10px] text-slate-400">Bordering Regional</div>
                  <div className="text-base font-bold text-amber-400">{poolTierCounts.bordering}</div>
                </div>
                <div className="bg-[#11151E] border border-white/5 rounded p-2.5">
                  <div className="text-[10px] text-slate-400">National Showcase</div>
                  <div className="text-base font-bold text-rose-400">{poolTierCounts.showcase}</div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Top Valid Local / Circuit Opponents ({activePool.length})
                </div>
                <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                  {activePool.slice(0, 14).map((cand) => (
                    <button
                      key={cand.opponent.id}
                      type="button"
                      onClick={() => setInspectorSchoolId(cand.opponent.id)}
                      className="w-full text-left px-2.5 py-1.5 rounded bg-[#11151E] hover:bg-slate-800/70 flex items-center justify-between text-xs gap-2"
                    >
                      <span className="text-slate-200 truncate">
                        {cand.opponent.commonName.includes(`(${cand.opponent.stateCode})`) ? (
                          cand.opponent.commonName
                        ) : (
                          <>
                            {cand.opponent.commonName}{' '}
                            <span className="text-slate-500">({cand.opponent.stateCode})</span>
                          </>
                        )}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                        {cand.distanceMiles} mi · T{cand.tier}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Priority Tier Coverage Breakdown */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-amber-400" />
            <h3 className="font-display text-lg font-bold text-white">
              Priority Tier Coverage &amp; Provenance Ledger
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            Snapshot {report.generatedAt} · Logos: {report.verifiedLogoSchools} licensed / {report.totalSchools} official-color monograms
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="text-slate-400 border-b border-white/10 text-left">
                <th className="py-2 pr-3">Priority Tier</th>
                <th className="py-2 px-2 text-right">Schools</th>
                <th className="py-2 px-2 text-right">Complete Rosters</th>
                <th className="py-2 px-2 text-right">Partial Rosters</th>
                <th className="py-2 px-2 text-right">Verified Players</th>
                <th className="py-2 pl-2 text-right">External Ranked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 tabular-nums">
              {report.priorityTiers.map((t) => (
                <tr key={t.tier} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-white">{t.label}</div>
                    <div className="text-[11px] text-slate-400">{t.description}</div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono font-semibold text-white">
                    {t.schoolCount}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-emerald-400 font-semibold">
                    {t.completeRosterSchools}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-sky-400">
                    {t.partialRosterSchools}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-white font-semibold">
                    {t.verifiedPlayers}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-mono text-amber-400">
                    {t.rankedSchools}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Filterable Research Queue */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              High School Research Ledger &amp; Roster Audit Queue ({filteredQueue.length} of {report.totalSchools})
            </h3>
            <p className="text-xs text-slate-400">
              Transparent school-by-school verification ledger with zero fabricated athletes or fake marks.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={queueSearch}
              onChange={(e) => setQueueSearch(e.target.value)}
              placeholder="Search school, city, district, league..."
              className="w-full bg-[#090B10] border border-white/15 rounded-md pl-8 pr-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter queue by tier"
            value={queueTier}
            onChange={(e) => setQueueTier(e.target.value as typeof queueTier)}
            className="bg-[#090B10] border border-white/15 rounded-md px-2.5 py-2 text-xs text-white"
          >
            <option value="ALL">All Priority Tiers</option>
            <option value="1">Tier 1 · Top 25 / EYBL</option>
            <option value="2">Tier 2 · Top 100 / Private</option>
            <option value="3">Tier 3 · Regional Powers</option>
            <option value="4">Tier 4 · 50-State Anchors</option>
            <option value="5">Tier 5 · Local Districts</option>
            <option value="6">Tier 6 · Rural Districts</option>
          </select>
          <select
            aria-label="Filter queue by roster status"
            value={queueStatus}
            onChange={(e) => setQueueStatus(e.target.value as typeof queueStatus)}
            className="bg-[#090B10] border border-white/15 rounded-md px-2.5 py-2 text-xs text-white"
          >
            <option value="ALL">All Roster Statuses</option>
            <option value="verified_complete">Complete Verified (10+)</option>
            <option value="verified_partial">Partial Verified (1–9)</option>
            <option value="roster_unavailable">Roster Unavailable (Sim)</option>
          </select>
          <select
            aria-label="Filter queue by state"
            value={queueState}
            onChange={(e) => setQueueState(e.target.value)}
            className="bg-[#090B10] border border-white/15 rounded-md px-2.5 py-2 text-xs text-white"
          >
            <option value="ALL">All 51 Jurisdictions</option>
            {stateOptions.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto max-h-[380px] overflow-y-auto border border-white/10 rounded-md">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 bg-[#0D1017] z-10">
              <tr className="text-slate-400 border-b border-white/10 text-left">
                <th className="py-2 px-3">Tier</th>
                <th className="py-2 px-2">School</th>
                <th className="py-2 px-2">State</th>
                <th className="py-2 px-2">Program / League</th>
                <th className="py-2 px-2 text-right">Real Players</th>
                <th className="py-2 px-2">Roster Audit</th>
                <th className="py-2 px-3">Honest Gap / Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredQueue.slice(0, 80).map((row) => (
                <tr
                  key={row.schoolId}
                  onClick={() => setInspectorSchoolId(row.schoolId)}
                  className="hover:bg-white/[0.03] cursor-pointer"
                >
                  <td className="py-2 px-3 font-mono text-amber-400 font-semibold">
                    T{row.priorityTier}
                  </td>
                  <td className="py-2 px-2">
                    <div className="font-semibold text-white">{row.commonName}</div>
                    <div className="text-[11px] text-slate-400">{row.city}</div>
                  </td>
                  <td className="py-2 px-2 font-mono text-slate-300">{row.stateCode}</td>
                  <td className="py-2 px-2">
                    <div className="text-slate-200">{row.districtOrLeague}</div>
                    <div className="text-[11px] text-slate-500">{row.programType}</div>
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold text-white">
                    {row.verifiedRosterCount}
                  </td>
                  <td className="py-2 px-2 whitespace-nowrap">
                    {row.rosterAuditStatus === 'verified_complete' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3 h-3" /> Complete
                      </span>
                    ) : row.rosterAuditStatus === 'verified_partial' ? (
                      <span className="text-sky-400 font-medium">Partial Verified</span>
                    ) : (
                      <span className="text-slate-500">Sim Depth Only</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-[11px] text-slate-400">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate max-w-[260px]">{row.remainingGapNote}</span>
                      <a
                        href={row.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-amber-400 hover:underline inline-flex items-center gap-0.5 shrink-0"
                      >
                        Src <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
