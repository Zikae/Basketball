import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  Dumbbell,
  Flame,
  GraduationCap,
  HeartHandshake,
  MessageSquare,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { CareerState, TrainingFocus } from '../../types/basketball';
import {
  CoachConversationTopic,
  ensureCareerLife,
  TeammateInteractionType,
  WeeklyActivityType,
} from '../../engine/career/careerLifeEngine';

type LifeTab = 'weekly' | 'locker' | 'offcourt' | 'storylines';

interface CareerLifePageProps {
  state: CareerState;
  onWeeklyActivity: (activity: WeeklyActivityType) => string;
  onSetTrainingFocus: (focus: TrainingFocus) => void;
  onCoachTalk: (topic: CoachConversationTopic) => string;
  onTeammateInteract: (personId: string, action: TeammateInteractionType) => string;
  onResolveStoryline: (storylineId: string, choiceId: string) => string;
  onSignBrandDeal: (dealId: string) => { message: string; signed: boolean };
}

const TRAINING_FOCUSES: TrainingFocus[] = [
  'Balanced',
  'Shooting Specialist',
  'Finishing Craft',
  'Playmaking IQ',
  'Defensive Lockdown',
  'Physical Conditioning',
  'Recovery First',
];

export const CareerLifePage: React.FC<CareerLifePageProps> = ({
  state,
  onWeeklyActivity,
  onSetTrainingFocus,
  onCoachTalk,
  onTeammateInteract,
  onResolveStoryline,
  onSignBrandDeal,
}) => {
  const [tab, setTab] = useState<LifeTab>('weekly');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [coachReply, setCoachReply] = useState<string | null>(null);

  const life = useMemo(() => ensureCareerLife(state), [state]);
  const user = state.players[state.myPlayer.playerId];
  const isCollege = user?.league === 'NCAA';
  const activeStorylines = life.storylines.filter((s) => s.status === 'Active');
  const resolvedStorylines = life.storylines.filter((s) => s.status === 'Resolved');

  const allActivities: {
    id: WeeklyActivityType;
    title: string;
    effect: string;
    fatigue: string;
    collegeOnly?: boolean;
  }[] = [
    {
      id: 'team_practice',
      title: 'Team Practice & Scrimmage',
      effect: '+7 Readiness · +4 Chemistry · +2.5 Coach Trust',
      fatigue: '+7 Fatigue',
    },
    {
      id: 'shooting_drill',
      title: 'Game-Speed Shooting Lab',
      effect: '+6 Readiness · +5 Confidence',
      fatigue: '+6 Fatigue',
    },
    {
      id: 'finishing_drill',
      title: 'Contact Finishing & Footwork',
      effect: '+6 Readiness · +4 Confidence',
      fatigue: '+8 Fatigue',
    },
    {
      id: 'playmaking_film',
      title: 'Opponent Film & Read Study',
      effect: '+8 Readiness · +4 Composure · +2 Trust',
      fatigue: '+1 Fatigue',
    },
    {
      id: 'defensive_grind',
      title: 'Defensive Shell & Closeouts',
      effect: '+3.5 Coach Trust · +5 Readiness · +2 Chemistry',
      fatigue: '+8 Fatigue',
    },
    {
      id: 'recovery',
      title: 'Recovery, Mobility & Ice Bath',
      effect: '-16 Fatigue · +5 Readiness',
      fatigue: 'Restorative',
    },
    {
      id: 'academic_study',
      title: 'Academic Study Hall',
      effect: '+0.12 GPA · +1.5 Coach Trust',
      fatigue: '0 Fatigue',
      collegeOnly: true,
    },
    {
      id: 'media_brand',
      title: isCollege ? 'Campus Media & NIL Event' : 'National Media & Brand Event',
      effect: '+4.5 Popularity · +2 Reputation · +2 Confidence',
      fatigue: '+3 Fatigue',
    },
  ];
  const activities = allActivities.filter((a) => !a.collegeOnly || isCollege);

  const coachEntry = life.relationships.find((r) => r.personId.startsWith('coach_'));
  const teammates = life.relationships.filter((r) => !r.personId.startsWith('coach_'));

  return (
    <div className="space-y-5">
      {/* Header Status Strip */}
      <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-amber-400">
              {isCollege ? 'NCAA Student-Athlete Life' : 'NBA Pro Lifestyle & Locker Room'} · {state.currentDate}
            </div>
            <h1 className="font-display text-2xl font-extrabold text-white uppercase tracking-wide mt-0.5">
              Career Life & Preparation Hub
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Manage weekly training vs fatigue, coach trust, locker-room chemistry, {isCollege ? 'academics & NIL deals' : 'your agent & endorsements'}, and active storylines.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono tabular-nums text-center">
            {[
              ['Readiness', life.readiness, 'text-emerald-400'],
              ['Confidence', life.confidence, 'text-amber-400'],
              ['Chemistry', life.teamChemistry, 'text-sky-400'],
              ['Fatigue', user?.fatigue ?? 0, (user?.fatigue ?? 0) >= 35 ? 'text-rose-400' : 'text-slate-200'],
            ].map(([label, val, color]) => (
              <div key={String(label)} className="bg-[#090B10] border border-slate-800 rounded-lg px-3.5 py-2">
                <div className="text-[10px] font-sans uppercase text-slate-400">{label}</div>
                <div className={`text-lg font-bold ${color}`}>{val}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Single-row Tab Bar */}
        <div className="flex flex-nowrap overflow-x-auto gap-2 mt-4 pt-4 border-t border-slate-800/80">
          {[
            { id: 'weekly' as const, label: `Weekly Prep (${life.weeklyActionsRemaining} Left)`, icon: Calendar },
            { id: 'locker' as const, label: 'Coach & Locker Room', icon: Users },
            {
              id: 'offcourt' as const,
              label: isCollege ? 'Academics & NIL' : 'Agent & Endorsements',
              icon: isCollege ? GraduationCap : Briefcase,
            },
            {
              id: 'storylines' as const,
              label: `Storylines & Goals${activeStorylines.length > 0 ? ` (${activeStorylines.length})` : ''}`,
              icon: Flame,
            },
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

      {feedback && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-4 py-2.5 text-xs text-emerald-300 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback}
          </span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white ml-4">
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: WEEKLY PREP & TRAINING */}
      {tab === 'weekly' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Dumbbell className="w-4 h-4 text-amber-400" />
                <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                  Pre-Game Weekly Activities
                </h2>
              </div>
              <span className="text-xs font-mono text-amber-400 tabular-nums">
                {life.weeklyActionsRemaining} / 3 Slots Remaining Before Next Game
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {activities.map((act) => (
                <button
                  key={act.id}
                  disabled={life.weeklyActionsRemaining <= 0}
                  onClick={() => setFeedback(onWeeklyActivity(act.id))}
                  className="text-left p-3.5 rounded-xl bg-[#090B10] border border-slate-800 hover:border-amber-500/60 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{act.title}</span>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">{act.fatigue}</span>
                  </div>
                  <div className="text-xs text-amber-400/90 mt-1">{act.effect}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                Season Training Focus
              </h3>
              <p className="text-xs text-slate-400">
                Sets your staff&apos;s ongoing drill emphasis between games.
              </p>
              <select
                value={life.trainingFocus}
                onChange={(e) => onSetTrainingFocus(e.target.value as TrainingFocus)}
                className="w-full bg-[#090B10] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
              >
                {TRAINING_FOCUSES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <div className="text-xs text-slate-400 pt-1">
                Personality Identity: <strong className="text-white">{life.personality}</strong>
              </div>
            </div>

            <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-2.5">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                Recent Preparation Log
              </h3>
              {life.weeklyLog.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Complete practice, film, or recovery sessions to log your weekly routine.
                </p>
              ) : (
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {life.weeklyLog.slice(0, 8).map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-lg bg-[#090B10] border border-slate-800/80 text-xs"
                    >
                      <div className="flex items-center justify-between text-white font-semibold">
                        <span>{item.title}</span>
                        <span className="font-mono text-[10px] text-slate-400">{item.date}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{item.summary}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COACH & LOCKER ROOM */}
      {tab === 'locker' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-amber-400" />
                <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                  Head Coach Office
                </h2>
              </div>
              <span className="text-xs font-mono text-amber-400 tabular-nums">
                Trust {Math.round(state.myPlayer.coachTrust)}/100
              </span>
            </div>

            <div className="p-3 rounded-lg bg-[#090B10] border border-slate-800 text-xs">
              <div className="font-semibold text-white">{coachEntry?.name ?? 'Head Coach'}</div>
              <div className="text-slate-400 mt-0.5">
                Current Role:{' '}
                <strong className="text-amber-300">
                  {isCollege ? state.myPlayer.collegeRole : state.myPlayer.nbaRole}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'ask_role' as const, label: 'Ask About Role' },
                { id: 'ask_improve' as const, label: 'What to Improve?' },
                { id: 'discuss_strategy' as const, label: 'Discuss Strategy' },
                { id: 'request_start' as const, label: 'Request Starting Look' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  onClick={() => setCoachReply(onCoachTalk(btn.id))}
                  className="px-3 py-2.5 rounded-lg bg-[#090B10] hover:bg-slate-800 border border-slate-800 hover:border-amber-500/50 text-xs font-semibold text-slate-200 text-left transition-colors"
                >
                  {btn.label}
                </button>
              ))}
            </div>

            {coachReply && (
              <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-100 leading-relaxed">
                {coachReply}
              </div>
            )}

            {life.coachPromise && (
              <div className="p-3 rounded-lg bg-[#090B10] border border-slate-800 text-xs">
                <div className="text-[10px] uppercase tracking-wider text-sky-400 font-bold">
                  Active Coach Directive
                </div>
                <p className="text-slate-300 mt-1">{life.coachPromise.description}</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HeartHandshake className="w-4 h-4 text-sky-400" />
                <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                  Locker-Room Relationships
                </h2>
              </div>
              <span className="text-xs font-mono text-sky-400 tabular-nums">
                Team Chemistry {life.teamChemistry}/100
              </span>
            </div>

            <div className="space-y-2.5">
              {teammates.map((tm) => (
                <div
                  key={tm.personId}
                  className="p-3.5 rounded-xl bg-[#090B10] border border-slate-800 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">{tm.name}</span>
                      <span className="text-[11px] text-amber-400 font-medium">{tm.roleLabel}</span>
                    </div>
                    <div className="text-xs font-mono text-slate-400 mt-0.5 tabular-nums">
                      Trust {tm.trust} · Chemistry {tm.chemistry}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setFeedback(onTeammateInteract(tm.personId, 'workout'))}
                      className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200"
                    >
                      Work Out
                    </button>
                    <button
                      onClick={() => setFeedback(onTeammateInteract(tm.personId, 'film'))}
                      className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200"
                    >
                      Watch Film
                    </button>
                    <button
                      onClick={() => setFeedback(onTeammateInteract(tm.personId, 'encourage'))}
                      className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200"
                    >
                      Check In
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COLLEGE ACADEMICS & NIL / NBA AGENT & ENDORSEMENTS */}
      {tab === 'offcourt' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
            {isCollege ? (
              <>
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-emerald-400" />
                  <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                    Academic Standing & Campus Life
                  </h2>
                </div>
                <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                  <div className="bg-[#090B10] border border-slate-800 rounded-lg p-3">
                    <div className="text-[10px] font-sans uppercase text-slate-400">Cumulative GPA</div>
                    <div className="text-2xl font-bold text-emerald-400">
                      {life.academics.gpa.toFixed(2)}
                    </div>
                  </div>
                  <div className="bg-[#090B10] border border-slate-800 rounded-lg p-3">
                    <div className="text-[10px] font-sans uppercase text-slate-400">Standing</div>
                    <div className="text-sm font-sans font-bold text-white mt-1.5">
                      {life.academics.standing}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Study sessions completed: <strong className="text-white">{life.academics.studySessionsCompleted}</strong>. Keeping strong academic standing reinforces Coach Trust and eligibility throughout the NCAA season.
                </p>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-amber-400" />
                  <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                    NBA Representation & Pro Brand
                  </h2>
                </div>
                {life.agent && (
                  <div className="bg-[#090B10] border border-slate-800 rounded-xl p-4 space-y-2.5">
                    <div className="text-sm font-bold text-white">{life.agent.name}</div>
                    <div className="text-xs text-amber-400">{life.agent.style}</div>
                    <div className="grid grid-cols-3 gap-2 pt-2 font-mono text-xs tabular-nums text-center">
                      <div className="bg-[#11151E] rounded-lg p-2">
                        <div className="text-[10px] font-sans text-slate-400">Negotiation</div>
                        <div className="font-bold text-white">{life.agent.negotiation}</div>
                      </div>
                      <div className="bg-[#11151E] rounded-lg p-2">
                        <div className="text-[10px] font-sans text-slate-400">Brands</div>
                        <div className="font-bold text-white">{life.agent.brandNetwork}</div>
                      </div>
                      <div className="bg-[#11151E] rounded-lg p-2">
                        <div className="text-[10px] font-sans text-slate-400">Insight</div>
                        <div className="font-bold text-white">{life.agent.marketInsight}</div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="bg-[#090B10] border border-slate-800 rounded-lg p-3.5 text-xs space-y-1 font-mono tabular-nums">
              <div className="flex justify-between text-slate-300">
                <span className="font-sans text-slate-400">Fan Popularity</span>
                <span className="text-amber-400 font-bold">{Math.round(state.myPlayer.fanPopularity)} / 100</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span className="font-sans text-slate-400">League Reputation</span>
                <span className="text-emerald-400 font-bold">{Math.round(state.myPlayer.reputation)} / 100</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                  {isCollege ? 'College NIL Opportunities' : 'NBA Endorsement Portfolio'}
                </h2>
              </div>
              <span className="text-[11px] text-slate-400">Simulated Brand Deals</span>
            </div>

            <div className="space-y-3">
              {life.brandDeals.map((deal) => (
                <div
                  key={deal.id}
                  className={`p-4 rounded-xl border ${
                    deal.active
                      ? 'bg-emerald-500/10 border-emerald-500/40'
                      : 'bg-[#090B10] border-slate-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">
                        {deal.brandName}{' '}
                        <span className="text-xs font-normal text-slate-400">· {deal.category}</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">{deal.pitch}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-sm font-bold text-amber-400 tabular-nums">
                        {deal.annualValueK >= 1000
                          ? `$${(deal.annualValueK / 1000).toFixed(1)}M/yr`
                          : `$${deal.annualValueK}K/yr`}
                      </div>
                      <div className="text-[10px] text-slate-400">{deal.seasonsRemaining} yr term</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-800/70">
                    <span className="text-[11px] text-slate-400">{deal.requirement}</span>
                    {deal.active ? (
                      <span className="text-xs font-semibold text-emerald-400">Active Partner</span>
                    ) : (
                      <button
                        onClick={() => {
                          const res = onSignBrandDeal(deal.id);
                          setFeedback(res.message);
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
                      >
                        Sign {deal.type} Deal
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: STORYLINES & GOALS */}
      {tab === 'storylines' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400" />
                <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                  Active Career Storylines
                </h2>
              </div>

              {activeStorylines.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No pending decisions right now. Play games and advance the season to trigger new media, rivalry, and locker-room storylines.
                </p>
              ) : (
                activeStorylines.map((story) => (
                  <div
                    key={story.id}
                    className="p-4 rounded-xl bg-[#090B10] border border-amber-500/40 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white">{story.title}</span>
                      <span className="text-[11px] font-semibold text-amber-400">{story.category}</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{story.summary}</p>
                    {story.pendingPrompt && (
                      <div className="space-y-2 pt-2 border-t border-slate-800">
                        <div className="text-xs font-semibold text-white">
                          {story.pendingPrompt.question}
                        </div>
                        {story.pendingPrompt.choices.map((ch) => (
                          <button
                            key={ch.id}
                            onClick={() => setFeedback(onResolveStoryline(story.id, ch.id))}
                            className="w-full text-left p-3 rounded-lg bg-[#11151E] hover:bg-slate-800 border border-slate-800 hover:border-amber-500/60 transition-colors"
                          >
                            <div className="flex items-center justify-between text-xs font-semibold text-white">
                              <span>{ch.label}</span>
                              <span className="text-[11px] text-slate-400">{ch.tone}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}

              {resolvedStorylines.length > 0 && (
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Resolved Storylines
                  </div>
                  {resolvedStorylines.slice(0, 5).map((st) => (
                    <div
                      key={st.id}
                      className="p-3 rounded-lg bg-[#090B10] border border-slate-800/70 text-xs"
                    >
                      <div className="font-semibold text-slate-200">{st.title}</div>
                      <p className="text-slate-400 mt-0.5">{st.outcomeNote}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-400" />
              <h2 className="font-display text-base font-bold uppercase tracking-wider text-white">
                Short-Term & Season Objectives
              </h2>
            </div>

            <div className="space-y-3">
              {life.goals.map((g) => {
                const pct = Math.min(100, Math.round((g.currentValue / Math.max(1, g.targetValue)) * 100));
                return (
                  <div
                    key={g.id}
                    className={`p-3.5 rounded-xl border ${
                      g.completed
                        ? 'bg-emerald-500/10 border-emerald-500/40'
                        : 'bg-[#090B10] border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">{g.title}</span>
                      <span className="text-[10px] uppercase font-semibold text-amber-400">
                        {g.scope}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{g.description}</p>
                    <div className="mt-2.5">
                      <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-300 mb-1">
                        <span>
                          {g.currentValue} / {g.targetValue}
                        </span>
                        <span className={g.completed ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                          {g.completed ? 'COMPLETED' : `${pct}%`}
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${g.completed ? 'bg-emerald-500' : 'bg-amber-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1.5">Impact: {g.rewardText}</div>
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
