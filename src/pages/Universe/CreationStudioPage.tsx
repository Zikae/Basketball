import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Layers,
  Palette,
  Play,
  Plus,
  Shirt,
  Trophy,
  Users,
} from 'lucide-react';
import { CompetitionRulesetId, Position } from '../../types/basketball';
import {
  CustomLeagueConfig,
  CustomLeagueTemplate,
  CustomTeamDesign,
  LogoPattern,
  LogoShape,
  StudioAssetsStore,
  UniformPattern,
  WoodTone,
} from '../../types/universe';
import {
  createCustomTeamDesign,
  getTemplateDefaults,
  renderLogoToSvgString,
  simulateCustomLeagueSeason,
  validateCustomLeagueConfig,
  validateUniformContrast,
} from '../../engine/studio/creationStudioEngine';
import { createUniversePlayer } from '../../engine/universe/playerFactory';
import { calculateOverallRating } from '../../engine/ratings/overall';

interface CreationStudioPageProps {
  studio: StudioAssetsStore;
  onUpdateStudio: (next: StudioAssetsStore, unlockAchId?: string) => void;
}

type StudioTab = 'team_logo' | 'uniforms' | 'court' | 'roster' | 'leagues';

const WOOD_COLORS: Record<WoodTone, { floor: string; grain: string }> = {
  maple_light: { floor: '#E3C291', grain: '#D4B07A' },
  oak_classic: { floor: '#C99B63', grain: '#B6864E' },
  walnut_dark: { floor: '#8C6239', grain: '#734D2A' },
  blonde_modern: { floor: '#EFE0C4', grain: '#DFCCA8' },
  parquet: { floor: '#D6AE75', grain: '#BA8F55' },
};

