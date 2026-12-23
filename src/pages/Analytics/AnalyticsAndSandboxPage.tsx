import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  GitCompare,
  Layers,
  PlusCircle,
  RotateCcw,
  Search,
  Target,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  CareerState,
  CoachingStyle,
  DefensiveScheme,
  LeagueType,
  Player,
  Position,
  TeamLineupOverride,
} from '../../types/basketball';
import { applyArchetype, classifyDynamicArchetype } from '../../data/archetypes';
import { evaluateBadges } from '../../data/badges';
import { createEmptyStats } from '../../data/nba/rosters';
import { calculateOverallRating } from '../../engine/ratings/overall';
import { comparePlayers } from '../../engine/analytics/scoutingEngine';
import { ensureCareerLife } from '../../engine/career/careerLifeEngine';
import {
  CustomRosterPackage,
  exportCustomPackageJson,
  validateAndParseCustomPackage,
} from '../../services/saves/saveManager';
import { HalfCourtShotChart } from '../../components/analytics/HalfCourtShotChart';
import {
  estimateCrossLeagueTranslation,
  getRatingContextForLeague,
  getRatingContextLabel,
} from '../../engine/rulesets/competitionRulesets';

type AnalyticsTab = 'globalsearch' | 'compare' | 'shotchart' | 'lineup' | 'custom';

interface AnalyticsAndSandboxPageProps {
  state: CareerState;
  onSaveLineupOverride: (teamId: string, override: TeamLineupOverride | null) => void;
  onAddCustomPlayer: (player: Player) => void;
  onApplyCustomPackage: (pkg: CustomRosterPackage) => void;
  onSelectPlayer?: (playerId: string) => void;
  onSelectTeam?: (teamId: string, league: LeagueType) => void;
}

const POSITIONS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];
const SCHEMES: DefensiveScheme[] = [
  'Man-to-Man',
  'Switch-Heavy',
  'Drop Coverage',
  'Blitz Ball Handler',
  'Zone 2-3',
  'Pack the Paint',
  'Perimeter Denial',
  'Full-Court Press',
];
const STYLES: CoachingStyle[] = [
  'Balanced',
  'Fast Pace',
  'Slow Pace',
  'Motion Offense',
  'Pick-and-Roll Heavy',
  'Perimeter Oriented',
  'Inside Oriented',
  'Defensive Pressure',
  'Switch-Heavy Defense',
  'Zone Defense',
];

