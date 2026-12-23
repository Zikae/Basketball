import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Globe,
  GraduationCap,
  Layers,
  Search,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { LeagueType } from '../../types/basketball';
import {
  FranchiseDifficultyPreset,
  FranchiseModeType,
  FranchisePhilosophy,
  FranchiseScenarioId,
  FranchiseState,
  ManagerRolePreset,
} from '../../types/franchise';
import { buildInitialNBATeams } from '../../data/nba/teams';
import { buildInitialNBAPlayers } from '../../data/nba/rosters';
import { calculateTeamRatingsFromRoster } from '../../engine/ratings/overall';
import { buildInitialCollegeTeams } from '../../data/college/schools';
import { buildInitialInternationalClubs } from '../../data/international/clubs';
import { createFranchiseSave } from '../../engine/franchise/franchiseInitializer';

interface FranchiseSetupPageProps {
  slotId: number;
  onCancel: () => void;
  onCreated: (franchise: FranchiseState) => void;
}

const MODE_CARDS: {
  id: FranchiseModeType;
  label: string;
  league: LeagueType;
  desc: string;
  icon: React.ReactNode;
}[] = [
  { id: 'NBA_FRANCHISE', label: 'NBA Franchise', league: 'NBA', desc: 'Take over any of the 30 NBA teams with CBA cap, trades, draft & playoffs.', icon: <Trophy className="w-4 h-4" /> },
  { id: 'COLLEGE_PROGRAM', label: 'College Program', league: 'NCAA', desc: 'Run any NCAA D1 program: recruiting, transfer portal, scholarships & March Madness.', icon: <GraduationCap className="w-4 h-4" /> },
  { id: 'INTL_CLUB', label: 'International Club', league: 'INTL', desc: 'Manage any of 61 global clubs: EuroLeague, transfer buyouts, youth academy & FIBA rules.', icon: <Globe className="w-4 h-4" /> },
  { id: 'EXPANSION_FRANCHISE', label: 'Expansion Franchise', league: 'NBA', desc: 'Launch a 31st NBA franchise from scratch and draft from exposed rosters.', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'FANTASY_DRAFT', label: 'Fantasy Draft', league: 'NBA', desc: 'Clear all 30 NBA rosters and snake-draft the entire league from pick #1.', icon: <Layers className="w-4 h-4" /> },
  { id: 'NBA_LEAGUE_MANAGER', label: 'NBA League Manager', league: 'NBA', desc: 'Commissioner & multi-team control over trades, rosters, and league direction.', icon: <Building2 className="w-4 h-4" /> },
  { id: 'MULTI_TEAM_SANDBOX', label: 'Multi-Team Sandbox', league: 'NBA', desc: 'Switch between organizations freely with full relocation, custom rules & sandbox power.', icon: <Users className="w-4 h-4" /> },
];

const ROLES: { id: ManagerRolePreset; label: string; summary: string }[] = [
  { id: 'FULL_CONTROL', label: 'Full Control (GM + Head Coach)', summary: 'Direct authority over roster, trades, tactics, rotations, staff & business.' },
  { id: 'GM_ONLY', label: 'General Manager', summary: 'Focus on roster construction, cap, trades, scouting & hiring coaches.' },
  { id: 'HEAD_COACH', label: 'Head Coach', summary: 'Control tactics, playbooks, lineups, matchups & player development.' },
  { id: 'OWNER_GOVERNOR', label: 'Owner / Governor', summary: 'High-level finances, facilities, ticket pricing, vision & hiring executives.' },
  { id: 'ATHLETIC_DIRECTOR', label: 'Athletic Director / Head Coach', summary: 'College program prestige, recruiting, NIL collective & tournament goals.' },
  { id: 'SPORTING_DIRECTOR', label: 'Sporting Director', summary: 'International transfer market, buyouts, academy pipeline & club strategy.' },
];

