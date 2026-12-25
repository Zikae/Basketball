import React, { useMemo, useState } from 'react';
import { Award, Brain, Compass, Dumbbell, Flame, Infinity as InfinityIcon, Lock, RotateCcw, Sliders, TrendingUp, Users } from 'lucide-react';
import { applyArchetype, ARCHETYPES_BY_POSITION } from '../../data/archetypes';
import { BADGE_DEFINITIONS } from '../../data/badges';
import { DevelopmentCenterPanel } from '../../components/player/DevelopmentCenterPanel';
import { PersonalityAndTendenciesPanel } from '../../components/player/PersonalityAndTendenciesPanel';
import { PlayerIdentityDNASection } from '../../components/players/PlayerIdentityDNASection';
import { getPlayerBuildCeilings } from '../../engine/player/buildCapsEngine';
import { RoleConflictResolutionChoice } from '../../engine/player/personalityEngine';
import { TendencyKey } from '../../engine/player/tendenciesEngine';
import { formatHeight, getTopWeightedAttributesForPosition } from '../../engine/ratings/overall';
import { computePlayerAverages, findPlayerComparisons } from '../../engine/statistics/statsEngine';
import {
  AttributeKey,
  CareerState,
  CollegeRole,
  NBARole,
  PlayerAttributes,
  TrainingCategory,
  TrainingIntensityPlan,
} from '../../types/basketball';

interface MyPlayerPageProps {
  state: CareerState;
  onUpgradeAttribute: (key: AttributeKey, value: number) => void;
  onSetAllAttributes: (attrs: PlayerAttributes) => void;
  onToggleOverdrive: (enabled: boolean) => void;
  onSetManualRole: (role: string | null) => void;
  onRunTrainingDrill: (drillId: string) => { ok: boolean; reason?: string; summary?: string };
  onSetIntensityPlan: (plan: TrainingIntensityPlan) => void;
  onRunOffseasonCamp: (focusCategory: TrainingCategory) => string;
  onUpdateTendencyGoals: (goalIds: string[]) => void;
  onUpdateCheatTendency: (key: TendencyKey, value: number) => void;
  onResolveRoleConflict: (conflictId: string, choice: RoleConflictResolutionChoice) => string;
  onSelectBoxScore: (boxScoreId: string) => void;
  onSelectPlayer: (playerId: string) => void;
}

const ATTR_CATEGORIES: { id: string; label: string; attrs: [AttributeKey, string][] }[] = [
  {
    id: 'finishing',
    label: 'Finishing',
    attrs: [
      ['closeShot', 'Close Shot'],
      ['drivingLayup', 'Driving Layup'],
      ['drivingDunk', 'Driving Dunk'],
      ['standingDunk', 'Standing Dunk'],
      ['postControl', 'Post Control'],
      ['drawFoul', 'Draw Foul'],
      ['contactFinishing', 'Contact Finishing'],
    ],
  },
  {
    id: 'shooting',
    label: 'Shooting',
    attrs: [
      ['midRangeShot', 'Mid-Range Shot'],
      ['threePointShot', 'Three-Point Shot'],
      ['freeThrow', 'Free Throw'],
      ['shotSelection', 'Shot Selection'],
      ['contestedShooting', 'Contested Shooting'],
      ['offDribbleShooting', 'Off-Dribble Shooting'],
    ],
  },
  {
    id: 'playmaking',
    label: 'Playmaking',
    attrs: [
      ['ballHandle', 'Ball Handle'],
      ['speedWithBall', 'Speed With Ball'],
      ['passAccuracy', 'Pass Accuracy'],
      ['passVision', 'Pass Vision'],
      ['passingIQ', 'Passing IQ'],
      ['courtVision', 'Court Vision'],
      ['hands', 'Hands'],
      ['ballSecurity', 'Ball Security'],
    ],
  },
  {
    id: 'defense',
    label: 'Defense',
    attrs: [
      ['interiorDefense', 'Interior Defense'],
      ['perimeterDefense', 'Perimeter Defense'],
      ['steal', 'Steal'],
      ['block', 'Block'],
      ['defensiveAwareness', 'Defensive Awareness'],
      ['helpDefense', 'Help Defense'],
      ['defensiveConsistency', 'Defensive Consistency'],
      ['lateralQuickness', 'Lateral Quickness'],
    ],
  },
  {
    id: 'rebounding',
    label: 'Rebounding',
    attrs: [
      ['offensiveRebound', 'Offensive Rebound'],
      ['defensiveRebound', 'Defensive Rebound'],
      ['boxout', 'Boxout'],
      ['reboundingIQ', 'Rebounding IQ'],
    ],
  },
  {
    id: 'physical',
    label: 'Physical',
    attrs: [
      ['speed', 'Speed'],
      ['acceleration', 'Acceleration'],
      ['strength', 'Strength'],
      ['vertical', 'Vertical'],
      ['stamina', 'Stamina'],
      ['agility', 'Agility'],
      ['durability', 'Durability'],
    ],
  },
  {
    id: 'mental',
    label: 'Mental',
    attrs: [
      ['offensiveIQ', 'Offensive IQ'],
      ['defensiveIQ', 'Defensive IQ'],
      ['basketballIQ', 'Basketball IQ'],
      ['clutch', 'Clutch'],
      ['consistency', 'Consistency'],
      ['discipline', 'Discipline'],
      ['leadership', 'Leadership'],
      ['workEthic', 'Work Ethic'],
    ],
  },
];

