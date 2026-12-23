import React, { useMemo, useState } from 'react';
import { Award, Globe, GraduationCap, Play, ShieldCheck, Trophy, UserPlus } from 'lucide-react';
import { Position } from '../../types/basketball';
import { WomensUniverseState } from '../../types/universe';
import {
  advanceWomensMyPlayerSeason,
  createWomensMyPlayer,
  simulateEuroLeagueWomenFinalFour,
  simulateNCAAWTournament,
  simulateWNBASeasonAndPlayoffs,
} from '../../engine/womens/womensSeasonEngine';

interface WomensBasketballPageProps {
  womens: WomensUniverseState;
  onUpdateWomens: (next: WomensUniverseState, unlockAchId?: string) => void;
}

type WomensSubTab = 'wnba' | 'ncaaw' | 'intl' | 'myplayer' | 'awards';

export const WomensBasketballPage: React.FC<WomensBasketballPageProps> = ({
  womens,
  onUpdateWomens,
}) => {
  const [subTab, setSubTab] = useState<WomensSubTab>('wnba');
  const [selectedWnbaId, setSelectedWnbaId] = useState<string>('wnba_ny');
  const [selectedCollegeId, setSelectedCollegeId] = useState<string>('ncaaw_sc');
  const [simCounter, setSimCounter] = useState(1);

  // Women's MyPLAYER creation form state
  const [mpFirst, setMpFirst] = useState('Maya');
  const [mpLast, setMpLast] = useState('Sterling');
  const [mpPos, setMpPos] = useState<Position>('PG');
  const [mpCollege, setMpCollege] = useState('ncaaw_uconn');
  const [mpArchetype, setMpArchetype] = useState('Two-Way Playmaking Scorer');

  const wnbaStandings = useMemo(
    () =>
      Object.values(womens.wnbaTeams).sort(
        (a, b) =>
          b.record.wins - a.record.wins ||
          b.record.pointsFor - b.record.pointsAgainst - (a.record.pointsFor - a.record.pointsAgainst) ||
          b.teamOverall - a.teamOverall,
      ),
    [womens.wnbaTeams],
  );

  const collegeList = useMemo(
    () => Object.values(womens.collegeTeams).sort((a, b) => b.teamOverall - a.teamOverall),
    [womens.collegeTeams],
  );

  const intlList = useMemo(
    () => Object.values(womens.intlClubs).sort((a, b) => b.teamOverall - a.teamOverall),
    [womens.intlClubs],
  );

  const selectedWnba = womens.wnbaTeams[selectedWnbaId] ?? wnbaStandings[0];
  const selectedCollege = womens.collegeTeams[selectedCollegeId] ?? collegeList[0];

  const handleSimWnba = () => {
    const next = simulateWNBASeasonAndPlayoffs(womens, 100 + simCounter * 17);
    setSimCounter((c) => c + 1);
    onUpdateWomens(next, 'ach_wnba_champ');
  };

  const handleSimNcaaw = () => {
    const next = simulateNCAAWTournament(womens, 200 + simCounter * 19);
    setSimCounter((c) => c + 1);
    onUpdateWomens(next, 'ach_ncaaw_banner');
  };

  const handleSimEuroW = () => {
    const next = simulateEuroLeagueWomenFinalFour(womens, 300 + simCounter * 23);
    setSimCounter((c) => c + 1);
    onUpdateWomens(next);
  };

  const handleCreateMyPlayer = () => {
    const next = createWomensMyPlayer(womens, {
      firstName: mpFirst,
      lastName: mpLast,
      position: mpPos,
      collegeTeamId: mpCollege,
      archetype: mpArchetype,
    });
    onUpdateWomens(next);
  };

  const handleAdvanceMyPlayer = () => {
    const next = advanceWomensMyPlayerSeason(womens, 500 + simCounter * 31);
    setSimCounter((c) => c + 1);
    onUpdateWomens(next, 'ach_wnba_champ');
  };

  const totalCollegeVerified = collegeList.reduce((s, t) => s + t.verifiedRosterCount, 0);
  const totalCollegeGenerated = collegeList.reduce((s, t) => s + t.generatedRosterCount, 0);

  return (
    <div className="space-y-6">
      {/* Header & Top Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">
            Women&apos;s Basketball Ecosystem
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {wnbaStandings.length} Active WNBA Franchises · {collegeList.length} Flagship NCAA D1 Women&apos;s Programs · {intlList.length} EuroLeague Women &amp; WNBL Clubs · Strict Women&apos;s Records &amp; 4×10m Rulesets
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={handleSimWnba}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Sim WNBA Season &amp; Playoffs
          </button>
          <button
            onClick={handleSimNcaaw}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-medium text-sm transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            Sim NCAAW Tournament
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1 border-b border-slate-800 overflow-x-auto">
        {(
          [
            { id: 'wnba', label: `WNBA (${wnbaStandings.length} Teams)`, icon: Trophy },
            { id: 'ncaaw', label: "NCAA Women's D1", icon: GraduationCap },
            { id: 'intl', label: 'EuroLeague W & WNBL', icon: Globe },
            { id: 'myplayer', label: "Women's MyPLAYER", icon: UserPlus },
            { id: 'awards', label: 'Awards & Coverage', icon: Award },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-amber-400 text-amber-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* WNBA TAB */}
      {subTab === 'wnba' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 space-y-4">
            {/* WNBA Summary Strip */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-3.5">
                <div className="text-xs text-slate-400">WNBA Champion</div>
                <div className="text-sm font-semibold text-amber-300 mt-1 truncate">
                  {womens.wnbaChampionId ? womens.wnbaTeams[womens.wnbaChampionId]?.fullName : 'Season Ready'}
                </div>
              </div>
              <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-3.5">
                <div className="text-xs text-slate-400">Commissioner&apos;s Cup</div>
                <div className="text-sm font-semibold text-emerald-300 mt-1 truncate">
                  {womens.commissionersCupWinnerId
                    ? womens.wnbaTeams[womens.commissionersCupWinnerId]?.fullName
                    : 'Not Yet Played'}
                </div>
              </div>
              <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-3.5">
                <div className="text-xs text-slate-400">Ruleset</div>
                <div className="text-sm font-semibold text-slate-100 mt-1 tabular-nums">
                  4×10m · 24s · 6 Fouls
                </div>
              </div>
            </div>

            {/* Standings Table */}
            <div className="bg-slate-900/75 border border-slate-800 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-100">
                  2025–26 WNBA Standings (Dynamic 13-Franchise Registry incl. Golden State Valkyries)
                </h2>
                <span className="text-xs text-slate-400">WNBA_SIM_OVR</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-400 border-b border-slate-800 bg-slate-950/40">
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Franchise</th>
                      <th className="py-2.5 px-3">Conf</th>
                      <th className="py-2.5 px-3 text-right">W</th>
                      <th className="py-2.5 px-3 text-right">L</th>
                      <th className="py-2.5 px-3 text-right">PPG</th>
                      <th className="py-2.5 px-3 text-right">OVR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {wnbaStandings.map((team, idx) => {
                      const gp = team.record.wins + team.record.losses;
                      const ppg = gp > 0 ? (team.record.pointsFor / gp).toFixed(1) : '—';
                      const isSel = selectedWnba?.id === team.id;
                      return (
                        <tr
                          key={team.id}
                          onClick={() => setSelectedWnbaId(team.id)}
                          className={`cursor-pointer transition ${
                            isSel ? 'bg-amber-500/10' : 'hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-2.5 px-3 text-slate-400 tabular-nums">{idx + 1}</td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: team.primaryColor }}
                              />
                              <div>
                                <div className="font-medium text-slate-100">{team.fullName}</div>
                                <div className="text-xs text-slate-500">
                                  HC {team.headCoach} · {team.arena}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-400 text-xs">{team.conference.slice(0, 4)}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-100">
                            {team.record.wins}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-400">
                            {team.record.losses}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                            {ppg}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-amber-300">
                            {team.teamOverall}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right Column: Selected Franchise Roster + Playoffs */}
          <div className="xl:col-span-5 space-y-4">
            {selectedWnba && (
              <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3">
                <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-100">{selectedWnba.fullName}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Est. {selectedWnba.foundedYear} · {selectedWnba.championships} WNBA Titles · {selectedWnba.coachingStyle}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-emerald-400">
                    {selectedWnba.provenanceClass}
                  </span>
                </div>
                <div className="divide-y divide-slate-800/70 max-h-[340px] overflow-y-auto">
                  {selectedWnba.rosterIds.map((pid) => {
                    const p = womens.players[pid];
                    if (!p) return null;
                    return (
                      <div key={pid} className="py-2 flex items-center justify-between text-xs gap-2">
                        <div>
                          <div className="font-medium text-slate-100">
                            {p.firstName} {p.lastName}
                          </div>
                          <div className="text-slate-400">
                            {p.position} · Age {p.age} · {p.archetype} · {p.provenanceClass === 'verified_real_world' ? 'Verified Anchor' : 'Sim Depth'}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums shrink-0">
                          <div className="text-sm font-bold text-amber-300">{p.overall}</div>
                          <div className="text-[10px] text-slate-500">WNBA_SIM</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* WNBA 8-Team Playoff Bracket */}
            <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-slate-100 mb-3">WNBA 8-Team Playoff Bracket</h3>
              {womens.wnbaPlayoffs.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Run &ldquo;Sim WNBA Season &amp; Playoffs&rdquo; above to simulate the full regular season, Commissioner&apos;s Cup, and 8-team postseason bracket.
                </p>
              ) : (
                <div className="space-y-2">
                  {womens.wnbaPlayoffs.map((m) => {
                    const tA = womens.wnbaTeams[m.teamAId];
                    const tB = womens.wnbaTeams[m.teamBId];
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between text-xs py-2 px-3 rounded bg-slate-950/60 border border-slate-800/80"
                      >
                        <span className="text-slate-500 w-24 shrink-0">{m.roundName}</span>
                        <div className="flex-1 flex items-center justify-between gap-2 font-mono tabular-nums">
                          <span className={m.winnerId === m.teamAId ? 'text-amber-300 font-semibold' : 'text-slate-400'}>
                            ({m.seedA}) {tA?.abbr} {m.scoreA}
                          </span>
                          <span className="text-slate-600">vs</span>
                          <span className={m.winnerId === m.teamBId ? 'text-amber-300 font-semibold' : 'text-slate-400'}>
                            ({m.seedB}) {tB?.abbr} {m.scoreB}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* NCAA WOMEN'S D1 TAB */}
      {subTab === 'ncaaw' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 bg-slate-900/75 border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">
                NCAA Division I Women&apos;s Basketball (4×10m Quarters · 30s Shot Clock)
              </h2>
              <span className="text-xs text-slate-400 tabular-nums">
                {totalCollegeVerified} Verified Anchors · {totalCollegeGenerated} Sim Depth
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-400 border-b border-slate-800 bg-slate-950/40">
                    <th className="py-2.5 px-3">Program</th>
                    <th className="py-2.5 px-3">Conf</th>
                    <th className="py-2.5 px-3">Head Coach</th>
                    <th className="py-2.5 px-3 text-right">Titles</th>
                    <th className="py-2.5 px-3 text-right">OVR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {collegeList.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedCollegeId(t.id)}
                      className={`cursor-pointer transition ${
                        selectedCollege?.id === t.id ? 'bg-amber-500/10' : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2.5 px-3 font-medium text-slate-100">
                        {t.schoolName} {t.nickname}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400 text-xs">{t.conference}</td>
                      <td className="py-2.5 px-3 text-slate-300 text-xs">{t.headCoach}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                        {t.nationalTitles}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-amber-300">
                        {t.teamOverall}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-5 space-y-4">
            <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-100">
                  Women&apos;s March Madness Bracket
                </h3>
                {womens.ncaawChampionId && (
                  <span className="text-xs font-semibold text-amber-300">
                    Champion: {womens.collegeTeams[womens.ncaawChampionId]?.schoolName}
                  </span>
                )}
              </div>
              {womens.ncaawTournament.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Click &ldquo;Sim NCAAW Tournament&rdquo; to play the 16-team Sweet 16 through Women&apos;s National Championship under authentic 4×10m NCAA Women&apos;s rules.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-[360px] overflow-y-auto">
                  {womens.ncaawTournament.map((m) => {
                    const a = womens.collegeTeams[m.teamAId];
                    const b = womens.collegeTeams[m.teamBId];
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded bg-slate-950/60 border border-slate-800/80"
                      >
                        <span className="text-slate-500 w-28 truncate">{m.roundName}</span>
                        <span className="font-mono tabular-nums">
                          <span className={m.winnerId === m.teamAId ? 'text-amber-300 font-semibold' : 'text-slate-400'}>
                            ({m.seedA}) {a?.abbr} {m.scoreA}
                          </span>
                          {' – '}
                          <span className={m.winnerId === m.teamBId ? 'text-amber-300 font-semibold' : 'text-slate-400'}>
                            {m.scoreB} {b?.abbr} ({m.seedB})
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {selectedCollege && (
              <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-slate-100 mb-2">
                  {selectedCollege.schoolName} Roster ({selectedCollege.verifiedRosterCount} Verified · {selectedCollege.generatedRosterCount} Sim)
                </h3>
                <div className="divide-y divide-slate-800/70 max-h-56 overflow-y-auto">
                  {selectedCollege.rosterIds.slice(0, 8).map((pid) => {
                    const p = womens.players[pid];
                    if (!p) return null;
                    return (
                      <div key={pid} className="py-1.5 flex items-center justify-between text-xs">
                        <span className="text-slate-200">
                          {p.firstName} {p.lastName} <span className="text-slate-500">· {p.position}</span>
                        </span>
                        <span className="font-mono tabular-nums text-amber-300">{p.overall}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* EUROLEAGUE WOMEN & WNBL TAB */}
      {subTab === 'intl' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-slate-900/75 border border-slate-800 rounded-lg p-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Women&apos;s International Pro Clubs (EuroLeague Women &amp; WNBL Australia)
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Dual-season offseason pathway for WNBA stars and global professionals under FIBA Women&apos;s 4×10m rules.
                {womens.euroLeagueWChampionId && (
                  <span className="text-amber-300 font-semibold ml-2">
                    Current EuroLeague Women Champion: {womens.intlClubs[womens.euroLeagueWChampionId]?.name}
                  </span>
                )}
              </p>
            </div>
            <button
              onClick={handleSimEuroW}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sim EuroLeague Women Final Four
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {intlList.map((club) => (
              <div key={club.id} className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-sky-400">{club.leagueName}</span>
                  <span className="font-mono tabular-nums text-sm font-bold text-amber-300">{club.teamOverall} OVR</span>
                </div>
                <div className="font-semibold text-slate-100">{club.name}</div>
                <div className="text-xs text-slate-400">
                  {club.city}, {club.countryName} · HC {club.headCoach}
                </div>
                <div className="pt-2 border-t border-slate-800 text-xs text-slate-300 space-y-1">
                  {club.rosterIds.slice(0, 3).map((pid) => {
                    const p = womens.players[pid];
                    return p ? (
                      <div key={pid} className="flex justify-between">
                        <span>{p.firstName} {p.lastName} ({p.position})</span>
                        <span className="font-mono tabular-nums text-slate-400">{p.overall}</span>
                      </div>
                    ) : null;
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* WOMEN'S MYPLAYER TAB */}
      {subTab === 'myplayer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {!womens.myPlayer ? (
            <div className="lg:col-span-7 bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-100">
                Create a Women&apos;s Basketball MyPLAYER Career
              </h2>
              <p className="text-xs text-slate-400">
                Begin in NCAA Division I Women&apos;s Basketball, compete in Women&apos;s March Madness, enter the WNBA Draft, play WNBA seasons, and sign overseas EuroLeague Women offseason contracts.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs text-slate-400 space-y-1">
                  <span>First Name</span>
                  <input
                    value={mpFirst}
                    onChange={(e) => setMpFirst(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 text-sm"
                  />
                </label>
                <label className="text-xs text-slate-400 space-y-1">
                  <span>Last Name</span>
                  <input
                    value={mpLast}
                    onChange={(e) => setMpLast(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 text-sm"
                  />
                </label>
                <label className="text-xs text-slate-400 space-y-1">
                  <span>Position</span>
                  <select
                    value={mpPos}
                    onChange={(e) => setMpPos(e.target.value as Position)}
                    className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 text-sm"
                  >
                    {(['PG', 'SG', 'SF', 'PF', 'C'] as Position[]).map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-slate-400 space-y-1">
                  <span>Starting NCAA Women&apos;s Program</span>
                  <select
                    value={mpCollege}
                    onChange={(e) => setMpCollege(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 text-sm"
                  >
                    {collegeList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.schoolName} {c.nickname} ({c.conference})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="text-xs text-slate-400 space-y-1 block">
                <span>Archetype</span>
                <input
                  value={mpArchetype}
                  onChange={(e) => setMpArchetype(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 text-sm"
                />
              </label>
              <button
                onClick={handleCreateMyPlayer}
                className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                Launch Women&apos;s Career
              </button>
            </div>
          ) : (
            <>
              <div className="lg:col-span-5 bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-4">
                {(() => {
                  const user = womens.players[womens.myPlayer.playerId];
                  const activeTeamName =
                    womens.myPlayer.activeLeague === 'NCAAW'
                      ? womens.collegeTeams[womens.myPlayer.collegeTeamId]?.schoolName
                      : womens.wnbaTeams[womens.myPlayer.wnbaTeamId ?? '']?.fullName;
                  return (
                    <>
                      <div className="flex items-start justify-between">
                        <div>
                          <h2 className="text-lg font-bold text-slate-100">
                            {user?.firstName} {user?.lastName}
                          </h2>
                          <p className="text-xs text-slate-400">
                            {user?.position} · {user?.archetype} · {activeTeamName}
                          </p>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-2xl font-bold text-amber-300">{user?.overall}</div>
                          <div className="text-[10px] text-slate-500">{user?.universeRatingContext}</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center bg-slate-950/60 border border-slate-800 rounded p-3 font-mono tabular-nums">
                        <div>
                          <div className="text-xs text-slate-400">Games</div>
                          <div className="text-base font-bold text-slate-100">{womens.myPlayer.careerGames}</div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-400">Career PTS</div>
                          <div className="text-base font-bold text-amber-300">{womens.myPlayer.careerPoints}</div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-400">Titles</div>
                          <div className="text-base font-bold text-emerald-400">{womens.myPlayer.titles.length}</div>
                        </div>
                      </div>
                      {womens.myPlayer.draftPick && (
                        <div className="text-xs text-slate-300">
                          WNBA Draft Selection: <strong className="text-amber-300">Round 1, Pick #{womens.myPlayer.draftPick}</strong>
                          {womens.myPlayer.overseasClubId && (
                            <span> · Overseas Winter Club: {womens.intlClubs[womens.myPlayer.overseasClubId]?.name}</span>
                          )}
                        </div>
                      )}
                      <button
                        onClick={handleAdvanceMyPlayer}
                        className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
                      >
                        {womens.myPlayer.activeLeague === 'NCAAW'
                          ? 'Simulate NCAAW Season & Enter WNBA Draft'
                          : 'Simulate Next WNBA Season & Overseas Offseason'}
                      </button>
                    </>
                  );
                })()}
              </div>

              <div className="lg:col-span-7 bg-slate-900/75 border border-slate-800 rounded-lg p-5">
                <h3 className="text-sm font-semibold text-slate-100 mb-3">Career Season Log</h3>
                {womens.myPlayer.seasonLog.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Click &ldquo;Simulate NCAAW Season &amp; Enter WNBA Draft&rdquo; to play your opening collegiate season and enter the WNBA.
                  </p>
                ) : (
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-400 border-b border-slate-800">
                        <th className="py-2">Season</th>
                        <th className="py-2">League / Team</th>
                        <th className="py-2 text-right">PPG</th>
                        <th className="py-2 text-right">RPG</th>
                        <th className="py-2 text-right">APG</th>
                        <th className="py-2 text-right">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {womens.myPlayer.seasonLog.map((row, idx) => (
                        <tr key={idx}>
                          <td className="py-2 font-mono tabular-nums text-slate-300">{row.seasonLabel}</td>
                          <td className="py-2 text-slate-100">{row.league} · {row.teamName}</td>
                          <td className="py-2 text-right font-mono tabular-nums text-amber-300">{row.ppg}</td>
                          <td className="py-2 text-right font-mono tabular-nums text-slate-300">{row.rpg}</td>
                          <td className="py-2 text-right font-mono tabular-nums text-slate-300">{row.apg}</td>
                          <td className="py-2 text-right text-emerald-400">{row.result}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* AWARDS & PROVENANCE TAB */}
      {subTab === 'awards' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-100">Women&apos;s Awards Ledger (Strictly Isolated from Men&apos;s)</h2>
            {womens.awardsHistory.length === 0 ? (
              <p className="text-xs text-slate-400">
                Simulate a WNBA or NCAA Women&apos;s season to populate official women&apos;s MVP, DPOY, ROY, Coach of the Year, and Finals MVP records.
              </p>
            ) : (
              <div className="space-y-3">
                {womens.awardsHistory.map((aw, i) => (
                  <div key={i} className="p-3 rounded bg-slate-950/60 border border-slate-800 text-xs space-y-1">
                    <div className="font-semibold text-amber-300">
                      {aw.seasonLabel} {aw.league} Champions: {aw.championName}
                    </div>
                    <div className="text-slate-300">
                      MVP: {aw.mvpName} ({aw.mvpTeam}) · Finals MVP: {aw.finalsMvpName}
                    </div>
                    <div className="text-slate-400">
                      DPOY: {aw.dpoyName} · ROY: {aw.royName} · COY: {aw.coachOfYear}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 text-sm font-semibold">
              <ShieldCheck className="w-4 h-4" />
              Honest Data Provenance &amp; Coverage Disclosure
            </div>
            <div className="text-xs text-slate-300 space-y-2 leading-relaxed">
              <p>
                <strong>WNBA ({wnbaStandings.length} Franchises):</strong> All 13 active 2025 franchises (including Golden State Valkyries) with real head coaches, arenas, and verified star anchors supplemented by generated rotation depth. Overall ratings are internal <code className="text-amber-300">WNBA_SIM_OVR</code> values, never fabricated 2K ratings.
              </p>
              <p>
                <strong>NCAA Division I Women&apos;s ({collegeList.length} Programs):</strong> {totalCollegeVerified} verified flagship star anchors and {totalCollegeGenerated} generated simulation scholar-athletes across SEC, Big Ten, ACC, Big 12, and Big East programs.
              </p>
              <p>
                <strong>EuroLeague Women &amp; WNBL ({intlList.length} Clubs):</strong> Verified real clubs with star international anchors and FIBA 4×10m competition rules.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
