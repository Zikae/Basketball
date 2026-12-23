import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  MapPin,
  Scale,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { DATA_SOURCES_REGISTRY } from '../../data/dataSources';
import { computeGlobalCoverageSummary } from '../../data/globalDataValidation';
import {
  ACTIVE_SEASON_SNAPSHOT_LABEL,
  buildCanonicalCompetitionRegistry,
  buildCoverageManifestJSON,
  buildTeamRosterAudits,
  COVERAGE_SNAPSHOT_DATE,
  getHistorical202526AuditSummary,
  RegistryDivisionTier,
  RegistryGender,
  RegistryRosterCompleteness,
} from '../../data/canonicalRegistry';
import { COMPETITION_RULESETS } from '../../engine/rulesets/competitionRulesets';
import { SIM_ENGINE_VERSION } from '../../engine/simulation/simConfig';
import { CareerState } from '../../types/basketball';

interface DataCoveragePageProps {
  state: CareerState | null;
}

type CoverageTab =
  | 'overview'
  | 'studio'
  | 'logos_history'
  | 'states'
  | 'international'
  | 'rulesets'
  | 'queue';

const STUDIO_COMPETITIONS = [
  { id: 'comp_nba_2025_26', label: 'NBA (30 Franchises)' },
  { id: 'comp_wnba_2025', label: 'WNBA' },
  { id: 'comp_ncaa_m_d1', label: 'NCAA Men’s D1 (Top 64)' },
  { id: 'comp_intl_men_pro', label: 'International Men’s Pro' },
  { id: 'comp_us_hs_varsity', label: 'U.S. High School Varsity' },
];

function triggerJsonDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function statusLabel(s: RegistryRosterCompleteness): { text: string; tone: string } {
  switch (s) {
    case 'COMPLETE_VERIFIED':
      return { text: 'Verified Complete', tone: 'text-emerald-400' };
    case 'PARTIAL_VERIFIED':
      return { text: 'Partial Verified', tone: 'text-amber-400' };
    case 'HISTORICAL_CURATED':
      return { text: 'Historical Curated', tone: 'text-sky-400' };
    case 'DIRECTORY_ONLY':
      return { text: 'Directory Verified', tone: 'text-slate-300' };
    default:
      return { text: 'Simulation Depth', tone: 'text-slate-400' };
  }
}

