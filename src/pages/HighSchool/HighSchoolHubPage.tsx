import React, { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Search,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import { TeamLogo } from '../../components/common/TeamLogo';
import { US_STATE_ASSOCIATIONS } from '../../data/highSchool/stateAssociations';
import { getRatingContextLabel } from '../../engine/rulesets/competitionRulesets';
import { formatHeight } from '../../engine/ratings/overall';
import { computePlayerAverages } from '../../engine/statistics/statsEngine';
import { CareerState, HighSchoolTeam, LeagueType } from '../../types/basketball';

interface HighSchoolHubPageProps {
  state: CareerState;
  onAdvanceHSPlayoffs: (full: boolean) => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectTeam: (teamId: string, league: LeagueType) => void;
  onSelectBoxScore: (boxScoreId: string) => void;
}

type HSTab = 'rankings' | 'states' | 'directory' | 'playoffs' | 'awards';

export const HighSchoolHubPage: React.FC<HighSchoolHubPageProps> = ({
  state,
  onAdvanceHSPlayoffs,
  onSelectPlayer,
  onSelectTeam,
  onSelectBoxScore,
}) => {
  const [tab, setTab] = useState<HSTab>('rankings');
  const [selectedState, setSelectedState] = useState<string>('ALL');
  const [schoolTypeFilter, setSchoolTypeFilter] = useState<string>('ALL');
  const [rosterFilter, setRosterFilter] = useState<'ALL' | 'VERIFIED' | 'UNAVAILABLE'>('ALL');
  const [query, setQuery] = useState('');
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(null);

  const hsTeams = useMemo(
    () => Object.values(state.highSchoolTeams ?? {}),
    [state.highSchoolTeams],
  );

  const user = state.players[state.myPlayer.playerId];
  const userSchool = user?.league === 'HS' ? state.highSchoolTeams?.[user.teamId] : undefined;

  const rankedTeams = useMemo(() => {
    return [...hsTeams].sort((a, b) => {
      const aScore = a.record.wins * 4 - a.record.losses * 3 + a.teamOverall * 0.9 + a.prestige * 0.35;
      const bScore = b.record.wins * 4 - b.record.losses * 3 + b.teamOverall * 0.9 + b.prestige * 0.35;
      return bScore - aScore;
    });
  }, [hsTeams]);

  const filteredSchools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rankedTeams.filter((t) => {
      if (selectedState !== 'ALL' && t.stateCode !== selectedState) return false;
      if (schoolTypeFilter !== 'ALL' && t.schoolType !== schoolTypeFilter) return false;
      if (rosterFilter === 'VERIFIED' && t.verifiedRosterCount === 0) return false;
      if (rosterFilter === 'UNAVAILABLE' && t.verifiedRosterCount > 0) return false;
      if (q) {
        const hay = `${t.officialName} ${t.commonName} ${t.mascot} ${t.city} ${t.stateName} ${t.stateCode} ${t.conferenceOrCircuit} ${t.associationAbbr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rankedTeams, selectedState, schoolTypeFilter, rosterFilter, query]);

  const activeSchool: HighSchoolTeam | undefined =
    (selectedSchoolId ? state.highSchoolTeams?.[selectedSchoolId] : undefined) ??
    userSchool ??
    rankedTeams[0];

  const activeSchoolRoster = useMemo(() => {
    if (!activeSchool) return [];
    return Object.values(state.players)
      .filter((p) => p.teamId === activeSchool.id && p.league === 'HS')
      .sort((a, b) => {
        const aVer = a.dataProvenance === 'verified_real' || a.isUser ? 1 : 0;
        const bVer = b.dataProvenance === 'verified_real' || b.isUser ? 1 : 0;
        if (aVer !== bVer) return bVer - aVer;
        return b.overall - a.overall;
      });
  }, [activeSchool, state.players]);

  const activeSchoolGames = useMemo(() => {
    if (!activeSchool) return [];
    return (state.highSchoolSchedule ?? [])
      .filter((g) => g.homeTeamId === activeSchool.id || g.awayTeamId === activeSchool.id)
      .slice(0, 14);
  }, [activeSchool, state.highSchoolSchedule]);

  const hsLeaders = useMemo(() => {
    return Object.values(state.players)
      .filter((p) => p.league === 'HS' && p.seasonStats.gamesPlayed > 0)
      .map((p) => ({ player: p, avg: computePlayerAverages(p.seasonStats) }))
      .sort((a, b) => b.avg.ppg - a.avg.ppg)
      .slice(0, 18);
  }, [state.players]);

  const schoolsByState = useMemo(() => {
    const map: Record<string, HighSchoolTeam[]> = {};
    for (const t of hsTeams) {
      if (!map[t.stateCode]) map[t.stateCode] = [];
      map[t.stateCode].push(t);
    }
    return map;
  }, [hsTeams]);

  const verifiedSchoolCount = hsTeams.filter((t) => t.verifiedRosterCount > 0).length;
  const totalVerifiedHsPlayers = Object.values(state.players).filter(
    (p) => p.league === 'HS' && p.dataProvenance === 'verified_real',
  ).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              U.S. High School &amp; Prep Basketball · NFHS 4×8m Ruleset
            </div>
            <h1 className="font-display text-3xl font-extrabold text-white mt-0.5">
              National High School Hub ({hsTeams.length} Real Programs · All 50 States + D.C.)
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {verifiedSchoolCount} programs feature verified 2025–26 varsity athletes ({totalVerifiedHsPlayers} verified players); remaining programs and bench spots use clearly labeled <span className="text-slate-200 font-medium">GENERATED_SIMULATION</span> depth. Ratings use <span className="text-amber-300 font-medium">HS Sim OVR (Estimated)</span>.
            </p>
          </div>
          {state.stage === 'HS_STATE_PLAYOFFS' && state.hsPlayoffs && !state.hsPlayoffs.completed && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onAdvanceHSPlayoffs(false)}
                className="px-3.5 py-2 rounded-md bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
              >
                Sim Playoff Round
              </button>
              <button
                type="button"
                onClick={() => onAdvanceHSPlayoffs(true)}
                className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Sim Full Championship
              </button>
            </div>
          )}
        </div>

        {/* Single-Row Tabs */}
        <div className="flex flex-nowrap overflow-x-auto gap-2 mt-4 pt-4 border-t border-white/10">
          {[
            { id: 'rankings' as const, label: 'National Rankings', icon: Trophy },
            { id: 'states' as const, label: 'All 50 States + D.C.', icon: MapPin },
            { id: 'directory' as const, label: 'School & Prep Directory', icon: Building2 },
            { id: 'playoffs' as const, label: 'State / National Playoffs', icon: ShieldCheck },
            { id: 'awards' as const, label: 'HS Leaders & Awards', icon: Award },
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

      {/* TAB 1: NATIONAL RANKINGS + INSPECTOR */}
      {tab === 'rankings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">
                National High School Top 25 &amp; Power Standings
              </h2>
              <span className="text-xs text-slate-400 font-mono">
                {state.seasonLabel} · NFHS / EYBL Scholastic
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-left">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 px-2">School / Program</th>
                    <th className="py-2 px-2">State</th>
                    <th className="py-2 px-2">Type</th>
                    <th className="py-2 px-2 text-right">W-L</th>
                    <th className="py-2 px-2 text-right">OVR</th>
                    <th className="py-2 pl-2 text-right">Roster</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {rankedTeams.slice(0, 25).map((team, idx) => {
                    const isSelected = activeSchool?.id === team.id;
                    const isUserTeam = user?.teamId === team.id;
                    return (
                      <tr
                        key={team.id}
                        onClick={() => setSelectedSchoolId(team.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-amber-500/15'
                            : isUserTeam
                            ? 'bg-emerald-500/10'
                            : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="py-2.5 pr-2 font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2.5">
                            <TeamLogo
                              logoUrl={team.logoMeta.logoUrl ?? undefined}
                              abbr={team.abbr}
                              name={team.commonName}
                              primaryColor={team.primaryColor}
                              secondaryColor={team.secondaryColor}
                              size={26}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-white truncate">
                                {team.commonName}
                                {isUserTeam && (
                                  <span className="ml-1.5 text-[10px] text-amber-400 font-mono">(YOU)</span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {team.conferenceOrCircuit}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-mono text-slate-300">{team.stateCode}</td>
                        <td className="py-2.5 px-2 text-slate-400">{team.schoolType}</td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-white font-semibold">
                          {team.record.wins}-{team.record.losses}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-amber-400 font-bold">
                          {team.teamOverall}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          {team.verifiedRosterCount > 0 ? (
                            <span className="text-[11px] text-emerald-400 font-medium">
                              {team.verifiedRosterCount} Verified
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-500">Sim Depth</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right School Inspector */}
          <div className="lg:col-span-5">
            {activeSchool && (
              <SchoolProfileCard
                school={activeSchool}
                roster={activeSchoolRoster}
                games={activeSchoolGames}
                state={state}
                onSelectPlayer={onSelectPlayer}
                onSelectTeam={onSelectTeam}
                onSelectBoxScore={onSelectBoxScore}
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ALL 50 STATES + DC */}
      {tab === 'states' && (
        <div className="space-y-5">
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  All 50 U.S. States &amp; Washington, D.C. Associations (51/51 Covered)
                </h2>
                <p className="text-xs text-slate-400">
                  Click any state to inspect its NFHS state athletic association, shot-clock status, and real member schools.
                </p>
              </div>
              {selectedState !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSelectedState('ALL')}
                  className="text-xs text-amber-400 hover:underline font-semibold"
                >
                  Clear State Filter ({selectedState})
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
              {US_STATE_ASSOCIATIONS.map((assoc) => {
                const stateSchools = schoolsByState[assoc.stateCode] ?? [];
                const active = selectedState === assoc.stateCode;
                const hasVerified = stateSchools.some((s) => s.verifiedRosterCount > 0);
                return (
                  <button
                    key={assoc.stateCode}
                    type="button"
                    onClick={() => {
                      setSelectedState(assoc.stateCode);
                      if (stateSchools[0]) setSelectedSchoolId(stateSchools[0].id);
                    }}
                    className={`text-left p-3 rounded-md border transition-colors ${
                      active
                        ? 'bg-amber-500/15 border-amber-500 text-white'
                        : 'bg-[#0D1017] border-white/10 hover:border-white/25 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-sm text-amber-400">
                        {assoc.stateCode}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {stateSchools.length} {stateSchools.length === 1 ? 'school' : 'schools'}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white truncate mt-1">
                      {assoc.stateName}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {assoc.associationAbbr} · {assoc.shotClockAdopted ? `${assoc.shotClockSeconds}s Clock` : 'No Shot Clock'}
                    </div>
                    {hasVerified && (
                      <div className="text-[10px] text-emerald-400 mt-1 font-medium">
                        Verified Varsity Roster
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedState !== 'ALL' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
                {(() => {
                  const assoc = US_STATE_ASSOCIATIONS.find((a) => a.stateCode === selectedState);
                  const stateSchools = schoolsByState[selectedState] ?? [];
                  return (
                    <>
                      <div className="border-b border-white/10 pb-3">
                        <div className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
                          {assoc?.region} Region · {assoc?.associationAbbr}
                        </div>
                        <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                          {assoc?.stateName} — {assoc?.associationName}
                        </h3>
                        <div className="text-xs text-slate-400 mt-1">
                          Classifications: {assoc?.classifications.join(', ')} ·{' '}
                          {assoc?.shotClockAdopted
                            ? `${assoc.shotClockSeconds}-second shot clock adopted`
                            : 'NFHS no-shot-clock standard'}
                        </div>
                      </div>
                      <div className="space-y-2">
                        {stateSchools.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setSelectedSchoolId(s.id)}
                            className={`w-full text-left p-3 rounded-md border flex items-center justify-between transition-colors ${
                              activeSchool?.id === s.id
                                ? 'bg-amber-500/15 border-amber-500'
                                : 'bg-[#0D1017] border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <TeamLogo
                                logoUrl={s.logoMeta.logoUrl ?? undefined}
                                abbr={s.abbr}
                                name={s.commonName}
                                primaryColor={s.primaryColor}
                                secondaryColor={s.secondaryColor}
                                size={32}
                              />
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-white truncate">
                                  {s.officialName}
                                </div>
                                <div className="text-xs text-slate-400 truncate">
                                  {s.city}, {s.stateCode} · {s.schoolType} · {s.classification}
                                </div>
                              </div>
                            </div>
                            <div className="text-right font-mono shrink-0 pl-2">
                              <div className="text-sm font-bold text-amber-400">{s.teamOverall} OVR</div>
                              <div className="text-[11px] text-slate-400">
                                {s.record.wins}-{s.record.losses}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </div>
              <div className="lg:col-span-6">
                {activeSchool && (
                  <SchoolProfileCard
                    school={activeSchool}
                    roster={activeSchoolRoster}
                    games={activeSchoolGames}
                    state={state}
                    onSelectPlayer={onSelectPlayer}
                    onSelectTeam={onSelectTeam}
                    onSelectBoxScore={onSelectBoxScore}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FILTERABLE DIRECTORY */}
      {tab === 'directory' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <div className="relative sm:col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search school, city, state, circuit..."
                  className="w-full bg-[#090B10] border border-white/15 rounded-md pl-9 pr-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
              <select
                value={schoolTypeFilter}
                onChange={(e) => setSchoolTypeFilter(e.target.value)}
                className="bg-[#090B10] border border-white/15 rounded-md px-3 py-2 text-xs text-white"
              >
                <option value="ALL">All School Types</option>
                <option value="Public">Public</option>
                <option value="Private">Private</option>
                <option value="Catholic">Catholic</option>
                <option value="Prep">Prep School</option>
                <option value="Academy">National Academy</option>
              </select>
              <select
                value={rosterFilter}
                onChange={(e) => setRosterFilter(e.target.value as typeof rosterFilter)}
                className="bg-[#090B10] border border-white/15 rounded-md px-3 py-2 text-xs text-white"
              >
                <option value="ALL">All Roster States</option>
                <option value="VERIFIED">Verified 2025–26 Roster</option>
                <option value="UNAVAILABLE">Roster Unavailable (Sim)</option>
              </select>
            </div>

            <div className="text-xs text-slate-400">
              Showing <strong className="text-white">{filteredSchools.length}</strong> of {hsTeams.length} real U.S. programs
            </div>

            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {filteredSchools.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSchoolId(s.id)}
                  className={`w-full text-left p-3 rounded-md border flex items-center justify-between transition-colors ${
                    activeSchool?.id === s.id
                      ? 'bg-amber-500/15 border-amber-500'
                      : 'bg-[#0D1017] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamLogo
                      logoUrl={s.logoMeta.logoUrl ?? undefined}
                      abbr={s.abbr}
                      name={s.commonName}
                      primaryColor={s.primaryColor}
                      secondaryColor={s.secondaryColor}
                      size={32}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {s.commonName} {s.mascot}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {s.city}, {s.stateCode} · {s.associationAbbr} · {s.schoolType}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 pl-2">
                    <div className="font-mono text-xs font-bold text-amber-400">
                      {s.teamOverall} OVR · {s.record.wins}-{s.record.losses}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {s.verifiedRosterCount > 0
                        ? `${s.verifiedRosterCount} Verified Real`
                        : 'ROSTER_UNAVAILABLE'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            {activeSchool && (
              <SchoolProfileCard
                school={activeSchool}
                roster={activeSchoolRoster}
                games={activeSchoolGames}
                state={state}
                onSelectPlayer={onSelectPlayer}
                onSelectTeam={onSelectTeam}
                onSelectBoxScore={onSelectBoxScore}
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PLAYOFFS */}
      {tab === 'playoffs' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                {state.hsPlayoffs?.title ?? 'High School State & National Invitational Bracket'}
              </h2>
              <p className="text-xs text-slate-400">
                16-team single-elimination postseason bracket featuring top-ranked national programs and your school.
              </p>
            </div>
            {state.hsPlayoffs && !state.hsPlayoffs.completed && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAdvanceHSPlayoffs(false)}
                  className="px-3.5 py-2 rounded-md bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
                >
                  Sim Next Round
                </button>
                <button
                  type="button"
                  onClick={() => onAdvanceHSPlayoffs(true)}
                  className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  Sim Full Bracket
                </button>
              </div>
            )}
          </div>

          {!state.hsPlayoffs ? (
            <div className="bg-[#0D1017] border border-white/10 rounded-md p-8 text-center text-xs text-slate-400">
              Complete the High School regular season to seed the 16-team State &amp; National Championship bracket.
            </div>
          ) : (
            <div className="space-y-4">
              {state.hsPlayoffs.championId && (
                <div className="bg-amber-500/15 border border-amber-500/40 rounded-md p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Trophy className="w-5 h-5 text-amber-400" />
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">
                        {state.hsPlayoffs.seasonLabel} National HS Champion
                      </div>
                      <div className="font-display text-2xl font-bold text-white">
                        {state.highSchoolTeams?.[state.hsPlayoffs.championId]?.officialName ??
                          state.hsPlayoffs.championId}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((roundNum) => {
                  const roundName =
                    roundNum === 1
                      ? 'Round of 16'
                      : roundNum === 2
                      ? 'Quarterfinals'
                      : roundNum === 3
                      ? 'Semifinals'
                      : 'Championship Final';
                  const games = state.hsPlayoffs!.matchups.filter((m) => m.round === roundNum);
                  return (
                    <div key={roundNum} className="space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                        {roundName}
                      </div>
                      {games.length === 0 ? (
                        <div className="text-xs text-slate-500 bg-[#0D1017] border border-white/5 rounded p-3">
                          Awaiting previous round
                        </div>
                      ) : (
                        games.map((m) => {
                          const t1 = m.teamAId ? state.highSchoolTeams?.[m.teamAId] : undefined;
                          const t2 = m.teamBId ? state.highSchoolTeams?.[m.teamBId] : undefined;
                          return (
                            <div
                              key={m.id}
                              className="bg-[#0D1017] border border-white/10 rounded-md p-3 text-xs space-y-1.5"
                            >
                              <div className="flex items-center justify-between">
                                <span
                                  className={
                                    m.winnerId && m.winnerId === m.teamAId
                                      ? 'font-bold text-amber-400'
                                      : 'text-slate-200'
                                  }
                                >
                                  #{m.seedA} {t1?.commonName ?? 'TBD'}
                                </span>
                                <span className="font-mono font-bold text-white">
                                  {m.scoreA ?? '—'}
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span
                                  className={
                                    m.winnerId && m.winnerId === m.teamBId
                                      ? 'font-bold text-amber-400'
                                      : 'text-slate-200'
                                  }
                                >
                                  #{m.seedB} {t2?.commonName ?? 'TBD'}
                                </span>
                                <span className="font-mono font-bold text-white">
                                  {m.scoreB ?? '—'}
                                </span>
                              </div>
                              {m.boxScoreId && state.boxScores[m.boxScoreId] && (
                                <button
                                  type="button"
                                  onClick={() => onSelectBoxScore(m.boxScoreId!)}
                                  className="text-[11px] text-amber-400 hover:underline pt-1 block"
                                >
                                  Inspect Box Score
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: LEADERS & AWARDS */}
      {tab === 'awards' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-white">
              High School Scoring Leaders ({state.seasonLabel})
            </h2>
            {hsLeaders.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                Simulate HS games to populate live varsity statistical leaders.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="text-slate-400 border-b border-white/10 text-right">
                      <th className="py-2 pr-2 text-left">Player</th>
                      <th className="py-2 px-2 text-left">School</th>
                      <th className="py-2 px-2">GP</th>
                      <th className="py-2 px-2 text-amber-400">PPG</th>
                      <th className="py-2 px-2">RPG</th>
                      <th className="py-2 pl-2">APG</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                    {hsLeaders.map(({ player, avg }) => (
                      <tr
                        key={player.id}
                        onClick={() => onSelectPlayer(player.id)}
                        className="cursor-pointer hover:bg-white/[0.03]"
                      >
                        <td className="py-2 pr-2 text-left font-sans font-semibold text-white">
                          {player.firstName} {player.lastName}
                          {player.dataProvenance === 'verified_real' && (
                            <span className="ml-1.5 text-[10px] text-emerald-400 font-normal">
                              VERIFIED
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-left font-sans text-slate-400">
                          {state.highSchoolTeams?.[player.teamId]?.commonName ?? player.teamId}
                        </td>
                        <td className="py-2 px-2">{player.seasonStats.gamesPlayed}</td>
                        <td className="py-2 px-2 font-bold text-white">{avg.ppg}</td>
                        <td className="py-2 px-2">{avg.rpg}</td>
                        <td className="py-2 pl-2">{avg.apg}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-white">
              National HS Honors &amp; All-American History
            </h2>
            {(state.hsAwards ?? []).length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                High School Player of the Year, All-American teams, and State/National Champions will appear here after postseason completion.
              </p>
            ) : (
              <div className="space-y-3">
                {(state.hsAwards ?? []).map((summary) => (
                  <div
                    key={summary.seasonLabel}
                    className="bg-[#0D1017] border border-white/10 rounded-md p-4 space-y-2"
                  >
                    <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                      {summary.seasonLabel} High School Awards
                    </div>
                    {summary.individual.map((a) => (
                      <div key={a.awardName} className="flex items-center justify-between text-xs gap-2">
                        <span className="text-slate-400">{a.awardName}</span>
                        <button
                          type="button"
                          onClick={() => onSelectPlayer(a.playerId)}
                          className="font-semibold text-white hover:text-amber-400 text-right"
                        >
                          {a.playerName} ({a.teamAbbr})
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface SchoolProfileCardProps {
  school: HighSchoolTeam;
  roster: CareerState['players'][string][];
  games: NonNullable<CareerState['highSchoolSchedule']>;
  state: CareerState;
  onSelectPlayer: (playerId: string) => void;
  onSelectTeam: (teamId: string, league: LeagueType) => void;
  onSelectBoxScore: (boxScoreId: string) => void;
}

const SchoolProfileCard: React.FC<SchoolProfileCardProps> = ({
  school,
  roster,
  games,
  state,
  onSelectPlayer,
  onSelectTeam,
  onSelectBoxScore,
}) => {
  const userPlayer = roster.find((p) => p.isUser);
  const verifiedPlayers = roster.filter((p) => p.dataProvenance === 'verified_real' && !p.isUser);
  const simulatedPlayers = roster.filter((p) => p.dataProvenance !== 'verified_real' && !p.isUser);
  const classLabel = school.classification.startsWith(school.associationAbbr)
    ? school.classification
    : `${school.associationAbbr} ${school.classification}`;

  return (
    <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
      <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <TeamLogo
            logoUrl={school.logoMeta.logoUrl ?? undefined}
            abbr={school.abbr}
            name={school.commonName}
            primaryColor={school.primaryColor}
            secondaryColor={school.secondaryColor}
            size={48}
          />
          <div className="min-w-0">
            <h3 className="font-display text-2xl font-bold text-white leading-tight truncate">
              {school.officialName}
            </h3>
            <div className="text-xs text-slate-400 mt-0.5">
              {school.city}, {school.stateName} · {classLabel} · {school.schoolType}
            </div>
            <div className="text-[11px] text-amber-400 mt-0.5">{school.conferenceOrCircuit}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelectTeam(school.id, 'HS')}
          className="text-xs text-amber-400 hover:underline shrink-0"
        >
          Full Modal
        </button>
      </div>

      {/* Metadata Grid */}
      <div className="grid grid-cols-3 gap-2.5 text-center font-mono tabular-nums">
        <div className="bg-[#0D1017] border border-white/10 rounded p-2.5">
          <div className="text-[10px] font-sans text-slate-400">Record</div>
          <div className="text-sm font-bold text-white">
            {school.record.wins}-{school.record.losses}
          </div>
        </div>
        <div className="bg-[#0D1017] border border-white/10 rounded p-2.5">
          <div className="text-[10px] font-sans text-slate-400">HS Sim OVR</div>
          <div className="text-sm font-bold text-amber-400">{school.teamOverall}</div>
        </div>
        <div className="bg-[#0D1017] border border-white/10 rounded p-2.5">
          <div className="text-[10px] font-sans text-slate-400">State Titles</div>
          <div className="text-sm font-bold text-white">{school.stateTitles}</div>
        </div>
      </div>

      <div className="bg-[#0D1017] border border-white/10 rounded-md p-3 text-xs space-y-1">
        <div className="flex justify-between">
          <span className="text-slate-400">Head Coach</span>
          <span className="text-white font-medium">
            {school.headCoach}{' '}
            <span className="text-[10px] text-slate-400">({school.coachStatus})</span>
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Gym / Arena</span>
          <span className="text-slate-200">{school.arenaOrGym}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Data Provenance</span>
          <span className="text-emerald-400 font-medium">{school.rosterCompleteness}</span>
        </div>
        {school.notableAlumni.length > 0 && (
          <div className="pt-1 border-t border-white/5 text-[11px] text-slate-400">
            Notable Alumni: <span className="text-slate-200">{school.notableAlumni.join(', ')}</span>
          </div>
        )}
        <div className="pt-1 flex items-center justify-between text-[11px] text-slate-400">
          <span>Source: {school.sourceName}</span>
          <a
            href={school.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-amber-400 hover:underline"
          >
            Verify
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* User MyPLAYER Callout */}
      {userPlayer && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
            Your MyPLAYER
          </div>
          <button
            type="button"
            onClick={() => onSelectPlayer(userPlayer.id)}
            className="w-full text-left px-3 py-2 rounded bg-amber-500/10 border border-amber-500/35 hover:border-amber-400 flex items-center justify-between text-xs"
          >
            <div className="min-w-0">
              <span className="font-semibold text-white">
                {userPlayer.firstName} {userPlayer.lastName}
              </span>{' '}
              <span className="text-amber-300 text-[10px] font-mono">(YOU)</span>{' '}
              <span className="text-slate-300">
                {userPlayer.position} · {userPlayer.classYear ?? 'HS'} ·{' '}
                {formatHeight(userPlayer.heightInches)}
              </span>
            </div>
            <div className="font-mono text-amber-400 font-bold shrink-0 pl-2">
              {userPlayer.overall} <span className="text-[10px] text-slate-400 font-sans">OVR</span>
            </div>
          </button>
        </div>
      )}

      {/* Verified Real Varsity Roster */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Verified 2025–26 Varsity Players ({verifiedPlayers.length})
          </div>
          <span className="text-[10px] text-slate-400">{getRatingContextLabel('HS_SIM_OVR')}</span>
        </div>
        {verifiedPlayers.length === 0 ? (
          <div className="bg-[#0D1017] border border-white/10 rounded p-3 text-xs text-slate-400">
            <strong className="text-slate-200">ROSTER_UNAVAILABLE:</strong> Verified school identity only; individual 2025–26 varsity roster is not verified in this snapshot. Playable rotation below uses clearly labeled simulation players.
          </div>
        ) : (
          <div className="space-y-1.5">
            {verifiedPlayers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPlayer(p.id)}
                className="w-full text-left px-3 py-2 rounded bg-[#0D1017] border border-emerald-500/20 hover:border-amber-500/40 flex items-center justify-between text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-white">
                    {p.firstName} {p.lastName}
                  </span>{' '}
                  <span className="text-slate-400">
                    {p.position} · {p.classYear ?? 'HS'} ·{' '}
                    {p.heightDisplayOverride ?? formatHeight(p.heightInches)}
                  </span>
                </div>
                <div className="font-mono text-amber-400 font-bold shrink-0 pl-2">
                  {p.overall} <span className="text-[10px] text-slate-400 font-sans">Est</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Clearly Labeled Simulation Depth */}
      {simulatedPlayers.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
            <Users className="w-3.5 h-3.5" />
            GENERATED_SIMULATION Rotation Depth ({simulatedPlayers.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {simulatedPlayers.slice(0, 8).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPlayer(p.id)}
                className="text-left px-2.5 py-1.5 rounded bg-[#090B10] border border-white/5 hover:border-white/20 flex items-center justify-between text-[11px]"
              >
                <span className="text-slate-300 truncate">
                  {p.firstName} {p.lastName} ({p.position})
                </span>
                <span className="font-mono text-slate-400 pl-2">{p.overall}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Recent Schedule */}
      {games.length > 0 && (
        <div className="pt-2 border-t border-white/10 space-y-1.5">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            Schedule &amp; Results
          </div>
          <div className="space-y-1 max-h-36 overflow-y-auto">
            {games.slice(0, 6).map((g) => {
              const isHome = g.homeTeamId === school.id;
              const opp = state.highSchoolTeams?.[isHome ? g.awayTeamId : g.homeTeamId];
              return (
                <div
                  key={g.id}
                  className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-[#0D1017]"
                >
                  <span className="text-slate-300 truncate">
                    {g.date.slice(5)} · {isHome ? 'vs' : '@'} {opp?.commonName ?? 'Opponent'}
                  </span>
                  {g.played ? (
                    <button
                      type="button"
                      onClick={() => g.boxScoreId && state.boxScores[g.boxScoreId] && onSelectBoxScore(g.boxScoreId)}
                      className="font-mono font-semibold text-amber-400 hover:underline shrink-0 pl-2"
                    >
                      {isHome ? `${g.homeScore}-${g.awayScore}` : `${g.awayScore}-${g.homeScore}`}
                    </button>
                  ) : (
                    <span className="font-mono text-slate-500 shrink-0 pl-2">Scheduled</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
