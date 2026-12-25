import React from 'react';
import { X } from 'lucide-react';
import { formatHeight } from '../../engine/ratings/overall';
import { computePlayerAverages } from '../../engine/statistics/statsEngine';
import { CareerState, LeagueType } from '../../types/basketball';
import { TeamLogo } from '../common/TeamLogo';
import {
  formatScheduleReasonLabel,
  ScheduleGeographyMap,
} from '../highSchool/ScheduleGeographyMap';

interface TeamProfileModalProps {
  teamId: string;
  league: LeagueType;
  state: CareerState;
  onClose: () => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectBoxScore: (boxScoreId: string) => void;
}

export const TeamProfileModal: React.FC<TeamProfileModalProps> = ({
  teamId,
  league,
  state,
  onClose,
  onSelectPlayer,
  onSelectBoxScore,
}) => {
  const nbaTeam = league === 'NBA' ? state.nbaTeams[teamId] : undefined;
  const collegeTeam = league === 'NCAA' ? state.collegeTeams[teamId] : undefined;
  const hsTeam = league === 'HS' ? state.highSchoolTeams?.[teamId] : undefined;
  const intlTeam = league === 'INTL' ? state.intlClubs?.[teamId] : undefined;
  const team = nbaTeam ?? collegeTeam ?? hsTeam ?? intlTeam;
  if (!team) return null;

  const roster = Object.values(state.players)
    .filter((p) => p.teamId === teamId)
    .sort((a, b) => b.overall - a.overall);

  const schedule = (
    league === 'NBA'
      ? state.nbaSchedule
      : league === 'NCAA'
      ? state.collegeSchedule
      : league === 'HS'
      ? state.highSchoolSchedule ?? []
      : state.intlSchedule ?? []
  ).filter((g) => g.homeTeamId === teamId || g.awayTeamId === teamId);
  const recentPlayed = schedule.filter((g) => g.played).slice(-8).reverse();

  const teamName = nbaTeam
    ? nbaTeam.fullName
    : collegeTeam
    ? `${collegeTeam.commonName} ${collegeTeam.mascot}`
    : hsTeam
    ? hsTeam.officialName
    : intlTeam!.canonicalName;

  const confLabel = nbaTeam
    ? `${nbaTeam.conference} Conference · ${nbaTeam.division} Division`
    : collegeTeam
    ? `${state.collegeConferences.find((c) => c.id === collegeTeam.conferenceId)?.name ?? ''} · ${collegeTeam.city}, ${collegeTeam.state}`
    : hsTeam
    ? `${hsTeam.associationAbbr} ${hsTeam.classification} · ${hsTeam.city}, ${hsTeam.stateCode} · ${hsTeam.conferenceOrCircuit}`
    : `${intlTeam!.city}, ${intlTeam!.countryName} · ${intlTeam!.region}`;

  const arenaLabel = hsTeam
    ? hsTeam.arenaOrGym
    : nbaTeam
    ? nbaTeam.arena
    : collegeTeam
    ? collegeTeam.arena
    : intlTeam!.arena;
  const logoUrl =
    nbaTeam?.logoUrl ??
    collegeTeam?.logoUrl ??
    hsTeam?.logoMeta.logoUrl ??
    intlTeam?.logoMeta.logoUrl ??
    undefined;

  const titlesCount = nbaTeam
    ? nbaTeam.championships
    : collegeTeam
    ? collegeTeam.nationalChampionships
    : hsTeam
    ? hsTeam.stateTitles
    : intlTeam!.domesticTitles + intlTeam!.continentalTitles;

  const resolveOppName = (oppId: string) => {
    if (league === 'NBA') return state.nbaTeams[oppId]?.abbr ?? oppId;
    if (league === 'NCAA') return state.collegeTeams[oppId]?.commonName ?? oppId;
    if (league === 'HS') return state.highSchoolTeams?.[oppId]?.commonName ?? oppId;
    return state.intlClubs?.[oppId]?.shortName ?? oppId;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Team Profile: ${teamName}`}
    >
      <div className="bg-[#11151E] border border-white/10 rounded-lg w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#0D1017]">
          <div className="flex items-center gap-4">
            <TeamLogo
              logoUrl={logoUrl}
              abbr={team.abbr}
              name={teamName}
              primaryColor={team.primaryColor}
              secondaryColor={team.secondaryColor}
              size={52}
            />
            <div>
              <h2 className="font-display text-2xl font-bold text-white leading-tight">{teamName}</h2>
              <div className="text-xs text-slate-400 mt-0.5">
                {confLabel} · {arenaLabel} · Coach: {team.headCoach} ({team.coachingStyle})
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close team profile"
            className="p-1.5 rounded hover:bg-white/10 text-slate-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-6">
          {/* Team Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 bg-[#0D1017] border border-white/10 rounded-md p-4 font-mono tabular-nums">
            <div>
              <div className="text-[11px] font-sans text-slate-400">
                {intlTeam ? 'Dom / Cont' : 'Record'}
              </div>
              <div className="text-base font-bold text-white">
                {team.record.wins}-{team.record.losses}
                {intlTeam && intlTeam.continentalLeagueIds.length > 0 && (
                  <span className="text-xs text-sky-400 ml-1">
                    ({intlTeam.continentalRecord.wins}-{intlTeam.continentalRecord.losses})
                  </span>
                )}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-400">Team OVR</div>
              <div className="text-base font-bold text-amber-400">{team.teamOverall}</div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-400">OFF / DEF</div>
              <div className="text-base font-bold text-white">
                {team.offStrength} / {team.defStrength}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-400">Net Rating</div>
              <div
                className={`text-base font-bold ${
                  team.record.netRating >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {team.record.netRating >= 0 ? `+${team.record.netRating}` : team.record.netRating}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-400">Pace</div>
              <div className="text-base font-bold text-white">{team.pace}</div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-400">Titles</div>
              <div className="text-base font-bold text-amber-400">{titlesCount}</div>
            </div>
          </div>

          {/* High School External Rankings & Schedule Geography Map */}
          {hsTeam && (
            <div className="space-y-3">
              <div className="bg-[#0D1017] border border-white/10 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-slate-300">
                  <span className="text-slate-400">Program Type:</span>{' '}
                  <span className="text-white font-semibold">
                    {hsTeam.programType ?? 'Traditional State-Association'}
                  </span>
                  <span className="mx-1.5 text-slate-600">·</span>
                  <span className="text-slate-400">Mark:</span>{' '}
                  <span className="text-slate-200">
                    {hsTeam.logoMeta.status === 'VERIFIED_OFFICIAL_CDN'
                      ? 'Official Verified Logo'
                      : 'Verified School-Color Monogram'}
                  </span>
                  {hsTeam.verifiedSeasonRecord && (
                    <>
                      <span className="mx-1.5 text-slate-600">·</span>
                      <span className="text-slate-400">2025–26 Verified Record:</span>{' '}
                      <span className="text-emerald-400 font-mono font-semibold">
                        {hsTeam.verifiedSeasonRecord.wins}-{hsTeam.verifiedSeasonRecord.losses}
                      </span>
                    </>
                  )}
                </div>
                {(hsTeam.externalRankings?.length ?? 0) > 0 && (
                  <div className="text-amber-300 font-medium">
                    {hsTeam.externalRankings!
                      .map((r) => `#${r.rank} ${r.provider} (${r.asOfDate})`)
                      .join(' · ')}
                  </div>
                )}
              </div>

              {state.highSchoolTeams && (
                <ScheduleGeographyMap
                  school={hsTeam}
                  schools={state.highSchoolTeams}
                  schedule={state.highSchoolSchedule ?? []}
                />
              )}
            </div>
          )}

          {/* Roster & Depth Chart */}
          <div>
            <h3 className="text-sm font-semibold text-slate-200 mb-2">
              Active Roster &amp; Depth Chart ({roster.length} Players)
            </h3>
            <div className="overflow-x-auto border border-white/10 rounded-md bg-[#0D1017]">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-right">
                    <th className="py-2 px-3 text-left">Player</th>
                    <th className="py-2 px-2 text-left">POS</th>
                    <th className="py-2 px-2">OVR</th>
                    <th className="py-2 px-2">HT</th>
                    <th className="py-2 px-2">PPG</th>
                    <th className="py-2 px-2">RPG</th>
                    <th className="py-2 px-2">APG</th>
                    <th className="py-2 px-3 text-left">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                  {roster.map((p, idx) => {
                    const a = computePlayerAverages(p.seasonStats);
                    return (
                      <tr key={p.id} className="hover:bg-white/[0.03]">
                        <td className="py-2 px-3 text-left font-sans">
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(p.id)}
                            className="font-medium text-white hover:text-amber-400"
                          >
                            {p.firstName} {p.lastName}
                          </button>
                          <span className="ml-2 text-[11px] text-slate-400">
                            {idx < 5 ? 'Starter' : 'Bench'}
                            {p.injury ? ` · INJ (${p.injury.gamesRemaining}G)` : ''}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-left text-slate-300">{p.position}</td>
                        <td className="py-2 px-2 text-right font-semibold text-amber-400">{p.overall}</td>
                        <td className="py-2 px-2 text-right text-slate-300">
                          {p.heightDisplayOverride ?? formatHeight(p.heightInches)}
                        </td>
                        <td className="py-2 px-2 text-right text-white">{a.ppg}</td>
                        <td className="py-2 px-2 text-right text-slate-300">{a.rpg}</td>
                        <td className="py-2 px-2 text-right text-slate-300">{a.apg}</td>
                        <td className="py-2 px-3 text-left font-sans text-[11px] text-slate-400">
                          {p.isUser
                            ? 'MyPlayer'
                            : p.dataProvenance === 'verified_real'
                            ? p.nba2kMeta
                              ? `Real · ${p.nba2kMeta.isVerified ? 'Verified 2K26' : '2K26 Est'}`
                              : 'Verified Real (Sim OVR)'
                            : 'GENERATED_SIMULATION'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Games & Upcoming Travel Schedule */}
          {(recentPlayed.length > 0 || (hsTeam && schedule.length > 0)) && (
            <div>
              <h3 className="text-sm font-semibold text-slate-200 mb-2">
                {recentPlayed.length > 0 ? 'Recent Results' : 'Scheduled Matchups & Travel'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(recentPlayed.length > 0 ? recentPlayed : schedule.slice(0, 10)).map((g) => {
                  const isHome = g.homeTeamId === teamId;
                  const oppId = isHome ? g.awayTeamId : g.homeTeamId;
                  const myScore = isHome ? g.homeScore ?? 0 : g.awayScore ?? 0;
                  const oppScore = isHome ? g.awayScore ?? 0 : g.homeScore ?? 0;
                  const won = myScore > oppScore;
                  const hsOpp = hsTeam ? state.highSchoolTeams?.[oppId] : undefined;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      disabled={!g.boxScoreId || !state.boxScores[g.boxScoreId]}
                      onClick={() => g.boxScoreId && state.boxScores[g.boxScoreId] && onSelectBoxScore(g.boxScoreId)}
                      className="flex items-center justify-between px-3 py-2 bg-[#0D1017] border border-white/10 rounded text-xs hover:border-amber-500/40 disabled:opacity-90 text-left gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-slate-200 truncate">
                          {g.date} · {g.neutralSite ? 'N' : isHome ? 'vs' : '@'} {resolveOppName(oppId)}
                          {hsOpp ? ` (${hsOpp.city}, ${hsOpp.stateCode})` : ''}
                        </div>
                        {hsTeam && (
                          <div className="text-[11px] text-slate-400 truncate tabular-nums">
                            {g.travelDistanceMiles !== undefined ? `${g.travelDistanceMiles} mi` : ''}
                            {g.scheduleReason ? ` · ${formatScheduleReasonLabel(g.scheduleReason)}` : ''}
                            {g.eventName ? ` · ${g.eventName}` : ''}
                          </div>
                        )}
                      </div>
                      {g.played ? (
                        <span className={`font-mono tabular-nums font-semibold shrink-0 ${won ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {won ? 'W' : 'L'} {myScore}–{oppScore}
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">
                          Day {g.day}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

