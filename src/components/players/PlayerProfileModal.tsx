import React, { useState } from 'react';
import { X } from 'lucide-react';
import { BADGE_DEFINITIONS } from '../../data/badges';
import { formatHeight } from '../../engine/ratings/overall';
import { getRatingContextForLeague, getRatingContextLabel } from '../../engine/rulesets/competitionRulesets';
import {
  computePer100Rates,
  computePer36Rates,
  computePlayerAverages,
  findPlayerComparisons,
} from '../../engine/statistics/statsEngine';
import { AttributeKey, CareerState, LeagueType, Player } from '../../types/basketball';
import { TeamLogo } from '../common/TeamLogo';
import { PlayerIdentityDNASection } from './PlayerIdentityDNASection';

interface PlayerProfileModalProps {
  player: Player;
  state: CareerState;
  onClose: () => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectTeam: (teamId: string, league: LeagueType) => void;
}

const ATTR_GROUPS: { title: string; keys: [AttributeKey, string][] }[] = [
  {
    title: 'Finishing',
    keys: [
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
    title: 'Shooting',
    keys: [
      ['midRangeShot', 'Mid-Range'],
      ['threePointShot', 'Three-Point'],
      ['freeThrow', 'Free Throw'],
      ['shotSelection', 'Shot Selection'],
      ['contestedShooting', 'Contested Shot'],
      ['offDribbleShooting', 'Off-Dribble'],
    ],
  },
  {
    title: 'Playmaking',
    keys: [
      ['ballHandle', 'Ball Handle'],
      ['speedWithBall', 'Speed w/ Ball'],
      ['passAccuracy', 'Pass Accuracy'],
      ['passVision', 'Pass Vision'],
      ['passingIQ', 'Passing IQ'],
      ['courtVision', 'Court Vision'],
      ['hands', 'Hands'],
      ['ballSecurity', 'Ball Security'],
    ],
  },
  {
    title: 'Defense & Rebounding',
    keys: [
      ['interiorDefense', 'Interior Def'],
      ['perimeterDefense', 'Perimeter Def'],
      ['steal', 'Steal'],
      ['block', 'Block'],
      ['defensiveAwareness', 'Def Awareness'],
      ['lateralQuickness', 'Lateral Quick'],
      ['offensiveRebound', 'Off Rebound'],
      ['defensiveRebound', 'Def Rebound'],
    ],
  },
  {
    title: 'Physical & Mental',
    keys: [
      ['speed', 'Speed'],
      ['acceleration', 'Acceleration'],
      ['strength', 'Strength'],
      ['vertical', 'Vertical'],
      ['stamina', 'Stamina'],
      ['basketballIQ', 'Basketball IQ'],
      ['clutch', 'Clutch'],
      ['consistency', 'Consistency'],
    ],
  },
];

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  player,
  state,
  onClose,
  onSelectPlayer,
  onSelectTeam,
}) => {
  const [rateMode, setRateMode] = useState<'PER_GAME' | 'PER_36' | 'PER_100'>('PER_GAME');
  const avg = computePlayerAverages(player.seasonStats);
  const per36 = computePer36Rates(player.seasonStats);
  const per100 = computePer100Rates(player.seasonStats);
  const comps = findPlayerComparisons(player, state.players, 4);

  const nbaTeam = player.league === 'NBA' ? state.nbaTeams[player.teamId] : undefined;
  const collegeTeam = player.league === 'NCAA' ? state.collegeTeams[player.teamId] : undefined;
  const hsTeam = player.league === 'HS' ? state.highSchoolTeams?.[player.teamId] : undefined;
  const intlTeam = player.league === 'INTL' ? state.intlClubs?.[player.teamId] : undefined;
  const team = nbaTeam ?? collegeTeam ?? hsTeam ?? intlTeam;
  const teammates = Object.values(state.players).filter(
    (p) => p.teamId === player.teamId && p.league === player.league,
  );
  const teamLogoUrl =
    nbaTeam?.logoUrl ??
    collegeTeam?.logoUrl ??
    hsTeam?.logoMeta.logoUrl ??
    intlTeam?.logoMeta.logoUrl ??
    undefined;

  const teamName = nbaTeam
    ? nbaTeam.fullName
    : collegeTeam
    ? collegeTeam.commonName
    : hsTeam
    ? hsTeam.officialName
    : intlTeam
    ? intlTeam.canonicalName
    : player.league === 'NBA'
    ? 'Free Agent'
    : 'Uncommitted';

  const ratingCtx = player.ratingContext ?? getRatingContextForLeague(player.league, Boolean(player.nba2kMeta));
  const ratingCtxLabel = getRatingContextLabel(ratingCtx);

  const provenanceLabel =
    player.isUser
      ? 'MyPlayer Career Profile'
      : player.dataProvenance === 'verified_real'
      ? 'Verified Real Athlete'
      : 'GENERATED_SIMULATION Player';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Player Profile: ${player.firstName} ${player.lastName}`}
    >
      <div className="bg-[#11151E] border border-white/10 rounded-lg w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#0D1017]">
          <div className="flex items-center gap-4">
            {team && (
              <TeamLogo
                logoUrl={teamLogoUrl}
                abbr={team.abbr}
                name={teamName}
                primaryColor={team.primaryColor}
                secondaryColor={team.secondaryColor}
                size={44}
              />
            )}
            <div>
              <div className="flex items-center gap-3">
                <h2 className="font-display text-2xl font-bold text-white leading-none">
                  #{player.jerseyNumber} {player.firstName} {player.lastName}
                </h2>
                <span className="font-mono tabular-nums text-lg font-bold text-amber-400">
                  {player.overall} OVR
                </span>
              </div>
              <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-x-2">
                <span>
                  {player.position}
                  {player.secondaryPosition ? `/${player.secondaryPosition}` : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span>{player.archetype}</span>
                <span aria-hidden="true">·</span>
                {team ? (
                  <button
                    type="button"
                    onClick={() => onSelectTeam(team.id, player.league)}
                    className="text-slate-200 hover:text-amber-400 underline-offset-2 hover:underline"
                  >
                    {teamName}
                  </button>
                ) : (
                  <span>{teamName}</span>
                )}
                <span aria-hidden="true">·</span>
                <span>{provenanceLabel}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close player profile"
            className="p-1.5 rounded hover:bg-white/10 text-slate-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-6">
          {/* Rating Provenance Banner */}
          {player.nba2kMeta ? (
            <div className="bg-[#0D1017] border border-white/10 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-semibold text-amber-400">
                  {player.firstName} {player.lastName} — {player.nba2kMeta.officialOvr} OVR — {player.nba2kMeta.edition}
                </span>
                <span className="text-slate-400 ml-2">
                  · Snapshot: {player.nba2kMeta.snapshotDate} ·{' '}
                  {player.nba2kMeta.isVerified
                    ? 'Verified Official Launch Rating'
                    : 'Calibrated 2K26 Estimate (Unverified Launch Slot)'}
                </span>
              </div>
              <span className="text-slate-400">Sub-attributes: Derived Simulation Estimates</span>
            </div>
          ) : (
            <div className="bg-[#0D1017] border border-white/10 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-semibold text-amber-400">{ratingCtxLabel}</span>
                <span className="text-slate-400 ml-2">
                  · Scale: {ratingCtx} · Status: {player.dataStatus ?? (player.dataProvenance === 'verified_real' ? 'VERIFIED' : 'GENERATED_SIMULATION')}
                </span>
              </div>
              {player.sourceUrl ? (
                <a
                  href={player.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-amber-400 hover:underline"
                >
                  Verified Source{player.lastVerifiedAt ? ` (${player.lastVerifiedAt})` : ''}
                </a>
              ) : (
                <span className="text-slate-400">
                  {player.dataProvenance === 'verified_real' ? 'Verified Roster Record' : 'Simulation Generated Depth'}
                </span>
              )}
            </div>
          )}

          {/* Bio & Contract Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 bg-[#0D1017] border border-white/10 rounded-md p-4 text-xs">
            <div>
              <div className="text-slate-400">Height / Weight</div>
              <div className="font-mono tabular-nums text-white font-semibold mt-0.5">
                {player.heightDisplayOverride ?? formatHeight(player.heightInches)} · {player.weightLbs} lbs
              </div>
            </div>
            <div>
              <div className="text-slate-400">Wingspan</div>
              <div className="font-mono tabular-nums text-white font-semibold mt-0.5">
                {formatHeight(player.wingspanInches)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Age / Class</div>
              <div className="font-mono tabular-nums text-white font-semibold mt-0.5">
                {player.age} yrs{' '}
                {player.classYear
                  ? `· ${player.classYear}`
                  : player.league === 'INTL'
                  ? '· Intl Pro'
                  : `· ${player.nbaExperience}Y NBA`}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Potential</div>
              <div className="font-mono tabular-nums text-amber-400 font-semibold mt-0.5">
                {player.potential} POT
              </div>
            </div>
            <div>
              <div className="text-slate-400">Origin / School</div>
              <div className="text-white font-medium mt-0.5 truncate">
                {player.college ?? player.nationality}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Contract</div>
              <div className="font-mono tabular-nums text-white font-semibold mt-0.5">
                {player.contract
                  ? `$${player.contract.annualSalaryM.toFixed(2)}M / ${player.contract.yearsRemaining}Y`
                  : player.league === 'HS'
                  ? 'Varsity Eligibility'
                  : player.league === 'INTL'
                  ? 'Club Pro Contract'
                  : 'NCAA Scholarship'}
              </div>
            </div>
          </div>

          {/* Season Stats Strip */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h3 className="text-sm font-semibold text-slate-200">
                {state.seasonLabel} Season Statistics ({player.seasonStats.gamesPlayed} GP)
              </h3>
              <div className="flex items-center gap-1">
                {(
                  [
                    ['PER_GAME', 'Per Game'],
                    ['PER_36', 'Per 36'],
                    ['PER_100', 'Per 100'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRateMode(id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap shrink-0 ${
                      rateMode === id
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'bg-[#0D1017] border border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 bg-[#0D1017] border border-white/10 rounded-md p-3 font-mono tabular-nums text-center">
              {(rateMode === 'PER_GAME'
                ? [
                    ['MPG', avg.mpg],
                    ['PPG', avg.ppg],
                    ['RPG', avg.rpg],
                    ['APG', avg.apg],
                    ['SPG', avg.spg],
                    ['BPG', avg.bpg],
                    ['FG%', `${avg.fgPct}%`],
                    ['3P%', `${avg.tpPct}%`],
                    ['FT%', `${avg.ftPct}%`],
                    ['TS%', `${avg.tsPct}%`],
                  ]
                : rateMode === 'PER_36'
                ? [
                    ['MPG', avg.mpg],
                    ['PTS/36', per36.pts36],
                    ['REB/36', per36.reb36],
                    ['AST/36', per36.ast36],
                    ['STL/36', per36.stl36],
                    ['BLK/36', per36.blk36],
                    ['TOV/36', per36.tov36],
                    ['3PA/36', per36.tpa36],
                    ['FTA/36', per36.fta36],
                    ['TS%', `${avg.tsPct}%`],
                  ]
                : [
                    ['MPG', avg.mpg],
                    ['PTS/100', per100.pts100],
                    ['REB/100', per100.reb100],
                    ['AST/100', per100.ast100],
                    ['STL/100', per100.stl100],
                    ['BLK/100', per100.blk100],
                    ['TOV/100', per100.tov100],
                    ['FG%', `${avg.fgPct}%`],
                    ['3P%', `${avg.tpPct}%`],
                    ['TS%', `${avg.tsPct}%`],
                  ]
              ).map(([label, val]) => (
                <div key={String(label)}>
                  <div className="text-[11px] text-slate-400 font-sans">{label}</div>
                  <div className="text-sm font-semibold text-white mt-0.5">{val}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Identity DNA, 14-Role Mastery & Career Arc */}
          <PlayerIdentityDNASection
            player={player}
            teamCoachingStyle={nbaTeam?.coachingStyle ?? collegeTeam?.coachingStyle ?? 'Balanced'}
            teammates={teammates}
            compact
          />

          {/* Badges */}
          <div>
            <h3 className="text-sm font-semibold text-slate-200 mb-2">
              Active Badges ({player.badges.length})
            </h3>
            {player.badges.length === 0 ? (
              <p className="text-xs text-slate-400">No badges unlocked yet.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {player.badges.slice(0, 12).map((b) => {
                  const def = BADGE_DEFINITIONS.find((d) => d.id === b.badgeId);
                  if (!def) return null;
                  const tierColor =
                    b.tier === 'Hall of Fame'
                      ? 'text-purple-300'
                      : b.tier === 'Gold'
                      ? 'text-amber-400'
                      : b.tier === 'Silver'
                      ? 'text-slate-200'
                      : 'text-orange-300';
                  return (
                    <div key={b.badgeId} className="bg-[#0D1017] border border-white/10 rounded px-3 py-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-white">{def.name}</span>
                        <span className={`font-semibold ${tierColor}`}>{b.tier}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{def.simEffect}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Attributes Breakdown */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-slate-200">Attribute Profile</h3>
              <span className="text-xs text-slate-400">
                {player.attributesProvenance === 'derived_estimate'
                  ? 'Derived Simulation Estimates'
                  : 'Simulated Career Ratings'}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
              {ATTR_GROUPS.map((grp) => (
                <div key={grp.title} className="bg-[#0D1017] border border-white/10 rounded-md p-3 space-y-1.5">
                  <div className="text-xs font-semibold text-amber-400 border-b border-white/10 pb-1">
                    {grp.title}
                  </div>
                  {grp.keys.map(([k, lbl]) => {
                    const val = player.attributes[k];
                    return (
                      <div key={k} className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">{lbl}</span>
                        <span
                          className={`font-mono tabular-nums font-semibold ${
                            val >= 90 ? 'text-amber-400' : val >= 80 ? 'text-emerald-400' : 'text-slate-200'
                          }`}
                        >
                          {val}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* NBA Player Comparisons */}
          {comps.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-200 mb-2">
                Active NBA Statistical &amp; Attribute Comparisons
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {comps.map(({ player: cp, similarity }) => (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => onSelectPlayer(cp.id)}
                    className="text-left bg-[#0D1017] border border-white/10 hover:border-amber-500/40 rounded-md p-3 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">
                        {cp.firstName} {cp.lastName}
                      </span>
                      <span className="font-mono tabular-nums text-amber-400">{similarity}% Match</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {cp.overall} OVR · {state.nbaTeams[cp.teamId]?.abbr} · {cp.archetype}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
