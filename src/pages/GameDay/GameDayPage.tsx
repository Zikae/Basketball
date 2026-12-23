import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  ClipboardList,
  FastForward,
  Film,
  MessageSquare,
  Pause,
  Play,
  Shield,
  SkipForward,
  Sliders,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import {
  CareerState,
  DefensiveScheme,
  GameBoxScore,
  PersonalityArchetype,
  PregamePlan,
  ScheduledGame,
} from '../../types/basketball';
import {
  buildPregameScoutingReport,
  ensureCareerLife,
  evaluatePostgameReport,
} from '../../engine/career/careerLifeEngine';
import { simulateLiveUserGameBox } from '../../engine/season-management/careerManager';
import { HalfCourtShotChart } from '../../components/analytics/HalfCourtShotChart';
import { TeamLogo } from '../../components/common/TeamLogo';

type GameDayStage = 'PREGAME' | 'LIVE' | 'POSTGAME';
type PlaybackSpeed = 'Possession' | 'Play-by-Play' | 'Key Moments' | 'Period' | 'Instant';

interface GameDayPageProps {
  state: CareerState;
  activeGame: ScheduledGame | null;
  onPrepareNextGame: () => void;
  onCommitGame: (gameId: string, box: GameBoxScore, plan: PregamePlan) => void;
  onInterviewChoice: (tone: PersonalityArchetype) => void;
  onReturnHome: () => void;
  onOpenBoxScore: (box: GameBoxScore) => void;
}

const OFFENSIVE_ROLES: PregamePlan['offensiveRole'][] = [
  'Balanced',
  'Run the Offense',
  'Prioritize Scoring',
  'Create for Teammates',
  'Attack Mismatches',
  'Space the Floor',
  'Establish the Post',
];

const GAME_APPROACHES: PregamePlan['gameApproach'][] = [
  'Balanced',
  'Aggressive',
  'Patient',
  'Push Tempo',
  'Protect Possessions',
];

const DEF_ASSIGNMENTS: PregamePlan['defensiveAssignment'][] = [
  'Team Defense',
  'Guard Primary Creator',
  'Deny Best Shooter',
  'Protect the Paint',
  'Switch Everything',
];

const PERSONAL_FOCUSES: PregamePlan['personalFocus'][] = [
  'Balanced',
  'Attack the Basket',
  'Catch-and-Shoot',
  'Limit Turnovers',
  'Crash the Glass',
  'Set Defensive Tone',
];

const DEF_SCHEMES: DefensiveScheme[] = [
  'Man-to-Man',
  'Switch-Heavy',
  'Drop Coverage',
  'Blitz Ball Handler',
  'Zone 2-3',
  'Pack the Paint',
  'Perimeter Denial',
  'Full-Court Press',
];

const DEFAULT_PLAN: PregamePlan = {
  offensiveRole: 'Balanced',
  gameApproach: 'Balanced',
  defensiveAssignment: 'Team Defense',
  personalFocus: 'Balanced',
  defensiveScheme: 'Man-to-Man',
};

