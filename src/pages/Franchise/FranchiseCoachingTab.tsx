import React, { useState } from 'react';
import {
  Activity,
  ClipboardList,
  Dumbbell,
  Plus,
  Sliders,
  UserPlus,
  Users,
} from 'lucide-react';
import { Position } from '../../types/basketball';
import {
  CustomPlayDiagram,
  DefensiveIdentity,
  DevelopmentFocus,
  FranchiseState,
  OffensiveSystem,
  PracticeFocus,
} from '../../types/franchise';
import { playerFullName } from '../../engine/franchise/franchiseHelpers';
import {
  addCustomPlayAction,
  fireStaffMemberAction,
  hireStaffMemberAction,
  runTeamChemistrySessionAction,
  runTrainingCampAction,
  setPlayerDevelopmentPlanAction,
  updateTeamTacticsAction,
} from '../../engine/franchise/franchiseTacticsAndRoster';
import { getTeamRosterPlayers } from '../../engine/franchise/franchiseTransactionsEngine';

interface FranchiseCoachingTabProps {
  state: FranchiseState;
  onUpdateState: (next: FranchiseState) => void;
}

const OFF_SYSTEMS: OffensiveSystem[] = [
  'Pace-and-Space',
  'Motion Offense',
  'Five-Out',
  'Four-Out One-In',
  'Two-Big Interior',
  'Spread Pick-and-Roll',
  'Horns Actions',
  'Princeton Motion',
  'Post-Centric',
  'Transition-Heavy',
  'Isolation-Heavy',
  'Drive-and-Kick',
  'Balanced Attack',
];

const DEF_IDENTITIES: DefensiveIdentity[] = [
  'Man-to-Man',
  'Switch-Heavy',
  'Drop Coverage',
  'Show / Hedge',
  'Blitz Coverage',
  'Ice / Down',
  '2-3 Zone',
  '3-2 Zone',
  'Matchup Zone',
  'Full-Court Pressure',
  'Pack-the-Paint',
  'Hybrid System',
];

const DEV_FOCUSES: DevelopmentFocus[] = [
  'Balanced',
  'Shooting Mechanics',
  'Catch-and-Shoot',
  'Off-Dribble Shooting',
  'Finishing',
  'Strength & Conditioning',
  'Ball Handling',
  'Passing & Reads',
  'Perimeter Defense',
  'Rim Protection',
  'Rebounding',
  'Decision-Making',
  'Free Throws',
  'Conditioning & Durability',
];

const PRACTICE_FOCUSES: PracticeFocus[] = [
  'Team Tactics',
  'Shooting Drills',
  'Ball Movement',
  'Defensive Rotations',
  'Rebounding Drills',
  'Transition',
  'Strength & Conditioning',
  'Film Study',
  'Recovery',
  'Individual Development',
];

const ALIGNMENT_COORDS: Record<CustomPlayDiagram['alignment'], { pos: Position; x: number; y: number }[]> = {
  '5-Out': [
    { pos: 'PG', x: 150, y: 158 },
    { pos: 'SG', x: 42, y: 120 },
    { pos: 'SF', x: 258, y: 120 },
    { pos: 'PF', x: 28, y: 42 },
    { pos: 'C', x: 272, y: 42 },
  ],
  '4-Out 1-In': [
    { pos: 'PG', x: 150, y: 158 },
    { pos: 'SG', x: 46, y: 118 },
    { pos: 'SF', x: 254, y: 118 },
    { pos: 'PF', x: 32, y: 42 },
    { pos: 'C', x: 192, y: 58 },
  ],
  Horns: [
    { pos: 'PG', x: 150, y: 158 },
    { pos: 'SG', x: 30, y: 38 },
    { pos: 'SF', x: 270, y: 38 },
    { pos: 'PF', x: 108, y: 108 },
    { pos: 'C', x: 192, y: 108 },
  ],
  Box: [
    { pos: 'PG', x: 150, y: 155 },
    { pos: 'SG', x: 110, y: 102 },
    { pos: 'SF', x: 190, y: 102 },
    { pos: 'PF', x: 110, y: 55 },
    { pos: 'C', x: 190, y: 55 },
  ],
  Stack: [
    { pos: 'PG', x: 150, y: 158 },
    { pos: 'SG', x: 115, y: 92 },
    { pos: 'SF', x: 115, y: 65 },
    { pos: 'PF', x: 188, y: 92 },
    { pos: 'C', x: 188, y: 65 },
  ],
};