const SCENARIOS: { id: FranchiseScenarioId; label: string; desc: string }[] = [
  { id: 'START_TODAY', label: 'Start Today (Regular Season)', desc: 'Jump straight into the 2025–26 schedule.' },
  { id: 'PRESEASON', label: 'Preseason / Training Camp', desc: 'Set tactics, staff, and run Training Camp first.' },
  { id: 'OFFSEASON', label: 'Offseason Launch', desc: 'Begin directly in Draft Lottery / Recruiting / Free Agency.' },
  { id: 'REBUILD_CHALLENGE', label: 'Rebuild Challenge', desc: 'Youth development & draft capital focus.' },
  { id: 'CONTENDER_CHALLENGE', label: 'Contender Challenge', desc: 'Win-now expectations with championship pressure.' },
  { id: 'HISTORICAL_ERA', label: '2016 Era Sandbox', desc: 'Start in a 2015–16 timeline sandbox with current rosters.' },
];

const PHILOSOPHIES: FranchisePhilosophy[] = [
  'Balanced Sustainable Contender',
  'Win Now',
  'Draft and Develop',
  'Youth Movement',
  'Star-Driven Contender',
  'Defensive Identity',
  'Pace and Space',
  'International Talent Pipeline',
  'Financial Flexibility',
];

const DIFFICULTIES: FranchiseDifficultyPreset[] = [
  'Casual Manager',
  'Standard',
  'Realistic Front Office',
  'Expert / Hard Cap',
  'Hardcore Rebuild',
];