export const GameDayPage: React.FC<GameDayPageProps> = ({
  state,
  activeGame,
  onPrepareNextGame,
  onCommitGame,
  onInterviewChoice,
  onReturnHome,
  onOpenBoxScore,
}) => {
  const life = useMemo(() => ensureCareerLife(state), [state]);
  const user = state.players[state.myPlayer.playerId];

  const [stage, setStage] = useState<GameDayStage>('PREGAME');
  const [plan, setPlan] = useState<PregamePlan>(life.defaultGamePlan ?? DEFAULT_PLAN);
  const [liveBox, setLiveBox] = useState<GameBoxScore | null>(null);
  const [eventIndex, setEventIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>('Play-by-Play');
  const [shotScope, setShotScope] = useState<'ALL' | 'USER'>('ALL');
  const [halftimePaused, setHalftimePaused] = useState(false);
  const [halftimeDone, setHalftimeDone] = useState(false);
  const [coachFeedback, setCoachFeedback] = useState<string | null>(null);
  const [committedGameId, setCommittedGameId] = useState<string | null>(null);
  const [interviewDone, setInterviewDone] = useState<PersonalityArchetype | null>(null);
  const [showFullBox, setShowFullBox] = useState(false);

  const lastGameIdRef = useRef<string | null>(null);

  // Reset stage when entering a brand-new scheduled game
  useEffect(() => {
    if (activeGame && activeGame.id !== lastGameIdRef.current && stage !== 'POSTGAME') {
      lastGameIdRef.current = activeGame.id;
      setStage('PREGAME');
      setLiveBox(null);
      setEventIndex(0);
      setIsPlaying(false);
      setHalftimePaused(false);
      setHalftimeDone(false);
      setCoachFeedback(null);
      setCommittedGameId(null);
      setInterviewDone(null);
      setShowFullBox(false);
    }
  }, [activeGame, stage]);

  const scouting = useMemo(() => {
    if (!activeGame) return null;
    return buildPregameScoutingReport(state, activeGame);
  }, [state, activeGame]);

  const events = liveBox?.playByPlay ?? [];
  const totalEvents = events.length;

  // Halftime index detection (period 2 for NCAA 2 halves, period 3 for 4-quarter HS/INTL/NBA)
  const halftimePeriodStart = liveBox?.league === 'NCAA' ? 2 : 3;
  const halftimeIndex = useMemo(() => {
    if (!events.length) return -1;
    return events.findIndex((e) => e.period === halftimePeriodStart);
  }, [events, halftimePeriodStart]);

  const finalizeGame = (box: GameBoxScore) => {
    setIsPlaying(false);
    setEventIndex(Math.max(0, (box.playByPlay?.length ?? 1) - 1));
    setStage('POSTGAME');
    if (activeGame && committedGameId !== activeGame.id) {
      setCommittedGameId(activeGame.id);
      onCommitGame(activeGame.id, box, plan);
    }
  };

  // Playback ticker
  useEffect(() => {
    if (stage !== 'LIVE' || !isPlaying || !liveBox || !events.length) return;
    if (speed === 'Instant') {
      finalizeGame(liveBox);
      return;
    }

    const delayMs =
      speed === 'Possession'
        ? 850
        : speed === 'Play-by-Play'
        ? 360
        : speed === 'Key Moments'
        ? 320
        : 550;

    const timer = window.setTimeout(() => {
      let nextIdx = eventIndex + 1;
      if (speed === 'Key Moments') {
        while (nextIdx < totalEvents - 1 && !events[nextIdx].isKeyMoment && events[nextIdx].type !== 'period') {
          nextIdx++;
        }
      } else if (speed === 'Period') {
        const curP = events[eventIndex]?.period ?? 1;
        while (nextIdx < totalEvents - 1 && events[nextIdx].period === curP) {
          nextIdx++;
        }
      }

      if (!halftimeDone && halftimeIndex > 0 && eventIndex < halftimeIndex && nextIdx >= halftimeIndex) {
        setEventIndex(halftimeIndex);
        setIsPlaying(false);
        setHalftimePaused(true);
        setHalftimeDone(true);
        return;
      }

      if (nextIdx >= totalEvents - 1) {
        finalizeGame(liveBox);
      } else {
        setEventIndex(nextIdx);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [stage, isPlaying, eventIndex, speed, liveBox, totalEvents, halftimeIndex, halftimeDone]);

  const handleTipoff = (instant = false) => {
    if (!activeGame) return;
    const simulated = simulateLiveUserGameBox(state, activeGame.id, plan);
    if (!simulated) return;
    setLiveBox(simulated);
    setHalftimePaused(false);
    setHalftimeDone(false);
    setCoachFeedback(null);
    if (instant) {
      finalizeGame(simulated);
    } else {
      setEventIndex(0);
      setStage('LIVE');
      setIsPlaying(true);
    }
  };

  const handleCoachAdjustment = (label: string, patch: Partial<PregamePlan>) => {
    const updatedPlan: PregamePlan = { ...plan, ...patch };
    setPlan(updatedPlan);
    const trust = state.myPlayer.coachTrust;
    if (trust >= 45 || state.settings.sandboxManualRole) {
      setCoachFeedback(
        `Coach approved "${label}" — updated second-half focus and defensive scheme saved for your game plan.`,
      );
    } else {
      setCoachFeedback(
        `Coach heard your input on "${label}", but asked you to keep building Trust (${Math.round(trust)}/100) before full play-calling authority.`,
      );
    }
    setHalftimePaused(false);
    setIsPlaying(true);
  };

  // Live visible events and shots up to current playback cursor
  const currentEvent = events[Math.min(eventIndex, Math.max(0, totalEvents - 1))];
  const visibleEvents = useMemo(
    () => events.slice(0, eventIndex + 1).reverse().slice(0, 32),
    [events, eventIndex],
  );
  const visibleShots = useMemo(() => {
    if (!liveBox?.shots) return [];
    const ratio = totalEvents > 0 ? (eventIndex + 1) / totalEvents : 1;
    const count = Math.round(liveBox.shots.length * ratio);
    const sliced = stage === 'POSTGAME' ? liveBox.shots : liveBox.shots.slice(0, count);
    if (shotScope === 'USER' && user) {
      return sliced.filter((s) => s.playerId === user.id);
    }
    return sliced;
  }, [liveBox, eventIndex, totalEvents, stage, shotScope, user]);

  const postgameReport = useMemo(() => {
    if (stage !== 'POSTGAME' || !liveBox) return null;
    return evaluatePostgameReport(state, liveBox);
  }, [stage, liveBox, state]);

  if (!activeGame && stage !== 'POSTGAME') {
    return (
      <div className="bg-[#11151E] border border-slate-800 rounded-xl p-8 text-center max-w-2xl mx-auto mt-8">
        <Zap className="w-10 h-10 text-amber-400 mx-auto mb-3" />
        <h2 className="font-display text-2xl font-bold text-white uppercase tracking-wide">
          No Regular-Season Game Queued
        </h2>
        <p className="text-sm text-slate-400 mt-2">
          {state.stage === 'HS_SEASON' ||
          state.stage === 'COLLEGE_SEASON' ||
          state.stage === 'INTL_SEASON' ||
          state.stage === 'NBA_SEASON'
            ? 'Advance the calendar to your next scheduled matchup to open the Pregame Hub and Live Game Center.'
            : 'Game Day Hub is active during regular-season play. Continue your current postseason or offseason stage from Career Home.'}
        </p>
        <div className="flex items-center justify-center gap-3 mt-6">
          {(state.stage === 'HS_SEASON' ||
            state.stage === 'COLLEGE_SEASON' ||
            state.stage === 'INTL_SEASON' ||
            state.stage === 'NBA_SEASON') && (
            <button
              onClick={onPrepareNextGame}
              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors"
            >
              Load Next Scheduled Game
            </button>
          )}
          <button
            onClick={onReturnHome}
            className="px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm transition-colors"
          >
            Back to Career Home
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // STAGE 1: PREGAME HUB
  // ============================================================================
  if (stage === 'PREGAME' && scouting) {
    return (
      <div className="space-y-5">
        {/* Broadcast Matchup Header */}
        <div className="bg-gradient-to-r from-[#11151E] via-[#151B28] to-[#11151E] border border-slate-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800/80">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
              <Zap className="w-4 h-4" />
              <span>{scouting.stageTag}</span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-300">{scouting.game.date}</span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-400">{scouting.arena}</span>
            </div>
            <div className="text-xs font-mono text-slate-400 tabular-nums">
              Readiness <strong className="text-emerald-400">{life.readiness}</strong> · Confidence{' '}
              <strong className="text-amber-400">{life.confidence}</strong> · Chemistry{' '}
              <strong className="text-sky-400">{life.teamChemistry}</strong>
            </div>
          </div>

          <div className="grid md:grid-cols-3 items-center gap-4 pt-5">
            <div className="flex items-center gap-3">
              <TeamLogo
                logoUrl={scouting.userTeamLogo}
                abbr={scouting.userTeamAbbr}
                name={scouting.userTeamName}
                primaryColor={scouting.userTeamColor}
                size={54}
              />
              <div>
                <div className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
                  Your Squad ({scouting.isUserHome ? 'Home' : 'Away'})
                </div>
                <div className="font-display text-2xl font-bold text-white leading-tight">
                  {scouting.userTeamName}
                </div>
                <div className="text-xs font-mono text-slate-400 tabular-nums">
                  Record: {scouting.userTeamRecord}
                </div>
              </div>
            </div>

            <div className="text-center">
              <div className="font-display text-xl font-bold text-slate-500 uppercase tracking-widest">
                Pregame Hub
              </div>
              <div className="text-xs text-slate-400 mt-1">
                {scouting.isRivalry
                  ? 'High-Intensity Rivalry Matchup'
                  : 'Set your game plan & tip off live simulation'}
              </div>
              <div className="flex items-center justify-center gap-2 mt-3">
                <button
                  onClick={() => handleTipoff(false)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/15 transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Tipoff Live Game
                </button>
                <button
                  onClick={() => handleTipoff(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  Quick Sim
                </button>
              </div>
            </div>

            <div className="flex items-center md:justify-end gap-3">
              <div className="md:text-right">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Opponent ({scouting.isUserHome ? 'Away' : 'Home'})
                </div>
                <div className="font-display text-2xl font-bold text-white leading-tight">
                  {scouting.oppTeamName}
                </div>
                <div className="text-xs font-mono text-slate-400 tabular-nums">
                  Record: {scouting.oppTeamRecord} · {scouting.oppCoachingStyle}
                </div>
              </div>
              <TeamLogo
                logoUrl={scouting.oppTeamLogo}
                abbr={scouting.oppTeamAbbr}
                name={scouting.oppTeamName}
                primaryColor={scouting.oppTeamColor}
                size={54}
              />
            </div>
          </div>
        </div>

        {/* Pregame Decisions + Opponent Scouting */}
        <div className="grid lg:grid-cols-12 gap-5">
          {/* Pregame Tactical Plan */}
          <div className="lg:col-span-7 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-400" />
                <h3 className="font-display text-base font-bold uppercase tracking-wider text-white">
                  Pregame Tactical Plan
                </h3>
              </div>
              <button
                onClick={() => setPlan(DEFAULT_PLAN)}
                className="text-xs text-slate-400 hover:text-amber-400 transition-colors"
              >
                Use Default Plan
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Offensive Role
                </label>
                <select
                  value={plan.offensiveRole}
                  onChange={(e) =>
                    setPlan({ ...plan, offensiveRole: e.target.value as PregamePlan['offensiveRole'] })
                  }
                  className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  {OFFENSIVE_ROLES.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Game Approach
                </label>
                <select
                  value={plan.gameApproach}
                  onChange={(e) =>
                    setPlan({ ...plan, gameApproach: e.target.value as PregamePlan['gameApproach'] })
                  }
                  className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  {GAME_APPROACHES.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Defensive Assignment
                </label>
                <select
                  value={plan.defensiveAssignment}
                  onChange={(e) =>
                    setPlan({
                      ...plan,
                      defensiveAssignment: e.target.value as PregamePlan['defensiveAssignment'],
                    })
                  }
                  className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  {DEF_ASSIGNMENTS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Personal Focus
                </label>
                <select
                  value={plan.personalFocus}
                  onChange={(e) =>
                    setPlan({ ...plan, personalFocus: e.target.value as PregamePlan['personalFocus'] })
                  }
                  className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  {PERSONAL_FOCUSES.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Team Defensive Scheme
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DEF_SCHEMES.map((scheme) => (
                    <button
                      key={scheme}
                      type="button"
                      onClick={() => setPlan({ ...plan, defensiveScheme: scheme })}
                      className={`px-2.5 py-2 rounded-lg text-xs font-medium border text-left transition-colors ${
                        plan.defensiveScheme === scheme
                          ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                          : 'bg-[#090B10] border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {scheme}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Role Status Note */}
            <div className="p-3.5 rounded-lg bg-[#090B10] border border-slate-800 text-xs text-slate-300 flex items-start gap-2.5">
              <ClipboardList className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white mb-0.5">
                  MyPLAYER Rotation Context ({scouting.userExpectedStarter ? 'Projected Starter' : 'Bench Impact'})
                </div>
                <p className="text-slate-400 leading-relaxed">{scouting.userRoleReason}</p>
              </div>
            </div>
          </div>

          {/* Opponent Scouting Report */}
          <div className="lg:col-span-5 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-sky-400" />
              <h3 className="font-display text-base font-bold uppercase tracking-wider text-white">
                Opponent Scouting Report
              </h3>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
              <div className="bg-[#090B10] border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] font-sans uppercase text-slate-400">Opp PPG</div>
                <div className="text-base font-bold text-white">{scouting.oppPpg}</div>
              </div>
              <div className="bg-[#090B10] border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] font-sans uppercase text-slate-400">Pts Allowed</div>
                <div className="text-base font-bold text-slate-200">{scouting.oppOppg}</div>
              </div>
              <div className="bg-[#090B10] border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] font-sans uppercase text-slate-400">Pace</div>
                <div className="text-base font-bold text-amber-400">{scouting.oppPace}</div>
              </div>
            </div>

            <div className="text-xs text-slate-300 bg-[#090B10] border border-slate-800 rounded-lg p-3 leading-relaxed">
              <span className="text-sky-400 font-semibold">Key Matchup: </span>
              {scouting.keyMatchupNote}
            </div>

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Top Scouting Threats ({scouting.oppTeamAbbr})
              </div>
              <div className="space-y-2">
                {scouting.oppTopPlayers.map(({ player, ppg, rpg, apg }) => (
                  <div
                    key={player.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#090B10] border border-slate-800/80 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-white">
                        {player.firstName} {player.lastName}
                      </span>{' '}
                      <span className="text-slate-400">
                        {player.position} · {player.archetype}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-right">
                      <span className="text-amber-400 font-bold mr-2">{player.overall} OVR</span>
                      <span className="text-slate-300">
                        {ppg}p / {rpg}r / {apg}a
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // STAGE 2: WATCHABLE LIVE GAME CENTER
  // ============================================================================
  if (stage === 'LIVE' && liveBox) {
    const curHome = currentEvent?.homeScore ?? 0;
    const curAway = currentEvent?.awayScore ?? 0;
    const curPeriod = currentEvent?.period ?? 1;
    const curClock =
      currentEvent?.clock ??
      (liveBox.league === 'NBA'
        ? '12:00'
        : liveBox.league === 'INTL'
        ? '10:00'
        : liveBox.league === 'HS'
        ? '8:00'
        : '20:00');
    const periodLabel =
      liveBox.league === 'NCAA'
        ? curPeriod <= 2
          ? `${curPeriod}H`
          : `OT${curPeriod - 2}`
        : curPeriod <= 4
        ? `Q${curPeriod}`
        : `OT${curPeriod - 4}`;

    const myFinalLine = [...liveBox.home.players, ...liveBox.away.players].find(
      (p) => p.playerId === state.myPlayer.playerId,
    );
    const progress = totalEvents > 0 ? (eventIndex + 1) / totalEvents : 0;

    return (
      <div className="space-y-4">
        {/* Live Broadcast Scoreboard */}
        <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4">
          <div className="grid grid-cols-3 items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="text-left">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Away · {liveBox.awayScheme ?? 'Man-to-Man'}
                </div>
                <div className="font-display text-2xl font-bold text-white">
                  {liveBox.away.teamName}
                </div>
              </div>
              <div className="ml-auto font-display text-4xl font-extrabold font-mono tabular-nums text-white">
                {curAway}
              </div>
            </div>

            <div className="text-center border-x border-slate-800 px-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-amber-400">
                <Activity className="w-3.5 h-3.5" />
                {periodLabel} · {curClock}
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-amber-500 transition-all duration-200"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {liveBox.competitionType} · Seed #{liveBox.seed}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="font-display text-4xl font-extrabold font-mono tabular-nums text-white">
                {curHome}
              </div>
              <div className="ml-auto text-right">
                <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Home · {liveBox.homeScheme ?? 'Man-to-Man'}
                </div>
                <div className="font-display text-2xl font-bold text-white">
                  {liveBox.home.teamName}
                </div>
              </div>
            </div>
          </div>

          {/* Playback Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-slate-800/80">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Pause' : 'Play'}
              </button>
              <button
                onClick={() => setEventIndex((i) => Math.min(totalEvents - 1, i + 1))}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
              >
                Step +1
              </button>
              <button
                onClick={() => finalizeGame(liveBox)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Sim to Final
              </button>
            </div>

            <div className="flex items-center gap-1 bg-[#090B10] border border-slate-800 rounded-lg p-1">
              {(['Possession', 'Play-by-Play', 'Key Moments', 'Period', 'Instant'] as PlaybackSpeed[]).map(
                (sp) => (
                  <button
                    key={sp}
                    onClick={() => {
                      setSpeed(sp);
                      if (sp === 'Instant') finalizeGame(liveBox);
                    }}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                      speed === sp
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sp}
                  </button>
                ),
              )}
            </div>
          </div>
        </div>

        {/* Halftime Coach Influence Drawer */}
        {halftimePaused && (
          <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 text-amber-300 font-display text-base font-bold uppercase tracking-wider">
                <MessageSquare className="w-4 h-4" />
                Halftime Locker-Room Adjustment
              </div>
              <span className="text-xs text-slate-300">
                Coach Trust: <strong className="text-amber-300">{Math.round(state.myPlayer.coachTrust)}/100</strong>
              </span>
            </div>
            <p className="text-xs text-slate-300 mb-3">
              Talk with your head coach at the break to adjust your approach or defensive look for the second half.
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <button
                onClick={() =>
                  handleCoachAdjustment('Prioritize Scoring & Attack Rim', {
                    offensiveRole: 'Prioritize Scoring',
                    personalFocus: 'Attack the Basket',
                  })
                }
                className="px-3 py-2 rounded-lg bg-[#11151E] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white text-left"
              >
                Ask for More Touches
              </button>
              <button
                onClick={() =>
                  handleCoachAdjustment('Create for Teammates', {
                    offensiveRole: 'Create for Teammates',
                    personalFocus: 'Limit Turnovers',
                  })
                }
                className="px-3 py-2 rounded-lg bg-[#11151E] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white text-left"
              >
                Shift to Playmaking
              </button>
              <button
                onClick={() =>
                  handleCoachAdjustment('Switch to Zone 2-3', {
                    defensiveScheme: 'Zone 2-3',
                  })
                }
                className="px-3 py-2 rounded-lg bg-[#11151E] hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white text-left"
              >
                Suggest Zone 2-3 Look
              </button>
              <button
                onClick={() => {
                  setHalftimePaused(false);
                  setIsPlaying(true);
                }}
                className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Stay the Course & Resume
              </button>
            </div>
          </div>
        )}

        {coachFeedback && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-4 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{coachFeedback}</span>
          </div>
        )}

        {/* Live Play-by-Play + Live Shot Chart */}
        <div className="grid lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 bg-[#11151E] border border-slate-800 rounded-xl p-4 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                Live Play-by-Play Feed
              </h3>
              {myFinalLine && (
                <span className="text-xs font-mono text-amber-400 tabular-nums">
                  {user?.lastName} Pace: ~{Math.round(myFinalLine.points * progress)} PTS /{' '}
                  {Math.round(myFinalLine.assists * progress)} AST
                </span>
              )}
            </div>
            <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
              {visibleEvents.map((ev) => (
                <div
                  key={ev.id}
                  className={`px-3 py-2 rounded-lg border text-xs flex items-start gap-2.5 ${
                    ev.type === 'highlight' || ev.isKeyMoment
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-100'
                      : ev.type === 'score'
                      ? 'bg-[#090B10] border-slate-800 text-slate-200'
                      : ev.type === 'turnover' || ev.type === 'foul'
                      ? 'bg-[#090B10] border-rose-950/60 text-slate-300'
                      : 'bg-[#090B10]/60 border-slate-800/60 text-slate-400'
                  }`}
                >
                  <span className="font-mono text-[10px] text-slate-400 shrink-0 w-14 tabular-nums">
                    P{ev.period} {ev.clock}
                  </span>
                  <div className="flex-1 leading-snug">
                    <span className="font-semibold text-amber-400 mr-1.5">{ev.teamAbbr}</span>
                    {ev.text}
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-slate-300 shrink-0 tabular-nums">
                    {ev.awayScore}-{ev.homeScore}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setShotScope('ALL')}
                className={`px-3 py-1 rounded-md text-xs font-semibold ${
                  shotScope === 'ALL'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                All Game Shots
              </button>
              <button
                onClick={() => setShotScope('USER')}
                className={`px-3 py-1 rounded-md text-xs font-semibold ${
                  shotScope === 'USER'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                MyPLAYER Shots Only
              </button>
            </div>
            <HalfCourtShotChart
              shots={visibleShots}
              title={shotScope === 'USER' ? `${user?.firstName} ${user?.lastName} Live Shots` : 'Live Court Shot Chart'}
              compact
              showZoneTable={false}
            />
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // STAGE 3: POSTGAME REPORT & FILM ROOM
  // ============================================================================
  if (stage === 'POSTGAME' && liveBox && postgameReport) {
    const myLine = [...liveBox.home.players, ...liveBox.away.players].find(
      (p) => p.playerId === state.myPlayer.playerId,
    );
    const userIsHome = liveBox.home.teamId === user?.teamId;
    const myBox = userIsHome ? liveBox.home : liveBox.away;
    const oppBox = userIsHome ? liveBox.away : liveBox.home;
    const won = myBox.points > oppBox.points;

    return (
      <div className="space-y-5">
        {/* Final Score & Performance Grade */}
        <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-amber-400">
                Final · {liveBox.competitionType} · {liveBox.date}
              </div>
              <h2 className="font-display text-3xl font-extrabold text-white mt-1">
                {liveBox.away.teamName} <span className="font-mono">{liveBox.away.points}</span> –{' '}
                <span className="font-mono">{liveBox.home.points}</span> {liveBox.home.teamName}
              </h2>
              <p className="text-sm text-slate-300 mt-1">{postgameReport.mediaHeadline}</p>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-center px-4 py-2 rounded-xl bg-[#090B10] border border-slate-800">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Game Grade</div>
                <div
                  className={`font-display text-3xl font-extrabold ${
                    postgameReport.grade.startsWith('A')
                      ? 'text-emerald-400'
                      : postgameReport.grade.startsWith('B')
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {postgameReport.grade}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => {
                    setStage('PREGAME');
                    onPrepareNextGame();
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
                >
                  Next Game Day
                </button>
                <button
                  onClick={onReturnHome}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors"
                >
                  Return to Career Home
                </button>
              </div>
            </div>
          </div>

          {myLine && (
            <div className="grid grid-cols-3 sm:grid-cols-7 gap-2 mt-4 pt-4 border-t border-slate-800/80 font-mono tabular-nums text-center">
              {[
                ['PTS', myLine.points],
                ['REB', myLine.rebounds],
                ['AST', myLine.assists],
                ['STL', myLine.steals],
                ['BLK', myLine.blocks],
                ['FG', `${myLine.fgm}-${myLine.fga}`],
                ['3PT', `${myLine.tpm}-${myLine.tpa}`],
              ].map(([label, val]) => (
                <div key={String(label)} className="bg-[#090B10] border border-slate-800 rounded-lg py-2">
                  <div className="text-[10px] font-sans uppercase text-slate-400">{label}</div>
                  <div className="text-base font-bold text-white">{val}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Film Room + Coach/Media + Press Conference */}
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            {/* Evidence-Based Film Room */}
            <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Film className="w-4 h-4 text-amber-400" />
                  <h3 className="font-display text-base font-bold uppercase tracking-wider text-white">
                    Postgame Film Room Breakdown
                  </h3>
                </div>
                <button
                  onClick={() => onOpenBoxScore(liveBox)}
                  className="text-xs text-amber-400 hover:underline font-semibold"
                >
                  Open Full Box Score
                </button>
              </div>
              <p className="text-xs text-slate-300 mb-3">{postgameReport.gradeSummary}</p>
              <ul className="space-y-2">
                {(liveBox.filmRoomNotes ?? []).map((note, idx) => (
                  <li
                    key={idx}
                    className="text-xs text-slate-200 bg-[#090B10] border border-slate-800 rounded-lg px-3 py-2 flex items-start gap-2"
                  >
                    <Target className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
              <div className="grid grid-cols-3 gap-2 mt-3 text-xs font-mono tabular-nums text-center">
                <div className="bg-[#090B10] border border-slate-800 rounded-lg p-2">
                  <div className="text-[10px] font-sans text-slate-400">Lead Changes</div>
                  <div className="font-bold text-white">{liveBox.leadChanges ?? 0}</div>
                </div>
                <div className="bg-[#090B10] border border-slate-800 rounded-lg p-2">
                  <div className="text-[10px] font-sans text-slate-400">Paint Pts (You/Opp)</div>
                  <div className="font-bold text-white">
                    {myBox.pointsInPaint} / {oppBox.pointsInPaint}
                  </div>
                </div>
                <div className="bg-[#090B10] border border-slate-800 rounded-lg p-2">
                  <div className="text-[10px] font-sans text-slate-400">Result</div>
                  <div className={`font-bold ${won ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {won ? 'VICTORY' : 'DEFEAT'}
                  </div>
                </div>
              </div>
            </div>

            {/* Final Shot Chart */}
            <div className="space-y-2">
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => setShotScope('ALL')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold ${
                    shotScope === 'ALL'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  All Game Shots
                </button>
                <button
                  onClick={() => setShotScope('USER')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold ${
                    shotScope === 'USER'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  MyPLAYER Shots Only
                </button>
              </div>
              <HalfCourtShotChart
                shots={
                  shotScope === 'USER' && user
                    ? (liveBox.shots ?? []).filter((s) => s.playerId === user.id)
                    : liveBox.shots ?? []
                }
                title={
                  shotScope === 'USER'
                    ? `${user?.firstName} ${user?.lastName} — Game Shot Chart`
                    : 'Game Shot Chart & Zone Breakdown'
                }
                subtitle={`Seed #${liveBox.seed} · Verified simulated attempts`}
              />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            {/* Coach & Locker Room Reaction */}
            <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-sky-400" />
                <h3 className="font-display text-base font-bold uppercase tracking-wider text-white">
                  Coach & Locker-Room Evaluation
                </h3>
              </div>
              <div className="bg-[#090B10] border border-slate-800 rounded-lg p-3 text-xs text-slate-200 leading-relaxed">
                {postgameReport.coachQuote}
              </div>
              <div className="text-xs text-slate-400 leading-relaxed">
                {postgameReport.teammateReaction}
              </div>
            </div>

            {/* Postgame Highlights */}
            {liveBox.highlights && liveBox.highlights.length > 0 && (
              <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <h3 className="font-display text-base font-bold uppercase tracking-wider text-white">
                    Key Highlights
                  </h3>
                </div>
                {liveBox.highlights.map((h) => (
                  <div
                    key={h.id}
                    className="bg-[#090B10] border border-slate-800 rounded-lg px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between text-amber-400 font-semibold">
                      <span>{h.label}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        P{h.period} {h.clock}
                      </span>
                    </div>
                    <p className="text-slate-300 mt-0.5">{h.description}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Postgame Press Conference */}
            <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-400" />
                <h3 className="font-display text-base font-bold uppercase tracking-wider text-white">
                  Postgame Press Conference
                </h3>
              </div>
              <p className="text-xs text-slate-300 italic">"{postgameReport.interviewQuestion}"</p>
              {interviewDone ? (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                  Response logged ({interviewDone}). Personality and reputation updated.
                </div>
              ) : (
                <div className="space-y-2">
                  {postgameReport.interviewOptions.map((opt) => (
                    <button
                      key={opt.tone}
                      onClick={() => {
                        setInterviewDone(opt.tone);
                        onInterviewChoice(opt.tone);
                      }}
                      className="w-full text-left p-3 rounded-lg bg-[#090B10] hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/50 transition-colors"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-white">
                        <span>{opt.label}</span>
                        <span className="text-[11px] text-amber-400">{opt.effectNote}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">{opt.quote}</p>
                    </button>
                  ))}
                </div>
              )}

              <button
                onClick={() => setShowFullBox((v) => !v)}
                className="w-full py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors"
              >
                {showFullBox ? 'Hide Quick Box Summary' : 'Toggle Quick Box Summary'}
              </button>
              {showFullBox && (
                <div className="text-xs font-mono tabular-nums bg-[#090B10] border border-slate-800 rounded-lg p-3 space-y-1">
                  <div className="flex justify-between text-slate-300">
                    <span>{liveBox.away.teamAbbr} FG / 3PT</span>
                    <span>
                      {liveBox.away.fgm}-{liveBox.away.fga} / {liveBox.away.tpm}-{liveBox.away.tpa}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>{liveBox.home.teamAbbr} FG / 3PT</span>
                    <span>
                      {liveBox.home.fgm}-{liveBox.home.fga} / {liveBox.home.tpm}-{liveBox.home.tpa}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Game MVP</span>
                    <span className="text-amber-400 font-sans font-semibold">{liveBox.mvpPlayerName}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
