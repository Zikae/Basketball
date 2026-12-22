import React, { useState } from 'react';
import { Award, BookOpen, Clock, Newspaper, Trophy } from 'lucide-react';
import { evaluateLegacyAndHallOfFame } from '../../engine/awards/awardsEngine';
import { ensureCareerLife } from '../../engine/career/careerLifeEngine';
import { CareerState, NewsItem } from '../../types/basketball';

interface AwardsHistoryPageProps {
  state: CareerState;
  onSelectPlayer: (playerId: string) => void;
  onSelectBoxScore?: (boxScoreId: string) => void;
  onRetire: () => void;
}

type SubTab = 'awards' | 'records' | 'news' | 'timeline' | 'history';

export const AwardsHistoryPage: React.FC<AwardsHistoryPageProps> = ({
  state,
  onSelectPlayer,
  onSelectBoxScore,
  onRetire,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('awards');
  const [newsCat, setNewsCat] = useState<'ALL' | NewsItem['category']>('ALL');
  const [recordScope, setRecordScope] = useState<'ALL' | 'NCAA' | 'NBA'>('ALL');

  const user = state.players[state.myPlayer.playerId];
  const legacy = evaluateLegacyAndHallOfFame(state);
  const life = ensureCareerLife(state);

  const filteredNews = state.news.filter((n) => newsCat === 'ALL' || n.category === newsCat);
  const filteredRecords = state.records.filter(
    (r) => recordScope === 'ALL' || r.scope === recordScope,
  );

  return (
    <div className="space-y-6">
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            League Chronicle & Legacy Vault
          </div>
          <h1 className="font-display text-3xl font-extrabold text-white mt-0.5">
            Awards, Records, News & Hall of Fame
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['awards', 'Season Awards', Award],
              ['records', 'Records Book', BookOpen],
              ['news', `League Wire (${state.news.length})`, Newspaper],
              ['timeline', `Career Timeline (${life.timeline.length})`, Clock],
              ['history', 'History & Hall of Fame', Trophy],
            ] as const
          ).map(([id, lbl, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold ${
                subTab === id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0D1017] border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: AWARDS */}
      {subTab === 'awards' && (
        <div className="space-y-5">
          {state.collegeAwards.length === 0 && state.nbaAwards.length === 0 ? (
            <div className="bg-[#11151E] border border-white/10 rounded-lg p-10 text-center text-sm text-slate-400">
              End-of-season College and NBA Awards (National POY, MVP, DPOY, ROY, 6MOY, All-American, All-NBA) will appear here upon completing each season.
            </div>
          ) : (
            [...state.nbaAwards, ...state.collegeAwards].map((summary, idx) => (
              <div
                key={`${summary.league}-${summary.seasonLabel}-${idx}`}
                className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h2 className="font-display text-2xl font-bold text-white">
                    {summary.seasonLabel} {summary.league} Season Awards
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {summary.individual.map((w) => (
                    <button
                      key={w.awardName}
                      type="button"
                      onClick={() => onSelectPlayer(w.playerId)}
                      className="text-left p-4 rounded-md bg-[#0D1017] border border-white/10 hover:border-amber-500/40 transition-colors"
                    >
                      <div className="text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
                        {w.awardName}
                      </div>
                      <div className="font-display text-lg font-bold text-white mt-0.5">
                        {w.playerName}{' '}
                        <span className="text-slate-400 text-xs font-mono">({w.teamAbbr})</span>
                      </div>
                      <div className="text-xs font-mono text-slate-300 mt-1">{w.statLine}</div>
                    </button>
                  ))}
                </div>
                {summary.allTeams.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                    {summary.allTeams.map((team) => (
                      <div key={team.teamName} className="bg-[#0D1017] border border-white/5 rounded-md p-3.5">
                        <div className="text-xs font-semibold text-amber-300 mb-1.5">{team.teamName}</div>
                        <ul className="space-y-1 text-xs text-slate-200">
                          {team.playerIds.map((pid) => {
                            const p = state.players[pid];
                            return (
                              <li key={pid}>
                                <button
                                  type="button"
                                  onClick={() => onSelectPlayer(pid)}
                                  className="hover:text-amber-400"
                                >
                                  {p ? `${p.firstName} ${p.lastName} (${p.position})` : pid}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 2: RECORDS BOOK */}
      {subTab === 'records' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">NCAA & NBA Records Book</h2>
              <p className="text-xs text-slate-400">
                Historical real-world benchmarks tracked alongside live records broken in your career universe.
              </p>
            </div>
            <div className="flex gap-1.5">
              {(['ALL', 'NCAA', 'NBA'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRecordScope(s)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold ${
                    recordScope === s ? 'bg-amber-500 text-slate-950' : 'bg-[#0D1017] text-slate-300'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-slate-400 border-b border-white/10 text-left">
                  <th className="py-2 pr-2">League</th>
                  <th className="py-2 px-2">Record</th>
                  <th className="py-2 px-2 text-right">Mark</th>
                  <th className="py-2 px-2">Holder</th>
                  <th className="py-2 px-2">Team</th>
                  <th className="py-2 pl-2">Season / Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {filteredRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.03]">
                    <td className="py-2.5 pr-2 font-mono text-amber-400 font-semibold">{r.scope}</td>
                    <td className="py-2.5 px-2 font-medium text-white">{r.metric}</td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-white">{r.displayValue}</td>
                    <td className="py-2.5 px-2">{r.holderName}</td>
                    <td className="py-2.5 px-2 font-mono text-slate-400">{r.teamAbbr}</td>
                    <td className="py-2.5 pl-2 text-slate-400">
                      {r.seasonLabel} {r.isHistoricalBaseline ? '· Historical Baseline' : '· Live Career Universe'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: NEWS FEED */}
      {subTab === 'news' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'NCAA', 'NBA', 'Recruiting', 'Draft', 'Transactions', 'Awards', 'Career'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setNewsCat(cat)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold ${
                    newsCat === cat ? 'bg-amber-500 text-slate-950' : 'bg-[#0D1017] text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ),
            )}
          </div>

          <div className="space-y-3">
            {filteredNews.map((n) => (
              <article key={n.id} className="p-4 rounded-md bg-[#0D1017] border border-white/10">
                <div className="text-[11px] text-amber-400 font-medium">
                  {n.category} · {n.date} · {n.author}
                </div>
                <h3 className="font-display text-lg font-bold text-white mt-0.5">{n.headline}</h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{n.summary}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: VISUAL CAREER TIMELINE */}
      {subTab === 'timeline' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              MyPLAYER Career Timeline
            </h2>
            <p className="text-xs text-slate-400">
              Chronological story of your recruiting, debuts, breakout games, storylines, awards, and championships.
            </p>
          </div>
          {life.timeline.length === 0 ? (
            <p className="text-xs text-slate-400">
              Your career timeline events will build automatically as you play games and reach milestones.
            </p>
          ) : (
            <div className="relative pl-5 border-l border-amber-500/30 space-y-4">
              {life.timeline.map((ev) => (
                <div key={ev.id} className="relative bg-[#0D1017] border border-white/10 rounded-lg p-4">
                  <span className="absolute -left-[25px] top-5 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-[#11151E]" />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-amber-400 uppercase tracking-wider">
                      {ev.category} · {ev.league} · {ev.seasonLabel}
                    </span>
                    <span className="font-mono text-slate-400">{ev.date}</span>
                  </div>
                  <div className="font-display text-lg font-bold text-white mt-0.5">{ev.title}</div>
                  <p className="text-xs text-slate-300 mt-1">{ev.description}</p>
                  {ev.boxScoreId && state.boxScores[ev.boxScoreId] && onSelectBoxScore && (
                    <button
                      type="button"
                      onClick={() => onSelectBoxScore(ev.boxScoreId!)}
                      className="mt-2 text-xs text-amber-400 hover:underline font-semibold"
                    >
                      Inspect Game Box Score →
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: HISTORY & HALL OF FAME */}
      {subTab === 'history' && (
        <div className="space-y-5">
          <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  MyPlayer Hall of Fame & Legacy Tracker
                </div>
                <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                  {user?.firstName} {user?.lastName} — {legacy.tierLabel}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Hall of Fame induction threshold: 55+ Legacy Score (based on NBA/NCAA titles, MVPs, All-Star/All-NBA nods, and career points).
                </p>
              </div>
              {user && user.league === 'NBA' && state.stage !== 'RETIRED' && (
                <button
                  type="button"
                  onClick={onRetire}
                  className="whitespace-nowrap px-4 py-2 rounded-md bg-[#0D1017] border border-rose-500/40 hover:bg-rose-500/15 text-xs font-semibold text-rose-300"
                >
                  Retire & Evaluate Hall of Fame
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
              <div className="bg-[#0D1017] border border-white/10 rounded-md p-3">
                <div className="text-[11px] text-slate-400">Legacy Score</div>
                <div className="font-mono text-2xl font-bold text-amber-400">{legacy.legacyScore}</div>
              </div>
              <div className="bg-[#0D1017] border border-white/10 rounded-md p-3">
                <div className="text-[11px] text-slate-400">Titles</div>
                <div className="font-mono text-2xl font-bold text-white">{state.myPlayer.championships.length}</div>
              </div>
              <div className="bg-[#0D1017] border border-white/10 rounded-md p-3">
                <div className="text-[11px] text-slate-400">All-Star</div>
                <div className="font-mono text-2xl font-bold text-white">{state.myPlayer.allStarSelections}</div>
              </div>
              <div className="bg-[#0D1017] border border-white/10 rounded-md p-3">
                <div className="text-[11px] text-slate-400">Awards</div>
                <div className="font-mono text-2xl font-bold text-white">{state.myPlayer.awards.length}</div>
              </div>
              <div className="bg-[#0D1017] border border-white/10 rounded-md p-3">
                <div className="text-[11px] text-slate-400">Career PTS</div>
                <div className="font-mono text-2xl font-bold text-white">
                  {user?.careerStats.points.toLocaleString() ?? 0}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 overflow-x-auto">
            <h2 className="font-display text-xl font-bold text-white mb-3">
              Completed Seasons History ({state.history.length})
            </h2>
            {state.history.length === 0 ? (
              <p className="text-xs text-slate-400">
                Completed NCAA & NBA champions, MVPs, and #1 Draft picks are archived here after each season.
              </p>
            ) : (
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-left">
                    <th className="py-2 pr-2">Season</th>
                    <th className="py-2 px-2">NCAA Champion</th>
                    <th className="py-2 px-2">NCAA POY</th>
                    <th className="py-2 px-2">NBA Champion</th>
                    <th className="py-2 px-2">Finals MVP</th>
                    <th className="py-2 pl-2">NBA MVP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-200">
                  {state.history.map((h) => (
                    <tr key={h.seasonYear}>
                      <td className="py-2 pr-2 font-mono text-amber-400">{h.seasonLabel}</td>
                      <td className="py-2 px-2 font-semibold text-white">{h.ncaaChampionName}</td>
                      <td className="py-2 px-2">{h.ncaaPoyName}</td>
                      <td className="py-2 px-2 font-semibold text-white">{h.nbaChampionName}</td>
                      <td className="py-2 px-2">{h.nbaFinalsMvpName}</td>
                      <td className="py-2 pl-2">{h.nbaMvpName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
