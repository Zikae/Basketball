import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Globe2, Medal, Play, ShieldAlert, Users } from 'lucide-react';
import {
  InternationalTournamentResult,
  InternationalTournamentType,
  MedalTableRow,
  NationalTeam,
  UniversePlayer,
} from '../../types/universe';
import {
  applyTournamentMedals,
  evaluatePlayerCallup,
  simulateInternationalTournament,
} from '../../engine/nationalTeams/nationalTeamEngine';

interface NationalTeamsPageProps {
  teams: Record<string, NationalTeam>;
  players: Record<string, UniversePlayer>;
  tournamentHistory: InternationalTournamentResult[];
  medalTable: MedalTableRow[];
  onRecordTournament: (result: InternationalTournamentResult, nextMedals: MedalTableRow[]) => void;
}

export const NationalTeamsPage: React.FC<NationalTeamsPageProps> = ({
  teams,
  players,
  tournamentHistory,
  medalTable,
  onRecordTournament,
}) => {
  const [gender, setGender] = useState<'M' | 'W'>('M');
  const [tourneyType, setTourneyType] = useState<InternationalTournamentType>('OLYMPICS');
  const [tourneyYear, setTourneyYear] = useState(2028);
  const [selectedTeamId, setSelectedTeamId] = useState<string>('nt_m_us');
  const [evalPlayerId, setEvalPlayerId] = useState<string>('');
  const [simulateClubConflict, setSimulateClubConflict] = useState(false);
  const [runCounter, setRunCounter] = useState(1);

  const divisionTeams = useMemo(
    () =>
      Object.values(teams)
        .filter((t) => t.gender === gender)
        .sort((a, b) => a.fibaRank - b.fibaRank),
    [teams, gender],
  );

  const activeTeam = teams[selectedTeamId]?.gender === gender ? teams[selectedTeamId] : divisionTeams[0];

  const divisionPlayers = useMemo(
    () =>
      Object.values(players)
        .filter((p) => p.gender === gender && p.provenanceClass === 'verified_real_world')
        .sort((a, b) => b.overall - a.overall),
    [players, gender],
  );

  const chosenEvalPlayer = players[evalPlayerId]?.gender === gender ? players[evalPlayerId] : divisionPlayers[0];

  const callupCheck = useMemo(() => {
    if (!chosenEvalPlayer || !activeTeam) return null;
    return evaluatePlayerCallup(chosenEvalPlayer, activeTeam, players, simulateClubConflict);
  }, [chosenEvalPlayer, activeTeam, players, simulateClubConflict]);

  const divisionMedals = useMemo(
    () =>
      medalTable
        .filter((m) => m.gender === gender)
        .sort((a, b) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze),
    [medalTable, gender],
  );

  const latestTournament = useMemo(
    () => tournamentHistory.find((t) => t.gender === gender) ?? tournamentHistory[0] ?? null,
    [tournamentHistory, gender],
  );

  const handleSimulateTournament = () => {
    const result = simulateInternationalTournament({
      type: tourneyType,
      gender,
      year: tourneyYear,
      teams,
      players,
      seedOffset: 400 + runCounter * 29,
    });
    const nextMedals = applyTournamentMedals(medalTable, result, teams);
    setRunCounter((c) => c + 1);
    onRecordTournament(result, nextMedals);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">
            National Teams &amp; FIBA Competitions
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Separate Men&apos;s &amp; Women&apos;s Federations · FIBA 4×10m Rules · Single Naturalized Slot Enforcement · Non-Conflicting Summer Windows
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg border border-slate-700 overflow-hidden text-xs font-semibold">
            <button
              onClick={() => {
                setGender('M');
                setSelectedTeamId('nt_m_us');
              }}
              className={`px-3 py-2 cursor-pointer transition ${
                gender === 'M' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Men&apos;s Division
            </button>
            <button
              onClick={() => {
                setGender('W');
                setSelectedTeamId('nt_w_us');
              }}
              className={`px-3 py-2 cursor-pointer transition ${
                gender === 'W' ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Women&apos;s Division
            </button>
          </div>
          <select
            value={tourneyType}
            onChange={(e) => setTourneyType(e.target.value as InternationalTournamentType)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-xs"
          >
            <option value="OLYMPICS">Olympics</option>
            <option value="FIBA_WORLD_CUP">FIBA World Cup</option>
            <option value="EUROBASKET">FIBA EuroBasket</option>
            <option value="AMERICUP">FIBA AmeriCup</option>
            <option value="ASIACUP">FIBA Asia Cup</option>
            <option value="AFROBASKET">FIBA AfroBasket</option>
            <option value="U19_WORLD_CUP">FIBA U19 World Cup</option>
          </select>
          <input
            type="number"
            min={2026}
            max={2040}
            value={tourneyYear}
            onChange={(e) => setTourneyYear(Number(e.target.value) || 2028)}
            className="w-20 px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-xs font-mono tabular-nums"
          />
          <button
            onClick={handleSimulateTournament}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Run Tournament
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Federations & Roster */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-slate-900/75 border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-sky-400" />
                {gender === 'M' ? "Men's" : "Women's"} Senior National Teams
              </h2>
              <span className="text-xs text-slate-400">FIBA_NT_SIM_OVR</span>
            </div>
            <div className="divide-y divide-slate-800/70 max-h-[340px] overflow-y-auto">
              {divisionTeams.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedTeamId(t.id)}
                  className={`w-full px-4 py-2.5 flex items-center justify-between text-left transition cursor-pointer ${
                    activeTeam?.id === t.id ? 'bg-amber-500/10' : 'hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono tabular-nums text-slate-500 w-6">#{t.fibaRank}</span>
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: t.primaryColor }} />
                    <div>
                      <div className="text-sm font-medium text-slate-100">{t.countryName}</div>
                      <div className="text-xs text-slate-500">
                        {t.fibaZone} · HC {t.headCoach}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-sm font-bold text-amber-300">{t.teamOverall}</div>
                    <div className="text-[10px] text-slate-500">
                      {t.olympicGolds} Oly · {t.worldCupGolds} WC
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Active Squad + Eligibility Checker */}
          {activeTeam && (
            <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    {activeTeam.countryName} 12-Player Roster
                  </h3>
                  <p className="text-xs text-slate-400">{activeTeam.federationName}</p>
                </div>
                <span className="text-xs text-slate-400">
                  Naturalized Slot: {activeTeam.naturalizedPlayerId ? 'Occupied (1/1)' : 'Open (0/1)'}
                </span>
              </div>
              <div className="divide-y divide-slate-800/60 max-h-52 overflow-y-auto">
                {activeTeam.rosterIds.map((pid) => {
                  const p = players[pid];
                  if (!p) return null;
                  return (
                    <div key={pid} className="py-1.5 flex items-center justify-between text-xs">
                      <span className="text-slate-200">
                        {p.firstName} {p.lastName}
                        <span className="text-slate-500 ml-1.5">
                          {p.position}
                          {p.naturalizedForCode ? ' · Naturalized Slot' : ''}
                        </span>
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-amber-300">{p.overall}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Eligibility Simulator, Live Tournament Bracket & Medal Table */}
        <div className="xl:col-span-7 space-y-4">
          {/* FIBA Eligibility & Call-Up Evaluator */}
          <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              FIBA Eligibility &amp; Earned Call-Up Evaluator ({activeTeam?.countryName})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
              <select
                value={chosenEvalPlayer?.id ?? ''}
                onChange={(e) => setEvalPlayerId(e.target.value)}
                className="px-3 py-2 rounded bg-slate-950 border border-slate-700 text-slate-100 text-xs"
              >
                {divisionPlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.firstName} {p.lastName} ({p.nationalityCode} · {p.position} · {p.overall} OVR)
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulateClubConflict}
                  onChange={(e) => setSimulateClubConflict(e.target.checked)}
                  className="accent-amber-500"
                />
                Test mid-season club playoff window conflict
              </label>
            </div>
            {callupCheck && (
              <div className="p-3 rounded bg-slate-950/70 border border-slate-800 flex items-start gap-3 text-xs">
                {callupCheck.selected ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <div className="font-semibold text-slate-100">
                    {callupCheck.playerName} → {callupCheck.selected ? 'Selected for Senior Squad' : 'Not Selected'} · {callupCheck.eligibility} · Role: {callupCheck.roleProjection}
                  </div>
                  <div className="text-slate-400">{callupCheck.reason}</div>
                </div>
              </div>
            )}
          </div>

          {/* Latest Tournament Result */}
          <div className="bg-slate-900/75 border border-slate-800 rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-400" />
                {latestTournament ? latestTournament.name : 'International Tournament Center'}
              </h2>
              {latestTournament && (
                <span className="text-xs text-emerald-400">{latestTournament.calendarWindow}</span>
              )}
            </div>

            {!latestTournament ? (
              <p className="text-xs text-slate-400">
                Select a tournament type above (Olympics, FIBA World Cup, EuroBasket, AmeriCup, Asia Cup, AfroBasket, or U19) and click &ldquo;Run Tournament&rdquo; to simulate group play, medal rounds, All-Tournament Five, and medal table updates.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded bg-amber-500/10 border border-amber-500/30">
                    <div className="text-amber-400 font-semibold">Gold Medal</div>
                    <div className="text-sm font-bold text-slate-100 mt-0.5">
                      {teams[latestTournament.goldTeamId]?.countryName}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-slate-800/60 border border-slate-700">
                    <div className="text-slate-300 font-semibold">Silver Medal</div>
                    <div className="text-sm font-bold text-slate-100 mt-0.5">
                      {teams[latestTournament.silverTeamId]?.countryName}
                    </div>
                  </div>
                  <div className="p-3 rounded bg-orange-950/40 border border-orange-800/50">
                    <div className="text-orange-300 font-semibold">Bronze Medal</div>
                    <div className="text-sm font-bold text-slate-100 mt-0.5">
                      {teams[latestTournament.bronzeTeamId]?.countryName}
                    </div>
                  </div>
                </div>

                {/* Knockout Scores */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {latestTournament.knockoutMatchups.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between text-xs px-3 py-2 rounded bg-slate-950/60 border border-slate-800 font-mono tabular-nums"
                    >
                      <span className="text-slate-400 font-sans">{m.roundName}</span>
                      <span>
                        <strong className={m.winnerId === m.teamAId ? 'text-amber-300' : 'text-slate-400'}>
                          {teams[m.teamAId]?.countryCode} {m.scoreA}
                        </strong>
                        {' – '}
                        <strong className={m.winnerId === m.teamBId ? 'text-amber-300' : 'text-slate-400'}>
                          {m.scoreB} {teams[m.teamBId]?.countryCode}
                        </strong>
                      </span>
                    </div>
                  ))}
                </div>

                {/* All-Tournament Five */}
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2">
                    Tournament MVP: <span className="text-amber-300">{latestTournament.mvpPlayerName}</span> · All-Tournament Five
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    {latestTournament.allTournamentFive.map((p) => (
                      <div key={p.playerId} className="p-2 rounded bg-slate-950/60 border border-slate-800 text-xs">
                        <div className="font-semibold text-slate-100 truncate">{p.playerName}</div>
                        <div className="text-slate-500">{p.countryCode}</div>
                        <div className="font-mono tabular-nums text-amber-300 mt-1">
                          {p.ppg}/{p.rpg}/{p.apg}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Medal Table */}
          <div className="bg-slate-900/75 border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Medal className="w-4 h-4 text-amber-400" />
                {gender === 'M' ? "Men's" : "Women's"} Global Medal Table (Olympics &amp; World Cup)
              </h2>
              <span className="text-xs text-slate-400 tabular-nums">{tournamentHistory.length} Simulated Editions</span>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-400 border-b border-slate-800 bg-slate-950/40">
                  <th className="py-2 px-4">Nation</th>
                  <th className="py-2 px-3 text-right">Gold</th>
                  <th className="py-2 px-3 text-right">Silver</th>
                  <th className="py-2 px-3 text-right">Bronze</th>
                  <th className="py-2 px-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                {divisionMedals.slice(0, 8).map((row) => (
                  <tr key={`${row.gender}_${row.countryCode}`}>
                    <td className="py-2 px-4 font-sans text-slate-100">{row.countryName}</td>
                    <td className="py-2 px-3 text-right text-amber-300 font-semibold">{row.gold}</td>
                    <td className="py-2 px-3 text-right text-slate-300">{row.silver}</td>
                    <td className="py-2 px-3 text-right text-orange-300">{row.bronze}</td>
                    <td className="py-2 px-4 text-right text-slate-100">{row.gold + row.silver + row.bronze}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
