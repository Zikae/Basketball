import React, { useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Globe,
  Layers,
  Search,
  Trophy,
  Users,
} from 'lucide-react';
import { TeamLogo } from '../../components/common/TeamLogo';
import { getRatingContextLabel } from '../../engine/rulesets/competitionRulesets';
import { formatHeight } from '../../engine/ratings/overall';
import { computePlayerAverages } from '../../engine/statistics/statsEngine';
import { CareerState, InternationalClub, LeagueType } from '../../types/basketball';

interface InternationalHubPageProps {
  state: CareerState;
  onAdvanceIntlPlayoffs: (full: boolean) => void;
  onSignIntlClubOffer: (clubId: string) => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectTeam: (teamId: string, league: LeagueType) => void;
  onSelectBoxScore: (boxScoreId: string) => void;
}

type IntlTab = 'euroleague' | 'leagues' | 'clubs' | 'playoffs' | 'offers';

export const InternationalHubPage: React.FC<InternationalHubPageProps> = ({
  state,
  onAdvanceIntlPlayoffs,
  onSignIntlClubOffer,
  onSelectPlayer,
  onSelectTeam,
  onSelectBoxScore,
}) => {
  const [tab, setTab] = useState<IntlTab>('euroleague');
  const [regionFilter, setRegionFilter] = useState<'ALL' | 'Europe' | 'Asia-Pacific' | 'Africa' | 'Americas'>('ALL');
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>('euroleague');
  const [query, setQuery] = useState('');
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);

  const countries = state.intlCountries ?? [];
  const leagues = state.intlLeagues ?? [];
  const clubs = useMemo(() => Object.values(state.intlClubs ?? {}), [state.intlClubs]);

  const user = state.players[state.myPlayer.playerId];
  const userClub = user?.league === 'INTL' ? state.intlClubs?.[user.teamId] : undefined;

  const euroLeagueClubs = useMemo(() => {
    return clubs
      .filter((c) => c.continentalLeagueIds.includes('euroleague'))
      .sort((a, b) => {
        if (b.continentalRecord.wins !== a.continentalRecord.wins) {
          return b.continentalRecord.wins - a.continentalRecord.wins;
        }
        return b.teamOverall - a.teamOverall;
      });
  }, [clubs]);

  const filteredLeagues = useMemo(
    () => leagues.filter((l) => regionFilter === 'ALL' || l.region === regionFilter),
    [leagues, regionFilter],
  );

  const selectedLeague = useMemo(
    () => leagues.find((l) => l.id === selectedLeagueId) ?? leagues[0],
    [leagues, selectedLeagueId],
  );

  const leagueStandings = useMemo(() => {
    if (!selectedLeague) return [];
    const isCont = selectedLeague.competitionFormat !== 'Domestic League';
    return clubs
      .filter((c) =>
        isCont
          ? c.continentalLeagueIds.includes(selectedLeague.id) || c.domesticLeagueId === selectedLeague.id
          : c.domesticLeagueId === selectedLeague.id,
      )
      .sort((a, b) => {
        const aRec = isCont ? a.continentalRecord : a.record;
        const bRec = isCont ? b.continentalRecord : b.record;
        if (bRec.wins !== aRec.wins) return bRec.wins - aRec.wins;
        return b.teamOverall - a.teamOverall;
      });
  }, [clubs, selectedLeague]);

  const filteredClubs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clubs
      .filter((c) => {
        if (regionFilter !== 'ALL' && c.region !== regionFilter) return false;
        if (q) {
          const hay = `${c.canonicalName} ${c.shortName} ${c.city} ${c.countryName} ${c.arena} ${c.headCoach}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.teamOverall - a.teamOverall);
  }, [clubs, regionFilter, query]);

  const activeClub: InternationalClub | undefined =
    (selectedClubId ? state.intlClubs?.[selectedClubId] : undefined) ??
    userClub ??
    euroLeagueClubs[0] ??
    clubs[0];

  const activeClubRoster = useMemo(() => {
    if (!activeClub) return [];
    return Object.values(state.players)
      .filter((p) => p.teamId === activeClub.id && p.league === 'INTL')
      .sort((a, b) => {
        const aVer = a.dataProvenance === 'verified_real' || a.isUser ? 1 : 0;
        const bVer = b.dataProvenance === 'verified_real' || b.isUser ? 1 : 0;
        if (aVer !== bVer) return bVer - aVer;
        return b.overall - a.overall;
      });
  }, [activeClub, state.players]);

  const intlLeaders = useMemo(() => {
    return Object.values(state.players)
      .filter((p) => p.league === 'INTL' && p.seasonStats.gamesPlayed > 0)
      .map((p) => ({ player: p, avg: computePlayerAverages(p.seasonStats) }))
      .sort((a, b) => b.avg.ppg - a.avg.ppg)
      .slice(0, 16);
  }, [state.players]);

  const canSignOverseas =
    state.stage === 'HS_OFFSEASON' ||
    state.stage === 'COLLEGE_OFFSEASON' ||
    state.stage === 'INTL_OFFSEASON' ||
    state.stage === 'NBA_OFFSEASON';

  const verifiedClubCount = clubs.filter((c) => c.verifiedRosterCount > 0).length;
  const multiCompCount = clubs.filter(
    (c) => c.continentalLeagueIds.length > 0 && c.domesticLeagueId !== c.continentalLeagueIds[0],
  ).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              Global Pro Basketball · FIBA 4×10m · 24s Shot Clock · 5 Fouls
            </div>
            <h1 className="font-display text-3xl font-extrabold text-white mt-0.5">
              International Pro Hub ({clubs.length} Real Clubs · {countries.length} Countries · {leagues.length} Leagues)
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {multiCompCount} canonical clubs compete simultaneously in domestic + continental competitions (e.g. ACB + EuroLeague). {verifiedClubCount} clubs feature verified 2025–26 stars rated on <span className="text-amber-300 font-medium">International Sim OVR (Estimated)</span>; bench depth is clearly labeled <span className="text-slate-200 font-medium">GENERATED_SIMULATION</span>.
            </p>
          </div>
          {state.stage === 'INTL_PLAYOFFS' && state.intlPlayoffs && !state.intlPlayoffs.completed && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onAdvanceIntlPlayoffs(false)}
                className="px-3.5 py-2 rounded-md bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
              >
                Sim Playoff Round
              </button>
              <button
                type="button"
                onClick={() => onAdvanceIntlPlayoffs(true)}
                className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Sim Final Four &amp; Finals
              </button>
            </div>
          )}
        </div>

        {/* Single-Row Tabs */}
        <div className="flex flex-nowrap overflow-x-auto gap-2 mt-4 pt-4 border-t border-white/10">
          {[
            { id: 'euroleague' as const, label: `EuroLeague (${euroLeagueClubs.length})`, icon: Trophy },
            { id: 'leagues' as const, label: `Countries & Leagues (${leagues.length})`, icon: Globe },
            { id: 'clubs' as const, label: `Club Directory (${clubs.length})`, icon: Layers },
            { id: 'playoffs' as const, label: 'Playoffs & Cups', icon: Award },
            { id: 'offers' as const, label: 'Overseas Offers & Leaders', icon: Briefcase },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                tab === id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0D1017] text-slate-300 border border-white/10 hover:border-white/25'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: EUROLEAGUE 20-CLUB TABLE */}
      {tab === 'euroleague' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-white">
                2025–26 EuroLeague Standings (Expanded 20-Club Field)
              </h2>
              <span className="text-xs font-mono text-slate-400">Dual Domestic + Continental Tracking</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10 text-left">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 px-2">Club</th>
                    <th className="py-2 px-2">Country</th>
                    <th className="py-2 px-2 text-right">EL W-L</th>
                    <th className="py-2 px-2 text-right">Dom W-L</th>
                    <th className="py-2 px-2 text-right">OVR</th>
                    <th className="py-2 pl-2 text-right">Roster</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {euroLeagueClubs.map((club, idx) => {
                    const isSelected = activeClub?.id === club.id;
                    const isUserClub = user?.teamId === club.id;
                    return (
                      <tr
                        key={club.id}
                        onClick={() => setSelectedClubId(club.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-amber-500/15'
                            : isUserClub
                            ? 'bg-emerald-500/10'
                            : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="py-2.5 pr-2 font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2.5">
                            <TeamLogo
                              logoUrl={club.logoMeta.logoUrl ?? undefined}
                              abbr={club.abbr}
                              name={club.shortName}
                              primaryColor={club.primaryColor}
                              secondaryColor={club.secondaryColor}
                              size={26}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-white truncate">
                                {club.shortName}
                                {isUserClub && (
                                  <span className="ml-1.5 text-[10px] text-amber-400 font-mono">(YOU)</span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">{club.city}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-slate-300">{club.countryName}</td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-white">
                          {club.continentalRecord.wins}-{club.continentalRecord.losses}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-400">
                          {club.record.wins}-{club.record.losses}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-amber-400 font-bold">
                          {club.teamOverall}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          {club.verifiedRosterCount > 0 ? (
                            <span className="text-[11px] text-emerald-400 font-medium">
                              {club.verifiedRosterCount} Verified
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-500">Sim Depth</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5">
            {activeClub && (
              <ClubProfileCard
                club={activeClub}
                roster={activeClubRoster}
                state={state}
                onSelectPlayer={onSelectPlayer}
                onSelectTeam={onSelectTeam}
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 2: COUNTRIES & LEAGUES */}
      {tab === 'leagues' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'Europe', 'Asia-Pacific', 'Africa', 'Americas'] as const).map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => setRegionFilter(reg)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  regionFilter === reg
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-[#11151E] border border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                {reg === 'ALL' ? 'All Global Regions' : reg}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-2.5 max-h-[600px] overflow-y-auto">
              <h2 className="font-display text-lg font-bold text-white mb-2">
                Global Competitions ({filteredLeagues.length})
              </h2>
              {filteredLeagues.map((lg) => (
                <button
                  key={lg.id}
                  type="button"
                  onClick={() => setSelectedLeagueId(lg.id)}
                  className={`w-full text-left p-3 rounded-md border transition-colors ${
                    selectedLeague?.id === lg.id
                      ? 'bg-amber-500/15 border-amber-500'
                      : 'bg-[#0D1017] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{lg.name}</span>
                    <span className="text-[10px] font-mono text-amber-400">{lg.rulesetId}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {lg.region} · {lg.tier} · {lg.hasPromotionRelegation ? 'Pro/Rel' : 'Closed'}
                  </div>
                </button>
              ))}
            </div>

            <div className="lg:col-span-7 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
              {selectedLeague && (
                <>
                  <div className="border-b border-white/10 pb-3 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-xs text-amber-400 font-semibold uppercase tracking-wider">
                        {selectedLeague.tier} · {selectedLeague.region}
                      </div>
                      <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                        {selectedLeague.name}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">
                        {selectedLeague.seasonFormat} · Playoffs: {selectedLeague.playoffFormat}
                      </p>
                    </div>
                    <a
                      href={selectedLeague.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-amber-400 hover:underline"
                    >
                      League Source
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="text-slate-400 border-b border-white/10 text-left">
                          <th className="py-2 pr-2">#</th>
                          <th className="py-2 px-2">Club</th>
                          <th className="py-2 px-2">City</th>
                          <th className="py-2 px-2 text-right">W-L</th>
                          <th className="py-2 px-2 text-right">OVR</th>
                          <th className="py-2 pl-2 text-right">Roster</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {leagueStandings.map((club, i) => {
                          const rec =
                            selectedLeague.competitionFormat !== 'Domestic League'
                              ? club.continentalRecord
                              : club.record;
                          return (
                            <tr
                              key={club.id}
                              onClick={() => {
                                setSelectedClubId(club.id);
                                setTab('clubs');
                              }}
                              className="cursor-pointer hover:bg-white/[0.03]"
                            >
                              <td className="py-2 pr-2 font-mono text-slate-400">{i + 1}</td>
                              <td className="py-2 px-2 font-semibold text-white">{club.canonicalName}</td>
                              <td className="py-2 px-2 text-slate-400">
                                {club.city}, {club.countryCode}
                              </td>
                              <td className="py-2 px-2 text-right font-mono font-semibold text-white">
                                {rec.wins}-{rec.losses}
                              </td>
                              <td className="py-2 px-2 text-right font-mono text-amber-400 font-bold">
                                {club.teamOverall}
                              </td>
                              <td className="py-2 pl-2 text-right text-[11px] text-slate-400">
                                {club.verifiedRosterCount > 0 ? `${club.verifiedRosterCount} Ver.` : 'Sim'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CLUB DIRECTORY */}
      {tab === 'clubs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="relative sm:col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search club, city, country, arena..."
                  className="w-full bg-[#090B10] border border-white/15 rounded-md pl-9 pr-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value as typeof regionFilter)}
                className="bg-[#090B10] border border-white/15 rounded-md px-3 py-2 text-xs text-white"
              >
                <option value="ALL">All Regions</option>
                <option value="Europe">Europe</option>
                <option value="Asia-Pacific">Asia-Pacific</option>
                <option value="Africa">Africa</option>
                <option value="Americas">Americas</option>
              </select>
            </div>

            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {filteredClubs.map((club) => (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => setSelectedClubId(club.id)}
                  className={`w-full text-left p-3 rounded-md border flex items-center justify-between transition-colors ${
                    activeClub?.id === club.id
                      ? 'bg-amber-500/15 border-amber-500'
                      : 'bg-[#0D1017] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamLogo
                      logoUrl={club.logoMeta.logoUrl ?? undefined}
                      abbr={club.abbr}
                      name={club.shortName}
                      primaryColor={club.primaryColor}
                      secondaryColor={club.secondaryColor}
                      size={32}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {club.canonicalName}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {club.city}, {club.countryName} · {club.region}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 pl-2">
                    <div className="font-mono text-xs font-bold text-amber-400">
                      {club.teamOverall} OVR
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {club.verifiedRosterCount > 0
                        ? `${club.verifiedRosterCount} Verified`
                        : 'ROSTER_UNAVAILABLE'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            {activeClub && (
              <ClubProfileCard
                club={activeClub}
                roster={activeClubRoster}
                state={state}
                onSelectPlayer={onSelectPlayer}
                onSelectTeam={onSelectTeam}
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PLAYOFFS & CUPS */}
      {tab === 'playoffs' && (
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                {state.intlPlayoffs?.continentalTitle ?? 'EuroLeague Playoffs & Final Four'}
              </h2>
              <p className="text-xs text-slate-400">
                Continental championship knockout bracket plus domestic league champions across global leagues.
              </p>
            </div>
            {state.intlPlayoffs && !state.intlPlayoffs.completed && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAdvanceIntlPlayoffs(false)}
                  className="px-3.5 py-2 rounded-md bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
                >
                  Sim Next Round
                </button>
                <button
                  type="button"
                  onClick={() => onAdvanceIntlPlayoffs(true)}
                  className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                >
                  Sim Full Postseason
                </button>
              </div>
            )}
          </div>

          {!state.intlPlayoffs ? (
            <div className="bg-[#0D1017] border border-white/10 rounded-md p-8 text-center text-xs text-slate-400">
              Complete the International regular season to tip off the EuroLeague Playoffs &amp; Final Four.
            </div>
          ) : (
            <div className="space-y-4">
              {state.intlPlayoffs.continentalChampionId && (
                <div className="bg-amber-500/15 border border-amber-500/40 rounded-md p-4 flex items-center gap-3">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">
                      {state.intlPlayoffs.seasonLabel} EuroLeague Champion
                    </div>
                    <div className="font-display text-2xl font-bold text-white">
                      {state.intlClubs?.[state.intlPlayoffs.continentalChampionId]?.canonicalName ??
                        state.intlPlayoffs.continentalChampionId}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[1, 2, 3].map((roundNum) => {
                  const label =
                    roundNum === 1
                      ? 'Quarterfinals'
                      : roundNum === 2
                      ? 'Final Four Semifinals'
                      : 'EuroLeague Championship Game';
                  const games = state.intlPlayoffs!.continentalMatchups.filter(
                    (m) => m.round === roundNum,
                  );
                  return (
                    <div key={roundNum} className="space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                        {label}
                      </div>
                      {games.length === 0 ? (
                        <div className="bg-[#0D1017] border border-white/5 rounded p-3 text-xs text-slate-500">
                          Pending previous round
                        </div>
                      ) : (
                        games.map((m) => {
                          const c1 = m.teamAId ? state.intlClubs?.[m.teamAId] : undefined;
                          const c2 = m.teamBId ? state.intlClubs?.[m.teamBId] : undefined;
                          return (
                            <div
                              key={m.id}
                              className="bg-[#0D1017] border border-white/10 rounded-md p-3 text-xs space-y-1.5"
                            >
                              <div className="flex items-center justify-between">
                                <span
                                  className={
                                    m.winnerId === m.teamAId ? 'font-bold text-amber-400' : 'text-slate-200'
                                  }
                                >
                                  #{m.seedA} {c1?.shortName ?? 'TBD'}
                                </span>
                                <span className="font-mono font-bold text-white">{m.scoreA ?? '—'}</span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span
                                  className={
                                    m.winnerId === m.teamBId ? 'font-bold text-amber-400' : 'text-slate-200'
                                  }
                                >
                                  #{m.seedB} {c2?.shortName ?? 'TBD'}
                                </span>
                                <span className="font-mono font-bold text-white">{m.scoreB ?? '—'}</span>
                              </div>
                              {m.boxScoreId && state.boxScores[m.boxScoreId] && (
                                <button
                                  type="button"
                                  onClick={() => onSelectBoxScore(m.boxScoreId!)}
                                  className="text-[11px] text-amber-400 hover:underline pt-1 block"
                                >
                                  Box Score
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: OVERSEAS OFFERS & LEADERS */}
      {tab === 'offers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-white">
              Overseas Pro Contract Offers
            </h2>
            <p className="text-xs text-slate-400">
              {canSignOverseas
                ? 'Active offseason window — sign directly with an international pro club (NBA out-clauses included on eligible deals).'
                : 'Available during any offseason window (High School, College, International, or NBA Offseason).'}
            </p>
            {(state.intlOffers ?? []).length === 0 ? (
              <div className="bg-[#0D1017] border border-white/10 rounded p-4 text-xs text-slate-400">
                No active international offers yet. Reach an offseason window to evaluate contracts from EuroLeague, NBL, B.League, CBA, and BAL clubs.
              </div>
            ) : (
              <div className="space-y-2.5">
                {(state.intlOffers ?? []).map((offer) => (
                  <div
                    key={offer.id}
                    className="bg-[#0D1017] border border-white/10 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">
                        {offer.clubName}{' '}
                        <span className="text-xs font-normal text-slate-400">
                          ({offer.countryName} · {offer.leagueName})
                        </span>
                      </div>
                      <div className="text-xs text-amber-400 font-mono mt-0.5">
                        ${offer.annualSalaryUsdK}K / yr (Est. Sim) · {offer.years}Y · {offer.projectedRole}
                        {offer.hasNbaOutClause ? ' · NBA Out Clause' : ''}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">{offer.pitch}</p>
                    </div>
                    {canSignOverseas && (
                      <button
                        type="button"
                        onClick={() => onSignIntlClubOffer(offer.clubId)}
                        className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shrink-0"
                      >
                        Sign Contract
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-white">
              International Scoring Leaders ({state.seasonLabel})
            </h2>
            {intlLeaders.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                Simulate International pro games to track global statistical leaders.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="text-slate-400 border-b border-white/10 text-right">
                      <th className="py-2 pr-2 text-left">Player</th>
                      <th className="py-2 px-2 text-left">Club</th>
                      <th className="py-2 px-2">GP</th>
                      <th className="py-2 px-2 text-amber-400">PPG</th>
                      <th className="py-2 px-2">RPG</th>
                      <th className="py-2 pl-2">APG</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                    {intlLeaders.map(({ player, avg }) => (
                      <tr
                        key={player.id}
                        onClick={() => onSelectPlayer(player.id)}
                        className="cursor-pointer hover:bg-white/[0.03]"
                      >
                        <td className="py-2 pr-2 text-left font-sans font-semibold text-white">
                          {player.firstName} {player.lastName}
                          {player.dataProvenance === 'verified_real' && (
                            <span className="ml-1.5 text-[10px] text-emerald-400 font-normal">
                              VERIFIED
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-left font-sans text-slate-400">
                          {state.intlClubs?.[player.teamId]?.shortName ?? player.teamId}
                        </td>
                        <td className="py-2 px-2">{player.seasonStats.gamesPlayed}</td>
                        <td className="py-2 px-2 font-bold text-white">{avg.ppg}</td>
                        <td className="py-2 px-2">{avg.rpg}</td>
                        <td className="py-2 pl-2">{avg.apg}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface ClubProfileCardProps {
  club: InternationalClub;
  roster: CareerState['players'][string][];
  state: CareerState;
  onSelectPlayer: (playerId: string) => void;
  onSelectTeam: (teamId: string, league: LeagueType) => void;
}

const ClubProfileCard: React.FC<ClubProfileCardProps> = ({
  club,
  roster,
  state,
  onSelectPlayer,
  onSelectTeam,
}) => {
  const domLeague = (state.intlLeagues ?? []).find((l) => l.id === club.domesticLeagueId);
  const contLeagues = (state.intlLeagues ?? []).filter((l) =>
    club.continentalLeagueIds.includes(l.id),
  );
  const verifiedPlayers = roster.filter((p) => p.dataProvenance === 'verified_real' || p.isUser);
  const simulatedPlayers = roster.filter((p) => p.dataProvenance !== 'verified_real' && !p.isUser);

  return (
    <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
      <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <TeamLogo
            logoUrl={club.logoMeta.logoUrl ?? undefined}
            abbr={club.abbr}
            name={club.shortName}
            primaryColor={club.primaryColor}
            secondaryColor={club.secondaryColor}
            size={48}
          />
          <div className="min-w-0">
            <h3 className="font-display text-2xl font-bold text-white leading-tight truncate">
              {club.canonicalName}
            </h3>
            <div className="text-xs text-slate-400 mt-0.5">
              {club.city}, {club.countryName} · {club.region}
            </div>
            <div className="text-[11px] text-amber-400 mt-0.5">
              {domLeague?.shortName ?? club.domesticLeagueId}
              {contLeagues.length > 0 && ` + ${contLeagues.map((l) => l.shortName).join(' / ')}`}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelectTeam(club.id, 'INTL')}
          className="text-xs text-amber-400 hover:underline shrink-0"
        >
          Full Modal
        </button>
      </div>

      {/* Dual Competition Record Strip */}
      <div className="grid grid-cols-3 gap-2.5 text-center font-mono tabular-nums">
        <div className="bg-[#0D1017] border border-white/10 rounded p-2.5">
          <div className="text-[10px] font-sans text-slate-400">Domestic W-L</div>
          <div className="text-sm font-bold text-white">
            {club.record.wins}-{club.record.losses}
          </div>
        </div>
        <div className="bg-[#0D1017] border border-white/10 rounded p-2.5">
          <div className="text-[10px] font-sans text-slate-400">Continental W-L</div>
          <div className="text-sm font-bold text-sky-400">
            {club.continentalRecord.wins}-{club.continentalRecord.losses}
          </div>
        </div>
        <div className="bg-[#0D1017] border border-white/10 rounded p-2.5">
          <div className="text-[10px] font-sans text-slate-400">Intl Sim OVR</div>
          <div className="text-sm font-bold text-amber-400">{club.teamOverall}</div>
        </div>
      </div>

      <div className="bg-[#0D1017] border border-white/10 rounded-md p-3 text-xs space-y-1">
        <div className="flex justify-between">
          <span className="text-slate-400">Head Coach</span>
          <span className="text-white font-medium">
            {club.headCoach}{' '}
            <span className="text-[10px] text-slate-400">({club.coachStatus})</span>
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Home Arena</span>
          <span className="text-slate-200">{club.arena}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Honors</span>
          <span className="text-slate-200 font-mono">
            {club.domesticTitles} Dom · {club.continentalTitles} Cont
          </span>
        </div>
        <div className="pt-1 flex items-center justify-between text-[11px] text-slate-400 border-t border-white/5">
          <span>Source: {club.sourceName}</span>
          <a
            href={club.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-amber-400 hover:underline"
          >
            Verify
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Verified First-Team Players */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Verified 2025–26 Pro Roster ({verifiedPlayers.length})
          </div>
          <span className="text-[10px] text-slate-400">{getRatingContextLabel('INTL_SIM_OVR')}</span>
        </div>
        {verifiedPlayers.length === 0 ? (
          <div className="bg-[#0D1017] border border-white/10 rounded p-3 text-xs text-slate-400">
            <strong className="text-slate-200">ROSTER_UNAVAILABLE:</strong> Club identity and league memberships are verified; individual 2025–26 roster slots use clearly labeled simulation depth below.
          </div>
        ) : (
          <div className="space-y-1.5">
            {verifiedPlayers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPlayer(p.id)}
                className="w-full text-left px-3 py-2 rounded bg-[#0D1017] border border-emerald-500/20 hover:border-amber-500/40 flex items-center justify-between text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-white">
                    {p.firstName} {p.lastName}
                  </span>{' '}
                  <span className="text-slate-400">
                    {p.position} · {p.nationality} ·{' '}
                    {p.heightDisplayOverride ?? formatHeight(p.heightInches)}
                  </span>
                </div>
                <div className="font-mono text-amber-400 font-bold shrink-0 pl-2">
                  {p.overall} <span className="text-[10px] text-slate-400 font-sans">Est</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Simulation Depth */}
      {simulatedPlayers.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
            <Users className="w-3.5 h-3.5" />
            GENERATED_SIMULATION Rotation Depth ({simulatedPlayers.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {simulatedPlayers.slice(0, 8).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPlayer(p.id)}
                className="text-left px-2.5 py-1.5 rounded bg-[#090B10] border border-white/5 hover:border-white/20 flex items-center justify-between text-[11px]"
              >
                <span className="text-slate-300 truncate">
                  {p.firstName} {p.lastName} ({p.position})
                </span>
                <span className="font-mono text-slate-400 pl-2">{p.overall}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
