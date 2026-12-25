import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FastForward,
  Mic,
  Play,
  RotateCcw,
  ShieldCheck,
  Trophy,
  UserCheck,
} from 'lucide-react';
import draftBackdrop from '../../assets/images/draft_stage_backdrop_1797979481730.jpg';
import { TeamLogo } from '../../components/common/TeamLogo';
import { DraftClassStudio } from '../../components/draft/DraftClassStudio';
import { DRAFT_AGENTS } from '../../engine/drafting/draftEngine';
import { formatHeight } from '../../engine/ratings/overall';
import { CareerState } from '../../types/basketball';

interface DraftPageProps {
  state: CareerState;
  onUpdateDraftPrep: (payload: {
    agent?: string;
    interviewTeamId?: string;
    runCombine?: boolean;
    privateWorkoutTeamId?: string;
  }) => void;
  onWithdrawFromDraft: () => void;
  onEnterDraftRoom: () => void;
  onSimDraftPicks: (count: number) => void;
  onFinishDraftAndEnterNBA: () => void;
  onAcceptUndraftedOffer: (offerId: string) => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectTeam: (teamId: string, league: 'NCAA' | 'NBA') => void;
}

export const DraftPage: React.FC<DraftPageProps> = ({
  state,
  onUpdateDraftPrep,
  onWithdrawFromDraft,
  onEnterDraftRoom,
  onSimDraftPicks,
  onFinishDraftAndEnterNBA,
  onAcceptUndraftedOffer,
  onSelectPlayer,
  onSelectTeam,
}) => {
  const [viewMode, setViewMode] = useState<'draft' | 'studio'>('draft');
  const draft = state.nbaDraft;
  const user = state.players[state.myPlayer.playerId];
  if (!draft || !user) {
    return <DraftClassStudio state={state} onSelectPlayer={onSelectPlayer} />;
  }

  const userProspect = draft.prospects.find((p) => p.isUser);
  const userPick = draft.picks.find((p) => p.prospect.isUser);
  const isPrep = state.stage === 'NBA_DRAFT_PREP';
  const isUndrafted =
    state.stage === 'UNDRAFTED_OUTCOME' || Boolean(draft.completed && draft.userWentUndrafted);

  const workoutTeams = draft.lotteryOrder
    .slice(0, 12)
    .map((id) => state.nbaTeams[id])
    .filter(Boolean);
  const privateWorkouts = draft.privateWorkouts ?? [];
  const evalDetail = draft.userEvaluation;
  const undraftedOffers = draft.undraftedOffers ?? [];

  return (
    <div className="space-y-6">
      {/* Sub-navigation: Draft HQ vs Draft Class Studio */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('draft')}
            className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors ${
              viewMode === 'draft'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#11151E] border border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            {draft.year} Draft HQ
          </button>
          <button
            type="button"
            data-testid="draft-open-studio-btn"
            onClick={() => setViewMode('studio')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold transition-colors ${
              viewMode === 'studio'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#11151E] border border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Draft Class Studio (2021–2030+)
          </button>
        </div>
        <div className="text-xs font-mono text-slate-400">
          Class ID: {draft.classId ?? `draft_${draft.year}`} · {draft.prospects.length} Eligible Prospects
        </div>
      </div>

      {viewMode === 'studio' ? (
        <DraftClassStudio state={state} initialYear={draft.year} onSelectPlayer={onSelectPlayer} />
      ) : (
        <>
          {/* Draft Stage Hero Banner */}
          <div className="relative rounded-lg overflow-hidden border border-white/10">
            <img
              src={draftBackdrop}
              alt="NBA Draft stage backdrop"
              className="absolute inset-0 w-full h-full object-cover opacity-30"
            />
            <div className="relative bg-gradient-to-r from-[#090B10]/95 via-[#090B10]/80 to-[#090B10]/65 p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-400">
                  {draft.year} NBA Draft ·{' '}
                  {isUndrafted
                    ? 'Undrafted Free Agency & Post-Draft Pathways'
                    : isPrep
                    ? 'Pre-Draft Combine, Workouts & Multi-Scout Boards'
                    : 'Live Draft Night (2 Rounds · 60 Picks)'}
                </div>
                <h1 className="font-display text-4xl font-extrabold text-white tracking-tight mt-1">
                  {isUndrafted
                    ? 'Undrafted Free Agent Decision Room'
                    : isPrep
                    ? 'NBA Draft Preparation'
                    : `NBA Draft Room — Pick #${Math.min(60, draft.currentPickIndex + 1)}`}
                </h1>
                {userProspect && !isUndrafted && (
                  <p className="text-sm text-slate-300 mt-1.5">
                    {userProspect.name} ({userProspect.position} · {userProspect.collegeName}) · Projection:{' '}
                    <span className="text-amber-400 font-semibold">{userProspect.projectedRange}</span> (
                    {evalDetail?.tier ?? userProspect.tier})
                    {evalDetail && (
                      <span className="ml-2 font-mono text-xs text-slate-400">
                        · Draft Prob {evalDetail.draftProbabilityPct}%
                      </span>
                    )}
                  </p>
                )}
              </div>

              {isPrep ? (
                <div className="flex flex-wrap items-center gap-2">
                  {draft.userCanWithdraw && (
                    <button
                      type="button"
                      onClick={onWithdrawFromDraft}
                      className="whitespace-nowrap inline-flex items-center gap-1.5 px-4 py-3 rounded-md bg-[#0D1017] border border-white/20 hover:border-amber-400 text-slate-200 font-semibold text-xs"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Withdraw &amp; Return
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onEnterDraftRoom}
                    className="whitespace-nowrap inline-flex items-center gap-2 px-6 py-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors"
                  >
                    Enter Live NBA Draft Room
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : isUndrafted ? null : (
                <div className="flex flex-wrap gap-2">
                  {!draft.completed ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onSimDraftPicks(1)}
                        className="whitespace-nowrap inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                      >
                        <Play className="w-3.5 h-3.5 fill-slate-950" />
                        Sim Next Pick
                      </button>
                      <button
                        type="button"
                        onClick={() => onSimDraftPicks(5)}
                        className="whitespace-nowrap px-3.5 py-2.5 rounded-md bg-white/15 hover:bg-white/20 text-white font-semibold text-xs"
                      >
                        Sim 5 Picks
                      </button>
                      <button
                        type="button"
                        onClick={() => onSimDraftPicks(60)}
                        className="whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md bg-[#0D1017] border border-white/20 text-amber-300 font-semibold text-xs"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        Sim Full Draft
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onFinishDraftAndEnterNBA}
                      className="whitespace-nowrap inline-flex items-center gap-2 px-6 py-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm"
                    >
                      Sign Rookie Contract &amp; Begin NBA Season
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* HONEST UNDRAFTED OUTCOME PANEL */}
          {isUndrafted && (
            <div
              className="bg-[#11151E] border border-amber-500/45 rounded-lg p-6 space-y-5"
              data-testid="undrafted-outcome-panel"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    Unselected Through All 60 Picks · {draft.year} NBA Draft
                  </div>
                  <h2 className="font-display text-3xl font-extrabold text-white mt-0.5">
                    You Went Undrafted — Choose Your Next Basketball Pathway
                  </h2>
                  <p className="text-xs text-slate-300 mt-1.5 max-w-3xl leading-relaxed">
                    No NBA franchise called your name across Rounds 1 and 2. Your career does not end here — select from the realistic post-draft pathways below earned by your current evaluation and body of work.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {undraftedOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="bg-[#0D1017] border border-white/10 rounded-md p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-bold uppercase text-amber-400">
                          {offer.type.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[11px] font-mono text-slate-400">
                          {offer.leagueName}
                        </span>
                      </div>
                      <div className="font-display text-xl font-bold text-white leading-tight">
                        {offer.teamName}
                      </div>
                      <div className="text-xs text-slate-200 font-semibold">
                        {offer.contractLabel} ·{' '}
                        {offer.annualSalaryUsd > 0
                          ? `$${Math.round(offer.annualSalaryUsd / 1000).toLocaleString()}K/yr`
                          : 'Amateur Eligibility'}
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{offer.pitch}</p>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-[11px] font-mono text-slate-300">
                        <div>Role: {offer.expectedRole}</div>
                        <div>Make Roster: {offer.rosterMakeChancePct}%</div>
                        <div>Dev Quality: {offer.developmentRating}/99</div>
                        <div>Comp Level: {offer.competitionLevel}/99</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`accept-undrafted-${offer.id}`}
                      onClick={() => onAcceptUndraftedOffer(offer.id)}
                      className="w-full py-2.5 px-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
                    >
                      Accept {offer.contractLabel}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* USER DRAFTED CELEBRATION BANNER */}
          {userPick && (
            <div className="bg-amber-500/15 border border-amber-500/50 rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {state.nbaTeams[userPick.teamId] && (
                  <TeamLogo
                    logoUrl={state.nbaTeams[userPick.teamId].logoUrl}
                    abbr={state.nbaTeams[userPick.teamId].abbr}
                    name={state.nbaTeams[userPick.teamId].fullName}
                    primaryColor={state.nbaTeams[userPick.teamId].primaryColor}
                    secondaryColor={state.nbaTeams[userPick.teamId].secondaryColor}
                    size={64}
                  />
                )}
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    With the #{userPick.pick} Overall Pick (Round {userPick.round})
                  </div>
                  <h2 className="font-display text-3xl font-extrabold text-white">
                    {state.nbaTeams[userPick.teamId]?.fullName} Select {userPick.prospect.name}!
                  </h2>
                  <p className="text-xs text-slate-200 mt-1">
                    Draft Grade: {userPick.grade} · Rookie Scale Deal: ${user.contract?.annualSalaryM ?? 4.5}M/yr for{' '}
                    {user.contract?.totalYears ?? 4} years
                  </p>
                </div>
              </div>
              {!draft.completed && (
                <button
                  type="button"
                  onClick={onFinishDraftAndEnterNBA}
                  className="whitespace-nowrap inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                >
                  Finish Draft &amp; Enter NBA
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* PRE-DRAFT PREPARATION */}
          {isPrep ? (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* 1. Hire Agent */}
                <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
                  <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
                    <UserCheck className="w-4 h-4" />
                    <span>1. Hire Representation</span>
                  </div>
                  <div className="space-y-2">
                    {DRAFT_AGENTS.map((ag) => {
                      const selected = draft.userAgent === ag.name;
                      return (
                        <button
                          key={ag.name}
                          type="button"
                          onClick={() => onUpdateDraftPrep({ agent: ag.name })}
                          className={`w-full text-left p-3 rounded-md border transition-colors ${
                            selected
                              ? 'bg-amber-500/15 border-amber-500/50'
                              : 'bg-[#0D1017] border-white/10 hover:border-white/25'
                          }`}
                        >
                          <div className="text-xs font-semibold text-white flex items-center justify-between">
                            <span>{ag.name}</span>
                            {selected && <CheckCircle2 className="w-4 h-4 text-amber-400" />}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1">{ag.pitch}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Selective NBA Draft Combine */}
                <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
                      <Trophy className="w-4 h-4" />
                      <span>2. {draft.year} NBA Draft Combine</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {draft.combineInviteStatus ?? 'INVITED'}
                    </span>
                  </div>

                  {draft.combineInviteStatus === 'NOT_INVITED' ? (
                    <div className="bg-[#0D1017] border border-amber-500/35 rounded-md p-4 space-y-2 text-xs">
                      <div className="font-semibold text-amber-300">Not Invited to Chicago Combine</div>
                      <p className="text-slate-300 leading-relaxed">
                        Only the top {draft.year} prospects receive official NBA Draft Combine invitations. Focus on Private Team Workouts and interviews to move onto franchise second-round or Two-Way boards.
                      </p>
                    </div>
                  ) : draft.combineScore !== null ? (
                    <div className="space-y-3">
                      <div className="bg-[#0D1017] border border-emerald-500/40 rounded-md p-4 text-center">
                        <div className="text-xs text-emerald-400 font-semibold">
                          Simulated Combine Evaluation Complete
                        </div>
                        <div className="font-mono tabular-nums text-4xl font-extrabold text-white mt-1">
                          {draft.combineScore}
                          <span className="text-base text-slate-400"> / 100</span>
                        </div>
                        {draft.combineMeasurements && (
                          <div className="text-[11px] font-mono text-slate-300 mt-2">
                            {formatHeight(draft.combineMeasurements.heightNoShoesInches)} barefoot ·{' '}
                            {formatHeight(draft.combineMeasurements.wingspanInches)} WS ·{' '}
                            {draft.combineMeasurements.maxVerticalInches}&quot; Max Vert ·{' '}
                            {draft.combineMeasurements.threeQuarterSprintSec}s Sprint
                          </div>
                        )}
                      </div>

                      {draft.combineSkillStations && draft.combineSkillStations.length > 0 && (
                        <div className="space-y-1.5 text-xs">
                          {draft.combineSkillStations.map((st) => (
                            <div
                              key={st.station}
                              className="flex items-center justify-between bg-[#0D1017] border border-white/10 rounded px-2.5 py-1.5"
                            >
                              <span className="text-slate-300 truncate">{st.station}</span>
                              <span className="font-mono font-bold text-amber-400 ml-2">
                                {st.makes != null ? `${st.makes}/${st.attempts}` : st.score}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {draft.combineScrimmageSummary && (
                        <div className="text-[11px] text-slate-300 bg-[#0D1017] border border-white/10 rounded p-2.5">
                          {draft.combineScrimmageSummary.note}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        You earned an invitation to the {draft.year} NBA Draft Combine in Chicago. Complete official measurements, 6 skill stations, interviews, and a strictly {draft.year}-cohort 5-on-5 scrimmage.
                      </p>
                      <button
                        type="button"
                        data-testid="run-combine-btn"
                        onClick={() => onUpdateDraftPrep({ runCombine: true })}
                        className="w-full py-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                      >
                        Participate in {draft.year} NBA Draft Combine
                      </button>
                    </>
                  )}
                </div>

                {/* 3. Private Team Workouts & Interviews */}
                <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
                  <div className="flex items-center justify-between text-amber-400 text-xs font-semibold uppercase tracking-wider">
                    <span className="inline-flex items-center gap-2">
                      <Mic className="w-4 h-4" />
                      <span>3. Private Workouts ({privateWorkouts.length}/6)</span>
                    </span>
                  </div>
                  <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                    {workoutTeams.map((team, idx) => {
                      const workout = privateWorkouts.find((w) => w.teamId === team.id);
                      const disabled = Boolean(workout) || privateWorkouts.length >= 6;
                      return (
                        <div
                          key={team.id}
                          className="p-2.5 rounded-md bg-[#0D1017] border border-white/10 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-xs text-slate-500 w-5">#{idx + 1}</span>
                              <TeamLogo
                                logoUrl={team.logoUrl}
                                abbr={team.abbr}
                                name={team.fullName}
                                primaryColor={team.primaryColor}
                                secondaryColor={team.secondaryColor}
                                size={24}
                              />
                              <span className="text-xs font-medium text-white truncate">
                                {team.fullName}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() => onUpdateDraftPrep({ privateWorkoutTeamId: team.id })}
                              className={`whitespace-nowrap px-2.5 py-1 rounded text-[11px] font-semibold ${
                                workout
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : disabled
                                  ? 'bg-white/5 text-slate-500 cursor-not-allowed'
                                  : 'bg-white/10 hover:bg-amber-500 hover:text-slate-950 text-white'
                              }`}
                            >
                              {workout ? `Grade ${workout.overallGrade}` : 'Workout'}
                            </button>
                          </div>
                          {workout && (
                            <div className="text-[11px] text-slate-400 flex items-center justify-between">
                              <span>{workout.emphasis}</span>
                              <span
                                className={`font-mono font-bold ${
                                  workout.boardDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                Board {workout.boardDelta >= 0 ? `+${workout.boardDelta}` : workout.boardDelta}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Multi-Scout Consensus & Disagreement Reports */}
              {evalDetail && evalDetail.scoutReports.length > 0 && (
                <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
                      <ClipboardList className="w-4 h-4" />
                      <span>Multi-Scout Draft Reports · Independent Board Evaluations</span>
                    </div>
                    <div className="text-xs font-mono text-slate-300">
                      1st Rd Prob: {evalDetail.firstRoundProbabilityPct}% · Overall Draft Prob:{' '}
                      {evalDetail.draftProbabilityPct}%
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    {evalDetail.scoutReports.map((rep) => (
                      <div
                        key={rep.scoutType}
                        className="bg-[#0D1017] border border-white/10 rounded-md p-3.5 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white">{rep.scoutType}</span>
                          <span className="text-[10px] font-mono text-amber-400">{rep.confidence} Conf</span>
                        </div>
                        <div className="text-amber-300 font-semibold">{rep.projectedPickRange}</div>
                        <div className="text-[11px] text-slate-400">
                          Floor: {rep.floorRole} · Ceiling: {rep.ceilingRole}
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">{rep.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : !isUndrafted ? (
            /* LIVE DRAFT ROOM: PICK TRACKER + PROSPECT BIG BOARD */
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
                <h2 className="font-display text-xl font-bold text-white">
                  Draft Picks Made ({draft.picks.length} / 60)
                </h2>
                {draft.picks.length === 0 ? (
                  <p className="text-sm text-slate-400 py-10 text-center">
                    The commissioner is at the podium. Click &ldquo;Sim Next Pick&rdquo; to open the {draft.year} NBA Draft.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                    {[...draft.picks].reverse().map((pick) => {
                      const team = state.nbaTeams[pick.teamId];
                      return (
                        <div
                          key={pick.pick}
                          className={`p-3 rounded-md border flex items-center justify-between gap-3 ${
                            pick.prospect.isUser
                              ? 'bg-amber-500/15 border-amber-500/50'
                              : 'bg-[#0D1017] border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono tabular-nums text-sm font-bold text-amber-400 w-9 shrink-0">
                              R{pick.round}#{pick.pick}
                            </span>
                            {team && (
                              <button type="button" onClick={() => onSelectTeam(team.id, 'NBA')}>
                                <TeamLogo
                                  logoUrl={team.logoUrl}
                                  abbr={team.abbr}
                                  name={team.fullName}
                                  primaryColor={team.primaryColor}
                                  secondaryColor={team.secondaryColor}
                                  size={30}
                                />
                              </button>
                            )}
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => onSelectPlayer(pick.prospect.playerId)}
                                className="text-sm font-semibold text-white hover:text-amber-400 truncate block"
                              >
                                {pick.prospect.name} {pick.prospect.isUser ? '(You)' : ''}
                              </button>
                              <div className="text-xs text-slate-400 truncate">
                                {team?.fullName} · {pick.prospect.position} · {pick.prospect.collegeName} ·{' '}
                                {pick.prospect.archetype}
                              </div>
                            </div>
                          </div>
                          <div className="text-right font-mono shrink-0">
                            <div className="text-xs font-bold text-white">{pick.prospect.overall} OVR</div>
                            <div className="text-[11px] text-emerald-400">Grade {pick.grade}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Remaining Prospects Big Board */}
              <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
                <h2 className="font-display text-xl font-bold text-white">Best Available Prospects</h2>
                <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
                  {draft.prospects
                    .filter((p) => !draft.picks.some((pk) => pk.prospect.playerId === p.playerId))
                    .slice(0, 25)
                    .map((p, idx) => (
                      <div
                        key={p.playerId}
                        className={`p-2.5 rounded-md border flex items-center justify-between text-xs ${
                          p.isUser ? 'bg-amber-500/15 border-amber-500/50' : 'bg-[#0D1017] border-white/5'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">
                            {idx + 1}. {p.name} {p.isUser ? '(You)' : ''}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {p.position} · {p.collegeName} · {p.collegePpg} PPG
                          </div>
                        </div>
                        <span className="font-mono font-bold text-amber-400 pl-2 shrink-0">
                          {p.overall}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};