export const AnalyticsAndSandboxPage: React.FC<AnalyticsAndSandboxPageProps> = ({
  state,
  onSaveLineupOverride,
  onAddCustomPlayer,
  onApplyCustomPackage,
  onSelectPlayer,
  onSelectTeam,
}) => {
  const [tab, setTab] = useState<AnalyticsTab>('compare');
  const [globalQuery, setGlobalQuery] = useState('');
  const [globalLeagueFilter, setGlobalLeagueFilter] = useState<'ALL' | LeagueType>('ALL');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const user = state.players[state.myPlayer.playerId];
  const life = useMemo(() => ensureCareerLife(state), [state]);

  // Global search results across all 4 leagues (HS, NCAA, INTL, NBA)
  const globalSearchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    const teams: { id: string; name: string; subtitle: string; league: LeagueType; ovr: number }[] = [];
    const players: Player[] = [];

    if (globalLeagueFilter === 'ALL' || globalLeagueFilter === 'HS') {
      for (const s of Object.values(state.highSchoolTeams ?? {})) {
        if (!q || `${s.officialName} ${s.commonName} ${s.city} ${s.stateName} ${s.stateCode}`.toLowerCase().includes(q)) {
          teams.push({
            id: s.id,
            name: s.officialName,
            subtitle: `${s.city}, ${s.stateCode} · ${s.schoolType} · ${s.associationAbbr}`,
            league: 'HS',
            ovr: s.teamOverall,
          });
        }
      }
    }
    if (globalLeagueFilter === 'ALL' || globalLeagueFilter === 'INTL') {
      for (const c of Object.values(state.intlClubs ?? {})) {
        if (!q || `${c.canonicalName} ${c.shortName} ${c.city} ${c.countryName} ${c.region}`.toLowerCase().includes(q)) {
          teams.push({
            id: c.id,
            name: c.canonicalName,
            subtitle: `${c.city}, ${c.countryName} · ${c.region}`,
            league: 'INTL',
            ovr: c.teamOverall,
          });
        }
      }
    }
    if (globalLeagueFilter === 'ALL' || globalLeagueFilter === 'NCAA') {
      for (const t of Object.values(state.collegeTeams)) {
        if (!q || `${t.officialName} ${t.commonName} ${t.mascot} ${t.city} ${t.state}`.toLowerCase().includes(q)) {
          teams.push({
            id: t.id,
            name: `${t.commonName} ${t.mascot}`,
            subtitle: `${t.city}, ${t.state} · NCAA D1`,
            league: 'NCAA',
            ovr: t.teamOverall,
          });
        }
      }
    }
    if (globalLeagueFilter === 'ALL' || globalLeagueFilter === 'NBA') {
      for (const t of Object.values(state.nbaTeams)) {
        if (!q || `${t.fullName} ${t.abbr} ${t.city}`.toLowerCase().includes(q)) {
          teams.push({
            id: t.id,
            name: t.fullName,
            subtitle: `${t.conference} · ${t.division}`,
            league: 'NBA',
            ovr: t.teamOverall,
          });
        }
      }
    }

    for (const p of Object.values(state.players)) {
      if (globalLeagueFilter !== 'ALL' && p.league !== globalLeagueFilter) continue;
      if (!q) {
        if (p.dataProvenance === 'verified_real' || p.isUser) players.push(p);
      } else if (`${p.firstName} ${p.lastName} ${p.position} ${p.nationality} ${p.archetype}`.toLowerCase().includes(q)) {
        players.push(p);
      }
    }

    teams.sort((a, b) => b.ovr - a.ovr);
    players.sort((a, b) => {
      const aV = a.dataProvenance === 'verified_real' || a.isUser ? 1 : 0;
      const bV = b.dataProvenance === 'verified_real' || b.isUser ? 1 : 0;
      if (aV !== bV) return bV - aV;
      return b.overall - a.overall;
    });

    return { teams: teams.slice(0, 30), players: players.slice(0, 40) };
  }, [globalQuery, globalLeagueFilter, state]);

  // Sortable pool for comparisons (MyPlayer + NBA stars + verified HS/Intl + top college players)
  const comparablePlayers = useMemo(() => {
    const all = Object.values(state.players);
    const topNBA = all
      .filter((p) => p.league === 'NBA' && !p.isUser)
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 50);
    const sameTeam = all.filter((p) => p.teamId === user?.teamId && !p.isUser);
    const topHS = all
      .filter((p) => p.league === 'HS' && p.dataProvenance === 'verified_real' && !p.isUser)
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 25);
    const topINTL = all
      .filter((p) => p.league === 'INTL' && p.dataProvenance === 'verified_real' && !p.isUser)
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 30);
    const topNCAA = all
      .filter((p) => p.league === 'NCAA' && !p.isUser && p.teamId !== user?.teamId)
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 20);
    const map = new Map<string, Player>();
    if (user) map.set(user.id, user);
    for (const p of [...sameTeam, ...topHS, ...topINTL, ...topNBA, ...topNCAA]) map.set(p.id, p);
    return Array.from(map.values());
  }, [state.players, user]);

  const [playerAId, setPlayerAId] = useState<string>(user?.id ?? comparablePlayers[0]?.id ?? '');
  const [playerBId, setPlayerBId] = useState<string>(
    comparablePlayers.find((p) => p.id !== user?.id)?.id ?? comparablePlayers[0]?.id ?? '',
  );

  const comparison = useMemo(() => {
    const pA = state.players[playerAId] ?? comparablePlayers[0];
    const pB = state.players[playerBId] ?? comparablePlayers[1] ?? pA;
    if (!pA || !pB) return null;
    return comparePlayers(pA, pB, state);
  }, [state, playerAId, playerBId, comparablePlayers]);

  // Lineup editor state for user's current team
  const userTeamId = user?.teamId ?? '';
  const userRoster = useMemo(
    () =>
      Object.values(state.players)
        .filter((p) => p.teamId === userTeamId)
        .sort((a, b) => b.overall - a.overall),
    [state.players, userTeamId],
  );
  const existingOverride = state.lineupOverrides?.[userTeamId];
  const [starterIds, setStarterIds] = useState<string[]>(
    existingOverride?.starterIds?.length
      ? existingOverride.starterIds
      : userRoster.slice(0, 5).map((p) => p.id),
  );
  const [minutesTargets, setMinutesTargets] = useState<Record<string, number>>(() => {
    if (existingOverride?.minutesTargets) return { ...existingOverride.minutesTargets };
    const map: Record<string, number> = {};
    userRoster.forEach((p, idx) => {
      map[p.id] = idx < 5 ? 32 : idx < 8 ? 16 : 6;
    });
    return map;
  });
  const [schemeOverride, setSchemeOverride] = useState<DefensiveScheme>(
    existingOverride?.defensiveScheme ?? 'Man-to-Man',
  );
  const [styleOverride, setStyleOverride] = useState<CoachingStyle>(
    existingOverride?.coachingStyleOverride ?? 'Balanced',
  );

  // Custom Fictional Player creator state
  const [customFirst, setCustomFirst] = useState('Marcus');
  const [customLast, setCustomLast] = useState('Sterling');
  const [customPos, setCustomPos] = useState<Position>('SF');
  const [customLeague, setCustomLeague] = useState<LeagueType>(user?.league ?? 'NCAA');
  const [customTeamId, setCustomTeamId] = useState<string>(userTeamId || 'ncaa_duke');
  const [customOvrTarget, setCustomOvrTarget] = useState<number>(80);
  const [customHeight, setCustomHeight] = useState<number>(79);
  const [packageText, setPackageText] = useState<string>('');

  const availableTeams = useMemo(() => {
    if (customLeague === 'NBA') {
      return Object.values(state.nbaTeams)
        .sort((a, b) => a.fullName.localeCompare(b.fullName))
        .map((t) => ({ id: t.id, name: t.fullName }));
    }
    if (customLeague === 'HS') {
      return Object.values(state.highSchoolTeams ?? {})
        .sort((a, b) => a.officialName.localeCompare(b.officialName))
        .map((t) => ({ id: t.id, name: `${t.officialName} (${t.stateCode})` }));
    }
    if (customLeague === 'INTL') {
      return Object.values(state.intlClubs ?? {})
        .sort((a, b) => a.canonicalName.localeCompare(b.canonicalName))
        .map((t) => ({ id: t.id, name: `${t.canonicalName} (${t.countryCode})` }));
    }
    return Object.values(state.collegeTeams)
      .sort((a, b) => b.prestige - a.prestige)
      .slice(0, 120)
      .map((t) => ({ id: t.id, name: `${t.commonName} ${t.mascot}` }));
  }, [customLeague, state.nbaTeams, state.collegeTeams, state.highSchoolTeams, state.intlClubs]);

  const toggleStarter = (pid: string) => {
    setStarterIds((prev) => {
      if (prev.includes(pid)) return prev.filter((id) => id !== pid);
      if (prev.length >= 5) return [...prev.slice(1), pid];
      return [...prev, pid];
    });
  };

  const handleSaveLineup = () => {
    if (!userTeamId) return;
    onSaveLineupOverride(userTeamId, {
      starterIds,
      minutesTargets,
      defensiveScheme: schemeOverride,
      coachingStyleOverride: styleOverride,
    });
    setStatusMsg('Custom starting lineup, rotation minutes, and scheme saved for upcoming games.');
  };

  const handleResetLineup = () => {
    if (!userTeamId) return;
    onSaveLineupOverride(userTeamId, null);
    setStarterIds(userRoster.slice(0, 5).map((p) => p.id));
    setStatusMsg('Restored AI-recommended starting lineup and rotation.');
  };

  const handleCreateCustomPlayer = () => {
    const attrs = applyArchetype(customPos, 'two_way_slashing_playmaker', customOvrTarget);
    const ovr = calculateOverallRating(attrs, customPos, false);
    const targetTeam =
      customLeague === 'NBA'
        ? state.nbaTeams[customTeamId]
          ? customTeamId
          : Object.keys(state.nbaTeams)[0]
        : customLeague === 'HS'
        ? state.highSchoolTeams?.[customTeamId]
          ? customTeamId
          : Object.keys(state.highSchoolTeams ?? {})[0]
        : customLeague === 'INTL'
        ? state.intlClubs?.[customTeamId]
          ? customTeamId
          : Object.keys(state.intlClubs ?? {})[0]
        : state.collegeTeams[customTeamId]
        ? customTeamId
        : Object.keys(state.collegeTeams)[0];

    const player: Player = {
      id: `custom_${Date.now()}`,
      firstName: customFirst.trim() || 'Alex',
      lastName: customLast.trim() || 'Mercer',
      position: customPos,
      secondaryPosition: null,
      jerseyNumber: Math.floor(Math.random() * 55) + 1,
      age: customLeague === 'NBA' ? 22 : 19,
      heightInches: customHeight,
      weightLbs: Math.round(165 + (customHeight - 70) * 6.5),
      wingspanInches: customHeight + 4,
      standingReachInches: customHeight + 25,
      bodyFrame: 'Athletic',
      preferredHand: 'Right',
      nationality: 'American',
      classYear: customLeague === 'NCAA' ? 'FR' : undefined,
      nbaExperience: customLeague === 'NBA' ? 1 : 0,
      teamId: targetTeam,
      league: customLeague,
      overall: ovr,
      potential: Math.min(99, ovr + 8),
      archetype: classifyDynamicArchetype(attrs, customPos),
      attributes: attrs,
      badges: evaluateBadges(attrs, customPos),
      dataProvenance: 'generated_fictional',
      attributesProvenance: 'generated_fictional',
      isUser: false,
      fatigue: 0,
      recentForm: 0,
      injury: null,
      seasonStats: createEmptyStats(),
      careerStats: createEmptyStats(),
    };
    onAddCustomPlayer(player);
    setStatusMsg(
      `Added custom fictional player ${player.firstName} ${player.lastName} (${player.overall} OVR ${player.position}) without altering base datasets.`,
    );
  };

  const handleExportPackage = () => {
    const json = exportCustomPackageJson(state, `${state.saveName} Custom Package`);
    setPackageText(json);
    setStatusMsg('Generated schema-validated custom roster & lineup JSON package below.');
  };

  const handleImportPackage = () => {
    const res = validateAndParseCustomPackage(packageText, state);
    if (res.error || !res.pkg) {
      setStatusMsg(`Validation failed: ${res.error}`);
      return;
    }
    onApplyCustomPackage(res.pkg);
    setStatusMsg(
      `Imported "${res.pkg.label}" (${res.pkg.customPlayers.length} custom players, ${Object.keys(res.pkg.lineupOverrides).length} lineup overrides).`,
    );
  };

  const starterPositions = starterIds
    .map((id) => state.players[id]?.position)
    .filter(Boolean) as Position[];
  const hasBig = starterPositions.includes('C') || starterPositions.includes('PF');
  const hasGuard = starterPositions.includes('PG') || starterPositions.includes('SG');

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-amber-400">
              Scouting Lab · Shot Analytics · Sandbox Roster Tools
            </div>
            <h1 className="font-display text-2xl font-extrabold text-white uppercase tracking-wide mt-0.5">
              Analytics, Scouting & Sandbox Studio
            </h1>
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            Recorded MyPLAYER Shots: <strong className="text-amber-400">{life.userShotHistory.length}</strong>
          </div>
        </div>

        <div className="flex flex-nowrap overflow-x-auto gap-2 mt-4 pt-4 border-t border-slate-800/80">
          {[
            { id: 'globalsearch' as const, label: 'Global Search (4 Leagues)', icon: Search },
            { id: 'compare' as const, label: 'Cross-League Comparisons', icon: GitCompare },
            { id: 'shotchart' as const, label: 'MyPLAYER Shot Chart', icon: Target },
            { id: 'lineup' as const, label: 'Lineup & Rotation Editor', icon: Layers },
            { id: 'custom' as const, label: 'Custom Players & Mod Packages', icon: UserPlus },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#090B10] text-slate-300 hover:bg-slate-800 border border-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-2.5 text-xs text-amber-200 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg(null)} className="text-slate-400 hover:text-white ml-4">
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 0: GLOBAL SEARCH ACROSS HS, NCAA, INTL, NBA */}
      {tab === 'globalsearch' && (
        <div className="space-y-4">
          <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search any High School, Prep Academy, NCAA program, EuroLeague/International club, NBA team, or player..."
                className="w-full bg-[#090B10] border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5">
              {(['ALL', 'HS', 'NCAA', 'INTL', 'NBA'] as const).map((lg) => (
                <button
                  key={lg}
                  type="button"
                  onClick={() => setGlobalLeagueFilter(lg)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                    globalLeagueFilter === lg
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#090B10] border border-slate-800 text-slate-300'
                  }`}
                >
                  {lg}
                </button>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-5">
            <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-2.5">
              <h3 className="font-display text-base font-bold uppercase tracking-wider text-white">
                Schools, Clubs &amp; Franchises ({globalSearchResults.teams.length} shown)
              </h3>
              <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-1">
                {globalSearchResults.teams.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTeam?.(t.id, t.league)}
                    className="w-full text-left px-3 py-2 rounded-lg bg-[#090B10] border border-slate-800 hover:border-amber-500/40 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{t.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">{t.subtitle}</div>
                    </div>
                    <div className="text-right shrink-0 pl-2 font-mono">
                      <span className="text-[10px] text-sky-400 mr-2">{t.league}</span>
                      <span className="text-amber-400 font-bold">{t.ovr}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-2.5">
              <h3 className="font-display text-base font-bold uppercase tracking-wider text-white">
                Global Athletes ({globalSearchResults.players.length} shown)
              </h3>
              <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-1">
                {globalSearchResults.players.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPlayer?.(p.id)}
                    className="w-full text-left px-3 py-2 rounded-lg bg-[#090B10] border border-slate-800 hover:border-amber-500/40 flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">
                        {p.firstName} {p.lastName}{' '}
                        <span className="text-slate-400 font-normal">({p.position})</span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {p.league} · {p.nationality} ·{' '}
                        {p.dataProvenance === 'verified_real' ? 'Verified Real' : 'Simulated'}
                      </div>
                    </div>
                    <div className="text-right shrink-0 pl-2 font-mono">
                      <span className="text-amber-400 font-bold">{p.overall}</span>{' '}
                      <span className="text-[10px] text-slate-400 font-sans">
                        {p.nba2kMeta ? '2K26' : `${p.league} Sim`}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: SIDE-BY-SIDE SCOUTING & COMPARISONS */}
      {tab === 'compare' && comparison && (
        <div className="space-y-5">
          <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4 grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-amber-400 font-semibold mb-1.5">
                Player A (Amber)
              </label>
              <select
                value={comparison.playerA.id}
                onChange={(e) => setPlayerAId(e.target.value)}
                className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
              >
                {comparablePlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.firstName} {p.lastName} ({p.position} · {p.overall} OVR · {p.league})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-sky-400 font-semibold mb-1.5">
                Player B (Sky)
              </label>
              <select
                value={comparison.playerB.id}
                onChange={(e) => setPlayerBId(e.target.value)}
                className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500"
              >
                {comparablePlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.firstName} {p.lastName} ({p.position} · {p.overall} OVR · {p.league})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-5">
            {/* Radar Chart */}
            <div className="lg:col-span-5 bg-[#11151E] border border-slate-800 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-2">
                <BarChart3 className="w-4 h-4 text-amber-400" />
                <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                  6-Axis Skill Profile Radar
                </h3>
              </div>
              <div className="h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={comparison.radarData}>
                    <PolarGrid stroke="#1E293B" />
                    <PolarAngleAxis dataKey="axis" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                    <PolarRadiusAxis domain={[30, 99]} tick={false} axisLine={false} />
                    <Radar
                      name={comparison.playerA.lastName}
                      dataKey="A"
                      stroke="#F59E0B"
                      fill="#F59E0B"
                      fillOpacity={0.28}
                    />
                    <Radar
                      name={comparison.playerB.lastName}
                      dataKey="B"
                      stroke="#38BDF8"
                      fill="#38BDF8"
                      fillOpacity={0.24}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#090B10',
                        borderColor: '#334155',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
                {comparison.edges.map((e) => (
                  <div
                    key={e.category}
                    className="bg-[#090B10] border border-slate-800 rounded-lg px-2.5 py-1.5"
                  >
                    <div className="text-[10px] uppercase text-slate-400">{e.category}</div>
                    <div
                      className={`font-semibold ${
                        e.winner === 'A'
                          ? 'text-amber-400'
                          : e.winner === 'B'
                          ? 'text-sky-400'
                          : 'text-slate-300'
                      }`}
                    >
                      {e.summary}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Side-by-Side Metrics & Scouting Reports */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5">
                <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white mb-3">
                  Season Stats, Advanced Efficiency & Estimated Tendencies
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#090B10] text-slate-400 uppercase text-[10px]">
                      <tr>
                        <th className="text-left px-3 py-2">Metric</th>
                        <th className="text-right px-3 py-2 text-amber-400">
                          {comparison.playerA.firstName} {comparison.playerA.lastName}
                        </th>
                        <th className="text-right px-3 py-2 text-sky-400">
                          {comparison.playerB.firstName} {comparison.playerB.lastName}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                      {[
                        [
                          'Rating Scale Context',
                          getRatingContextLabel(
                            comparison.playerA.ratingContext ??
                              getRatingContextForLeague(comparison.playerA.league, Boolean(comparison.playerA.nba2kMeta)),
                          ),
                          getRatingContextLabel(
                            comparison.playerB.ratingContext ??
                              getRatingContextForLeague(comparison.playerB.league, Boolean(comparison.playerB.nba2kMeta)),
                          ),
                        ],
                        [
                          'Overall / Potential (Native Scale)',
                          `${comparison.playerA.overall} / ${comparison.playerA.potential}`,
                          `${comparison.playerB.overall} / ${comparison.playerB.potential}`,
                        ],
                        [
                          'Cross-League NBA Translation (Est.)',
                          (() => {
                            const t = estimateCrossLeagueTranslation(comparison.playerA.overall, comparison.playerA.league, 'NBA');
                            return `${t.min === t.max ? t.min : `${t.min}–${t.max}`} NBA Est`;
                          })(),
                          (() => {
                            const t = estimateCrossLeagueTranslation(comparison.playerB.overall, comparison.playerB.league, 'NBA');
                            return `${t.min === t.max ? t.min : `${t.min}–${t.max}`} NBA Est`;
                          })(),
                        ],
                        ['Season PPG / RPG / APG', `${comparison.avgA.ppg} / ${comparison.avgA.rpg} / ${comparison.avgA.apg}`, `${comparison.avgB.ppg} / ${comparison.avgB.rpg} / ${comparison.avgB.apg}`],
                        ['TS% / eFG% / PER', `${comparison.avgA.tsPct}% / ${comparison.avgA.efgPct}% / ${comparison.avgA.perEstimate}`, `${comparison.avgB.tsPct}% / ${comparison.avgB.efgPct}% / ${comparison.avgB.perEstimate}`],
                        ['Shot Tendencies (Rim/Mid/3P est.)', `${comparison.tendenciesA.rimRate}% / ${comparison.tendenciesA.midRate}% / ${comparison.tendenciesA.threeRate}%`, `${comparison.tendenciesB.rimRate}% / ${comparison.tendenciesB.midRate}% / ${comparison.tendenciesB.threeRate}%`],
                        ['Pass-First / Clutch Index (est.)', `${comparison.tendenciesA.passFirst} / ${comparison.tendenciesA.clutchWillingness}`, `${comparison.tendenciesB.passFirst} / ${comparison.tendenciesB.clutchWillingness}`],
                      ].map(([label, valA, valB]) => (
                        <tr key={label}>
                          <td className="px-3 py-2 font-sans text-slate-300">{label}</td>
                          <td className="px-3 py-2 text-right text-white font-semibold">{valA}</td>
                          <td className="px-3 py-2 text-right text-slate-200 font-semibold">{valB}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  { report: comparison.reportA, player: comparison.playerA, accent: 'text-amber-400' },
                  { report: comparison.reportB, player: comparison.playerB, accent: 'text-sky-400' },
                ].map(({ report, player, accent }) => (
                  <div
                    key={player.id}
                    className="bg-[#11151E] border border-slate-800 rounded-xl p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className={`font-display text-sm font-bold uppercase ${accent}`}>
                        {player.firstName} {player.lastName}
                      </div>
                      <span className="text-[10px] text-slate-400">{report.provenanceLabel}</span>
                    </div>
                    <div className="text-xs text-slate-300">{report.headline}</div>
                    <div className="text-[11px] text-slate-400">
                      Best Role: <strong className="text-white">{report.bestRole}</strong>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-emerald-400 font-bold mb-1">
                        Strengths
                      </div>
                      <ul className="space-y-1 text-[11px] text-slate-300">
                        {report.strengths.map((s, i) => (
                          <li key={i}>• {s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-rose-400 font-bold mb-1">
                        Weaknesses & Matchup Risks
                      </div>
                      <ul className="space-y-1 text-[11px] text-slate-400">
                        {[...report.weaknesses.slice(0, 2), ...report.matchupRisks.slice(0, 1)].map(
                          (w, i) => (
                            <li key={i}>• {w}</li>
                          ),
                        )}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SEASON SHOT CHART */}
      {tab === 'shotchart' && (
        <HalfCourtShotChart
          shots={life.userShotHistory}
          title={`${user?.firstName} ${user?.lastName} — ${state.seasonLabel} Season Shot Chart`}
          subtitle="Every plotted shot is captured directly from your simulated regular-season games."
        />
      )}

      {/* TAB 3: LINEUP & ROTATION EDITOR */}
      {tab === 'lineup' && (
        <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                Team Starting Lineup, Minutes & Scheme Editor
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Select up to 5 starters and adjust target minutes or tactical scheme. Changes apply cleanly to upcoming games.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleResetLineup}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore AI Recommended
              </button>
              <button
                onClick={handleSaveLineup}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Save Lineup Override
              </button>
            </div>
          </div>

          {(!hasBig || !hasGuard || starterIds.length !== 5) && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
              Lineup Fit Advisory:{' '}
              {starterIds.length !== 5
                ? `Currently ${starterIds.length}/5 starters selected.`
                : !hasBig
                ? 'Ultra-small lineup has no PF/C — expect tougher interior rebounding matchups.'
                : 'No natural PG/SG ball-handler selected — turnover risk may rise against pressure.'}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] uppercase text-slate-400 font-semibold mb-1.5">
                Team Offensive Identity Override
              </label>
              <select
                value={styleOverride}
                onChange={(e) => setStyleOverride(e.target.value as CoachingStyle)}
                className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              >
                {STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] uppercase text-slate-400 font-semibold mb-1.5">
                Default Defensive Scheme Override
              </label>
              <select
                value={schemeOverride}
                onChange={(e) => setSchemeOverride(e.target.value as DefensiveScheme)}
                className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              >
                {SCHEMES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-[#090B10] text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="text-left px-3 py-2.5">Starter</th>
                  <th className="text-left px-3 py-2.5">Player</th>
                  <th className="text-center px-3 py-2.5">Pos</th>
                  <th className="text-right px-3 py-2.5">OVR</th>
                  <th className="text-left px-3 py-2.5">Target Minutes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {userRoster.slice(0, 12).map((p) => {
                  const isStarter = starterIds.includes(p.id);
                  const mins = minutesTargets[p.id] ?? (isStarter ? 32 : 12);
                  return (
                    <tr key={p.id} className={isStarter ? 'bg-amber-500/5' : ''}>
                      <td className="px-3 py-2">
                        <button
                          onClick={() => toggleStarter(p.id)}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                            isStarter
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {isStarter ? 'STARTER' : 'BENCH'}
                        </button>
                      </td>
                      <td className="px-3 py-2 font-semibold text-white">
                        {p.firstName} {p.lastName}
                        {p.isUser && <span className="ml-2 text-amber-400 text-[10px]">(YOU)</span>}
                      </td>
                      <td className="px-3 py-2 text-center font-mono text-slate-300">{p.position}</td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-amber-400 tabular-nums">
                        {p.overall}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-3 max-w-[220px]">
                          <input
                            type="range"
                            min={4}
                            max={42}
                            value={mins}
                            onChange={(e) =>
                              setMinutesTargets({ ...minutesTargets, [p.id]: Number(e.target.value) })
                            }
                            className="attr-slider flex-1"
                          />
                          <span className="font-mono text-slate-200 w-9 text-right tabular-nums">
                            {mins}m
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: CUSTOM PLAYERS & MOD PACKAGES */}
      {tab === 'custom' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-amber-400" />
              <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                Create Custom Fictional Player
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Custom players are clearly labeled as fictional and stored inside your career save without modifying the verified base NBA/NCAA datasets.
            </p>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] uppercase text-slate-400 mb-1">First Name</label>
                <input
                  value={customFirst}
                  onChange={(e) => setCustomFirst(e.target.value)}
                  className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase text-slate-400 mb-1">Last Name</label>
                <input
                  value={customLast}
                  onChange={(e) => setCustomLast(e.target.value)}
                  className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase text-slate-400 mb-1">League</label>
                <select
                  value={customLeague}
                  onChange={(e) => setCustomLeague(e.target.value as LeagueType)}
                  className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                >
                  <option value="HS">U.S. High School / Prep</option>
                  <option value="NCAA">NCAA Division I</option>
                  <option value="INTL">International Pro</option>
                  <option value="NBA">NBA</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase text-slate-400 mb-1">Position</label>
                <select
                  value={customPos}
                  onChange={(e) => setCustomPos(e.target.value as Position)}
                  className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                >
                  {POSITIONS.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] uppercase text-slate-400 mb-1">Assigned Team</label>
                <select
                  value={customTeamId}
                  onChange={(e) => setCustomTeamId(e.target.value)}
                  className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
                >
                  {availableTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] uppercase text-slate-400 mb-1">
                  Target Overall ({customOvrTarget})
                </label>
                <input
                  type="range"
                  min={62}
                  max={96}
                  value={customOvrTarget}
                  onChange={(e) => setCustomOvrTarget(Number(e.target.value))}
                  className="attr-slider w-full"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase text-slate-400 mb-1">
                  Height ({Math.floor(customHeight / 12)}&apos;{customHeight % 12}&quot;)
                </label>
                <input
                  type="range"
                  min={70}
                  max={87}
                  value={customHeight}
                  onChange={(e) => setCustomHeight(Number(e.target.value))}
                  className="attr-slider w-full"
                />
              </div>
            </div>

            <button
              onClick={handleCreateCustomPlayer}
              className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors"
            >
              Add Custom Fictional Player to Roster
            </button>
          </div>

          <div className="lg:col-span-6 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
              Schema-Validated Custom Package Import / Export
            </h2>
            <p className="text-xs text-slate-400">
              Export your custom fictional players and lineup overrides to JSON, or paste a validated package to import cleanly.
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportPackage}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
              >
                <Download className="w-3.5 h-3.5" />
                Generate Package JSON
              </button>
              <button
                onClick={handleImportPackage}
                disabled={!packageText.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 text-xs font-bold"
              >
                <Upload className="w-3.5 h-3.5" />
                Validate & Import JSON
              </button>
            </div>
            <textarea
              value={packageText}
              onChange={(e) => setPackageText(e.target.value)}
              rows={11}
              placeholder='{"packageVersion": 1, "label": "...", "customPlayers": [], "lineupOverrides": {}}'
              className="w-full bg-[#090B10] border border-slate-700 rounded-lg p-3 font-mono text-xs text-slate-200 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>
      )}
    </div>
  );
};