export const FranchiseSetupPage: React.FC<FranchiseSetupPageProps> = ({
  slotId,
  onCancel,
  onCreated,
}) => {
  const nbaList = useMemo(() => {
    const teams = buildInitialNBATeams();
    const players = Object.values(buildInitialNBAPlayers());
    return Object.values(teams)
      .map((t) => {
        const roster = players.filter((p) => p.teamId === t.id);
        const rated = roster.length > 0 ? calculateTeamRatingsFromRoster(roster) : null;
        return rated ? { ...t, teamOverall: rated.teamOverall } : t;
      })
      .sort((a, b) => b.teamOverall - a.teamOverall || a.fullName.localeCompare(b.fullName));
  }, []);
  const collegeList = useMemo(() => Object.values(buildInitialCollegeTeams()).sort((a, b) => b.prestige - a.prestige), []);
  const intlList = useMemo(() => Object.values(buildInitialInternationalClubs()).sort((a, b) => b.prestige - a.prestige), []);

  const [mode, setMode] = useState<FranchiseModeType>('NBA_FRANCHISE');
  const [role, setRole] = useState<ManagerRolePreset>('FULL_CONTROL');
  const [scenario, setScenario] = useState<FranchiseScenarioId>('PRESEASON');
  const [difficulty, setDifficulty] = useState<FranchiseDifficultyPreset>('Realistic Front Office');
  const [philosophy, setPhilosophy] = useState<FranchisePhilosophy>('Balanced Sustainable Contender');
  const [managerName, setManagerName] = useState('Alex Mercer');
  const [saveName, setSaveName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedTeamId, setSelectedTeamId] = useState<string>(nbaList[0]?.id ?? 'nba_bos');
  const [strictSalaryCap, setStrictSalaryCap] = useState(true);
  const [strictRosterRules, setStrictRosterRules] = useState(true);
  const [injuriesEnabled, setInjuriesEnabled] = useState(true);
  const [scoutingFogOfWar, setScoutingFogOfWar] = useState(true);

  // Expansion customizer
  const [expCity, setExpCity] = useState('Seattle');
  const [expName, setExpName] = useState('SuperSonics');
  const [expAbbr, setExpAbbr] = useState('SEA');
  const [expConf, setExpConf] = useState<'East' | 'West'>('West');
  const [expColor1, setExpColor1] = useState('#047857');
  const [expColor2, setExpColor2] = useState('#FACC15');
  const [expArena, setExpArena] = useState('Climate Pledge Arena');
  const [expCap, setExpCap] = useState(18300);
  const [launching, setLaunching] = useState(false);

  const activeLeague: LeagueType =
    mode === 'COLLEGE_PROGRAM' ? 'NCAA' : mode === 'INTL_CLUB' ? 'INTL' : 'NBA';

  const handleSelectMode = (nextMode: FranchiseModeType) => {
    setMode(nextMode);
    setSearchQuery('');
    if (nextMode === 'COLLEGE_PROGRAM') {
      setSelectedTeamId(collegeList[0]?.id ?? 'duke');
      setRole('ATHLETIC_DIRECTOR');
    } else if (nextMode === 'INTL_CLUB') {
      setSelectedTeamId(intlList[0]?.id ?? 'real_madrid');
      setRole('SPORTING_DIRECTOR');
    } else {
      setSelectedTeamId(nbaList[0]?.id ?? 'bos');
      if (role === 'ATHLETIC_DIRECTOR' || role === 'SPORTING_DIRECTOR') {
        setRole('FULL_CONTROL');
      }
    }
  };

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (activeLeague === 'NBA') {
      return nbaList.filter((t) => !q || t.fullName.toLowerCase().includes(q) || t.abbr.toLowerCase().includes(q));
    }
    if (activeLeague === 'NCAA') {
      return collegeList.filter((t) => !q || t.commonName.toLowerCase().includes(q) || t.abbr.toLowerCase().includes(q) || t.state.toLowerCase().includes(q)).slice(0, 60);
    }
    return intlList.filter((c) => !q || c.canonicalName.toLowerCase().includes(q) || c.countryName.toLowerCase().includes(q) || c.abbr.toLowerCase().includes(q));
  }, [activeLeague, searchQuery, nbaList, collegeList, intlList]);

  const handleLaunch = () => {
    setLaunching(true);
    const created = createFranchiseSave({
      slotId,
      saveName: saveName.trim() || `${mode === 'EXPANSION_FRANCHISE' ? `${expCity} ${expName}` : selectedTeamId.toUpperCase()} Franchise`,
      managerName: managerName.trim() || 'Alex Mercer',
      mode,
      role,
      scenario: mode === 'EXPANSION_FRANCHISE' ? 'EXPANSION_CHALLENGE' : mode === 'FANTASY_DRAFT' ? 'FANTASY_DRAFT' : scenario,
      activeLeague,
      teamId: selectedTeamId,
      difficulty,
      philosophy,
      strictSalaryCap,
      strictRosterRules,
      injuriesEnabled,
      scoutingFogOfWar,
      expansionTeam:
        mode === 'EXPANSION_FRANCHISE'
          ? {
              city: expCity.trim() || 'Seattle',
              name: expName.trim() || 'SuperSonics',
              abbr: expAbbr.trim().toUpperCase().slice(0, 4) || 'SEA',
              conference: expConf,
              division: expConf === 'West' ? 'Northwest' : 'Atlantic',
              primaryColor: expColor1,
              secondaryColor: expColor2,
              arena: expArena.trim() || 'Climate Pledge Arena',
              arenaCapacity: expCap,
            }
          : undefined,
    });
    onCreated(created);
  };

  return (
    <div className="min-h-screen bg-[#090B10] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 bg-[#0D1119]/95 px-6 py-4 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-4">
          <button
            onClick={onCancel}
            className="flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white px-3 py-1.5 rounded-md border border-slate-800 hover:border-slate-700 bg-slate-900/60 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Menu
          </button>
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-amber-400 font-semibold">
              Front Office & Basketball Operations · Save Slot #{slotId}
            </p>
            <h1 className="text-xl font-bold tracking-tight text-white">Launch Franchise / Manager Save</h1>
          </div>
        </div>
        <button
          onClick={handleLaunch}
          disabled={launching}
          data-testid="launch-franchise-btn"
          className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm tracking-wide transition shadow-lg shadow-amber-500/15 disabled:opacity-60"
        >
          {launching ? 'Initializing Universe...' : 'Launch Franchise Mode'}
        </button>
      </header>

      <main className="max-w-7xl w-full mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Mode, Role, Scenario, Rules */}
        <section className="lg:col-span-7 space-y-6">
          {/* Mode Picker */}
          <div className="bg-[#11151E] border border-slate-800/80 rounded-xl p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300 mb-3">1. Select Franchise Mode</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MODE_CARDS.map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMode(m.id)}
                    data-testid={`mode-${m.id}`}
                    className={`text-left p-3.5 rounded-lg border transition ${
                      active
                        ? 'bg-amber-500/10 border-amber-500/70 text-white'
                        : 'bg-[#0C1018] border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="flex items-center gap-2 font-semibold text-sm text-white">
                        <span className={active ? 'text-amber-400' : 'text-slate-400'}>{m.icon}</span>
                        {m.label}
                      </span>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">{m.league}</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{m.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Identity, Role, Scenario */}
          <div className="bg-[#11151E] border border-slate-800/80 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">2. Executive Profile & Direction</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Manager / Executive Name</label>
                <input
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0A0D14] border border-slate-700 text-sm text-white focus:border-amber-500 focus:outline-none"
                  placeholder="Alex Mercer"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Save Label (Optional)</label>
                <input
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0A0D14] border border-slate-700 text-sm text-white focus:border-amber-500 focus:outline-none"
                  placeholder="Auto-named from team & season"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Control Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as ManagerRolePreset)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0A0D14] border border-slate-700 text-sm text-white focus:border-amber-500 focus:outline-none"
                >
                  {ROLES.map((r) => (
                    <option key={r.id} value={r.id}>{r.label}</option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">{ROLES.find((r) => r.id === role)?.summary}</p>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Organizational Philosophy</label>
                <select
                  value={philosophy}
                  onChange={(e) => setPhilosophy(e.target.value as FranchisePhilosophy)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0A0D14] border border-slate-700 text-sm text-white focus:border-amber-500 focus:outline-none"
                >
                  {PHILOSOPHIES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800/70">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Starting Scenario</label>
                <select
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value as FranchiseScenarioId)}
                  disabled={mode === 'EXPANSION_FRANCHISE' || mode === 'FANTASY_DRAFT'}
                  className="w-full px-3 py-2 rounded-lg bg-[#0A0D14] border border-slate-700 text-sm text-white disabled:opacity-50"
                >
                  {SCENARIOS.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">{SCENARIOS.find((s) => s.id === scenario)?.desc}</p>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Difficulty & Front-Office AI</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as FranchiseDifficultyPreset)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0A0D14] border border-slate-700 text-sm text-white"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Realism Toggles */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
              {[
                { label: 'Strict CBA Cap', val: strictSalaryCap, set: setStrictSalaryCap },
                { label: 'Roster Limits', val: strictRosterRules, set: setStrictRosterRules },
                { label: 'Injuries Active', val: injuriesEnabled, set: setInjuriesEnabled },
                { label: 'Scouting Fog', val: scoutingFogOfWar, set: setScoutingFogOfWar },
              ].map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => t.set(!t.val)}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-between transition ${
                    t.val
                      ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-300'
                      : 'bg-[#0A0D14] border-slate-800 text-slate-400'
                  }`}
                >
                  <span>{t.label}</span>
                  <span className="font-mono text-[10px]">{t.val ? 'ON' : 'OFF'}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Team Selector OR Expansion Designer */}
        <section className="lg:col-span-5 bg-[#11151E] border border-slate-800/80 rounded-xl p-5 flex flex-col">
          {mode === 'EXPANSION_FRANCHISE' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-amber-400">3. Design Your 31st NBA Franchise</h2>
                <span className="text-xs font-mono text-slate-400">EXPANSION DRAFT</span>
              </div>
              <div
                className="rounded-xl p-4 border border-slate-700/80 flex items-center justify-between"
                style={{ background: `linear-gradient(135deg, ${expColor1}33, #0B0F17 70%)` }}
              >
                <div>
                  <p className="text-xs uppercase tracking-widest text-slate-300">{expConf}ern Conference</p>
                  <p className="text-xl font-black text-white">{expCity} {expName}</p>
                  <p className="text-xs text-slate-400">{expArena} · {expCap.toLocaleString()} seats</p>
                </div>
                <div
                  className="w-14 h-14 rounded-xl flex items-center justify-center font-black text-lg border-2"
                  style={{ backgroundColor: expColor1, borderColor: expColor2, color: '#fff' }}
                >
                  {expAbbr.toUpperCase().slice(0, 4)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-400">City</label>
                  <input value={expCity} onChange={(e) => setExpCity(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[#0A0D14] border border-slate-700 text-sm text-white" />
                </div>
                <div>
                  <label className="text-xs text-slate-400">Team Name</label>
                  <input value={expName} onChange={(e) => setExpName(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[#0A0D14] border border-slate-700 text-sm text-white" />
                </div>
                <div>
                  <label className="text-xs text-slate-400">Abbreviation</label>
                  <input value={expAbbr} maxLength={4} onChange={(e) => setExpAbbr(e.target.value.toUpperCase())} className="w-full mt-1 px-3 py-2 rounded-lg bg-[#0A0D14] border border-slate-700 text-sm font-mono text-white" />
                </div>
                <div>
                  <label className="text-xs text-slate-400">Conference</label>
                  <select value={expConf} onChange={(e) => setExpConf(e.target.value as 'East' | 'West')} className="w-full mt-1 px-3 py-2 rounded-lg bg-[#0A0D14] border border-slate-700 text-sm text-white">
                    <option value="West">Western Conference</option>
                    <option value="East">Eastern Conference</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-400">Primary Color</label>
                  <input type="color" value={expColor1} onChange={(e) => setExpColor1(e.target.value)} className="w-full mt-1 h-9 rounded bg-[#0A0D14] border border-slate-700" />
                </div>
                <div>
                  <label className="text-xs text-slate-400">Secondary Color</label>
                  <input type="color" value={expColor2} onChange={(e) => setExpColor2(e.target.value)} className="w-full mt-1 h-9 rounded bg-[#0A0D14] border border-slate-700" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-slate-400">Home Arena</label>
                  <input value={expArena} onChange={(e) => setExpArena(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[#0A0D14] border border-slate-700 text-sm text-white" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-slate-400">Arena Capacity ({expCap.toLocaleString()})</label>
                  <input type="range" min={14000} max={22000} step={250} value={expCap} onChange={(e) => setExpCap(Number(e.target.value))} className="w-full mt-1 accent-amber-500" />
                </div>
              </div>
              <p className="text-xs text-slate-400 bg-[#0A0D14] p-3 rounded-lg border border-slate-800">
                Existing 30 NBA franchises will protect their top 7 players. You will select your inaugural roster directly in the Expansion Draft Room.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
                  3. Choose {activeLeague === 'NBA' ? 'NBA Franchise (30)' : activeLeague === 'NCAA' ? 'NCAA Program (364)' : 'International Club (61)'}
                </h2>
                <Shield className="w-4 h-4 text-amber-400" />
              </div>
              <div className="relative mb-3">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${activeLeague} teams...`}
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0A0D14] border border-slate-700 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex-1 overflow-y-auto max-h-[460px] space-y-1.5 pr-1">
                {filteredTeams.map((t) => {
                  const id = t.id;
                  const active = selectedTeamId === id;
                  const title =
                    'fullName' in t
                      ? t.fullName
                      : 'canonicalName' in t
                      ? t.canonicalName
                      : `${t.commonName} ${t.mascot}`;
                  const sub =
                    'conference' in t
                      ? `${t.conference} · Coach ${t.headCoach}`
                      : 'countryName' in t
                      ? `${t.countryName} · Prestige ${t.prestige}`
                      : `${t.city}, ${t.state} · Prestige ${t.prestige}`;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelectedTeamId(id)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg border flex items-center justify-between transition ${
                        active
                          ? 'bg-amber-500/12 border-amber-500/80'
                          : 'bg-[#0C1018] border-slate-800/80 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-8 h-8 rounded-md flex items-center justify-center font-mono font-bold text-[11px] text-white shrink-0 border border-white/15"
                          style={{ backgroundColor: t.primaryColor }}
                        >
                          {t.abbr.slice(0, 4)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{title}</p>
                          <p className="text-[11px] text-slate-400 truncate">{sub}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <span className="font-mono text-sm font-bold text-amber-400">{t.teamOverall}</span>
                        <span className="block text-[10px] text-slate-500 uppercase">OVR</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
};
