import React, { useEffect, useMemo, useState } from 'react';
import { GitCompare, Search, Star, X } from 'lucide-react';
import { buildCanonicalCompetitionRegistry } from '../../data/canonicalRegistry';
import { buildPlayerIdentityDNACard } from '../../engine/simulation/playerIdentity';
import { computePer100Rates, computePer36Rates, computePlayerAverages } from '../../engine/statistics/statsEngine';
import { CareerState, LeagueType, Player } from '../../types/basketball';

interface GlobalSearchModalProps {
  state: CareerState;
  onClose: () => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectTeam: (teamId: string, league: LeagueType) => void;
}

const WATCHLIST_KEY = 'court_legacy_watchlist_v1';

function loadWatchlist(): string[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  state,
  onClose,
  onSelectPlayer,
  onSelectTeam,
}) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'search' | 'compare' | 'watchlist'>('search');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareRateMode, setCompareRateMode] = useState<'PER_GAME' | 'PER_36' | 'PER_100'>('PER_GAME');
  const [watchlistIds, setWatchlistIds] = useState<string[]>(() => loadWatchlist());

  useEffect(() => {
    try {
      localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchlistIds));
    } catch {
      // ignore quota errors
    }
  }, [watchlistIds]);

  const competitions = useMemo(() => buildCanonicalCompetitionRegistry(), []);

  const toggleWatchlist = (playerId: string) => {
    setWatchlistIds((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [playerId, ...prev].slice(0, 24),
    );
  };

  const toggleCompare = (playerId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(playerId)) return prev.filter((id) => id !== playerId);
      if (prev.length >= 3) return [...prev.slice(1), playerId];
      return [...prev, playerId];
    });
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const allPlayers = Object.values(state.players);
    const matchingPlayers = (
      q
        ? allPlayers.filter((p) => {
            const full = `${p.firstName} ${p.lastName}`.toLowerCase();
            return (
              full.includes(q) ||
              p.archetype.toLowerCase().includes(q) ||
              p.position.toLowerCase() === q ||
              p.league.toLowerCase() === q
            );
          })
        : allPlayers.filter((p) => p.league === 'NBA')
    )
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 18);

    const matchingTeams: { id: string; name: string; abbr: string; league: LeagueType }[] = [];
    if (q) {
      for (const t of Object.values(state.nbaTeams)) {
        if (t.fullName.toLowerCase().includes(q) || t.abbr.toLowerCase().includes(q)) {
          matchingTeams.push({ id: t.id, name: t.fullName, abbr: t.abbr, league: 'NBA' });
        }
      }
      for (const t of Object.values(state.collegeTeams)) {
        if (t.commonName.toLowerCase().includes(q) || t.abbr.toLowerCase().includes(q)) {
          matchingTeams.push({ id: t.id, name: t.commonName, abbr: t.abbr, league: 'NCAA' });
        }
      }
      for (const c of Object.values(state.intlClubs ?? {})) {
        if (c.canonicalName.toLowerCase().includes(q) || c.abbr.toLowerCase().includes(q)) {
          matchingTeams.push({ id: c.id, name: c.canonicalName, abbr: c.abbr, league: 'INTL' });
        }
      }
    }

    const matchingComps = q
      ? competitions.filter(
          (c) => c.name.toLowerCase().includes(q) || c.shortName.toLowerCase().includes(q) || c.countryOrRegion.toLowerCase().includes(q),
        )
      : competitions.slice(0, 6);

    return {
      players: matchingPlayers,
      teams: matchingTeams.slice(0, 10),
      comps: matchingComps.slice(0, 6),
    };
  }, [query, state.players, state.nbaTeams, state.collegeTeams, state.intlClubs, competitions]);

  const comparedPlayers: Player[] = useMemo(
    () => compareIds.map((id) => state.players[id]).filter((p): p is Player => Boolean(p)),
    [compareIds, state.players],
  );

  const watchlistedPlayers: Player[] = useMemo(
    () => watchlistIds.map((id) => state.players[id]).filter((p): p is Player => Boolean(p)),
    [watchlistIds, state.players],
  );

  const getTeamAbbr = (p: Player) =>
    p.league === 'NBA'
      ? state.nbaTeams[p.teamId]?.abbr ?? 'NBA'
      : p.league === 'NCAA'
      ? state.collegeTeams[p.teamId]?.abbr ?? 'NCAA'
      : p.league === 'INTL'
      ? state.intlClubs?.[p.teamId]?.abbr ?? 'INTL'
      : state.highSchoolTeams?.[p.teamId]?.abbr ?? 'HS';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Global Search, Compare & Watchlist"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#11151E] border border-white/10 rounded-lg w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-[#0D1017] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Search className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-xl font-bold text-white">
              Global Search, Compare &amp; Watchlist
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {(
              [
                ['search', 'Search World'],
                ['compare', `Compare (${comparedPlayers.length}/3)`],
                ['watchlist', `Watchlist (${watchlistedPlayers.length})`],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`whitespace-nowrap shrink-0 px-3 py-1.5 rounded text-xs font-semibold ${
                  tab === id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-[#11151E] border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close global search"
              className="p-1.5 rounded hover:bg-white/10 text-slate-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {tab === 'search' && (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search NBA, NCAA, International, or High School players, teams, or competitions (e.g., Jokic, Wembanyama, Celtics, EuroLeague)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 focus:border-amber-500 focus:outline-none text-sm text-white placeholder:text-slate-500"
                />
              </div>

              {results.teams.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Matching Teams
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                    {results.teams.map((t) => (
                      <button
                        key={`${t.league}-${t.id}`}
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectTeam(t.id, t.league);
                        }}
                        className="text-left bg-[#0D1017] border border-white/10 hover:border-amber-500/40 rounded px-3 py-2"
                      >
                        <div className="text-xs font-semibold text-white truncate">{t.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {t.league} · {t.abbr}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wider text-slate-400">
                    {query.trim() ? `Matching Players (${results.players.length})` : 'Top Rated 2025–26 NBA Stars'}
                  </span>
                  {comparedPlayers.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => setTab('compare')}
                      className="inline-flex items-center gap-1 text-amber-400 hover:underline font-semibold"
                    >
                      <GitCompare className="w-3.5 h-3.5" />
                      Open {comparedPlayers.length}-Player Comparison
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {results.players.map((p) => {
                    const isCompared = compareIds.includes(p.id);
                    const isWatched = watchlistIds.includes(p.id);
                    const avg = computePlayerAverages(p.seasonStats);
                    return (
                      <div
                        key={p.id}
                        className="bg-[#0D1017] border border-white/10 rounded-md px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectPlayer(p.id);
                          }}
                          className="text-left min-w-0 flex-1 group"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-white group-hover:text-amber-400 truncate">
                              {p.firstName} {p.lastName}
                            </span>
                            <span className="font-mono tabular-nums text-xs font-bold text-amber-400">
                              {p.overall}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {p.league} · {getTeamAbbr(p)} · {p.position} · {p.archetype}
                            {p.seasonStats.gamesPlayed > 0
                              ? ` · ${avg.ppg}/${avg.rpg}/${avg.apg}`
                              : ''}
                          </div>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleCompare(p.id)}
                            className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                              isCompared
                                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                                : 'bg-[#11151E] border-white/10 text-slate-300 hover:text-white'
                            }`}
                          >
                            {isCompared ? 'Compared' : 'Compare'}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleWatchlist(p.id)}
                            aria-label={`Toggle watchlist for ${p.firstName} ${p.lastName}`}
                            className={`p-1.5 rounded border ${
                              isWatched
                                ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                                : 'bg-[#11151E] border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${isWatched ? 'fill-amber-400' : ''}`} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {results.comps.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Canonical Competitions Registry
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {results.comps.map((c) => (
                      <div key={c.competitionId} className="bg-[#0D1017] border border-white/10 rounded px-3 py-2 text-xs">
                        <div className="font-semibold text-white">{c.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {c.countryOrRegion} · {c.representedTeams} teams · {c.rosterCompleteness.replace(/_/g, ' ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'compare' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-400">
                  Select 2–3 players from Search to compare OVR, Offensive Role, Identity DNA, Role Mastery, and stats side-by-side.
                </p>
                <div className="flex items-center gap-1">
                  {(
                    [
                      ['PER_GAME', 'Per Game'],
                      ['PER_36', 'Per 36'],
                      ['PER_100', 'Per 100'],
                    ] as const
                  ).map(([rk, rl]) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => setCompareRateMode(rk)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold ${
                        compareRateMode === rk
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#0D1017] border border-white/10 text-slate-300'
                      }`}
                    >
                      {rl}
                    </button>
                  ))}
                </div>
              </div>

              {comparedPlayers.length === 0 ? (
                <div className="text-center py-10 text-sm text-slate-400">
                  No players selected yet. Click <strong>Compare</strong> on any 2–3 players in Search.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {comparedPlayers.map((p) => {
                    const dna = buildPlayerIdentityDNACard(p);
                    const avg = computePlayerAverages(p.seasonStats);
                    const p36 = computePer36Rates(p.seasonStats);
                    const p100 = computePer100Rates(p.seasonStats);
                    const statRows =
                      compareRateMode === 'PER_GAME'
                        ? [
                            ['PPG', avg.ppg],
                            ['RPG', avg.rpg],
                            ['APG', avg.apg],
                            ['SPG', avg.spg],
                            ['BPG', avg.bpg],
                            ['TS%', `${avg.tsPct}%`],
                          ]
                        : compareRateMode === 'PER_36'
                        ? [
                            ['PTS/36', p36.pts36],
                            ['REB/36', p36.reb36],
                            ['AST/36', p36.ast36],
                            ['STL/36', p36.stl36],
                            ['BLK/36', p36.blk36],
                            ['TS%', `${avg.tsPct}%`],
                          ]
                        : [
                            ['PTS/100', p100.pts100],
                            ['REB/100', p100.reb100],
                            ['AST/100', p100.ast100],
                            ['STL/100', p100.stl100],
                            ['BLK/100', p100.blk100],
                            ['TS%', `${avg.tsPct}%`],
                          ];

                    return (
                      <div key={p.id} className="bg-[#0D1017] border border-white/10 rounded-md p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onSelectPlayer(p.id);
                              }}
                              className="font-display text-lg font-bold text-white hover:text-amber-400 text-left"
                            >
                              {p.firstName} {p.lastName}
                            </button>
                            <div className="text-xs text-slate-400">
                              {getTeamAbbr(p)} · {p.position} · Age {p.age} · {p.overall} OVR
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleCompare(p.id)}
                            className="text-xs text-slate-400 hover:text-rose-400"
                          >
                            Remove
                          </button>
                        </div>

                        <div className="text-xs border-t border-white/10 pt-2">
                          <div className="text-amber-300 font-semibold">{dna.primaryRole}</div>
                          <div className="text-slate-400 text-[11px]">
                            Secondary: {dna.secondaryRole} · Fit Grade {dna.fitAnalysis.teamValueGrade}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-center text-xs">
                          {statRows.map(([lbl, val]) => (
                            <div key={String(lbl)} className="bg-[#11151E] border border-white/10 rounded p-2">
                              <div className="text-[10px] text-slate-400 font-sans">{lbl}</div>
                              <div className="font-bold text-white mt-0.5">{val}</div>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-1 border-t border-white/10 pt-2 text-xs">
                          <div className="text-[11px] text-slate-400 uppercase tracking-wider">Top Role Mastery</div>
                          {dna.roleMastery.slice(0, 3).map((rm) => (
                            <div key={rm.role} className="flex items-center justify-between">
                              <span className="text-slate-300">{rm.role}</span>
                              <span className="font-mono tabular-nums text-amber-400 font-semibold">{rm.level}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'watchlist' && (
            <div className="space-y-3">
              {watchlistedPlayers.length === 0 ? (
                <div className="text-center py-10 text-sm text-slate-400">
                  Your Favorites &amp; Watchlist is empty. Star players from Search to track them here across sessions.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {watchlistedPlayers.map((p) => {
                    const avg = computePlayerAverages(p.seasonStats);
                    return (
                      <div
                        key={p.id}
                        className="bg-[#0D1017] border border-white/10 rounded-md px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectPlayer(p.id);
                          }}
                          className="text-left min-w-0 flex-1"
                        >
                          <div className="text-sm font-semibold text-white hover:text-amber-400">
                            {p.firstName} {p.lastName}{' '}
                            <span className="font-mono text-amber-400 text-xs ml-1">{p.overall} OVR</span>
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {p.league} · {getTeamAbbr(p)} · {p.position} · {avg.ppg} PPG / {avg.rpg} RPG / {avg.apg} APG
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleWatchlist(p.id)}
                          className="text-xs text-slate-400 hover:text-rose-400"
                        >
                          Remove
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