export const FranchiseCoachingTab: React.FC<FranchiseCoachingTabProps> = ({ state, onUpdateState }) => {
  const [subTab, setSubTab] = useState<'tactics' | 'playbook' | 'staff' | 'development'>('tactics');
  const [selectedPlayId, setSelectedPlayId] = useState<string>('');
  const [newPlayName, setNewPlayName] = useState('');
  const [newPlayAlign, setNewPlayAlign] = useState<CustomPlayDiagram['alignment']>('Horns');
  const [newPlayPrimary, setNewPlayPrimary] = useState<Position>('PG');
  const [newPlaySecondary, setNewPlaySecondary] = useState<Position>('SF');
  const [newPlayTag, setNewPlayTag] = useState<CustomPlayDiagram['situationalTag']>('Need a 3');
  const [campFocus, setCampFocus] = useState<PracticeFocus>(state.weeklyPracticeFocus);
  const [campIntensity, setCampIntensity] = useState<'Light' | 'Moderate' | 'Hard'>(state.weeklyPracticeIntensity);
  const [feedback, setFeedback] = useState<string | null>(null);

  const teamId = state.controlledTeamId;
  const tac = state.tactics[teamId];
  const roster = getTeamRosterPlayers(state, teamId).sort((a, b) => b.overall - a.overall);
  const myStaff = Object.values(state.staff).filter((s) => s.teamId === teamId);
  const marketStaff = Object.values(state.staff).filter((s) => s.teamId === null);

  if (!tac) return null;

  const activePlay = tac.playbooks.find((p) => p.id === selectedPlayId) ?? tac.playbooks[0];

  const handleAddPlay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlayName.trim()) return;
    onUpdateState(
      addCustomPlayAction(state, teamId, {
        name: newPlayName.trim(),
        category: newPlayAlign === 'Horns' ? 'Horns' : 'Pick-and-Roll',
        alignment: newPlayAlign,
        primaryOption: newPlayPrimary,
        secondaryOption: newPlaySecondary,
        actionSummary: `${newPlayAlign} set prioritizing ${newPlayPrimary} action with ${newPlaySecondary} secondary read (${newPlayTag}).`,
        situationalTag: newPlayTag,
      }),
    );
    setNewPlayName('');
    setFeedback(`Added custom play "${newPlayName.trim()}" to team playbook.`);
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#11151E] border border-slate-800/90 rounded-xl p-2.5">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'tactics', label: 'Systems & Tactical Sliders', icon: <Sliders className="w-3.5 h-3.5" /> },
            { id: 'playbook', label: 'Playbook & Situational Sets', icon: <ClipboardList className="w-3.5 h-3.5" /> },
            { id: 'staff', label: `Staff & Hiring Market (${myStaff.length})`, icon: <Users className="w-3.5 h-3.5" /> },
            { id: 'development', label: 'Training Camp & Player Dev', icon: <Dumbbell className="w-3.5 h-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                subTab === t.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
        {feedback && <span className="text-xs text-emerald-400 px-2">{feedback}</span>}
      </div>

      {/* 1. TACTICS & MATCHUPS */}
      {subTab === 'tactics' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#11151E] border border-slate-800/90 rounded-xl p-5 space-y-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Offensive & Defensive Identity</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Offensive System</label>
                <select
                  value={tac.offensiveSystem}
                  onChange={(e) => onUpdateState(updateTeamTacticsAction(state, teamId, { offensiveSystem: e.target.value as OffensiveSystem }))}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm text-white"
                >
                  {OFF_SYSTEMS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Defensive Identity</label>
                <select
                  value={tac.defensiveIdentity}
                  onChange={(e) => onUpdateState(updateTeamTacticsAction(state, teamId, { defensiveIdentity: e.target.value as DefensiveIdentity }))}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-sm text-white"
                >
                  {DEF_IDENTITIES.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
              {(
                [
                  ['pace', 'Game Pace / Tempo', 'Faster tempo boosts transition attempts & fatigue'],
                  ['threePointEmphasis', '3-Point Emphasis', 'Higher volume from arc; shifts spacing'],
                  ['rimPressure', 'Rim & Paint Pressure', 'Drives, cuts, and free-throw generation'],
                  ['midRangeFrequency', 'Mid-Range Pullups', 'Isolation & elbow jumpers vs analytics shot profile'],
                  ['ballMovement', 'Ball Movement / Extra Pass', 'Boosts assist rate; reduces contested hero-ball'],
                  ['offensiveReboundPriority', 'Crash Offensive Glass', 'More putbacks; trades off transition defense'],
                  ['defensivePressure', 'On-Ball Defensive Pressure', 'More steals & turnovers; higher foul risk'],
                  ['transitionDefense', 'Get Back in Transition', 'Limits opponent fast-break points'],
                ] as const
              ).map(([key, label, hint]) => (
                <div key={key} className="bg-[#0B0F17] border border-slate-800/80 rounded-lg p-3">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-200">{label}</span>
                    <span className="font-mono font-bold text-amber-400">{tac[key]}</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={95}
                    value={tac[key]}
                    onChange={(e) => onUpdateState(updateTeamTacticsAction(state, teamId, { [key]: Number(e.target.value) }))}
                    className="w-full accent-amber-500"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">{hint}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#11151E] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-400" /> Matchup & Usage Hierarchy
            </h2>
            <p className="text-xs text-slate-400">
              Assigning primary creators and stoppers directly changes possession usage and defensive matchups inside the simulation engine.
            </p>
            <div className="space-y-3">
              {(
                [
                  ['primaryCreatorId', 'Primary Offensive Creator / Closer'],
                  ['secondaryCreatorId', 'Secondary Playmaker / Hub'],
                  ['defensiveStopperId', 'Designated Point-of-Attack Stopper'],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <label className="text-xs text-slate-400 block mb-1">{label}</label>
                  <select
                    value={tac[field] ?? ''}
                    onChange={(e) => onUpdateState(updateTeamTacticsAction(state, teamId, { [field]: e.target.value || null }))}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-white"
                  >
                    <option value="">Auto (Coach Decision)</option>
                    {roster.map((p) => (
                      <option key={p.id} value={p.id}>
                        {playerFullName(p)} ({p.position} · {p.overall} OVR)
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">Situational Auto-Triggers</h3>
              <div className="space-y-2">
                {tac.situationalPresets.slice(0, 5).map((preset) => (
                  <div key={preset.situation} className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-white">{preset.situation}</p>
                      <p className="text-[11px] text-slate-400">
                        {preset.offensiveSystem} / {preset.defensiveIdentity}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-amber-400">Pace {preset.pace} · 3PT {preset.threePointEmphasis}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. PLAYBOOK DESIGNER */}
      {subTab === 'playbook' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-[#11151E] border border-slate-800/90 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Team Playbook ({tac.playbooks.length} Sets)</h2>
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {tac.playbooks.map((play) => {
                const active = activePlay?.id === play.id;
                return (
                  <button
                    key={play.id}
                    onClick={() => {
                      setSelectedPlayId(play.id);
                      onUpdateState(updateTeamTacticsAction(state, teamId, { activePlayId: play.id }));
                    }}
                    className={`w-full text-left p-3 rounded-lg border transition ${
                      active ? 'bg-amber-500/12 border-amber-500/70' : 'bg-[#0B0F17] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-white">{play.name}</span>
                      <span className="font-mono text-[10px] text-amber-400">{play.alignment} · {play.situationalTag}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{play.actionSummary}</p>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleAddPlay} className="pt-3 border-t border-slate-800 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" /> Design Custom Set Play
              </p>
              <input
                value={newPlayName}
                onChange={(e) => setNewPlayName(e.target.value)}
                placeholder="Play Name (e.g., Elbow Split Hammer)"
                className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-white"
              />
              <div className="grid grid-cols-3 gap-2">
                <select value={newPlayAlign} onChange={(e) => setNewPlayAlign(e.target.value as CustomPlayDiagram['alignment'])} className="px-2 py-1.5 rounded bg-[#0B0F17] border border-slate-700 text-xs text-white">
                  {(['5-Out', '4-Out 1-In', 'Horns', 'Box', 'Stack'] as const).map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
                <select value={newPlayPrimary} onChange={(e) => setNewPlayPrimary(e.target.value as Position)} className="px-2 py-1.5 rounded bg-[#0B0F17] border border-slate-700 text-xs text-white">
                  {(['PG', 'SG', 'SF', 'PF', 'C'] as Position[]).map((p) => <option key={p} value={p}>1st: {p}</option>)}
                </select>
                <select value={newPlayTag} onChange={(e) => setNewPlayTag(e.target.value as CustomPlayDiagram['situationalTag'])} className="px-2 py-1.5 rounded bg-[#0B0F17] border border-slate-700 text-xs text-white">
                  {(['General', 'Need a 3', 'Need a 2', 'Last Shot', 'Against Zone'] as const).map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <button type="submit" className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs">
                Save Play to Playbook
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-[#11151E] border border-slate-800/90 rounded-xl p-5 flex flex-col items-center justify-center">
            {activePlay && (
              <>
                <div className="w-full flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-base font-bold text-white">{activePlay.name}</h3>
                    <p className="text-xs text-slate-400">
                      Alignment: {activePlay.alignment} · Primary: {activePlay.primaryOption} · Secondary: {activePlay.secondaryOption}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-amber-400 uppercase">{activePlay.situationalTag}</span>
                </div>

                {/* Crisp SVG Half-Court Play Diagram */}
                <svg viewBox="0 0 300 190" className="w-full max-w-lg rounded-lg bg-[#0A0F18] border border-slate-800">
                  {/* Baseline & Sidelines */}
                  <rect x="10" y="10" width="280" height="170" fill="none" stroke="#334155" strokeWidth="1.5" />
                  {/* Paint / Key */}
                  <rect x="108" y="10" width="84" height="86" fill="#1E293B33" stroke="#475569" strokeWidth="1.5" />
                  {/* Free Throw Circle */}
                  <circle cx="150" cy="96" r="24" fill="none" stroke="#475569" strokeWidth="1.2" strokeDasharray="3 3" />
                  {/* 3-Point Arc */}
                  <path d="M 32 10 L 32 58 A 118 118 0 0 0 268 58 L 268 10" fill="none" stroke="#64748B" strokeWidth="1.5" />
                  {/* Hoop */}
                  <circle cx="150" cy="24" r="5" fill="none" stroke="#F59E0B" strokeWidth="2" />
                  {/* Action Arrow from Primary to Rim/Arc */}
                  {(() => {
                    const coords = ALIGNMENT_COORDS[activePlay.alignment];
                    const p1 = coords.find((c) => c.pos === activePlay.primaryOption) ?? coords[0];
                    const p2 = coords.find((c) => c.pos === activePlay.secondaryOption) ?? coords[1];
                    return (
                      <>
                        <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#F59E0B" strokeWidth="2" strokeDasharray="5 3" />
                        <line x1={p2.x} y1={p2.y} x2={150} y2={38} stroke="#38BDF8" strokeWidth="2" />
                        {coords.map((c) => {
                          const isPrimary = c.pos === activePlay.primaryOption;
                          const isSecondary = c.pos === activePlay.secondaryOption;
                          return (
                            <g key={c.pos}>
                              <circle
                                cx={c.x}
                                cy={c.y}
                                r={isPrimary ? 13 : 11}
                                fill={isPrimary ? '#F59E0B' : isSecondary ? '#0284C7' : '#1E293B'}
                                stroke="#fff"
                                strokeWidth="1.5"
                              />
                              <text
                                x={c.x}
                                y={c.y + 4}
                                textAnchor="middle"
                                fontSize="9"
                                fontWeight="700"
                                fill={isPrimary ? '#090B10' : '#F8FAFC'}
                              >
                                {c.pos}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    );
                  })()}
                </svg>
                <p className="text-xs text-slate-300 mt-3 text-center max-w-md">{activePlay.actionSummary}</p>
              </>
            )}
          </div>
        </div>
      )}

      {/* 3. COACHING & FRONT OFFICE STAFF */}
      {subTab === 'staff' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-3">Current Organization Staff ({myStaff.length})</h2>
            <div className="space-y-2.5">
              {myStaff.map((s) => (
                <div key={s.id} className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-white">
                      {s.name} <span className="text-amber-400 font-mono font-normal">· {s.role}</span>
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                      OFF {s.ratings.offense} · DEF {s.ratings.defense} · DEV {s.ratings.development} · SCT {s.ratings.scouting} · ${s.salaryM.toFixed(1)}M/yr
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      onUpdateState(fireStaffMemberAction(state, s.id));
                      setFeedback(`Released ${s.name} (${s.role}).`);
                    }}
                    className="px-2.5 py-1.5 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-semibold"
                  >
                    Release
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-emerald-400" /> Staff Hiring Market ({marketStaff.length})
              </h2>
              <span className="text-[10px] font-mono text-slate-400">GENERATED CANDIDATES</span>
            </div>
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {marketStaff.map((c) => (
                <div key={c.id} className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-white">
                      {c.name} <span className="text-sky-400 font-mono font-normal">· {c.role}</span>
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                      OFF {c.ratings.offense} · DEF {c.ratings.defense} · DEV {c.ratings.development} · SCT {c.ratings.scouting} · ${c.salaryM.toFixed(1)}M/yr
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      onUpdateState(hireStaffMemberAction(state, c.id));
                      setFeedback(`Hired ${c.name} as ${c.role}.`);
                    }}
                    className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold"
                  >
                    Hire
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. TRAINING CAMP & INDIVIDUAL DEVELOPMENT PLANS */}
      {subTab === 'development' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-[#11151E] border border-slate-800/90 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">Training Camp & Team Sessions</h2>
            <div className="space-y-3 bg-[#0B0F17] p-4 rounded-lg border border-slate-800">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Weekly / Camp Practice Focus</label>
                <select
                  value={campFocus}
                  onChange={(e) => setCampFocus(e.target.value as PracticeFocus)}
                  className="w-full px-3 py-2 rounded-lg bg-[#11151E] border border-slate-700 text-xs text-white"
                >
                  {PRACTICE_FOCUSES.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Intensity</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Light', 'Moderate', 'Hard'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      onClick={() => setCampIntensity(lvl)}
                      className={`py-1.5 rounded text-xs font-semibold ${
                        campIntensity === lvl ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={() => {
                  onUpdateState(runTrainingCampAction(state, campFocus, campIntensity));
                  setFeedback(`Completed ${campIntensity} ${campFocus} session across the roster.`);
                }}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                {state.trainingCampDone ? 'Run Team Practice Session' : 'Complete Training Camp & Open Season'}
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Locker Room & Recovery Actions</p>
              <div className="grid grid-cols-2 gap-2">
                {(['Film Session', 'Leadership Meeting', 'Team Building', 'Recovery Day'] as const).map((sess) => (
                  <button
                    key={sess}
                    onClick={() => {
                      onUpdateState(runTeamChemistrySessionAction(state, sess));
                      setFeedback(`Completed ${sess} — culture & fatigue updated.`);
                    }}
                    className="px-3 py-2 rounded-lg bg-[#0B0F17] hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 text-left"
                  >
                    {sess}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#11151E] border border-slate-800/90 rounded-xl p-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 mb-3">Individual Player Development Plans</h2>
            <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
              {roster.map((p) => {
                const plan = state.developmentPlans[p.id];
                return (
                  <div key={p.id} className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-[150px]">
                      <p className="text-xs font-semibold text-white">{playerFullName(p)}</p>
                      <p className="text-[10px] font-mono text-slate-400">
                        {p.position} · Age {p.age} · OVR {p.overall} / POT {p.potential}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={plan?.focus ?? 'Balanced'}
                        onChange={(e) =>
                          onUpdateState(
                            setPlayerDevelopmentPlanAction(
                              state,
                              p.id,
                              e.target.value as DevelopmentFocus,
                              plan?.intensity ?? 'Moderate',
                            ),
                          )
                        }
                        className="px-2 py-1 rounded bg-[#11151E] border border-slate-700 text-xs text-white"
                      >
                        {DEV_FOCUSES.map((f) => <option key={f} value={f}>{f}</option>)}
                      </select>
                      <select
                        value={plan?.intensity ?? 'Moderate'}
                        onChange={(e) =>
                          onUpdateState(
                            setPlayerDevelopmentPlanAction(
                              state,
                              p.id,
                              plan?.focus ?? 'Balanced',
                              e.target.value as 'Light' | 'Moderate' | 'High',
                            ),
                          )
                        }
                        className="px-2 py-1 rounded bg-[#11151E] border border-slate-700 text-xs text-amber-300"
                      >
                        <option value="Light">Light</option>
                        <option value="Moderate">Moderate</option>
                        <option value="High">High</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