const COLLEGE_ROLES: CollegeRole[] = [
  'Bench Player',
  'Deep Rotation',
  'Rotation Player',
  'Sixth Man',
  'Starter',
  'Star Player',
  'Team Leader',
];

const NBA_ROLES: NBARole[] = [
  'End of Bench',
  'Developmental Prospect',
  'Rotation Player',
  'Sixth Man',
  'Starter',
  'All-Star',
  'Franchise Cornerstone',
  'Superstar',
  'League Legend',
];

type SubTab = 'development' | 'personality' | 'upgrades' | 'dna' | 'badges' | 'stats' | 'gamelog' | 'comparisons';

export const MyPlayerPage: React.FC<MyPlayerPageProps> = ({
  state,
  onUpgradeAttribute,
  onSetAllAttributes,
  onToggleOverdrive,
  onSetManualRole,
  onRunTrainingDrill,
  onSetIntensityPlan,
  onRunOffseasonCamp,
  onUpdateTendencyGoals,
  onUpdateCheatTendency,
  onResolveRoleConflict,
  onSelectBoxScore,
  onSelectPlayer,
}) => {
  const user = state.players[state.myPlayer.playerId];
  const isCheatMode = (state.careerMode ?? state.myPlayer.careerMode ?? 'STANDARD') === 'CHEAT_SANDBOX';
  const [subTab, setSubTab] = useState<SubTab>(isCheatMode ? 'upgrades' : 'development');
  const [activeCat, setActiveCat] = useState<string>('finishing');
  const [logLeagueFilter, setLogLeagueFilter] = useState<'ALL' | 'NCAA' | 'NBA'>('ALL');
  const [badgeCatFilter, setBadgeCatFilter] = useState<string>('All');

  const maxCap = isCheatMode && (state.myPlayer.overdriveEnabled || state.settings.overdriveAttributes) ? 120 : 99;
  const buildCeilings = useMemo(
    () => (user ? getPlayerBuildCeilings(user, isCheatMode ? 'CHEAT_SANDBOX' : 'STANDARD') : null),
    [user, isCheatMode],
  );
  const seasonAvg = useMemo(() => (user ? computePlayerAverages(user.seasonStats) : null), [user]);
  const careerAvg = useMemo(() => (user ? computePlayerAverages(user.careerStats) : null), [user]);
  const topKeys = useMemo(
    () => (user ? getTopWeightedAttributesForPosition(user.position).map((x) => x.key) : []),
    [user],
  );
  const comparisons = useMemo(
    () => (user ? findPlayerComparisons(user, state.players, 6) : []),
    [user, state.players],
  );

  if (!user || !seasonAvg || !careerAvg || !buildCeilings) return null;

  const badgeTierMap = Object.fromEntries(user.badges.map((b) => [b.badgeId, b.tier]));
  const currentTeamObj =
    user.league === 'NBA' ? state.nbaTeams[user.teamId] : state.collegeTeams[user.teamId];
  const currentTeamName =
    user.league === 'NBA'
      ? state.nbaTeams[user.teamId]?.fullName ?? 'Free Agent'
      : state.collegeTeams[user.teamId]?.commonName ?? 'Uncommitted';
  const currentTeammates = Object.values(state.players).filter(
    (p) => p.teamId === user.teamId && p.league === user.league,
  );

  const currentRole = user.league === 'NBA' ? state.myPlayer.nbaRole : state.myPlayer.collegeRole;
  const currentCategory = ATTR_CATEGORIES.find((c) => c.id === activeCat) ?? ATTR_CATEGORIES[0];

  const handleMaxAll = () => {
    const nextAttrs = { ...user.attributes };
    (Object.keys(nextAttrs) as AttributeKey[]).forEach((k) => {
      nextAttrs[k] = maxCap;
    });
    onSetAllAttributes(nextAttrs);
  };

  const handleApplyStarterBaseline = () => {
    const firstArch = ARCHETYPES_BY_POSITION[user.position][0];
    onSetAllAttributes(applyArchetype(user.position, firstArch.id, 78));
  };

  const filteredLog = state.myPlayer.gameLog.filter(
    (g) => logLeagueFilter === 'ALL' || g.league === logLeagueFilter,
  );

  const tierStyle = (tier: string) => {
    if (tier === 'Hall of Fame') return 'text-purple-300 border-purple-400/40 bg-purple-500/15';
    if (tier === 'Gold') return 'text-amber-300 border-amber-400/40 bg-amber-500/15';
    if (tier === 'Silver') return 'text-slate-200 border-slate-400/40 bg-slate-500/15';
    if (tier === 'Bronze') return 'text-orange-300 border-orange-400/40 bg-orange-500/15';
    return 'text-slate-500 border-white/10 bg-[#0D1017]';
  };

  return (
    <div className="space-y-6">
      {/* Player Identity Header */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-lg bg-[#0D1017] border border-amber-500/40 flex flex-col items-center justify-center shrink-0">
              <span className="font-mono tabular-nums text-3xl font-extrabold text-amber-400 leading-none">
                {user.overall}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">OVR</span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="text-amber-400 font-semibold">{user.position}</span>
                {user.secondaryPosition && <span>/ {user.secondaryPosition}</span>}
                <span>·</span>
                <span>#{user.jerseyNumber}</span>
                <span>·</span>
                <span>{currentTeamName}</span>
                <span>·</span>
                <span>{currentRole}</span>
              </div>
              <h1 className="font-display text-3xl font-extrabold text-white tracking-tight mt-0.5">
                {user.firstName} {user.lastName}
                {user.nickname ? <span className="text-slate-400 font-normal text-xl ml-2">&ldquo;{user.nickname}&rdquo;</span> : null}
              </h1>
              <div className="text-xs text-slate-300 mt-1">
                {user.archetype} · {formatHeight(user.heightInches)} · {user.weightLbs} lbs · Wingspan{' '}
                {formatHeight(user.wingspanInches)} · Age {user.age} · {user.badges.length} Badges
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 text-center">
            <div className="bg-[#0D1017] border border-white/10 rounded-md px-3 py-2.5">
              <div className="text-[11px] text-slate-400">Season PPG</div>
              <div className="font-mono tabular-nums text-lg font-bold text-white mt-0.5">{seasonAvg.ppg}</div>
            </div>
            <div className="bg-[#0D1017] border border-white/10 rounded-md px-3 py-2.5">
              <div className="text-[11px] text-slate-400">Coach Trust</div>
              <div className="font-mono tabular-nums text-lg font-bold text-emerald-400 mt-0.5">
                {Math.round(state.myPlayer.coachTrust)}
              </div>
            </div>
            <div className="bg-[#0D1017] border border-white/10 rounded-md px-3 py-2.5">
              <div className="text-[11px] text-slate-400">Reputation</div>
              <div className="font-mono tabular-nums text-lg font-bold text-sky-400 mt-0.5">
                {Math.round(state.myPlayer.reputation)}
              </div>
            </div>
            <div className="bg-[#0D1017] border border-white/10 rounded-md px-3 py-2.5">
              <div className="text-[11px] text-slate-400">Career XP</div>
              <div className="font-mono tabular-nums text-lg font-bold text-amber-400 mt-0.5">
                {state.myPlayer.experienceXp.toLocaleString()}
              </div>
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-white/10">
          {(
            [
              ['development', 'Development Center', Dumbbell],
              ['personality', 'Personality & Tendencies', Brain],
              ['upgrades', isCheatMode ? '∞ Infinite Upgrades' : 'Attributes & Build Caps', Sliders],
              ['dna', 'Identity DNA & Arc', Compass],
              ['badges', `Badges (${user.badges.length}/38)`, Award],
              ['stats', 'Career Stats & Role', TrendingUp],
              ['gamelog', `Game Log (${state.myPlayer.gameLog.length})`, Flame],
              ['comparisons', 'NBA Comparisons', Users],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              data-testid={`myplayer-tab-${id}`}
              onClick={() => setSubTab(id)}
              className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
                subTab === id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0D1017] border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 0A: DEEP DEVELOPMENT CENTER */}
      {subTab === 'development' && (
        <DevelopmentCenterPanel
          state={state}
          onRunDrill={onRunTrainingDrill}
          onSetIntensityPlan={onSetIntensityPlan}
          onRunOffseasonCamp={onRunOffseasonCamp}
          onUpdateTendencyGoals={onUpdateTendencyGoals}
        />
      )}

      {/* TAB 0B: PERSONALITY & TENDENCIES 2.0 */}
      {subTab === 'personality' && (
        <PersonalityAndTendenciesPanel
          state={state}
          onUpdateCheatTendency={onUpdateCheatTendency}
          onResolveRoleConflict={onResolveRoleConflict}
        />
      )}

      {/* TAB 1: ATTRIBUTES & BUILD CAPS (LOCKED IN STANDARD MODE, UNRESTRICTED IN CHEAT/SANDBOX) */}
      {subTab === 'upgrades' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6" data-testid="myplayer-attributes-panel">
          <div className="space-y-4">
            {isCheatMode ? (
              <div className="bg-[#11151E] border border-amber-500/35 rounded-lg p-5">
                <div className="flex items-center gap-2 text-amber-400 font-semibold text-xs uppercase tracking-wider">
                  <InfinityIcon className="w-4 h-4" />
                  <span>SANDBOX / CHEATS ENABLED</span>
                </div>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  Cheat / Sandbox Mode was selected at creation. Upgrade any of your 48 attributes freely with optional Overdrive 120.
                </p>

                <div className="mt-4 pt-4 border-t border-white/10 space-y-2.5">
                  <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                    <span>Overdrive Cap (up to 120)</span>
                    <input
                      type="checkbox"
                      checked={maxCap === 120}
                      onChange={(e) => onToggleOverdrive(e.target.checked)}
                      className="accent-amber-500 w-4 h-4"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={handleMaxAll}
                    className="w-full py-2 px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors"
                  >
                    Max All Attributes ({maxCap})
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyStarterBaseline}
                    className="w-full py-2 px-3 rounded-md bg-[#0D1017] border border-white/10 hover:border-white/25 text-slate-300 font-medium text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset to Realistic Baseline
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-[#11151E] border border-emerald-500/35 rounded-lg p-5 space-y-3" data-testid="standard-mode-lock-card">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs uppercase tracking-wider">
                  <Lock className="w-4 h-4" />
                  <span>STANDARD MODE · EARNED GROWTH</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Free attribute sliders and Overdrive 120 are locked on Standard Mode careers. Ratings improve strictly through weekly training drills, games, recovery, and offseason camps up to your physical build ceiling.
                </p>
                <button
                  type="button"
                  onClick={() => setSubTab('development')}
                  className="w-full py-2 px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors"
                >
                  Open Development Center
                </button>
              </div>
            )}

            {/* Category Selector */}
            <div className="bg-[#11151E] border border-white/10 rounded-lg p-3 space-y-1">
              {ATTR_CATEGORIES.map((cat) => {
                const avg = Math.round(
                  cat.attrs.reduce((s, [k]) => s + user.attributes[k], 0) / cat.attrs.length,
                );
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCat(cat.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                      activeCat === cat.id
                        ? 'bg-amber-500/15 text-amber-300 font-semibold'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span className="font-mono tabular-nums text-xs">{avg}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-3 bg-[#11151E] border border-white/10 rounded-lg p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  {currentCategory.label} Attributes {!isCheatMode && '& Build Ceilings'}
                </h2>
                <p className="text-xs text-slate-400">
                  {isCheatMode
                    ? `Key ${user.position} overall weights highlighted in amber · Max Cap: ${maxCap}`
                    : `Amber bar = current rating · Slate marker = physical build ceiling (${formatHeight(user.heightInches)}, ${user.weightLbs} lbs, ${formatHeight(user.wingspanInches)} WS)`}
                </p>
              </div>
              {isCheatMode && (
                <button
                  type="button"
                  onClick={() => {
                    const nextAttrs = { ...user.attributes };
                    currentCategory.attrs.forEach(([k]) => {
                      nextAttrs[k] = maxCap;
                    });
                    onSetAllAttributes(nextAttrs);
                  }}
                  className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition-colors"
                >
                  Max {currentCategory.label} ({maxCap})
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
              {currentCategory.attrs.map(([key, label]) => {
                const val = user.attributes[key];
                const isWeighted = topKeys.includes(key);
                const capEntry = buildCeilings[key];
                return (
                  <div
                    key={key}
                    className="bg-[#0D1017] border border-white/10 rounded-md p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <label htmlFor={`attr-${key}`} className="text-xs font-medium text-slate-200">
                        {label}
                        {isWeighted && <span className="ml-1.5 text-[10px] text-amber-400">★ Key</span>}
                      </label>
                      {isCheatMode ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUpgradeAttribute(key, val - 1)}
                            className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 text-xs text-slate-300 font-mono"
                            aria-label={`Decrease ${label}`}
                          >
                            -
                          </button>
                          <span
                            className={`font-mono tabular-nums text-sm font-bold w-8 text-center ${
                              val >= 95
                                ? 'text-amber-400'
                                : val >= 85
                                ? 'text-emerald-400'
                                : 'text-white'
                            }`}
                          >
                            {val}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpgradeAttribute(key, val + 1)}
                            className="w-6 h-6 rounded bg-white/5 hover:bg-white/15 text-xs text-slate-300 font-mono"
                            aria-label={`Increase ${label}`}
                          >
                            +
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpgradeAttribute(key, val + 5)}
                            className="px-1.5 h-6 rounded bg-amber-500/15 hover:bg-amber-500/25 text-[11px] text-amber-300 font-mono"
                          >
                            +5
                          </button>
                        </div>
                      ) : (
                        <div className="font-mono tabular-nums text-xs">
                          <span className="text-white font-bold text-sm">{val}</span>
                          <span className="text-slate-500"> / {capEntry.buildCeiling} Cap</span>
                        </div>
                      )}
                    </div>
                    {isCheatMode ? (
                      <input
                        id={`attr-${key}`}
                        type="range"
                        min={25}
                        max={maxCap}
                        value={val}
                        onChange={(e) => onUpgradeAttribute(key, Number(e.target.value))}
                        className="w-full attr-slider"
                      />
                    ) : (
                      <div className="space-y-1">
                        <div className="h-2 bg-[#090B10] rounded overflow-hidden relative border border-white/10">
                          <div
                            className="h-full bg-slate-700/70 absolute inset-y-0 left-0"
                            style={{ width: `${capEntry.buildCeiling}%` }}
                          />
                          <div
                            className="h-full bg-amber-500 relative z-10"
                            style={{ width: `${Math.min(100, val)}%` }}
                          />
                        </div>
                        {capEntry.limitingFactors.length > 0 && (
                          <div className="text-[10px] text-slate-500 truncate">
                            {capEntry.limitingFactors[0]}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 1B: IDENTITY DNA, 14-ROLE MASTERY & CAREER ARC */}
      {subTab === 'dna' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6">
          <PlayerIdentityDNASection
            player={user}
            teamCoachingStyle={currentTeamObj?.coachingStyle ?? 'Balanced'}
            teammates={currentTeammates}
          />
        </div>
      )}

      {/* TAB 2: BADGES */}
      {subTab === 'badges' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Skill Badges ({user.badges.length} Active)
              </h2>
              <p className="text-xs text-slate-400">
                Badges unlock dynamically from your attributes and directly affect possession simulation outcomes.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['All', 'Finishing', 'Shooting', 'Playmaking', 'Defense', 'Rebounding'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setBadgeCatFilter(cat)}
                  className={`px-3 py-1.5 rounded text-xs font-medium ${
                    badgeCatFilter === cat
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-[#0D1017] text-slate-300 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {BADGE_DEFINITIONS.filter(
              (b) => badgeCatFilter === 'All' || b.category === badgeCatFilter,
            ).map((badge) => {
              const tier = badgeTierMap[badge.id] ?? 'None';
              const primaryVal = user.attributes[badge.primaryAttr];
              return (
                <div
                  key={badge.id}
                  className={`p-4 rounded-md border ${tierStyle(tier)}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-white">{badge.name}</div>
                      <div className="text-[11px] text-slate-400">{badge.category}</div>
                    </div>
                    <span className="text-xs font-mono font-bold uppercase">
                      {tier === 'None' ? 'Locked' : tier}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-2">{badge.description}</p>
                  <div className="text-[11px] font-mono text-slate-400 mt-2.5 pt-2 border-t border-white/10">
                    Current {primaryVal} · B:{badge.thresholds.Bronze} S:{badge.thresholds.Silver} G:
                    {badge.thresholds.Gold} HOF:{badge.thresholds['Hall of Fame']}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: CAREER STATS & ROLE */}
      {subTab === 'stats' && (
        <div className="space-y-6">
          {isCheatMode && state.settings.sandboxManualRole && (
            <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-white">Rotation Role Control (Sandbox)</div>
                <div className="text-xs text-slate-400">
                  Leave on Automatic to earn minutes organically via OVR & Coach Trust, or manually assign your depth chart role.
                </div>
              </div>
              <select
                value={state.myPlayer.manualRoleOverride ?? 'AUTO'}
                onChange={(e) => onSetManualRole(e.target.value === 'AUTO' ? null : e.target.value)}
                aria-label="Manual role override"
                className="px-3 py-2 rounded-md bg-[#0D1017] border border-white/10 text-sm text-white"
              >
                <option value="AUTO">Automatic ({currentRole})</option>
                {(user.league === 'NBA' ? NBA_ROLES : COLLEGE_ROLES).map((r) => (
                  <option key={r} value={r}>
                    Force: {r}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Current Season + Career Totals */}
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 overflow-x-auto">
            <h2 className="font-display text-2xl font-bold text-white mb-4">
              Season-by-Season Career Statistics
            </h2>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-slate-400 border-b border-white/10 text-right">
                  <th className="py-2 pr-3 text-left">Season</th>
                  <th className="py-2 px-2 text-left">League</th>
                  <th className="py-2 px-2 text-left">Team</th>
                  <th className="py-2 px-2">GP</th>
                  <th className="py-2 px-2">MPG</th>
                  <th className="py-2 px-2 text-white">PPG</th>
                  <th className="py-2 px-2">RPG</th>
                  <th className="py-2 px-2">APG</th>
                  <th className="py-2 px-2">SPG</th>
                  <th className="py-2 px-2">BPG</th>
                  <th className="py-2 px-2">FG%</th>
                  <th className="py-2 px-2">3P%</th>
                  <th className="py-2 px-2">TS%</th>
                  <th className="py-2 pl-2 text-left">Postseason</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums divide-y divide-white/5 text-slate-200">
                {state.myPlayer.careerSeasons.map((cs, i) => {
                  const avg = computePlayerAverages(cs.stats);
                  return (
                    <tr key={`${cs.seasonLabel}-${i}`} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 pr-3 text-left font-sans font-medium">{cs.seasonLabel}</td>
                      <td className="py-2.5 px-2 text-left text-amber-400">{cs.league}</td>
                      <td className="py-2.5 px-2 text-left font-sans">{cs.teamName}</td>
                      <td className="py-2.5 px-2 text-right">{cs.stats.gamesPlayed}</td>
                      <td className="py-2.5 px-2 text-right">{avg.mpg}</td>
                      <td className="py-2.5 px-2 text-right font-bold text-white">{avg.ppg}</td>
                      <td className="py-2.5 px-2 text-right">{avg.rpg}</td>
                      <td className="py-2.5 px-2 text-right">{avg.apg}</td>
                      <td className="py-2.5 px-2 text-right">{avg.spg}</td>
                      <td className="py-2.5 px-2 text-right">{avg.bpg}</td>
                      <td className="py-2.5 px-2 text-right">{avg.fgPct}%</td>
                      <td className="py-2.5 px-2 text-right">{avg.tpPct}%</td>
                      <td className="py-2.5 px-2 text-right">{avg.tsPct}%</td>
                      <td className="py-2.5 pl-2 text-left font-sans text-slate-300">{cs.postseasonResult}</td>
                    </tr>
                  );
                })}
                {user.seasonStats.gamesPlayed > 0 && (
                  <tr className="bg-amber-500/10">
                    <td className="py-2.5 pr-3 text-left font-sans font-semibold text-amber-300">
                      {state.seasonLabel} (Active)
                    </td>
                    <td className="py-2.5 px-2 text-left text-amber-400">{user.league}</td>
                    <td className="py-2.5 px-2 text-left font-sans">{currentTeamName}</td>
                    <td className="py-2.5 px-2 text-right">{user.seasonStats.gamesPlayed}</td>
                    <td className="py-2.5 px-2 text-right">{seasonAvg.mpg}</td>
                    <td className="py-2.5 px-2 text-right font-bold text-white">{seasonAvg.ppg}</td>
                    <td className="py-2.5 px-2 text-right">{seasonAvg.rpg}</td>
                    <td className="py-2.5 px-2 text-right">{seasonAvg.apg}</td>
                    <td className="py-2.5 px-2 text-right">{seasonAvg.spg}</td>
                    <td className="py-2.5 px-2 text-right">{seasonAvg.bpg}</td>
                    <td className="py-2.5 px-2 text-right">{seasonAvg.fgPct}%</td>
                    <td className="py-2.5 px-2 text-right">{seasonAvg.tpPct}%</td>
                    <td className="py-2.5 px-2 text-right">{seasonAvg.tsPct}%</td>
                    <td className="py-2.5 pl-2 text-left font-sans text-amber-200">In Progress</td>
                  </tr>
                )}
                <tr className="border-t border-white/20 bg-[#0D1017] font-semibold">
                  <td className="py-2.5 pr-3 text-left font-sans text-white" colSpan={3}>
                    Career Totals ({user.careerStats.gamesPlayed} GP · {user.careerStats.points} PTS · {user.careerStats.doubleDoubles} DD · {user.careerStats.tripleDoubles} TD)
                  </td>
                  <td className="py-2.5 px-2 text-right">{user.careerStats.gamesPlayed}</td>
                  <td className="py-2.5 px-2 text-right">{careerAvg.mpg}</td>
                  <td className="py-2.5 px-2 text-right text-amber-400">{careerAvg.ppg}</td>
                  <td className="py-2.5 px-2 text-right">{careerAvg.rpg}</td>
                  <td className="py-2.5 px-2 text-right">{careerAvg.apg}</td>
                  <td className="py-2.5 px-2 text-right">{careerAvg.spg}</td>
                  <td className="py-2.5 px-2 text-right">{careerAvg.bpg}</td>
                  <td className="py-2.5 px-2 text-right">{careerAvg.fgPct}%</td>
                  <td className="py-2.5 px-2 text-right">{careerAvg.tpPct}%</td>
                  <td className="py-2.5 px-2 text-right">{careerAvg.tsPct}%</td>
                  <td className="py-2.5 pl-2 text-left font-sans text-slate-400">PER {careerAvg.perEstimate}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: GAME LOG */}
      {subTab === 'gamelog' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Career Game Log</h2>
              <p className="text-xs text-slate-400">Click any game row to inspect the full verified box score.</p>
            </div>
            <div className="flex gap-1.5">
              {(['ALL', 'NCAA', 'NBA'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setLogLeagueFilter(f)}
                  className={`px-3 py-1.5 rounded text-xs font-medium ${
                    logLeagueFilter === f
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-[#0D1017] text-slate-300'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filteredLog.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              No games played in this filter yet. Simulate games from the Career Dashboard to populate your game log.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-right">
                    <th className="py-2 pr-2 text-left">Date</th>
                    <th className="py-2 px-2 text-left">Matchup</th>
                    <th className="py-2 px-2 text-left">Result</th>
                    <th className="py-2 px-2">MIN</th>
                    <th className="py-2 px-2 text-white">PTS</th>
                    <th className="py-2 px-2">REB</th>
                    <th className="py-2 px-2">AST</th>
                    <th className="py-2 px-2">STL</th>
                    <th className="py-2 px-2">BLK</th>
                    <th className="py-2 px-2">FG</th>
                    <th className="py-2 px-2">3PT</th>
                    <th className="py-2 pl-2">Grade</th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums divide-y divide-white/5 text-slate-200">
                  {filteredLog.slice(0, 60).map((g) => (
                    <tr
                      key={g.gameId}
                      onClick={() => state.boxScores[g.gameId] && onSelectBoxScore(g.gameId)}
                      className="hover:bg-white/[0.04] cursor-pointer"
                    >
                      <td className="py-2 pr-2 text-left text-slate-400">{g.date}</td>
                      <td className="py-2 px-2 text-left font-sans">
                        {g.isHome ? 'vs' : '@'} {g.opponentName}{' '}
                        <span className="text-slate-500 text-[11px]">· {g.competitionType}</span>
                      </td>
                      <td className="py-2 px-2 text-left">
                        <span className={g.result === 'W' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                          {g.result}
                        </span>{' '}
                        {g.teamScore}-{g.opponentScore}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-400">{g.stats.minutes}</td>
                      <td className="py-2 px-2 text-right font-bold text-white">{g.stats.points}</td>
                      <td className="py-2 px-2 text-right">{g.stats.rebounds}</td>
                      <td className="py-2 px-2 text-right">{g.stats.assists}</td>
                      <td className="py-2 px-2 text-right">{g.stats.steals}</td>
                      <td className="py-2 px-2 text-right">{g.stats.blocks}</td>
                      <td className="py-2 px-2 text-right">
                        {g.stats.fgm}-{g.stats.fga}
                      </td>
                      <td className="py-2 px-2 text-right">
                        {g.stats.tpm}-{g.stats.tpa}
                      </td>
                      <td className="py-2 pl-2 text-right font-bold text-amber-400">{g.grade}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: NBA COMPARISONS */}
      {subTab === 'comparisons' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              Active 2025–26 NBA Player Comparisons
            </h2>
            <p className="text-xs text-slate-400">
              Calculated from your position, height, and 12 core skill attributes against the 300-player 2025–26 NBA database.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {comparisons.map(({ player, similarity }) => {
              const team = state.nbaTeams[player.teamId];
              return (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => onSelectPlayer(player.id)}
                  className="text-left bg-[#0D1017] border border-white/10 hover:border-amber-500/40 rounded-md p-4 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-display text-lg font-bold text-white">
                        {player.firstName} {player.lastName}
                      </div>
                      <div className="text-xs text-slate-400">
                        {team?.abbr ?? 'NBA'} · {player.position} · {formatHeight(player.heightInches)} ·{' '}
                        {player.overall} OVR
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono tabular-nums text-lg font-bold text-amber-400">
                        {similarity}%
                      </div>
                      <div className="text-[10px] text-slate-400 uppercase">Match</div>
                    </div>
                  </div>
                  <div className="text-xs text-slate-300 mt-2">{player.archetype}</div>
                  {player.nba2kMeta && (
                    <div className="text-[11px] text-slate-500 mt-2">
                      {player.nba2kMeta.edition} ({player.nba2kMeta.isVerified ? 'Verified Launch OVR' : 'Calibrated Estimate'})
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