export const CreationStudioPage: React.FC<CreationStudioPageProps> = ({
  studio,
  onUpdateStudio,
}) => {
  const [tab, setTab] = useState<StudioTab>('team_logo');
  const [selectedTeamId, setSelectedTeamId] = useState<string>(studio.teams[0]?.id ?? '');
  const [kitKey, setKitKey] = useState<'home' | 'away' | 'alternate'>('away');
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>(studio.leagues[0]?.id ?? '');
  const [simSeed, setSimSeed] = useState(1);

  // New team quick form
  const [newCity, setNewCity] = useState('Austin');
  const [newName, setNewName] = useState('Outlaws');
  const [newAbbr, setNewAbbr] = useState('ATX');

  // New player quick form
  const [npFirst, setNpFirst] = useState('Jalen');
  const [npLast, setNpLast] = useState('Cross');
  const [npPos, setNpPos] = useState<Position>('SF');
  const [npOvr, setNpOvr] = useState(86);

  // New custom league form
  const [nlName, setNlName] = useState('Global Champions Super League');
  const [nlTemplate, setNlTemplate] = useState<CustomLeagueTemplate>('PROMO_RELEGATION');

  const activeTeam = useMemo(
    () => studio.teams.find((t) => t.id === selectedTeamId) ?? studio.teams[0],
    [studio.teams, selectedTeamId],
  );

  const activeLeague = useMemo(
    () => studio.leagues.find((l) => l.id === selectedLeagueId) ?? studio.leagues[0],
    [studio.leagues, selectedLeagueId],
  );

  const updateActiveTeam = (updater: (t: CustomTeamDesign) => CustomTeamDesign) => {
    if (!activeTeam) return;
    const nextTeams = studio.teams.map((t) => (t.id === activeTeam.id ? updater(t) : t));
    onUpdateStudio({ ...studio, teams: nextTeams, updatedAt: new Date().toISOString() }, 'ach_studio_league');
  };

  const handleCreateTeam = () => {
    if (!newCity.trim() || !newName.trim()) return;
    const { team, players } = createCustomTeamDesign({
      city: newCity.trim(),
      name: newName.trim(),
      abbr: newAbbr.trim() || newCity.slice(0, 3),
      primaryColor: '#B45309',
      secondaryColor: '#F8FAFC',
      accentColor: '#F59E0B',
      baseOvr: 82,
    });
    const nextLeagues = studio.leagues.map((l, idx) =>
      idx === 0 ? { ...l, teamIds: [...l.teamIds, team.id] } : l,
    );
    onUpdateStudio(
      {
        ...studio,
        teams: [team, ...studio.teams],
        players: [...players, ...studio.players],
        leagues: nextLeagues,
        updatedAt: new Date().toISOString(),
      },
      'ach_studio_league',
    );
    setSelectedTeamId(team.id);
  };

  const handleDownloadSvg = () => {
    if (!activeTeam) return;
    const svg = renderLogoToSvgString(activeTeam.logo);
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTeam.abbr.toLowerCase()}_logo.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddCustomPlayer = () => {
    if (!activeTeam) return;
    const pid = `${activeTeam.id}_user_p_${Date.now()}`;
    const ht = npPos === 'C' ? 83 : npPos === 'PF' ? 81 : npPos === 'SF' ? 79 : npPos === 'SG' ? 76 : 74;
    const created = createUniversePlayer({
      id: pid,
      firstName: npFirst.trim() || 'Custom',
      lastName: npLast.trim() || 'Star',
      position: npPos,
      age: 22,
      heightInches: ht,
      weightLbs: ht * 2 + 50,
      jerseyNumber: 0,
      teamId: activeTeam.id,
      league: 'NBA',
      targetOvr: npOvr,
      archetype: 'Custom Studio Creation',
      gender: 'M',
      provenanceClass: 'user_created',
      universeRatingContext: 'CUSTOM_SIM_OVR',
      nationalityCode: 'US',
    });
    const nextTeams = studio.teams.map((t) =>
      t.id === activeTeam.id ? { ...t, rosterIds: [pid, ...t.rosterIds] } : t,
    );
    onUpdateStudio(
      {
        ...studio,
        teams: nextTeams,
        players: [created, ...studio.players],
        updatedAt: new Date().toISOString(),
      },
      'ach_studio_league',
    );
  };

  const handleBumpPlayerOvr = (playerId: string, delta: number) => {
    const nextPlayers = studio.players.map((p) => {
      if (p.id !== playerId) return p;
      const attrs = { ...p.attributes };
      (Object.keys(attrs) as (keyof typeof attrs)[]).forEach((k) => {
        attrs[k] = Math.max(35, Math.min(99, attrs[k] + delta));
      });
      return {
        ...p,
        attributes: attrs,
        overall: calculateOverallRating(attrs, p.position),
      };
    });
    onUpdateStudio({ ...studio, players: nextPlayers, updatedAt: new Date().toISOString() });
  };

  const handleCreateCustomLeague = () => {
    const defs = getTemplateDefaults(nlTemplate);
    const league: CustomLeagueConfig = {
      id: `custom_league_${Date.now()}`,
      name: nlName.trim() || 'Custom Basketball League',
      shortName: (nlName.trim().split(' ').map((w) => w[0]).join('') || 'CBL').toUpperCase().slice(0, 5),
      template: nlTemplate,
      rulesetId: defs.rulesetId,
      teamIds: studio.teams.map((t) => t.id),
      gamesPerTeam: defs.gamesPerTeam,
      playoffTeams: Math.min(4, Math.max(2, studio.teams.length >= 4 ? 4 : 2)),
      seriesLength: 1,
      salaryCapEnabled: defs.salaryCapEnabled,
      salaryCapM: 140,
      promotionSlots: defs.promotionSlots,
      createdAt: new Date().toISOString(),
      lastSeasonResult: null,
    };
    onUpdateStudio(
      { ...studio, leagues: [league, ...studio.leagues], updatedAt: new Date().toISOString() },
      'ach_studio_league',
    );
    setSelectedLeagueId(league.id);
  };

  const handleSimulateLeague = (league: CustomLeagueConfig) => {
    const simulated = simulateCustomLeagueSeason(league, studio.teams, studio.players, 800 + simSeed * 29);
    setSimSeed((s) => s + 1);
    onUpdateStudio(
      {
        ...studio,
        leagues: studio.leagues.map((l) => (l.id === simulated.id ? simulated : l)),
        updatedAt: new Date().toISOString(),
      },
      'ach_studio_league',
    );
  };

  const activeKit = activeTeam ? activeTeam.uniforms[kitKey] : null;
  const contrastReport = activeKit ? validateUniformContrast(activeKit) : null;
  const teamRoster = useMemo(() => {
    if (!activeTeam) return [];
    const map = new Map(studio.players.map((p) => [p.id, p]));
    return activeTeam.rosterIds.map((id) => map.get(id)).filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [activeTeam, studio.players]);

  const leagueValidation = activeLeague ? validateCustomLeagueConfig(activeLeague) : { valid: true, errors: [] };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">
            Create-a-Basketball-World Studio
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Vector SVG Logo Builder · WCAG-Validated Uniform Designer · Interactive Hardwood Court Editor · Roster &amp; Custom League Simulator
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={activeTeam?.id ?? ''}
            onChange={(e) => setSelectedTeamId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-xs"
          >
            {studio.teams.map((t) => (
              <option key={t.id} value={t.id}>
                Editing: {t.fullName} ({t.abbr})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Studio Sub-tabs */}
      <div className="flex items-center gap-1 border-b border-slate-800 overflow-x-auto">
        {(
          [
            { id: 'team_logo', label: 'Team & SVG Logo', icon: Palette },
            { id: 'uniforms', label: 'Uniforms & Contrast', icon: Shirt },
            { id: 'court', label: 'Court & Arena', icon: Layers },
            { id: 'roster', label: 'Roster & Players', icon: Users },
            { id: 'leagues', label: 'Custom Leagues', icon: Trophy },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id
                  ? 'border-amber-400 text-amber-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TEAM & SVG LOGO BUILDER */}
      {tab === 'team_logo' && activeTeam && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 bg-slate-900/75 border border-slate-800 rounded-lg p-5 flex flex-col items-center justify-between space-y-4">
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">Live Vector SVG Crest Preview</span>
              <button
                onClick={handleDownloadSvg}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export SVG
              </button>
            </div>

            <div className="w-56 h-56 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center p-4">
              <svg viewBox="0 0 200 200" className="w-full h-full">
                <g
                  transform={`translate(100 100) scale(${activeTeam.logo.scale}) rotate(${activeTeam.logo.rotation}) translate(-100 -100)`}
                >
                  {activeTeam.logo.shape === 'circle' && (
                    <circle
                      cx="100"
                      cy="100"
                      r="82"
                      fill={activeTeam.logo.primaryColor}
                      stroke={activeTeam.logo.secondaryColor}
                      strokeWidth={activeTeam.logo.outlineWidth}
                    />
                  )}
                  {activeTeam.logo.shape === 'hexagon' && (
                    <polygon
                      points="100,14 176,57 176,143 100,186 24,143 24,57"
                      fill={activeTeam.logo.primaryColor}
                      stroke={activeTeam.logo.secondaryColor}
                      strokeWidth={activeTeam.logo.outlineWidth}
                    />
                  )}
                  {activeTeam.logo.shape === 'diamond' && (
                    <polygon
                      points="100,12 188,100 100,188 12,100"
                      fill={activeTeam.logo.primaryColor}
                      stroke={activeTeam.logo.secondaryColor}
                      strokeWidth={activeTeam.logo.outlineWidth}
                    />
                  )}
                  {activeTeam.logo.shape === 'basketball' && (
                    <>
                      <circle
                        cx="100"
                        cy="100"
                        r="82"
                        fill={activeTeam.logo.primaryColor}
                        stroke={activeTeam.logo.secondaryColor}
                        strokeWidth={activeTeam.logo.outlineWidth}
                      />
                      <path
                        d="M18 100 H182 M100 18 V182 M42 42 Q100 95 42 158 M158 42 Q100 95 158 158"
                        fill="none"
                        stroke={activeTeam.logo.accentColor}
                        strokeWidth="4"
                        opacity="0.6"
                      />
                    </>
                  )}
                  {(activeTeam.logo.shape === 'shield' || activeTeam.logo.shape === 'crest') && (
                    <path
                      d="M100 14 L174 42 V108 C174 150 142 174 100 188 C58 174 26 150 26 108 V42 Z"
                      fill={activeTeam.logo.primaryColor}
                      stroke={activeTeam.logo.secondaryColor}
                      strokeWidth={activeTeam.logo.outlineWidth}
                    />
                  )}
                  {activeTeam.logo.pattern === 'split' && (
                    <rect x="100" y="20" width="76" height="160" fill={activeTeam.logo.accentColor} opacity="0.24" />
                  )}
                  {activeTeam.logo.pattern === 'stripes' && (
                    <>
                      <rect x="52" y="24" width="14" height="152" fill={activeTeam.logo.accentColor} opacity="0.25" />
                      <rect x="134" y="24" width="14" height="152" fill={activeTeam.logo.accentColor} opacity="0.25" />
                    </>
                  )}
                  {activeTeam.logo.pattern === 'ring' && (
                    <circle cx="100" cy="100" r="64" fill="none" stroke={activeTeam.logo.accentColor} strokeWidth="5" opacity="0.65" />
                  )}
                  {activeTeam.logo.pattern === 'chevron' && (
                    <polygon points="36,132 100,82 164,132 164,154 100,104 36,154" fill={activeTeam.logo.accentColor} opacity="0.34" />
                  )}
                  <text
                    x="100"
                    y="114"
                    textAnchor="middle"
                    fontWeight="800"
                    fontSize={activeTeam.logo.monogram.length >= 4 ? 40 : 50}
                    fill={activeTeam.logo.secondaryColor}
                    letterSpacing="2"
                  >
                    {activeTeam.logo.monogram.toUpperCase()}
                  </text>
                </g>
              </svg>
            </div>

            <div className="w-full pt-3 border-t border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-300">Create New Expansion Franchise</div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="City"
                  className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100 text-xs"
                />
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Team Name"
                  className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100 text-xs"
                />
                <input
                  value={newAbbr}
                  onChange={(e) => setNewAbbr(e.target.value)}
                  placeholder="ABR"
                  maxLength={4}
                  className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100 text-xs uppercase font-mono"
                />
              </div>
              <button
                onClick={handleCreateTeam}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Custom Team + 10-Player Roster
              </button>
            </div>
          </div>

          <div className="xl:col-span-7 bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-100">Identity &amp; Vector Logo Controls</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1 text-slate-400">
                <span>City</span>
                <input
                  value={activeTeam.city}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, city: e.target.value, fullName: `${e.target.value} ${t.name}` }))
                  }
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
                />
              </label>
              <label className="space-y-1 text-slate-400">
                <span>Mascot / Name</span>
                <input
                  value={activeTeam.name}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, name: e.target.value, fullName: `${t.city} ${e.target.value}` }))
                  }
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
                />
              </label>
              <label className="space-y-1 text-slate-400">
                <span>Logo Monogram</span>
                <input
                  value={activeTeam.logo.monogram}
                  maxLength={4}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({
                      ...t,
                      abbr: e.target.value.toUpperCase().slice(0, 4) || t.abbr,
                      logo: { ...t.logo, monogram: e.target.value.toUpperCase().slice(0, 4) },
                    }))
                  }
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 font-mono uppercase"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1 text-slate-400">
                <span>Crest Shape</span>
                <select
                  value={activeTeam.logo.shape}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, logo: { ...t.logo, shape: e.target.value as LogoShape } }))
                  }
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  <option value="shield">Shield</option>
                  <option value="circle">Circle</option>
                  <option value="hexagon">Hexagon</option>
                  <option value="diamond">Diamond</option>
                  <option value="basketball">Basketball Seam</option>
                </select>
              </label>
              <label className="space-y-1 text-slate-400">
                <span>Overlay Pattern</span>
                <select
                  value={activeTeam.logo.pattern}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, logo: { ...t.logo, pattern: e.target.value as LogoPattern } }))
                  }
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  <option value="solid">Solid</option>
                  <option value="chevron">Chevron</option>
                  <option value="split">Half Split</option>
                  <option value="stripes">Vertical Stripes</option>
                  <option value="ring">Inner Ring</option>
                </select>
              </label>
              <label className="space-y-1 text-slate-400">
                <span>Outline Width ({activeTeam.logo.outlineWidth}px)</span>
                <input
                  type="range"
                  min={2}
                  max={10}
                  value={activeTeam.logo.outlineWidth}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, logo: { ...t.logo, outlineWidth: Number(e.target.value) } }))
                  }
                  className="w-full accent-amber-500 mt-2"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <label className="space-y-1 text-slate-400">
                <span>Primary Color</span>
                <input
                  type="color"
                  value={activeTeam.logo.primaryColor}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, logo: { ...t.logo, primaryColor: e.target.value } }))
                  }
                  className="w-full h-10 rounded bg-slate-950 border border-slate-700 cursor-pointer"
                />
              </label>
              <label className="space-y-1 text-slate-400">
                <span>Secondary / Text Color</span>
                <input
                  type="color"
                  value={activeTeam.logo.secondaryColor}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, logo: { ...t.logo, secondaryColor: e.target.value } }))
                  }
                  className="w-full h-10 rounded bg-slate-950 border border-slate-700 cursor-pointer"
                />
              </label>
              <label className="space-y-1 text-slate-400">
                <span>Accent Color</span>
                <input
                  type="color"
                  value={activeTeam.logo.accentColor}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, logo: { ...t.logo, accentColor: e.target.value } }))
                  }
                  className="w-full h-10 rounded bg-slate-950 border border-slate-700 cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 text-slate-400">
                <span>Scale ({activeTeam.logo.scale.toFixed(2)}x)</span>
                <input
                  type="range"
                  min={0.75}
                  max={1.15}
                  step={0.05}
                  value={activeTeam.logo.scale}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, logo: { ...t.logo, scale: Number(e.target.value) } }))
                  }
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="space-y-1 text-slate-400">
                <span>Rotation ({activeTeam.logo.rotation}°)</span>
                <input
                  type="range"
                  min={-15}
                  max={15}
                  value={activeTeam.logo.rotation}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, logo: { ...t.logo, rotation: Number(e.target.value) } }))
                  }
                  className="w-full accent-amber-500"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: UNIFORM DESIGNER WITH WCAG CONTRAST VALIDATOR */}
      {tab === 'uniforms' && activeTeam && activeKit && contrastReport && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="inline-flex rounded border border-slate-700 overflow-hidden text-xs font-semibold">
                {(['home', 'away', 'alternate'] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => setKitKey(k)}
                    className={`px-3 py-1.5 capitalize cursor-pointer ${
                      kitKey === k ? 'bg-amber-500 text-slate-950' : 'bg-slate-950 text-slate-300'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                Contrast {contrastReport.contrastRatio}:1
              </span>
            </div>

            {/* Front & Back Jersey SVG Mockup */}
            <div className="grid grid-cols-2 gap-3 bg-slate-950 border border-slate-800 rounded-xl p-4">
              {(['FRONT', 'BACK'] as const).map((side) => (
                <div key={side} className="flex flex-col items-center">
                  <svg viewBox="0 0 180 220" className="w-full max-w-[160px]">
                    <path
                      d="M44 18 L66 18 C72 40 108 40 114 18 L136 18 L152 68 C134 74 134 102 146 112 L148 206 L32 206 L34 112 C46 102 46 74 28 68 Z"
                      fill={activeKit.baseColor}
                      stroke={activeKit.trimColor}
                      strokeWidth="5"
                    />
                    {activeKit.pattern === 'side_panels' && (
                      <>
                        <rect x="33" y="106" width="12" height="98" fill={activeKit.trimColor} opacity="0.85" />
                        <rect x="135" y="106" width="12" height="98" fill={activeKit.trimColor} opacity="0.85" />
                      </>
                    )}
                    {activeKit.pattern === 'chest_band' && (
                      <rect x="36" y="72" width="108" height="30" fill={activeKit.trimColor} opacity="0.35" />
                    )}
                    {activeKit.pattern === 'pinstripes' &&
                      [52, 72, 90, 108, 128].map((x) => (
                        <line key={x} x1={x} y1="34" x2={x} y2="202" stroke={activeKit.trimColor} strokeWidth="2" opacity="0.35" />
                      ))}
                    {activeKit.pattern === 'sash' && (
                      <polygon points="40,42 64,42 144,196 120,196" fill={activeKit.trimColor} opacity="0.35" />
                    )}
                    <text
                      x="90"
                      y={side === 'FRONT' ? 92 : 76}
                      textAnchor="middle"
                      fontWeight="800"
                      fontSize={side === 'FRONT' ? 14 : 12}
                      fill={activeKit.wordmarkColor}
                      letterSpacing="1.5"
                    >
                      {side === 'FRONT' ? activeKit.wordmark.slice(0, 10) : 'LEGACY'}
                    </text>
                    <text
                      x="90"
                      y={side === 'FRONT' ? 156 : 154}
                      textAnchor="middle"
                      fontWeight="900"
                      fontSize={side === 'FRONT' ? 50 : 60}
                      fill={activeKit.numberColor}
                    >
                      {activeKit.sampleNumber}
                    </text>
                  </svg>
                  <span className="text-[11px] text-slate-500 mt-1">{side}</span>
                </div>
              ))}
            </div>

            {/* WCAG Contrast Result */}
            <div
              className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                contrastReport.wcagPass
                  ? 'bg-emerald-950/30 border-emerald-700/50 text-emerald-300'
                  : 'bg-amber-950/30 border-amber-600/50 text-amber-300'
              }`}
            >
              {contrastReport.wcagPass ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-semibold">
                  {contrastReport.wcagPass
                    ? `Broadcast Legibility Passed (${contrastReport.contrastRatio}:1 WCAG AA)`
                    : 'Legibility Warning'}
                </div>
                {contrastReport.warning && <div className="mt-0.5 text-amber-200/90">{contrastReport.warning}</div>}
              </div>
            </div>
          </div>

          <div className="xl:col-span-7 bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-4 text-xs">
            <h2 className="text-sm font-semibold text-slate-100">{activeKit.label} Uniform Controls</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 text-slate-400">
                <span>Jersey Wordmark</span>
                <input
                  value={activeKit.wordmark}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({
                      ...t,
                      uniforms: { ...t.uniforms, [kitKey]: { ...activeKit, wordmark: e.target.value.toUpperCase() } },
                    }))
                  }
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
                />
              </label>
              <label className="space-y-1 text-slate-400">
                <span>Jersey Pattern</span>
                <select
                  value={activeKit.pattern}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({
                      ...t,
                      uniforms: {
                        ...t.uniforms,
                        [kitKey]: { ...activeKit, pattern: e.target.value as UniformPattern },
                      },
                    }))
                  }
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  <option value="classic">Classic Clean</option>
                  <option value="side_panels">Side Panels</option>
                  <option value="chest_band">Chest Band</option>
                  <option value="pinstripes">Pinstripes</option>
                  <option value="sash">Diagonal Sash</option>
                </select>
              </label>
              <label className="space-y-1 text-slate-400">
                <span>Preview Number</span>
                <input
                  value={activeKit.sampleNumber}
                  maxLength={2}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({
                      ...t,
                      uniforms: { ...t.uniforms, [kitKey]: { ...activeKit, sampleNumber: e.target.value } },
                    }))
                  }
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 font-mono"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  { k: 'baseColor', label: 'Base Fabric' },
                  { k: 'trimColor', label: 'Trim / Panels' },
                  { k: 'numberColor', label: 'Number Color' },
                  { k: 'wordmarkColor', label: 'Wordmark Color' },
                ] as const
              ).map((c) => (
                <label key={c.k} className="space-y-1 text-slate-400">
                  <span>{c.label}</span>
                  <input
                    type="color"
                    value={activeKit[c.k]}
                    onChange={(e) =>
                      updateActiveTeam((t) => ({
                        ...t,
                        uniforms: { ...t.uniforms, [kitKey]: { ...activeKit, [c.k]: e.target.value } },
                      }))
                    }
                    className="w-full h-10 rounded bg-slate-950 border border-slate-700 cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INTERACTIVE COURT & ARENA CREATOR */}
      {tab === 'court' && activeTeam && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-100">
                {activeTeam.court.arenaName} · Capacity {activeTeam.court.capacity.toLocaleString()}
              </span>
              <span className="text-slate-400">{activeTeam.court.lightingMood}</span>
            </div>

            {/* Live Full-Court Interactive SVG */}
            <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 p-3">
              <svg viewBox="0 0 600 340" className="w-full h-auto rounded">
                {/* Apron / Sideline Border */}
                <rect x="0" y="0" width="600" height="340" fill={activeTeam.court.borderColor} />
                {/* Hardwood Playing Surface */}
                <rect
                  x="36"
                  y="24"
                  width="528"
                  height="292"
                  fill={WOOD_COLORS[activeTeam.court.woodTone].floor}
                  stroke={activeTeam.court.lineColor}
                  strokeWidth="2.5"
                />
                {/* Subtle Plank Lines */}
                {[58, 92, 126, 160, 194, 228, 262, 296].map((y) => (
                  <line
                    key={y}
                    x1="36"
                    y1={y}
                    x2="564"
                    y2={y}
                    stroke={WOOD_COLORS[activeTeam.court.woodTone].grain}
                    strokeWidth="1"
                    opacity="0.45"
                  />
                ))}
                {/* 3PT Arcs */}
                <path
                  d="M36 52 H112 A118 118 0 0 1 112 288 H36 Z"
                  fill={activeTeam.court.threePointFillColor}
                  fillOpacity="0.42"
                  stroke={activeTeam.court.lineColor}
                  strokeWidth="2.5"
                />
                <path
                  d="M564 52 H488 A118 118 0 0 0 488 288 H564 Z"
                  fill={activeTeam.court.threePointFillColor}
                  fillOpacity="0.42"
                  stroke={activeTeam.court.lineColor}
                  strokeWidth="2.5"
                />
                {/* Painted Keys */}
                <rect
                  x="36"
                  y="112"
                  width="112"
                  height="116"
                  fill={activeTeam.court.paintColor}
                  stroke={activeTeam.court.lineColor}
                  strokeWidth="2.5"
                />
                <rect
                  x="452"
                  y="112"
                  width="112"
                  height="116"
                  fill={activeTeam.court.paintColor}
                  stroke={activeTeam.court.lineColor}
                  strokeWidth="2.5"
                />
                {/* Free-Throw Circles */}
                <circle cx="148" cy="170" r="38" fill="none" stroke={activeTeam.court.lineColor} strokeWidth="2" />
                <circle cx="452" cy="170" r="38" fill="none" stroke={activeTeam.court.lineColor} strokeWidth="2" />
                {/* Half-Court Line & Center Logo */}
                <line x1="300" y1="24" x2="300" y2="316" stroke={activeTeam.court.lineColor} strokeWidth="2.5" />
                <circle
                  cx="300"
                  cy="170"
                  r={38 * activeTeam.court.centerLogoScale}
                  fill={activeTeam.logo.primaryColor}
                  stroke={activeTeam.logo.secondaryColor}
                  strokeWidth="3"
                />
                <text
                  x="300"
                  y="177"
                  textAnchor="middle"
                  fontWeight="800"
                  fontSize="18"
                  fill={activeTeam.logo.secondaryColor}
                >
                  {activeTeam.logo.monogram}
                </text>
                {/* Baseline Wordmarks */}
                <text
                  x="19"
                  y="170"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  fill="#F8FAFC"
                  letterSpacing="2"
                  transform="rotate(-90 19 170)"
                >
                  {activeTeam.court.baselineText.slice(0, 22)}
                </text>
                <text
                  x="581"
                  y="170"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  fill="#F8FAFC"
                  letterSpacing="2"
                  transform="rotate(90 581 170)"
                >
                  {activeTeam.court.baselineText.slice(0, 22)}
                </text>
              </svg>
            </div>
          </div>

          <div className="xl:col-span-5 bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-slate-100">Arena &amp; Court Customization</h2>
            <label className="space-y-1 text-slate-400 block">
              <span>Arena Name</span>
              <input
                value={activeTeam.court.arenaName}
                onChange={(e) =>
                  updateActiveTeam((t) => ({ ...t, court: { ...t.court, arenaName: e.target.value } }))
                }
                className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-slate-400">
                <span>Wood Tone</span>
                <select
                  value={activeTeam.court.woodTone}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, court: { ...t.court, woodTone: e.target.value as WoodTone } }))
                  }
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  <option value="maple_light">Maple Light</option>
                  <option value="oak_classic">Classic Oak</option>
                  <option value="walnut_dark">Dark Walnut</option>
                  <option value="blonde_modern">Blonde Modern</option>
                  <option value="parquet">Boston Parquet</option>
                </select>
              </label>
              <label className="space-y-1 text-slate-400">
                <span>Seating Capacity</span>
                <input
                  type="number"
                  min={2500}
                  max={24000}
                  step={500}
                  value={activeTeam.court.capacity}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, court: { ...t.court, capacity: Number(e.target.value) || 18000 } }))
                  }
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 font-mono tabular-nums"
                />
              </label>
            </div>
            <label className="space-y-1 text-slate-400 block">
              <span>Baseline Wordmark</span>
              <input
                value={activeTeam.court.baselineText}
                onChange={(e) =>
                  updateActiveTeam((t) => ({ ...t, court: { ...t.court, baselineText: e.target.value.toUpperCase() } }))
                }
                className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 uppercase"
              />
            </label>
            <div className="grid grid-cols-3 gap-3">
              <label className="space-y-1 text-slate-400">
                <span>Paint Key</span>
                <input
                  type="color"
                  value={activeTeam.court.paintColor}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, court: { ...t.court, paintColor: e.target.value } }))
                  }
                  className="w-full h-9 rounded bg-slate-950 border border-slate-700 cursor-pointer"
                />
              </label>
              <label className="space-y-1 text-slate-400">
                <span>Apron Border</span>
                <input
                  type="color"
                  value={activeTeam.court.borderColor}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, court: { ...t.court, borderColor: e.target.value } }))
                  }
                  className="w-full h-9 rounded bg-slate-950 border border-slate-700 cursor-pointer"
                />
              </label>
              <label className="space-y-1 text-slate-400">
                <span>3PT Zone Tint</span>
                <input
                  type="color"
                  value={activeTeam.court.threePointFillColor}
                  onChange={(e) =>
                    updateActiveTeam((t) => ({ ...t, court: { ...t.court, threePointFillColor: e.target.value } }))
                  }
                  className="w-full h-9 rounded bg-slate-950 border border-slate-700 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ROSTER & PLAYER EDITOR */}
      {tab === 'roster' && activeTeam && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-4 bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-slate-100">Add Custom Player to {activeTeam.fullName}</h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={npFirst}
                onChange={(e) => setNpFirst(e.target.value)}
                placeholder="First Name"
                className="px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
              />
              <input
                value={npLast}
                onChange={(e) => setNpLast(e.target.value)}
                placeholder="Last Name"
                className="px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={npPos}
                onChange={(e) => setNpPos(e.target.value as Position)}
                className="px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
              >
                {(['PG', 'SG', 'SF', 'PF', 'C'] as Position[]).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <input
                type="number"
                min={60}
                max={99}
                value={npOvr}
                onChange={(e) => setNpOvr(Number(e.target.value) || 82)}
                className="px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 font-mono tabular-nums"
              />
            </div>
            <button
              onClick={handleAddCustomPlayer}
              className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold cursor-pointer"
            >
              Create &amp; Add to Roster
            </button>
          </div>

          <div className="xl:col-span-8 bg-slate-900/75 border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">{activeTeam.fullName} Roster ({teamRoster.length} Players)</h2>
              <span className="text-xs text-slate-400">Provenance: user_created</span>
            </div>
            <div className="divide-y divide-slate-800/70 max-h-[380px] overflow-y-auto">
              {teamRoster.map((p) => (
                <div key={p.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium text-slate-100">
                      {p.firstName} {p.lastName} <span className="text-slate-500">· {p.position} · Age {p.age}</span>
                    </div>
                    <div className="text-slate-400">{p.archetype}</div>
                  </div>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <button
                      onClick={() => handleBumpPlayerOvr(p.id, -2)}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    >
                      -2
                    </button>
                    <span className="text-sm font-bold text-amber-300 w-7 text-center">{p.overall}</span>
                    <button
                      onClick={() => handleBumpPlayerOvr(p.id, 2)}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    >
                      +2
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CUSTOM LEAGUE BUILDER & LIVE SEASON SIMULATOR */}
      {tab === 'leagues' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-4 text-xs">
            <h2 className="text-sm font-semibold text-slate-100">Create Custom Competition</h2>
            <label className="space-y-1 text-slate-400 block">
              <span>League Name</span>
              <input
                value={nlName}
                onChange={(e) => setNlName(e.target.value)}
                className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
              />
            </label>
            <label className="space-y-1 text-slate-400 block">
              <span>Format Template</span>
              <select
                value={nlTemplate}
                onChange={(e) => setNlTemplate(e.target.value as CustomLeagueTemplate)}
                className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
              >
                <option value="NBA_STYLE">NBA-Style Pro League</option>
                <option value="WNBA_STYLE">WNBA-Style Pro League (4×10m)</option>
                <option value="COLLEGE_CONFERENCE">College Conference + Tournament</option>
                <option value="EURO_PRO">European Pro League (FIBA)</option>
                <option value="PROMO_RELEGATION">Promotion / Relegation Tier</option>
                <option value="KNOCKOUT_CUP">International Knockout Cup</option>
              </select>
            </label>
            <button
              onClick={handleCreateCustomLeague}
              className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold cursor-pointer"
            >
              Build Custom League ({studio.teams.length} Teams)
            </button>

            <div className="pt-3 border-t border-slate-800 space-y-2">
              <div className="text-slate-400 font-semibold">Saved Custom Leagues</div>
              {studio.leagues.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setSelectedLeagueId(l.id)}
                  className={`w-full p-2.5 rounded border text-left transition cursor-pointer ${
                    activeLeague?.id === l.id
                      ? 'bg-amber-500/10 border-amber-500/50 text-amber-200'
                      : 'bg-slate-950/60 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="font-semibold text-slate-100">{l.name}</div>
                  <div className="text-[11px] text-slate-400">
                    {l.template} · {l.rulesetId} · {l.teamIds.length} Teams
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="xl:col-span-7 bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-4">
            {activeLeague && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-100">{activeLeague.name}</h2>
                    <p className="text-xs text-slate-400">
                      {activeLeague.template} · Ruleset {activeLeague.rulesetId} · {activeLeague.teamIds.length} Teams · Top {activeLeague.playoffTeams} Playoffs
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={activeLeague.rulesetId}
                      onChange={(e) => {
                        const rid = e.target.value as CompetitionRulesetId;
                        onUpdateStudio({
                          ...studio,
                          leagues: studio.leagues.map((l) => (l.id === activeLeague.id ? { ...l, rulesetId: rid } : l)),
                        });
                      }}
                      className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100 text-xs"
                    >
                      <option value="NBA_PRO">NBA_PRO</option>
                      <option value="WNBA_PRO">WNBA_PRO</option>
                      <option value="FIBA_PRO">FIBA_PRO</option>
                      <option value="NCAA_D1">NCAA_D1</option>
                      <option value="ERA_1970S_PRE3PT">ERA_1970S_PRE3PT</option>
                    </select>
                    <button
                      onClick={() => handleSimulateLeague(activeLeague)}
                      disabled={!leagueValidation.valid}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Simulate Full Season
                    </button>
                  </div>
                </div>

                {!leagueValidation.valid && (
                  <div className="p-3 rounded bg-rose-950/40 border border-rose-700/50 text-xs text-rose-300">
                    {leagueValidation.errors.join(' ')}
                  </div>
                )}

                {activeLeague.lastSeasonResult ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded bg-amber-500/10 border border-amber-500/30">
                        <div className="text-amber-400">League Champion</div>
                        <div className="text-sm font-bold text-slate-100 mt-0.5">
                          {activeLeague.lastSeasonResult.championTeamName}
                        </div>
                      </div>
                      <div className="p-3 rounded bg-slate-950/60 border border-slate-800">
                        <div className="text-slate-400">League MVP</div>
                        <div className="text-sm font-bold text-slate-100 mt-0.5">
                          {activeLeague.lastSeasonResult.mvpName}
                        </div>
                      </div>
                      <div className="p-3 rounded bg-slate-950/60 border border-slate-800">
                        <div className="text-slate-400">Promotion / Relegation</div>
                        <div className="text-xs text-emerald-400 mt-0.5 truncate">
                          {activeLeague.lastSeasonResult.promotedTeamNames[0]
                            ? `↑ ${activeLeague.lastSeasonResult.promotedTeamNames[0]}`
                            : 'Closed Franchise League'}
                        </div>
                      </div>
                    </div>

                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-slate-400 border-b border-slate-800">
                          <th className="py-2">Team</th>
                          <th className="py-2 text-right">W</th>
                          <th className="py-2 text-right">L</th>
                          <th className="py-2 text-right">PPG</th>
                          <th className="py-2 text-right">OPP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                        {activeLeague.lastSeasonResult.standings.map((s) => (
                          <tr key={s.teamId}>
                            <td className="py-2 font-sans font-medium text-slate-100">{s.teamName}</td>
                            <td className="py-2 text-right text-slate-100">{s.wins}</td>
                            <td className="py-2 text-right text-slate-400">{s.losses}</td>
                            <td className="py-2 text-right text-emerald-400">{s.ppg}</td>
                            <td className="py-2 text-right text-slate-400">{s.oppPpg}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Click &ldquo;Simulate Full Season&rdquo; to generate schedule matchups, standings, playoffs, MVP, and promotion/relegation results using your custom Creation Studio teams.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
