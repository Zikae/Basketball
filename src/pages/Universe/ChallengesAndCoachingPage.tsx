import React, { useState } from 'react';
import { Award, Briefcase, CheckCircle2, Flame, GitFork, Play, Plus, Trophy } from 'lucide-react';
import { CoachingStyle, CompetitionRulesetId, GameBoxScore } from '../../types/basketball';
import {
  ChallengeDefinition,
  ChallengeRunRecord,
  CoachingCareerState,
  CoachingLevel,
} from '../../types/universe';
import {
  acceptCoachJobOffer,
  createInitialCoachingCareer,
  CURATED_CHALLENGES,
  runChallengeAttempt,
  simulateCoachingCareerSeason,
} from '../../engine/challenges/challengeAndCoachingEngine';

interface ChallengesAndCoachingPageProps {
  challengeRuns: ChallengeRunRecord[];
  customChallenges: ChallengeDefinition[];
  coachingCareer: CoachingCareerState;
  onRecordChallengeRun: (run: ChallengeRunRecord, boxes: GameBoxScore[]) => void;
  onAddCustomChallenge: (ch: ChallengeDefinition) => void;
  onUpdateCoaching: (next: CoachingCareerState) => void;
}

export const ChallengesAndCoachingPage: React.FC<ChallengesAndCoachingPageProps> = ({
  challengeRuns,
  customChallenges,
  coachingCareer,
  onRecordChallengeRun,
  onAddCustomChallenge,
  onUpdateCoaching,
}) => {
  const [section, setSection] = useState<'challenges' | 'coaching'>('challenges');
  const [seedCounter, setSeedCounter] = useState(1);

  // Custom Challenge form
  const [chTitle, setChTitle] = useState('Zero-3PT Throwback Championship');
  const [chRuleset, setChRuleset] = useState<CompetitionRulesetId>('ERA_1970S_PRE3PT');
  const [chDifficulty, setChDifficulty] = useState<ChallengeDefinition['difficulty']>('All-Star');

  // New Coaching Career form
  const [coachNameInput, setCoachNameInput] = useState(coachingCareer.coachName);
  const [coachPhilInput, setCoachPhilInput] = useState<CoachingStyle>(coachingCareer.philosophy);
  const [coachStartLevel, setCoachStartLevel] = useState<CoachingLevel>(coachingCareer.currentLevel);

  const allChallenges = [...customChallenges, ...CURATED_CHALLENGES];

  const handleRunChallenge = (ch: ChallengeDefinition) => {
    const { run, boxes } = runChallengeAttempt(ch, 900 + seedCounter * 37);
    setSeedCounter((c) => c + 1);
    onRecordChallengeRun(run, boxes);
  };

  const handleCreateCustomChallenge = () => {
    if (!chTitle.trim()) return;
    const ch: ChallengeDefinition = {
      id: `ch_custom_${Date.now()}`,
      title: chTitle.trim(),
      category: 'CUSTOM',
      difficulty: chDifficulty,
      summary: `User-authored custom challenge under ${chRuleset} competition rules.`,
      startingContext: `Custom Challenge · ${chRuleset}`,
      rulesetId: chRuleset,
      seasonLimit: 1,
      objectives: [
        { id: 'c_w', label: 'Win at least 10 games in the challenge slate', metric: 'WINS', targetValue: 10, weight: 40 },
        { id: 'c_ch', label: 'Win the Championship Finale', metric: 'CHAMPIONSHIP', targetValue: 1, weight: 40 },
        { id: 'c_nr', label: 'Finish with +2.0 Net Rating', metric: 'NET_RATING', targetValue: 2.0, weight: 20 },
      ],
      provenanceClass: 'user_created',
    };
    onAddCustomChallenge(ch);
  };

  const handleSimCoachSeason = () => {
    const next = simulateCoachingCareerSeason(coachingCareer, 600 + seedCounter * 29);
    setSeedCounter((c) => c + 1);
    onUpdateCoaching(next);
  };

  const handleResetCoachCareer = () => {
    onUpdateCoaching(createInitialCoachingCareer(coachNameInput.trim() || 'Coach Vance', coachPhilInput, coachStartLevel));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">
            Challenge Mode &amp; Coaching Career
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Multi-Factor Rubric Scenarios · Custom Challenge Builder · Cross-Ecosystem Coaching Career (HS → NCAA → WNBA → EuroLeague → NBA → Olympics)
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-700 overflow-hidden text-xs font-semibold shrink-0">
          <button
            onClick={() => setSection('challenges')}
            className={`px-4 py-2 cursor-pointer transition ${
              section === 'challenges' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300'
            }`}
          >
            Challenge Mode ({allChallenges.length})
          </button>
          <button
            onClick={() => setSection('coaching')}
            className={`px-4 py-2 cursor-pointer transition ${
              section === 'coaching' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300'
            }`}
          >
            Coaching Career Mode
          </button>
        </div>
      </div>

      {/* CHALLENGES SECTION */}
      {section === 'challenges' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {allChallenges.map((ch) => (
                <div key={ch.id} className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-amber-400 font-semibold">{ch.difficulty}</span>
                      <span className="font-mono text-slate-500">{ch.rulesetId}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-100">{ch.title}</h3>
                    <p className="text-xs text-slate-400">{ch.summary}</p>
                    <div className="pt-2 space-y-1 text-[11px] text-slate-300">
                      {ch.objectives.map((o) => (
                        <div key={o.id}>• {o.label} ({o.weight} pts)</div>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={() => handleRunChallenge(ch)}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Attempt Challenge &amp; Grade Rubric
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="xl:col-span-5 space-y-4">
            {/* Custom Challenge Creator */}
            <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Plus className="w-4 h-4 text-amber-400" />
                Create Custom Challenge Scenario
              </h2>
              <input
                value={chTitle}
                onChange={(e) => setChTitle(e.target.value)}
                placeholder="Challenge Title"
                className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={chRuleset}
                  onChange={(e) => setChRuleset(e.target.value as CompetitionRulesetId)}
                  className="px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  <option value="NBA_PRO">NBA_PRO</option>
                  <option value="WNBA_PRO">WNBA_PRO</option>
                  <option value="NCAA_D1">NCAA_D1</option>
                  <option value="FIBA_NATIONAL_TEAM">FIBA_NATIONAL_TEAM</option>
                  <option value="ERA_1970S_PRE3PT">ERA_1970S_PRE3PT</option>
                  <option value="ERA_2000S_DEADBALL">ERA_2000S_DEADBALL</option>
                </select>
                <select
                  value={chDifficulty}
                  onChange={(e) => setChDifficulty(e.target.value as ChallengeDefinition['difficulty'])}
                  className="px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100"
                >
                  <option value="Pro">Pro</option>
                  <option value="All-Star">All-Star</option>
                  <option value="Hall of Fame">Hall of Fame</option>
                  <option value="Legend">Legend</option>
                </select>
              </div>
              <button
                onClick={handleCreateCustomChallenge}
                className="w-full py-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold cursor-pointer"
              >
                Save Custom Challenge
              </button>
            </div>

            {/* Completed Runs & Rubric History */}
            <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-emerald-400" />
                Challenge Scorecard History ({challengeRuns.length})
              </h2>
              {challengeRuns.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Attempt any challenge on the left to inspect its multi-factor rubric breakdown (Wins, Net Rating, Cap Compliance, Postseason &amp; Finals).
                </p>
              ) : (
                <div className="space-y-3 max-h-[420px] overflow-y-auto">
                  {challengeRuns.map((r) => (
                    <div key={r.id} className="p-3 rounded bg-slate-950/70 border border-slate-800 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-100">{r.challengeTitle}</span>
                        <span className={`font-mono tabular-nums font-bold ${r.passed ? 'text-emerald-400' : 'text-amber-400'}`}>
                          Grade {r.grade} · {r.rubricScore}/100
                        </span>
                      </div>
                      <div className="text-slate-400">{r.narrativeRecap}</div>
                      <div className="space-y-1 pt-1 border-t border-slate-800/80">
                        {r.objectiveResults.map((obj, idx) => (
                          <div key={idx} className="flex items-center justify-between text-[11px]">
                            <span className={obj.achieved ? 'text-emerald-300' : 'text-slate-500'}>
                              {obj.achieved ? '✓' : '✕'} {obj.label}
                            </span>
                            <span className="text-slate-400 font-mono">{obj.detail}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* COACHING CAREER SECTION */}
      {section === 'coaching' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 space-y-4">
            <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs text-amber-400 font-semibold">{coachingCareer.currentLeagueLabel}</div>
                  <h2 className="text-lg font-bold text-slate-100">{coachingCareer.coachName}</h2>
                  <p className="text-xs text-slate-400">
                    {coachingCareer.currentTeamName} · {coachingCareer.philosophy} · Age {coachingCareer.age}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-2xl font-bold text-emerald-400">{coachingCareer.reputation}</div>
                  <div className="text-[10px] text-slate-500">REP</div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center bg-slate-950/60 border border-slate-800 rounded p-3 font-mono tabular-nums text-xs">
                <div>
                  <div className="text-slate-500">Record</div>
                  <div className="font-bold text-slate-100 mt-0.5">
                    {coachingCareer.careerWins}–{coachingCareer.careerLosses}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Titles</div>
                  <div className="font-bold text-amber-300 mt-0.5">{coachingCareer.championships}</div>
                </div>
                <div>
                  <div className="text-slate-500">Tactical</div>
                  <div className="font-bold text-sky-400 mt-0.5">{coachingCareer.tacticalIQ}</div>
                </div>
                <div>
                  <div className="text-slate-500">Dev</div>
                  <div className="font-bold text-emerald-400 mt-0.5">{coachingCareer.playerDevSkill}</div>
                </div>
              </div>

              <button
                onClick={handleSimCoachSeason}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                <Flame className="w-4 h-4" />
                Simulate Coaching Season &amp; Generate Job Market
              </button>

              <div className="pt-3 border-t border-slate-800 space-y-2 text-xs">
                <div className="font-semibold text-slate-300">Start Fresh Coaching Path</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={coachNameInput}
                    onChange={(e) => setCoachNameInput(e.target.value)}
                    className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  />
                  <select
                    value={coachStartLevel}
                    onChange={(e) => setCoachStartLevel(e.target.value as CoachingLevel)}
                    className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  >
                    <option value="HIGH_SCHOOL">High School HC</option>
                    <option value="NCAA_ASSISTANT">NCAA Assistant</option>
                    <option value="NCAA_HEAD_COACH">NCAA Head Coach</option>
                    <option value="WNBA_HEAD_COACH">WNBA Head Coach</option>
                    <option value="INTL_HEAD_COACH">EuroLeague HC</option>
                    <option value="NBA_HEAD_COACH">NBA Head Coach</option>
                    <option value="NATIONAL_TEAM">National Team HC</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <select
                    value={coachPhilInput}
                    onChange={(e) => setCoachPhilInput(e.target.value as CoachingStyle)}
                    className="flex-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  >
                    <option value="Motion Offense">Motion Offense</option>
                    <option value="Fast Pace">Fast Pace</option>
                    <option value="Defensive Pressure">Defensive Pressure</option>
                    <option value="Pick-and-Roll Heavy">Pick-and-Roll Heavy</option>
                    <option value="Switch-Heavy Defense">Switch-Heavy Defense</option>
                  </select>
                  <button
                    onClick={handleResetCoachCareer}
                    className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
                  >
                    Launch New Coach
                  </button>
                </div>
              </div>
            </div>

            {/* Coaching Tree */}
            <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-2.5">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <GitFork className="w-4 h-4 text-sky-400" />
                Coaching Tree (Mentors, Peers &amp; Proteges)
              </h3>
              <div className="divide-y divide-slate-800/70">
                {coachingCareer.coachingTree.map((m) => (
                  <div key={m.id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-medium text-slate-100">
                        {m.name} <span className="text-amber-400">· {m.relation}</span>
                      </div>
                      <div className="text-slate-400">{m.currentRole} · {m.philosophy}</div>
                    </div>
                    <span className="font-mono tabular-nums text-slate-300">{m.titles} Titles</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="xl:col-span-7 space-y-4">
            {/* Cross-Ecosystem Job Offers */}
            <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-emerald-400" />
                Active Coaching Job Offers ({coachingCareer.jobOffers.length})
              </h2>
              {coachingCareer.jobOffers.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Simulate a coaching season to build reputation and unlock head-coaching job offers across NCAA D1, WNBA, EuroLeague, NBA, and National Teams.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {coachingCareer.jobOffers.map((offer) => (
                    <div key={offer.id} className="p-3.5 rounded bg-slate-950/60 border border-slate-800 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-sky-400 font-semibold">{offer.leagueLabel}</span>
                        <span className="font-mono tabular-nums text-emerald-400">
                          ${(offer.annualSalaryK / 1000).toFixed(2)}M/yr · {offer.years}y
                        </span>
                      </div>
                      <div className="font-bold text-slate-100 text-sm">{offer.teamName}</div>
                      <div className="text-slate-400">{offer.expectations}</div>
                      <button
                        onClick={() => onUpdateCoaching(acceptCoachJobOffer(coachingCareer, offer.id))}
                        className="w-full py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                      >
                        Accept Head Coaching Offer
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Season Ledger */}
            <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                Coaching Career Resume
              </h2>
              {coachingCareer.history.length === 0 ? (
                <p className="text-xs text-slate-400">No seasons completed yet.</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-400 border-b border-slate-800">
                      <th className="py-2">Season</th>
                      <th className="py-2">Team</th>
                      <th className="py-2 text-right">W–L</th>
                      <th className="py-2 text-right">Postseason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {coachingCareer.history.map((h, i) => (
                      <tr key={i}>
                        <td className="py-2 font-mono tabular-nums text-slate-400">{h.seasonLabel}</td>
                        <td className="py-2 text-slate-100">{h.teamName}</td>
                        <td className="py-2 text-right font-mono tabular-nums text-slate-200">{h.wins}–{h.losses}</td>
                        <td className="py-2 text-right text-emerald-400 flex items-center justify-end gap-1">
                          {h.postseason.includes('Champion') && <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />}
                          {h.postseason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
