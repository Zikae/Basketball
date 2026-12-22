import React from 'react';
import { ArrowRight, CheckCircle2, FastForward, Mic, Play, Trophy, UserCheck } from 'lucide-react';
import draftBackdrop from '../../assets/images/draft_stage_backdrop_1797979481730.jpg';
import { TeamLogo } from '../../components/common/TeamLogo';
import { DRAFT_AGENTS } from '../../engine/drafting/draftEngine';
import { CareerState } from '../../types/basketball';

interface DraftPageProps {
  state: CareerState;
  onUpdateDraftPrep: (payload: { agent?: string; interviewTeamId?: string; runCombine?: boolean }) => void;
  onEnterDraftRoom: () => void;
  onSimDraftPicks: (count: number) => void;
  onFinishDraftAndEnterNBA: () => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectTeam: (teamId: string, league: 'NCAA' | 'NBA') => void;
}

export const DraftPage: React.FC<DraftPageProps> = ({
  state,
  onUpdateDraftPrep,
  onEnterDraftRoom,
  onSimDraftPicks,
  onFinishDraftAndEnterNBA,
  onSelectPlayer,
  onSelectTeam,
}) => {
  const draft = state.nbaDraft;
  const user = state.players[state.myPlayer.playerId];
  if (!draft || !user) return null;

  const userProspect = draft.prospects.find((p) => p.isUser);
  const userPick = draft.picks.find((p) => p.prospect.isUser);
  const isPrep = state.stage === 'NBA_DRAFT_PREP';

  const lotteryTeams = draft.lotteryOrder.slice(0, 8).map((id) => state.nbaTeams[id]).filter(Boolean);

  return (
    <div className="space-y-6">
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
              {draft.year} NBA Draft · {isPrep ? 'Pre-Draft Combine & Interviews' : 'Live Draft Night (2 Rounds · 60 Picks)'}
            </div>
            <h1 className="font-display text-4xl font-extrabold text-white tracking-tight mt-1">
              {isPrep ? 'NBA Draft Preparation' : `NBA Draft Room — Pick #${Math.min(60, draft.currentPickIndex + 1)}`}
            </h1>
            {userProspect && (
              <p className="text-sm text-slate-300 mt-1.5">
                {userProspect.name} ({userProspect.position} · {userProspect.collegeName}) · Projection:{' '}
                <span className="text-amber-400 font-semibold">{userProspect.projectedRange}</span> ({userProspect.tier})
              </p>
            )}
          </div>

          {isPrep ? (
            <button
              type="button"
              onClick={onEnterDraftRoom}
              className="whitespace-nowrap inline-flex items-center gap-2 px-6 py-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors"
            >
              Enter Live NBA Draft Room
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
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
                  Sign Rookie Contract & Begin NBA Season
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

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
              Finish Draft & Enter NBA
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* PRE-DRAFT PREPARATION */}
      {isPrep ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Hire Agent */}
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

          {/* NBA Draft Combine */}
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Trophy className="w-4 h-4" />
              <span>2. NBA Draft Combine</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Participate in athletic testing, shooting drills, and scrimmage evaluations in Chicago to boost your stock on NBA franchise draft boards.
            </p>
            {draft.combineScore !== null ? (
              <div className="bg-[#0D1017] border border-emerald-500/40 rounded-md p-4 text-center">
                <div className="text-xs text-emerald-400 font-semibold">Combine Evaluation Complete</div>
                <div className="font-mono tabular-nums text-4xl font-extrabold text-white mt-1">
                  {draft.combineScore}
                  <span className="text-base text-slate-400"> / 100</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Scouts impressed with athletic testing and shooting metrics.
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onUpdateDraftPrep({ runCombine: true })}
                className="w-full py-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
              >
                Participate in NBA Draft Combine
              </button>
            )}

            {userProspect && (
              <div className="pt-3 border-t border-white/10 text-xs space-y-1">
                <div className="text-slate-400 font-semibold">Official Scouting Report</div>
                <p className="text-slate-300 leading-relaxed">{userProspect.scoutingReport}</p>
              </div>
            )}
          </div>

          {/* Lottery Team Interviews */}
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Mic className="w-4 h-4" />
              <span>3. Lottery Team Interviews ({draft.userInterviewsCompleted.length}/8)</span>
            </div>
            <div className="space-y-2">
              {lotteryTeams.map((team, idx) => {
                const done = draft.userInterviewsCompleted.includes(team.id);
                return (
                  <div
                    key={team.id}
                    className="flex items-center justify-between p-2.5 rounded-md bg-[#0D1017] border border-white/10"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-xs text-slate-500 w-5">#{idx + 1}</span>
                      <TeamLogo
                        logoUrl={team.logoUrl}
                        abbr={team.abbr}
                        name={team.fullName}
                        primaryColor={team.primaryColor}
                        secondaryColor={team.secondaryColor}
                        size={26}
                      />
                      <span className="text-xs font-medium text-white truncate">{team.fullName}</span>
                    </div>
                    <button
                      type="button"
                      disabled={done}
                      onClick={() => onUpdateDraftPrep({ interviewTeamId: team.id })}
                      className={`whitespace-nowrap px-2.5 py-1 rounded text-[11px] font-semibold ${
                        done
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-white/10 hover:bg-amber-500 hover:text-slate-950 text-white'
                      }`}
                    >
                      {done ? 'Completed' : 'Interview'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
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
                    <span className="font-mono font-bold text-amber-400 pl-2 shrink-0">{p.overall}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