export const DataCoveragePage: React.FC<DataCoveragePageProps> = ({ state }) => {
  const [tab, setTab] = useState<CoverageTab>('overview');
  const [queueFilter, setQueueFilter] = useState<'ALL' | 'Review' | 'Info'>('ALL');

  // Competition Matrix filters
  const [genderFilter, setGenderFilter] = useState<'ALL' | RegistryGender>('ALL');
  const [divisionFilter, setDivisionFilter] = useState<'ALL' | RegistryDivisionTier>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RegistryRosterCompleteness>('ALL');
  const [compSearch, setCompSearch] = useState('');

  // Roster Completion Studio state
  const [studioCompId, setStudioCompId] = useState('comp_nba_2025_26');
  const [studioSearch, setStudioSearch] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('nba_por');

  const summary = useMemo(() => computeGlobalCoverageSummary(state), [state]);
  const registry = useMemo(() => buildCanonicalCompetitionRegistry(), []);
  const historicalAudits = useMemo(() => getHistorical202526AuditSummary(), []);

  const registryTotals = useMemo(() => {
    return {
      competitions: registry.length,
      representedTeams: registry.reduce((a, r) => a + r.representedTeams, 0),
      verifiedRosterTeams: registry.reduce((a, r) => a + r.teamsWithVerifiedRosters, 0),
      verifiedRealPlayers: registry.reduce((a, r) => a + r.verifiedRealPlayers, 0),
      verifiedLogos: registry.reduce((a, r) => a + r.logoVerification.verifiedAssets, 0),
      fallbackMonograms: registry.reduce((a, r) => a + r.logoVerification.fallbackMonograms, 0),
    };
  }, [registry]);

  const filteredRegistry = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return registry.filter((r) => {
      if (genderFilter !== 'ALL' && r.gender !== genderFilter) return false;
      if (divisionFilter !== 'ALL' && r.divisionTier !== divisionFilter) return false;
      if (statusFilter !== 'ALL' && r.rosterCompleteness !== statusFilter) return false;
      if (q && !`${r.name} ${r.shortName} ${r.countryOrRegion} ${r.divisionTier}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [registry, genderFilter, divisionFilter, statusFilter, compSearch]);

  const studioTeams = useMemo(() => buildTeamRosterAudits(studioCompId), [studioCompId]);
  const filteredStudioTeams = useMemo(() => {
    const q = studioSearch.trim().toLowerCase();
    if (!q) return studioTeams;
    return studioTeams.filter((t) =>
      `${t.teamName} ${t.abbr} ${t.conferenceOrLeague}`.toLowerCase().includes(q),
    );
  }, [studioTeams, studioSearch]);

  const activeStudioTeam = useMemo(() => {
    return (
      filteredStudioTeams.find((t) => t.teamId === selectedTeamId) ??
      filteredStudioTeams[0] ??
      null
    );
  }, [filteredStudioTeams, selectedTeamId]);

  const filteredQueue = useMemo(() => {
    if (queueFilter === 'ALL') return summary.reviewQueue;
    return summary.reviewQueue.filter((q) => q.severity === queueFilter);
  }, [summary.reviewQueue, queueFilter]);

  const handleExportManifest = () => {
    triggerJsonDownload(
      `court-legacy-coverage-manifest-${COVERAGE_SNAPSHOT_DATE}.json`,
      buildCoverageManifestJSON(),
    );
  };

  const handleExportTeamAudit = () => {
    if (!activeStudioTeam) return;
    triggerJsonDownload(
      `roster-audit-${activeStudioTeam.teamId}-${COVERAGE_SNAPSHOT_DATE}.json`,
      JSON.stringify(activeStudioTeam, null, 2),
    );
  };

  return (
    <div className="space-y-5">
      {/* Header & Season Snapshot Banner */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              {ACTIVE_SEASON_SNAPSHOT_LABEL} · Snapshot {COVERAGE_SNAPSHOT_DATE} · Engine v{SIM_ENGINE_VERSION}
            </div>
            <h1 className="font-display text-3xl font-extrabold text-white mt-0.5">
              Basketball Data Completion Center &amp; Roster Studio
            </h1>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl">
              Live validated registry across all {registryTotals.competitions} global basketball competitions. Court Legacy never fabricates real athletes or unverified logos — missing roster slots and historical season-long injuries are transparently disclosed.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="bg-[#0D1017] border border-emerald-500/30 rounded-md px-3.5 py-2 text-right">
              <div className="text-[11px] text-slate-400">Duplicate ID Audit</div>
              <div className="font-mono text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {summary.duplicateIdsFound.length === 0
                  ? '0 Duplicates'
                  : `${summary.duplicateIdsFound.length} Issues`}
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportManifest}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md text-xs font-semibold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Manifest JSON
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 mt-4 pt-4 border-t border-white/10">
          {[
            { id: 'overview' as const, label: `Coverage Matrix (${registry.length})`, icon: Database },
            { id: 'studio' as const, label: 'Roster Studio', icon: ClipboardCheck },
            { id: 'logos_history' as const, label: 'Logos & 2025–26 Injuries', icon: ShieldAlert },
            { id: 'states' as const, label: `U.S. States (${summary.statesCoveredCount}/51)`, icon: MapPin },
            { id: 'international' as const, label: `Intl (${summary.totalIntlCountries})`, icon: Globe },
            { id: 'rulesets' as const, label: 'Rulesets', icon: Scale },
            { id: 'queue' as const, label: `Review Queue (${summary.reviewQueue.length})`, icon: BookOpen },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                tab === id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0D1017] text-slate-300 border border-white/10 hover:border-white/25'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: COMPETITION COVERAGE MATRIX */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
              <div className="text-xs text-slate-400">Competitions Tracked</div>
              <div className="font-mono tabular-nums text-3xl font-extrabold text-white mt-1">
                {registryTotals.competitions}
              </div>
              <div className="text-[11px] text-amber-400 mt-1">
                Men’s, Women’s, Youth, Global &amp; Eras
              </div>
            </div>

            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
              <div className="text-xs text-slate-400">Represented Real Programs</div>
              <div className="font-mono tabular-nums text-3xl font-extrabold text-white mt-1">
                {registryTotals.representedTeams.toLocaleString()}
              </div>
              <div className="text-[11px] text-emerald-400 mt-1">
                {registryTotals.verifiedRosterTeams} teams with verified real athletes
              </div>
            </div>

            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
              <div className="text-xs text-slate-400">Verified Real Athletes</div>
              <div className="font-mono tabular-nums text-3xl font-extrabold text-white mt-1">
                {registryTotals.verifiedRealPlayers.toLocaleString()}
              </div>
              <div className="text-[11px] text-sky-400 mt-1">
                Zero fabricated real-player identities
              </div>
            </div>

            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
              <div className="text-xs text-slate-400">Logo Asset Coverage</div>
              <div className="font-mono tabular-nums text-3xl font-extrabold text-white mt-1">
                {registryTotals.verifiedLogos}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Official marks + {registryTotals.fallbackMonograms} color monograms
              </div>
            </div>
          </div>

          {/* Filters + Live Matrix Table */}
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-white">
                Unified Global Competition Coverage Matrix
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={compSearch}
                    onChange={(e) => setCompSearch(e.target.value)}
                    placeholder="Filter competitions..."
                    className="bg-[#0D1017] border border-white/10 rounded-md pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/60 w-44"
                  />
                </div>
                <select
                  value={genderFilter}
                  onChange={(e) => setGenderFilter(e.target.value as 'ALL' | RegistryGender)}
                  className="bg-[#0D1017] border border-white/10 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500/60"
                >
                  <option value="ALL">All Genders</option>
                  <option value="Men">Men’s</option>
                  <option value="Women">Women’s</option>
                  <option value="Mixed">Mixed / FIBA</option>
                </select>
                <select
                  value={divisionFilter}
                  onChange={(e) => setDivisionFilter(e.target.value as 'ALL' | RegistryDivisionTier)}
                  className="bg-[#0D1017] border border-white/10 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500/60"
                >
                  <option value="ALL">All Levels</option>
                  <option value="Pro">Pro</option>
                  <option value="Development">Development</option>
                  <option value="College D1">College D1</option>
                  <option value="College D2/D3/NAIA/JUCO">D2 / D3 / NAIA / JUCO</option>
                  <option value="Prep & Academy">Prep &amp; Academy</option>
                  <option value="High School">High School</option>
                  <option value="Grassroots">Grassroots</option>
                  <option value="National Teams">National Teams</option>
                  <option value="Historical">Historical</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RegistryRosterCompleteness)}
                  className="bg-[#0D1017] border border-white/10 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500/60"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PARTIAL_VERIFIED">Partial Verified</option>
                  <option value="DIRECTORY_ONLY">Directory Verified</option>
                  <option value="HISTORICAL_CURATED">Historical Curated</option>
                  <option value="GENERATED_SIMULATION">Simulation Depth</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-left">
                    <th className="py-2 pr-3">Competition</th>
                    <th className="py-2 px-2">Tier / Gender</th>
                    <th className="py-2 px-2 text-right">Teams</th>
                    <th className="py-2 px-2 text-right">Verified Rosters</th>
                    <th className="py-2 px-2 text-right">Real Players</th>
                    <th className="py-2 px-2 text-right">Logo Assets</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 pl-2 text-right">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredRegistry.map((row) => {
                    const st = statusLabel(row.rosterCompleteness);
                    const rosterPct = Math.min(
                      100,
                      Math.round((row.teamsWithVerifiedRosters / Math.max(1, row.representedTeams)) * 100),
                    );
                    return (
                      <tr key={row.competitionId} className="hover:bg-white/[0.03] align-top">
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-white">{row.name}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5 max-w-md leading-relaxed">
                            {row.disclosureNote}
                          </div>
                        </td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <div className="text-slate-200 font-medium">{row.divisionTier}</div>
                          <div className="text-[11px] text-slate-400">
                            {row.gender} · {row.countryOrRegion}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-white font-semibold whitespace-nowrap">
                          {row.representedTeams}
                          <span className="text-slate-500 font-normal">/{row.expectedTeams}</span>
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="text-emerald-400 font-semibold">
                            {row.teamsWithVerifiedRosters}/{row.representedTeams}
                          </div>
                          <div className="w-20 h-1 bg-white/10 rounded-full overflow-hidden ml-auto mt-1">
                            <div
                              className="h-full bg-amber-500"
                              style={{ width: `${rosterPct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-amber-400 font-semibold whitespace-nowrap">
                          {row.verifiedRealPlayers}
                        </td>
                        <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                          {row.logoVerification.verifiedAssets > 0
                            ? `${row.logoVerification.verifiedAssets} (${row.logoVerification.verificationRatePct}%)`
                            : 'Monogram'}
                        </td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span className={`font-mono text-[11px] font-bold ${st.tone}`}>
                            {st.text}
                          </span>
                          <div className="text-[10px] text-slate-500">{row.snapshotDate}</div>
                        </td>
                        <td className="py-3 pl-2 text-right whitespace-nowrap">
                          <a
                            href={row.officialSourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-amber-400 hover:underline font-medium"
                          >
                            Official
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ROSTER COMPLETION STUDIO */}
      {tab === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left selector */}
          <div className="lg:col-span-4 bg-[#11151E] border border-white/10 rounded-lg p-4 space-y-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                Roster Completion Studio
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Inspect verified vs missing slots, logo status, and 2025–26 historical availability per team.
              </p>
            </div>
            <select
              value={studioCompId}
              onChange={(e) => {
                setStudioCompId(e.target.value);
                setSelectedTeamId('');
              }}
              className="w-full bg-[#0D1017] border border-white/15 rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
            >
              {STUDIO_COMPETITIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studioSearch}
                onChange={(e) => setStudioSearch(e.target.value)}
                placeholder="Search team or conference..."
                className="w-full bg-[#0D1017] border border-white/10 rounded-md pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/60"
              />
            </div>

            <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
              {filteredStudioTeams.map((t) => {
                const isSelected = activeStudioTeam?.teamId === t.teamId;
                return (
                  <button
                    key={t.teamId}
                    type="button"
                    onClick={() => setSelectedTeamId(t.teamId)}
                    className={`w-full text-left px-3 py-2.5 rounded-md border transition-colors ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-500/50 text-white'
                        : 'bg-[#0D1017] border-white/5 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{t.teamName}</span>
                      <span className="font-mono tabular-nums text-[11px] text-amber-400 shrink-0">
                        {t.verifiedRealCount}/{t.expectedTargetRosterSize}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1 text-[10px] text-slate-400">
                      <span className="truncate">{t.conferenceOrLeague}</span>
                      {t.historicalOutCount > 0 && (
                        <span className="text-rose-400 font-semibold shrink-0">
                          {t.historicalOutCount} Hist. Out
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right side-by-side audit view */}
          <div className="lg:col-span-8 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            {activeStudioTeam ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/10">
                  <div className="flex items-center gap-3.5">
                    {activeStudioTeam.logoUrl ? (
                      <img
                        src={activeStudioTeam.logoUrl}
                        alt={activeStudioTeam.teamName}
                        className="w-12 h-12 object-contain bg-[#0D1017] border border-white/10 rounded-md p-1.5 shrink-0"
                      />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-md flex items-center justify-center font-display font-extrabold text-sm text-white border border-white/15 shrink-0"
                        style={{ backgroundColor: activeStudioTeam.primaryColor }}
                      >
                        {activeStudioTeam.abbr}
                      </div>
                    )}
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
                        {activeStudioTeam.competitionName} · {activeStudioTeam.conferenceOrLeague}
                      </div>
                      <h2 className="font-display text-2xl font-extrabold text-white">
                        {activeStudioTeam.teamName}
                      </h2>
                      <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-3">
                        <span>
                          Logo:{' '}
                          <strong className="text-slate-200">
                            {activeStudioTeam.logoStatus === 'VERIFIED_ASSET'
                              ? 'Verified Official Asset'
                              : 'Official Color Monogram'}
                          </strong>
                        </span>
                        <a
                          href={activeStudioTeam.officialSourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-amber-400 hover:underline inline-flex items-center gap-1"
                        >
                          Official Directory <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportTeamAudit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#0D1017] border border-white/15 text-slate-200 hover:border-amber-500/60 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Team Audit JSON
                  </button>
                </div>

                {/* Audit KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-[#0D1017] border border-white/10 rounded-md p-3">
                    <div className="text-[11px] text-slate-400">Verified Real</div>
                    <div className="font-mono tabular-nums text-xl font-bold text-emerald-400 mt-0.5">
                      {activeStudioTeam.verifiedRealCount}
                    </div>
                  </div>
                  <div className="bg-[#0D1017] border border-white/10 rounded-md p-3">
                    <div className="text-[11px] text-slate-400">Generated Depth</div>
                    <div className="font-mono tabular-nums text-xl font-bold text-slate-200 mt-0.5">
                      {activeStudioTeam.generatedDepthCount}
                    </div>
                  </div>
                  <div className="bg-[#0D1017] border border-white/10 rounded-md p-3">
                    <div className="text-[11px] text-slate-400">2025–26 Hist. Out</div>
                    <div className="font-mono tabular-nums text-xl font-bold text-rose-400 mt-0.5">
                      {activeStudioTeam.historicalOutCount}
                    </div>
                  </div>
                  <div className="bg-[#0D1017] border border-white/10 rounded-md p-3">
                    <div className="text-[11px] text-slate-400">Target Completeness</div>
                    <div className="font-mono tabular-nums text-xl font-bold text-amber-400 mt-0.5">
                      {activeStudioTeam.completenessPct}%
                    </div>
                  </div>
                </div>

                {/* Roster Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="text-slate-400 border-b border-white/10 text-left">
                        <th className="py-2 pr-2">#</th>
                        <th className="py-2 px-2">Player</th>
                        <th className="py-2 px-2">Pos</th>
                        <th className="py-2 px-2 text-right">OVR</th>
                        <th className="py-2 px-2">Provenance</th>
                        <th className="py-2 pl-2">2025–26 Availability</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {activeStudioTeam.players.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-slate-400">
                            No individually verified athletes bundled for this program yet — runtime simulation uses explicitly badged GENERATED_SIMULATION depth.
                          </td>
                        </tr>
                      ) : (
                        activeStudioTeam.players.map((p) => (
                          <tr key={p.id} className="hover:bg-white/[0.03] align-top">
                            <td className="py-2.5 pr-2 font-mono tabular-nums text-slate-400">
                              {p.jersey}
                            </td>
                            <td className="py-2.5 px-2 font-semibold text-white">
                              {p.name}
                              {p.historicalNote && (
                                <div className="text-[11px] font-normal text-rose-300/90 mt-0.5 leading-snug">
                                  {p.historicalNote}{' '}
                                  {p.historicalSourceUrl && (
                                    <a
                                      href={p.historicalSourceUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-amber-400 hover:underline ml-1"
                                    >
                                      [NBA.com]
                                    </a>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-2 font-mono text-slate-300">{p.position}</td>
                            <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-amber-400">
                              {p.overall}
                            </td>
                            <td className="py-2.5 px-2 font-mono text-[11px] text-emerald-400">
                              {p.provenance}
                            </td>
                            <td className="py-2.5 pl-2 font-mono text-[11px]">
                              <span
                                className={
                                  p.rosterStatus === 'ACTIVE'
                                    ? 'text-emerald-400'
                                    : 'text-rose-400 font-bold'
                                }
                              >
                                {p.rosterStatus}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-slate-400 text-xs">
                Select a team to inspect its verified roster audit.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: LOGO VERIFICATION & 2025-26 HISTORICAL AVAILABILITY */}
      {tab === 'logos_history' && (
        <div className="space-y-5">
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-amber-400" />
                  Verified 2025–26 NBA Historical Availability &amp; Waiver Registry
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  In Historical Accuracy mode, verified season-long absences record 0 GP and are strictly separated from simulated alternate-universe timelines.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-left">
                    <th className="py-2 pr-2">Player</th>
                    <th className="py-2 px-2">2025–26 Status</th>
                    <th className="py-2 px-2">Affiliation &amp; Injury Detail</th>
                    <th className="py-2 px-2 text-right">Missed GP</th>
                    <th className="py-2 pl-2 text-right">Primary Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {historicalAudits.map(({ playerName, record }) => (
                    <tr key={playerName} className="hover:bg-white/[0.03] align-top">
                      <td className="py-3 pr-2 font-semibold text-white whitespace-nowrap">
                        {playerName}
                        <div className="text-[10px] text-slate-500 font-mono">
                          Verified {record.verifiedAt}
                        </div>
                      </td>
                      <td className="py-3 px-2 font-mono text-[11px] font-bold text-rose-400 whitespace-nowrap">
                        {record.historicalInjuryStatus}
                        <div className="text-[10px] text-slate-400 font-normal">
                          Roster: {record.historicalRosterStatus}
                        </div>
                      </td>
                      <td className="py-3 px-2 text-slate-300 leading-relaxed max-w-lg">
                        <div className="text-white font-medium">{record.historicalTeamAffiliation}</div>
                        <div className="text-slate-400 mt-0.5">{record.historicalInjuryDetail}</div>
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-rose-400 font-bold">
                        {record.historicalGamesMissed ?? 82}
                      </td>
                      <td className="py-3 pl-2 text-right whitespace-nowrap">
                        <a
                          href={record.historicalSourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-amber-400 hover:underline font-medium"
                        >
                          NBA.com
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-amber-400" />
              Logo Asset Verification Report
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-left">
                    <th className="py-2 pr-2">Competition</th>
                    <th className="py-2 px-2 text-right">Official Assets</th>
                    <th className="py-2 px-2 text-right">Color Monograms</th>
                    <th className="py-2 px-2 text-right">Exceptions</th>
                    <th className="py-2 pl-2">Verification Method</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {registry.map((r) => (
                    <tr key={r.competitionId} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 pr-2 font-semibold text-white">{r.shortName}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-400">
                        {r.logoVerification.verifiedAssets}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                        {r.logoVerification.fallbackMonograms}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-400">
                        {r.logoVerification.unresolvedExceptions}
                      </td>
                      <td className="py-2.5 pl-2 text-slate-400">{r.logoVerification.sourceMethod}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: 50-STATE MATRIX */}
      {tab === 'states' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
          <h2 className="font-display text-xl font-bold text-white">
            U.S. High School Coverage Matrix — All 50 States + D.C.
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-slate-400 border-b border-white/10 text-left">
                  <th className="py-2 pr-2">State</th>
                  <th className="py-2 px-2">Association</th>
                  <th className="py-2 px-2">Region</th>
                  <th className="py-2 px-2 text-right">Real Schools</th>
                  <th className="py-2 px-2 text-right">Verified Rosters</th>
                  <th className="py-2 pl-2 text-right">Verified Players</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {summary.stateBreakdown.map((row) => (
                  <tr key={row.stateCode} className="hover:bg-white/[0.03]">
                    <td className="py-2 pr-2 font-semibold text-white">
                      {row.stateName} <span className="font-mono text-slate-400">({row.stateCode})</span>
                    </td>
                    <td className="py-2 px-2 font-mono text-slate-300">{row.associationAbbr}</td>
                    <td className="py-2 px-2 text-slate-400">{row.region}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-white font-semibold">
                      {row.schoolsCount}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-emerald-400">
                      {row.schoolsWithVerifiedRosters}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums text-amber-400">
                      {row.verifiedPlayersCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: INTERNATIONAL COVERAGE */}
      {tab === 'international' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-white">
              International Country &amp; Club Coverage ({summary.totalIntlCountries} Countries · {summary.totalIntlClubs} Clubs)
            </h2>
            <span className="text-xs text-sky-400 font-medium">
              {summary.intlClubsInMultipleComps} Canonical Multi-Competition Clubs
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-slate-400 border-b border-white/10 text-left">
                  <th className="py-2 pr-2">Country</th>
                  <th className="py-2 px-2">Region</th>
                  <th className="py-2 px-2 text-right">Real Clubs</th>
                  <th className="py-2 px-2 text-right">Verified Rosters</th>
                  <th className="py-2 pl-2 text-right">Verified Players</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {summary.countryBreakdown.map((row) => (
                  <tr key={row.countryCode} className="hover:bg-white/[0.03]">
                    <td className="py-2 pr-2 font-semibold text-white">
                      {row.countryName} <span className="font-mono text-slate-400">({row.countryCode})</span>
                    </td>
                    <td className="py-2 px-2 text-slate-400">{row.region}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-white font-semibold">
                      {row.clubsCount}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-emerald-400">
                      {row.clubsWithVerifiedRosters}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums text-amber-400">
                      {row.verifiedPlayersCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: RULESETS */}
      {tab === 'rulesets' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
          <h2 className="font-display text-xl font-bold text-white">
            Active Multi-Ruleset Simulation Engine Specifications
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-slate-400 border-b border-white/10 text-left">
                  <th className="py-2 pr-2">Ruleset</th>
                  <th className="py-2 px-2">Format</th>
                  <th className="py-2 px-2 text-right">Team Mins</th>
                  <th className="py-2 px-2 text-right">Shot Clock</th>
                  <th className="py-2 px-2 text-right">Foul Limit</th>
                  <th className="py-2 px-2">3PT Line</th>
                  <th className="py-2 pl-2 text-right">Pace Base</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                {Object.values(COMPETITION_RULESETS).map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.03]">
                    <td className="py-2.5 pr-2 font-sans">
                      <div className="font-semibold text-white">{r.name}</div>
                      <div className="text-[11px] text-slate-400">{r.description}</div>
                    </td>
                    <td className="py-2.5 px-2 text-amber-400">
                      {r.periods} × {r.periodMinutes}m (+{r.overtimeMinutes}m OT)
                    </td>
                    <td className="py-2.5 px-2 text-right text-white font-bold">
                      {r.teamMinutesRegulation}m
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-200">
                      {r.shotClockSeconds ? `${r.shotClockSeconds}s` : 'None (NFHS)'}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-200">{r.foulLimit}</td>
                    <td className="py-2.5 px-2 text-slate-300">{r.threePointDistanceFeet}</td>
                    <td className="py-2.5 pl-2 text-right text-emerald-400">{r.paceBaseline}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: REVIEW QUEUE & SOURCES */}
      {tab === 'queue' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-white">
                Automated Data Verification Queue ({filteredQueue.length})
              </h2>
              <div className="flex items-center gap-1.5">
                {(['ALL', 'Review', 'Info'] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setQueueFilter(sev)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold ${
                      queueFilter === sev
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#0D1017] text-slate-400 border border-white/10'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {filteredQueue.slice(0, 60).map((item) => (
                <div
                  key={item.id}
                  className="bg-[#0D1017] border border-white/10 rounded-md p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{item.entityName}</span>
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        item.severity === 'Review' ? 'text-amber-400' : 'text-sky-400'
                      }`}
                    >
                      {item.issueType}
                    </span>
                  </div>
                  <p className="text-slate-400">{item.details}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-white">
              Verified Source Registry ({DATA_SOURCES_REGISTRY.length})
            </h2>
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {DATA_SOURCES_REGISTRY.map((src) => (
                <div
                  key={src.id}
                  className="bg-[#0D1017] border border-white/10 rounded-md p-3.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{src.datasetName}</span>
                    <a
                      href={src.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-amber-400 hover:underline inline-flex items-center gap-1 shrink-0"
                    >
                      Source
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <div className="text-[11px] text-amber-300">
                    {src.category} · {src.sourceName} · Snapshot: {src.retrievalDate}
                  </div>
                  <p className="text-slate-400 leading-relaxed">{src.coverageNotes}</p>
                </div>
              ))}
            </div>
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-md p-3 text-[11px] text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span>
                All generated bench players, simulation sub-attributes, and non-NBA rating scales are transparently badged in-app and reflected in data/research/coverage-manifest.json.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
