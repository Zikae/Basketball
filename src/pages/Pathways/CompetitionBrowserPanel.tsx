import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Building2,
  Database,
  Flame,
  Globe2,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  DataImportPreview,
  GLeagueAssignmentRecord,
  PathwayEcosystemState,
} from '../../types/pathways';
import { SHOWCASE_EVENTS_CATALOG } from '../../data/pathways/grassrootsAndShowcasesData';
import { PRO_BRIDGE_RULES_CONFIG } from '../../data/pathways/gLeagueData';
import { previewVersionedRosterImport } from '../../engine/pathways/pathwayValidator';

interface CompetitionBrowserPanelProps {
  state: PathwayEcosystemState;
  onRunShowcase: (eventId: string) => void;
  onRunGLeagueSeason: () => void;
  onGLeagueBridgeAction: (
    gLeagueTeamId: string,
    action: GLeagueAssignmentRecord['action'],
  ) => void;
  onRunSummerLeague: (gLeagueTeamId: string) => void;
  onRunTrainingCamp: (teamName: string, gLeagueTeamId: string) => void;
}

type BrowserSubTab =
  | 'grassroots'
  | 'showcases'
  | 'college_levels'
  | 'gleague'
  | 'summer_camp'
  | 'coverage_import';

export const CompetitionBrowserPanel: React.FC<CompetitionBrowserPanelProps> = ({
  state,
  onRunShowcase,
  onRunGLeagueSeason,
  onGLeagueBridgeAction,
  onRunSummerLeague,
  onRunTrainingCamp,
}) => {
  const [subTab, setSubTab] = useState<BrowserSubTab>('gleague');
  const [collegeFilter, setCollegeFilter] = useState<'ALL' | 'PREP_NATIONAL' | 'NJCAA_CCCAA' | 'NCAA_D2' | 'NCAA_D3' | 'NAIA' | 'INTL_ACADEMY'>('ALL');
  const [selectedGTeamId, setSelectedGTeamId] = useState<string>('gl_south_bay');
  const [importText, setImportText] = useState<string>(
    JSON.stringify(
      {
        schemaVersion: 5,
        sourceLabel: 'Community Verified Roster Update Sample',
        players: [
          { id: 'import_custom_01', firstName: 'Avery', lastName: 'Keller', position: 'PG' },
          { id: 'ai_p_02', firstName: 'Kevon', lastName: 'Tate', position: 'SG' },
        ],
      },
      null,
      2,
    ),
  );
  const [importPreview, setImportPreview] = useState<DataImportPreview | null>(null);

  const clubs = Object.values(state.grassrootsClubs);
  const programs = Object.values(state.collegePrograms).filter((p) => {
    if (collegeFilter === 'ALL') return true;
    if (collegeFilter === 'NJCAA_CCCAA') return p.governingBody === 'NJCAA' || p.governingBody === 'CCCAA';
    return p.governingBody === collegeFilter;
  });
  const gTeams = Object.values(state.gLeagueTeams).sort(
    (a, b) => b.record.wins - a.record.wins || b.teamOverall - a.teamOverall,
  );
  const activeGTeam = state.gLeagueTeams[selectedGTeamId] ?? gTeams[0];

  return (
    <div className="space-y-5">
      {/* Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-2 bg-[#0D1017] border border-white/10 rounded-xl p-2.5">
        {[
          { id: 'gleague', label: 'NBA G League (31 Teams)', icon: Flame },
          { id: 'summer_camp', label: 'Summer League & Camp', icon: Award },
          { id: 'college_levels', label: 'Prep · JUCO · D2 · D3 · NAIA · Academies', icon: Building2 },
          { id: 'grassroots', label: 'Grassroots Circuits', icon: Globe2 },
          { id: 'showcases', label: 'Showcases & Combines', icon: ShieldCheck },
          { id: 'coverage_import', label: 'Data Coverage & Import', icon: Database },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as BrowserSubTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                active
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-zinc-900/90 text-zinc-300 border border-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. NBA G LEAGUE (All 31 Teams + Affiliate Assign/Recall Bridge) */}
      {subTab === 'gleague' && (
        <div className="space-y-5">
          <div className="bg-[#0D1017] border border-white/10 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white">NBA G League & Affiliate Pro Bridge</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                All 31 active 2025–26 franchises (30 NBA affiliates + Mexico City Capitanes independent) ·{' '}
                {PRO_BRIDGE_RULES_CONFIG.rulesetLabel} (Max {PRO_BRIDGE_RULES_CONFIG.twoWayMaxActiveNbaGames} Two-Way NBA active games).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedGTeamId}
                onChange={(e) => setSelectedGTeamId(e.target.value)}
                className="bg-zinc-950 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white"
              >
                {Object.values(state.gLeagueTeams).map((gt) => (
                  <option key={gt.id} value={gt.id}>
                    {gt.name} ({gt.nbaAffiliateName})
                  </option>
                ))}
              </select>
              <button
                onClick={onRunGLeagueSeason}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
              >
                Sim 31-Team G League Season & Finals
              </button>
            </div>
          </div>

          {/* Affiliate Assignment / Recall Controls */}
          {activeGTeam && (
            <div className="bg-[#0D1017] border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <div className="font-semibold text-white flex items-center gap-2">
                  <ArrowLeftRight className="w-4 h-4 text-sky-400" />
                  Affiliate Bridge: {activeGTeam.name} ↔ {activeGTeam.nbaAffiliateName}
                </div>
                <div className="text-zinc-400 mt-0.5">
                  {activeGTeam.city} · {activeGTeam.arena} · Head Coach {activeGTeam.headCoach} ({activeGTeam.coachingStyle})
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => onGLeagueBridgeAction(activeGTeam.id, 'ASSIGNED_TO_AFFILIATE')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 border border-white/15 text-sky-300 hover:bg-sky-500/15"
                >
                  Assign to Affiliate
                </button>
                <button
                  onClick={() => onGLeagueBridgeAction(activeGTeam.id, 'TWO_WAY_ACTIVATED')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 border border-white/15 text-amber-300 hover:bg-amber-500/15"
                >
                  Activate Two-Way (+5 NBA Games)
                </button>
                <button
                  onClick={() => onGLeagueBridgeAction(activeGTeam.id, 'RECALLED_TO_NBA')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/30"
                >
                  Recall to NBA Parent
                </button>
              </div>
            </div>
          )}

          {/* Standings Table */}
          <div className="bg-[#0D1017] border border-white/10 rounded-xl p-5 overflow-x-auto">
            <table className="w-full text-xs text-left tabular-nums">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase text-zinc-400">
                  <th className="py-2 pr-3">Franchise</th>
                  <th className="py-2 pr-3">Conf</th>
                  <th className="py-2 pr-3">NBA Affiliate</th>
                  <th className="py-2 pr-3">Head Coach</th>
                  <th className="py-2 pr-2 text-right">W-L</th>
                  <th className="py-2 text-right">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-zinc-200">
                {gTeams.map((gt) => (
                  <tr
                    key={gt.id}
                    onClick={() => setSelectedGTeamId(gt.id)}
                    className={`cursor-pointer ${
                      gt.id === selectedGTeamId ? 'bg-amber-500/[0.08]' : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    <td className="py-2 pr-3 font-semibold text-white">
                      <span
                        className="inline-block w-2 h-2 rounded-full mr-2"
                        style={{ backgroundColor: gt.primaryColor }}
                      />
                      {gt.name}
                    </td>
                    <td className="py-2 pr-3 text-zinc-400">{gt.conference}</td>
                    <td className="py-2 pr-3 text-sky-300">{gt.nbaAffiliateName}</td>
                    <td className="py-2 pr-3 text-zinc-300">{gt.headCoach}</td>
                    <td className="py-2 pr-2 text-right font-mono">
                      {gt.record.wins}-{gt.record.losses}
                    </td>
                    <td className="py-2 text-right font-mono text-zinc-400">
                      {gt.record.netRating >= 0 ? `+${gt.record.netRating}` : gt.record.netRating}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {state.gLeagueAssignments.length > 0 && (
            <div className="bg-[#0D1017] border border-white/10 rounded-xl p-4 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Recent Affiliate Assignments & Recalls
              </div>
              {state.gLeagueAssignments.slice(0, 6).map((a) => (
                <div key={a.id} className="text-xs flex items-center justify-between border-b border-white/5 pb-1.5 last:border-0">
                  <span className="text-zinc-200">
                    <span className="font-semibold text-white">{a.playerName}</span> — {a.action.replace(/_/g, ' ')} ({a.gLeagueTeamName} ↔ {a.nbaTeamName})
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500">{a.date}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. SUMMER LEAGUE & TRAINING CAMP */}
      {subTab === 'summer_camp' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[#0D1017] border border-white/10 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-base font-bold text-white">NBA Summer League (Las Vegas)</h4>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Authentic 4×10m quarters · 10-foul limit · Stats strictly isolated from NBA regular-season stats.
                </p>
              </div>
              <button
                onClick={() => onRunSummerLeague(selectedGTeamId)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 text-zinc-950 hover:bg-amber-400 shrink-0"
              >
                Play 5-Game Slate
              </button>
            </div>

            {state.lastSummerLeague ? (
              <div className="space-y-3 text-xs">
                <div className="bg-zinc-900/80 border border-white/10 rounded-lg p-3.5">
                  <div className="text-zinc-400">Summer Champion: <span className="font-semibold text-amber-300">{state.lastSummerLeague.championTeamName}</span></div>
                  {state.lastSummerLeague.userStats && (
                    <div className="mt-2 space-y-1">
                      <div className="font-mono text-white font-semibold">
                        User Line ({state.lastSummerLeague.userStats.games} GP): {state.lastSummerLeague.userStats.ppg} PPG · {state.lastSummerLeague.userStats.rpg} RPG · {state.lastSummerLeague.userStats.apg} APG · {(state.lastSummerLeague.userStats.fgPct * 100).toFixed(1)}% FG
                      </div>
                      <div className="text-zinc-300">{state.lastSummerLeague.userStats.evaluation}</div>
                    </div>
                  )}
                </div>
                <div className="space-y-1">
                  {state.lastSummerLeague.standings.slice(0, 6).map((row) => (
                    <div key={row.teamName} className="flex justify-between py-1 border-b border-white/5 text-zinc-300 tabular-nums">
                      <span>{row.teamName}</span>
                      <span className="font-mono">{row.wins}-{row.losses} ({row.pointDiff >= 0 ? `+${row.pointDiff}` : row.pointDiff})</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-white/15 p-5 text-xs text-zinc-400">
                Run a Las Vegas Summer League slate to generate isolated Summer League box scores and earn Training Camp, Two-Way, G League, or Overseas offers.
              </div>
            )}
          </div>

          <div className="bg-[#0D1017] border border-white/10 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-base font-bold text-white">NBA Training Camp & Roster Cuts</h4>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Compete for a 15-man active spot or Two-Way slot — cuts deliver coaching feedback & next branch offers (never a dead end).
                </p>
              </div>
              <button
                onClick={() =>
                  onRunTrainingCamp(
                    activeGTeam?.nbaAffiliateId ? activeGTeam.nbaAffiliateName : 'Golden State Warriors',
                    selectedGTeamId,
                  )
                }
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-zinc-950 hover:bg-emerald-400 shrink-0"
              >
                Attend Training Camp
              </button>
            </div>

            {state.lastTrainingCamp ? (
              <div className="bg-zinc-900/80 border border-white/10 rounded-lg p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">{state.lastTrainingCamp.teamName}</span>
                  <span className="font-mono text-amber-300 font-semibold">
                    {state.lastTrainingCamp.decision.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="text-zinc-300 leading-relaxed">{state.lastTrainingCamp.coachingFeedback}</div>
                <div className="text-[11px] text-zinc-400">
                  <span className="text-zinc-200 font-semibold">Rotation Projection:</span> {state.lastTrainingCamp.rotationProjection}
                </div>
                <div className="text-[11px] text-zinc-400">
                  <span className="text-zinc-200 font-semibold">Roster Factors:</span> {state.lastTrainingCamp.rosterFactors.join(' · ')}
                </div>
                <div className="pt-2 border-t border-white/10 text-[11px] text-emerald-300">
                  Next Branch Options: {state.lastTrainingCamp.nextBranchOptions.join(' · ')}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-white/15 p-5 text-xs text-zinc-400">
                Enter NBA Training Camp to test your defensive readiness, spacing, and IQ against veteran roster depth.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. EXPANDED COLLEGE, PREP, JUCO, D2, D3, NAIA & INTERNATIONAL ACADEMIES */}
      {subTab === 'college_levels' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'ALL', label: `All Programs (${Object.keys(state.collegePrograms).length})` },
              { id: 'PREP_NATIONAL', label: 'Prep & Postgrad' },
              { id: 'NJCAA_CCCAA', label: 'JUCO (NJCAA & CCCAA)' },
              { id: 'NCAA_D2', label: 'NCAA Division II' },
              { id: 'NCAA_D3', label: 'NCAA Division III (Zero Athletic Aid)' },
              { id: 'NAIA', label: 'NAIA' },
              { id: 'INTL_ACADEMY', label: 'International Academies' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setCollegeFilter(f.id as typeof collegeFilter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  collegeFilter === f.id
                    ? 'bg-sky-500 text-zinc-950'
                    : 'bg-[#0D1017] text-zinc-300 border border-white/10'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {programs.map((p) => (
              <div key={p.id} className="bg-[#0D1017] border border-white/10 rounded-xl p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-amber-400 font-semibold">
                      {p.governingBody.replace(/_/g, ' ')} · {p.gender === 'W' ? 'Women' : 'Men'}
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">{p.name}</div>
                    <div className="text-zinc-400">{p.conference} · {p.city}, {p.stateOrCountry}</div>
                  </div>
                  <span className="font-mono text-zinc-300 shrink-0">OVR {p.teamOverall}</span>
                </div>

                <div className="text-[11px] text-zinc-300 bg-zinc-900/70 border border-white/5 rounded-lg p-2.5">
                  <div>Coach {p.headCoach} ({p.coachingStyle})</div>
                  <div className={p.athleticScholarshipsAllowed ? 'text-emerald-300 mt-1' : 'text-amber-300 mt-1'}>
                    {p.scholarshipLimitNote}
                  </div>
                </div>

                {p.linkedSeniorClubName && (
                  <div className="text-[11px] text-sky-300">
                    Senior Club Bridge: {p.linkedSeniorClubName}
                  </div>
                )}

                <div className="text-[11px] text-zinc-500 flex justify-between pt-1 border-t border-white/5">
                  <span>{p.postseasonFormat}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. GRASSROOTS CIRCUITS */}
      {subTab === 'grassroots' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {clubs.map((c) => (
            <div key={c.id} className="bg-[#0D1017] border border-white/10 rounded-xl p-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-sky-400 font-semibold">
                    {c.circuit} · {c.ageGroup} · {c.gender === 'W' ? 'Girls' : 'Boys'}
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5">{c.name}</div>
                  <div className="text-zinc-400">{c.city}, {c.stateOrRegion}</div>
                </div>
                <span className="text-[10px] font-mono text-zinc-400">
                  {c.provenanceClass === 'verified_real_world' ? 'Verified Org' : 'Sim Regional'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center bg-zinc-900/70 rounded-lg p-2 tabular-nums">
                <div>
                  <div className="text-[10px] text-zinc-500">Comp</div>
                  <div className="font-semibold text-white">{c.competitiveLevel}</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500">Coach</div>
                  <div className="font-semibold text-emerald-400">{c.coachingQuality}</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500">Exposure</div>
                  <div className="font-semibold text-amber-300">{c.recruitingVisibility}</div>
                </div>
              </div>
              <div className="text-[11px] text-zinc-400">
                Director/Coach: {c.directorOrCoach} · Roster: {c.rosterIds.length} sim players
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 5. SHOWCASES, CAMPS & COMBINES */}
      {subTab === 'showcases' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-3">
            {SHOWCASE_EVENTS_CATALOG.map((ev) => (
              <div key={ev.id} className="bg-[#0D1017] border border-white/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="max-w-xl">
                  <div className="text-[10px] uppercase tracking-wider text-amber-400 font-semibold">
                    {ev.category} · {ev.monthLabel} · {ev.gender === 'W' ? "Women's" : "Men's"}
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5">{ev.name}</div>
                  <div className="text-zinc-400 mt-1">{ev.description}</div>
                  <div className="text-[11px] text-zinc-500 mt-1">
                    Location: {ev.location} · Eligible: {ev.allowedLevels.map((l) => l.replace(/_/g, ' ')).join(', ')}
                  </div>
                </div>
                <button
                  onClick={() => onRunShowcase(ev.id)}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-sky-500 text-zinc-950 hover:bg-sky-400 shrink-0"
                >
                  Attend & Evaluate
                </button>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 bg-[#0D1017] border border-white/10 rounded-xl p-5 space-y-3">
            <h4 className="text-sm font-semibold text-white">Grounded Event Reports (Testing vs. Scrimmage)</h4>
            {state.showcaseReports.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/15 p-5 text-xs text-zinc-400">
                Attend an eligible showcase, combine, or open tryout to log separate athletic testing results and live 5-on-5 scrimmage evaluations.
              </div>
            ) : (
              <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                {state.showcaseReports.map((rep) => (
                  <div key={rep.id} className="bg-zinc-900/80 border border-white/10 rounded-lg p-3.5 text-xs space-y-2">
                    <div className="flex justify-between font-semibold">
                      <span className="text-white">{rep.eventName}</span>
                      <span className="text-amber-300 font-mono">{rep.peerPercentile}th pct</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                      <div className="bg-zinc-950 rounded p-2">
                        <div className="text-zinc-500 uppercase text-[10px]">Athletic Testing</div>
                        <div className="text-zinc-200 mt-0.5">
                          Vert: {rep.athleticTesting.maxVerticalIn}&quot; · Agility: {rep.athleticTesting.laneAgilitySec}s
                        </div>
                        <div className="text-zinc-400">
                          3/4 Sprint: {rep.athleticTesting.threeQuarterSprintSec}s · Shoot: {rep.athleticTesting.shootingDrillPct}%
                        </div>
                      </div>
                      <div className="bg-zinc-950 rounded p-2">
                        <div className="text-zinc-500 uppercase text-[10px]">5-on-5 Scrimmage</div>
                        <div className="text-zinc-200 mt-0.5">
                          {rep.scrimmageStats.points}P / {rep.scrimmageStats.rebounds}R / {rep.scrimmageStats.assists}A
                        </div>
                        <div className="text-emerald-300">
                          IQ Grade {rep.scrimmageStats.decisionMakingGrade} · Def Grade {rep.scrimmageStats.defensiveMovementGrade}
                        </div>
                      </div>
                    </div>
                    <div className="text-zinc-300">{rep.summary}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. HONEST DATA COVERAGE REGISTRY & VERSIONED ROSTER IMPORT PREVIEW */}
      {subTab === 'coverage_import' && (
        <div className="space-y-5">
          <div className="bg-[#0D1017] border border-white/10 rounded-xl p-5 overflow-x-auto">
            <h4 className="text-sm font-semibold text-white mb-1">Part 6 Data Coverage & Provenance Registry</h4>
            <p className="text-xs text-zinc-400 mb-4">
              Explicitly tracks verified real-world organizations vs. simulated rosters and known national census gaps.
            </p>
            <table className="w-full text-xs text-left tabular-nums">
              <thead>
                <tr className="border-b border-white/10 text-[11px] uppercase text-zinc-400">
                  <th className="py-2 pr-3">Organization / Competition</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3 text-right">Verified</th>
                  <th className="py-2 pr-3 text-right">Sim / Est</th>
                  <th className="py-2">Known Gaps & Source Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-zinc-200">
                {state.dataCoverageRegistry.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-3 font-semibold text-white">
                      {row.organizationOrCompetition}
                      <div className="text-[11px] font-normal text-zinc-400">{row.expectedRecordsLabel}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={row.coverageStatus === 'Verified Complete' ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                        {row.coverageStatus}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono">{row.verifiedRecords}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{row.estimatedOrSimRecords}</td>
                    <td className="py-2.5 text-zinc-400">
                      <div>{row.sourceNote}</div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">{row.knownGaps}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-[#0D1017] border border-white/10 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Upload className="w-4 h-4 text-sky-400" />
                  Versioned Roster Import Validator (Dry-Run Preview)
                </h4>
                <p className="text-xs text-zinc-400">
                  Validates JSON schema, stable player IDs, and potential name duplicates before applying any import.
                </p>
              </div>
              <button
                onClick={() => setImportPreview(previewVersionedRosterImport(importText, state.players))}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-500 text-zinc-950 hover:bg-sky-400"
              >
                Validate & Preview Import
              </button>
            </div>
            <textarea
              rows={6}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              className="w-full bg-zinc-950 border border-white/15 rounded-lg p-3 font-mono text-xs text-zinc-200"
            />
            {importPreview && (
              <div className={`rounded-lg border p-3.5 text-xs space-y-1 ${importPreview.valid ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200' : 'bg-rose-500/10 border-rose-500/30 text-rose-200'}`}>
                <div className="font-semibold">
                  {importPreview.valid ? 'Valid Import Preview' : 'Validation Failed'} — {importPreview.sourceLabel}
                </div>
                <div>
                  New Players: {importPreview.newPlayers} · Matched Existing IDs: {importPreview.matchedExistingPlayers}
                </div>
                {importPreview.warnings.map((w, i) => (
                  <div key={i} className="text-amber-300">Warning: {w}</div>
                ))}
                {importPreview.errors.map((e, i) => (
                  <div key={i} className="text-rose-300">Error: {e}</div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
