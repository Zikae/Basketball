import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Database,
  ExternalLink,
  Globe,
  MapPin,
  Scale,
} from 'lucide-react';
import { DATA_SOURCES_REGISTRY } from '../../data/dataSources';
import { computeGlobalCoverageSummary } from '../../data/globalDataValidation';
import { COMPETITION_RULESETS } from '../../engine/rulesets/competitionRulesets';
import { CareerState } from '../../types/basketball';

interface DataCoveragePageProps {
  state: CareerState | null;
}

type CoverageTab = 'overview' | 'states' | 'international' | 'rulesets' | 'queue';

export const DataCoveragePage: React.FC<DataCoveragePageProps> = ({ state }) => {
  const [tab, setTab] = useState<CoverageTab>('overview');
  const [queueFilter, setQueueFilter] = useState<'ALL' | 'Review' | 'Info'>('ALL');

  const summary = useMemo(() => computeGlobalCoverageSummary(state), [state]);

  const filteredQueue = useMemo(() => {
    if (queueFilter === 'ALL') return summary.reviewQueue;
    return summary.reviewQueue.filter((q) => q.severity === queueFilter);
  }, [summary.reviewQueue, queueFilter]);

  return (
    <div className="space-y-5">
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              Global Basketball Data Integrity &amp; Provenance Audit
            </div>
            <h1 className="font-display text-3xl font-extrabold text-white mt-0.5">
              Data Coverage, Rulesets &amp; Verification Dashboard
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Live programmatic counts across all 4 basketball tiers. Court Legacy never fabricates real athletes or claims 100% real-world coverage — every entity discloses its exact verification status.
            </p>
          </div>
          <div className="bg-[#0D1017] border border-emerald-500/30 rounded-md px-4 py-2.5 text-right">
            <div className="text-[11px] text-slate-400">Duplicate ID Audit</div>
            <div className="font-mono text-sm font-bold text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {summary.duplicateIdsFound.length === 0
                ? '0 Duplicates Found'
                : `${summary.duplicateIdsFound.length} Issues`}
            </div>
          </div>
        </div>

        <div className="flex flex-nowrap overflow-x-auto gap-2 mt-4 pt-4 border-t border-white/10">
          {[
            { id: 'overview' as const, label: 'Coverage Overview', icon: Database },
            { id: 'states' as const, label: `U.S. 50-State Matrix (${summary.statesCoveredCount}/51)`, icon: MapPin },
            { id: 'international' as const, label: `International (${summary.totalIntlCountries} Countries)`, icon: Globe },
            { id: 'rulesets' as const, label: 'Competition Rulesets', icon: Scale },
            { id: 'queue' as const, label: `Review Queue (${summary.reviewQueue.length}) & Sources`, icon: BookOpen },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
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

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
              <div className="text-xs text-slate-400">U.S. High Schools &amp; Prep</div>
              <div className="font-mono tabular-nums text-3xl font-extrabold text-white mt-1">
                {summary.totalHighSchools}
              </div>
              <div className="text-[11px] text-emerald-400 mt-1">
                {summary.statesCoveredCount}/{summary.totalStateAssociations} Jurisdictions (50 States + D.C.)
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {summary.hsVerifiedRosterPrograms} verified rosters ({summary.hsVerifiedPlayers} real players)
              </div>
            </div>

            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
              <div className="text-xs text-slate-400">NCAA Division I</div>
              <div className="font-mono tabular-nums text-3xl font-extrabold text-white mt-1">
                {summary.totalCollegeSchools}
              </div>
              <div className="text-[11px] text-amber-400 mt-1">All 31 D1 Conferences</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Official logos &amp; 68-team March Madness
              </div>
            </div>

            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
              <div className="text-xs text-slate-400">International Pro Clubs</div>
              <div className="font-mono tabular-nums text-3xl font-extrabold text-white mt-1">
                {summary.totalIntlClubs}
              </div>
              <div className="text-[11px] text-sky-400 mt-1">
                {summary.totalIntlCountries} Countries · {summary.totalIntlLeagues} Leagues
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {summary.intlVerifiedRosterClubs} verified clubs ({summary.intlVerifiedPlayers} real pros)
              </div>
            </div>

            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
              <div className="text-xs text-slate-400">NBA League</div>
              <div className="font-mono tabular-nums text-3xl font-extrabold text-white mt-1">
                {summary.totalNbaTeams}
              </div>
              <div className="text-[11px] text-amber-400 mt-1">300 Real 2025–26 Players</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                NBA 2K26 OVR Snapshot · NBA Cup + Playoffs
              </div>
            </div>
          </div>

          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-white">
              Rating Scale &amp; Data Provenance Standards
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[
                {
                  scale: 'HS_SIM_OVR',
                  label: 'HS Sim OVR (Estimated)',
                  desc: 'Relative varsity high school scale (58–86 typical). Not comparable 1:1 to NBA 2K ratings.',
                },
                {
                  scale: 'COLLEGE_SIM_OVR',
                  label: 'College Sim OVR (Estimated)',
                  desc: 'NCAA Division I scale calibrated by conference strength and class progression.',
                },
                {
                  scale: 'INTL_SIM_OVR',
                  label: 'International Sim OVR (Estimated)',
                  desc: 'FIBA pro scale (EuroLeague stars ~82–88; major domestic starters ~74–82).',
                },
                {
                  scale: 'OFFICIAL_NBA_2K26',
                  label: 'Official NBA 2K26 OVR',
                  desc: 'Exclusive to verified NBA players from the 2025–26 NBA 2K26 launch snapshot.',
                },
              ].map((item) => (
                <div
                  key={item.scale}
                  className="bg-[#0D1017] border border-white/10 rounded-md p-3.5 space-y-1"
                >
                  <div className="font-mono text-[11px] text-amber-400 font-bold">{item.scale}</div>
                  <div className="font-semibold text-white">{item.label}</div>
                  <p className="text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 50-STATE MATRIX */}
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
                    <td className="py-2 px-2 text-right font-mono text-white font-semibold">
                      {row.schoolsCount}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-emerald-400">
                      {row.schoolsWithVerifiedRosters}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono text-amber-400">
                      {row.verifiedPlayersCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: INTERNATIONAL COVERAGE */}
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
                    <td className="py-2 px-2 text-right font-mono text-white font-semibold">
                      {row.clubsCount}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-emerald-400">
                      {row.clubsWithVerifiedRosters}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono text-amber-400">
                      {row.verifiedPlayersCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: RULESETS */}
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

      {/* TAB 5: REVIEW QUEUE & SOURCES */}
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
                All generated bench players, simulation sub-attributes, and non-NBA rating scales are transparently badged in-app and documented in /docs/PART_3_KNOWN_LIMITATIONS.md.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
