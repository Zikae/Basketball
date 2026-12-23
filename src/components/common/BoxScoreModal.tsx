import React from 'react';
import { X } from 'lucide-react';
import { CareerState, GameBoxScore, LeagueType, TeamBoxScore } from '../../types/basketball';
import { TeamLogo } from './TeamLogo';

interface BoxScoreModalProps {
  box: GameBoxScore;
  state: CareerState;
  onClose: () => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectTeam: (teamId: string, league: LeagueType) => void;
}

export const BoxScoreModal: React.FC<BoxScoreModalProps> = ({
  box,
  state,
  onClose,
  onSelectPlayer,
  onSelectTeam,
}) => {
  const getTeamVisual = (teamId: string) => {
    if (box.league === 'NBA') {
      const t = state.nbaTeams[teamId];
      return {
        logoUrl: t?.logoUrl,
        primaryColor: t?.primaryColor ?? '#1e293b',
        secondaryColor: t?.secondaryColor ?? '#f8fafc',
      };
    }
    if (box.league === 'HS') {
      const t = state.highSchoolTeams?.[teamId];
      return {
        logoUrl: t?.logoMeta.logoUrl ?? undefined,
        primaryColor: t?.primaryColor ?? '#1e293b',
        secondaryColor: t?.secondaryColor ?? '#f8fafc',
      };
    }
    if (box.league === 'INTL') {
      const t = state.intlClubs?.[teamId];
      return {
        logoUrl: t?.logoMeta.logoUrl ?? undefined,
        primaryColor: t?.primaryColor ?? '#1e293b',
        secondaryColor: t?.secondaryColor ?? '#f8fafc',
      };
    }
    const t = state.collegeTeams[teamId];
    return {
      logoUrl: t?.logoUrl,
      primaryColor: t?.primaryColor ?? '#1e293b',
      secondaryColor: t?.secondaryColor ?? '#f8fafc',
    };
  };

  const homeVis = getTeamVisual(box.home.teamId);
  const awayVis = getTeamVisual(box.away.teamId);

  const periodLabels =
    box.league === 'NCAA'
      ? ['1H', '2H', ...Array.from({ length: box.overtimePeriods }, (_, i) => `OT${i + 1}`)]
      : ['Q1', 'Q2', 'Q3', 'Q4', ...Array.from({ length: box.overtimePeriods }, (_, i) => `OT${i + 1}`)];

  const renderTable = (side: TeamBoxScore) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <button
          type="button"
          onClick={() => onSelectTeam(side.teamId, box.league)}
          className="text-left font-display text-lg font-bold tracking-wide text-slate-100 hover:text-amber-400 transition-colors"
        >
          {side.teamName} ({side.points})
        </button>
        <div className="text-xs font-mono tabular-nums text-slate-400">
          FG {side.fgm}-{side.fga} ({side.fga ? ((side.fgm / side.fga) * 100).toFixed(1) : '0.0'}%) · 3PT{' '}
          {side.tpm}-{side.tpa} · FT {side.ftm}-{side.fta} · REB {side.rebounds} · AST {side.assists} · TOV{' '}
          {side.turnovers}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="text-slate-400 border-b border-white/10 text-right">
              <th className="py-2 pr-3 text-left font-medium">Player</th>
              <th className="py-2 px-1.5 font-medium">MIN</th>
              <th className="py-2 px-1.5 font-medium text-slate-200">PTS</th>
              <th className="py-2 px-1.5 font-medium">REB</th>
              <th className="py-2 px-1.5 font-medium">AST</th>
              <th className="py-2 px-1.5 font-medium">STL</th>
              <th className="py-2 px-1.5 font-medium">BLK</th>
              <th className="py-2 px-1.5 font-medium">TOV</th>
              <th className="py-2 px-1.5 font-medium">PF</th>
              <th className="py-2 px-1.5 font-medium">FG</th>
              <th className="py-2 px-1.5 font-medium">3PT</th>
              <th className="py-2 px-1.5 font-medium">FT</th>
              <th className="py-2 px-1.5 font-medium">+/-</th>
              <th className="py-2 pl-1.5 font-medium">USG%</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums divide-y divide-white/5">
            {side.players.map((p) => {
              const isUser = p.playerId === state.myPlayer.playerId;
              return (
                <tr
                  key={p.playerId}
                  className={isUser ? 'bg-amber-500/10 text-amber-100' : 'hover:bg-white/[0.03] text-slate-200'}
                >
                  <td className="py-2 pr-3 text-left font-sans">
                    <button
                      type="button"
                      onClick={() => onSelectPlayer(p.playerId)}
                      className="hover:text-amber-400 transition-colors text-left"
                    >
                      <span className="font-medium">{p.playerName}</span>{' '}
                      <span className="text-slate-400 text-[11px]">
                        {p.position}
                        {p.started ? ' · S' : ''}
                      </span>
                    </button>
                  </td>
                  <td className="py-2 px-1.5 text-right text-slate-400">{p.minutes}</td>
                  <td className="py-2 px-1.5 text-right font-semibold text-white">{p.points}</td>
                  <td className="py-2 px-1.5 text-right">{p.rebounds}</td>
                  <td className="py-2 px-1.5 text-right">{p.assists}</td>
                  <td className="py-2 px-1.5 text-right">{p.steals}</td>
                  <td className="py-2 px-1.5 text-right">{p.blocks}</td>
                  <td className="py-2 px-1.5 text-right text-slate-400">{p.turnovers}</td>
                  <td className="py-2 px-1.5 text-right text-slate-400">{p.fouls}</td>
                  <td className="py-2 px-1.5 text-right">
                    {p.fgm}-{p.fga}
                  </td>
                  <td className="py-2 px-1.5 text-right">
                    {p.tpm}-{p.tpa}
                  </td>
                  <td className="py-2 px-1.5 text-right">
                    {p.ftm}-{p.fta}
                  </td>
                  <td
                    className={`py-2 px-1.5 text-right ${
                      p.plusMinus > 0
                        ? 'text-emerald-400'
                        : p.plusMinus < 0
                        ? 'text-rose-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {p.plusMinus > 0 ? `+${p.plusMinus}` : p.plusMinus}
                  </td>
                  <td className="py-2 pl-1.5 text-right text-slate-400">{p.usagePct}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Box Score"
    >
      <div className="bg-[#11151E] border border-white/10 rounded-lg w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#0D1017]">
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="font-semibold text-amber-400">{box.competitionType}</span>
            <span aria-hidden="true">·</span>
            <span>{box.date}</span>
            <span aria-hidden="true">·</span>
            <span>{box.seasonLabel}</span>
            {box.neutralSite && (
              <>
                <span aria-hidden="true">·</span>
                <span>Neutral Site</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close box score"
            className="p-1.5 rounded hover:bg-white/10 text-slate-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-6">
          {/* Scoreboard Header */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center bg-[#0D1017] border border-white/10 rounded-md p-5">
            <div className="flex items-center gap-3">
              <TeamLogo
                logoUrl={awayVis.logoUrl}
                abbr={box.away.teamAbbr}
                name={box.away.teamName}
                primaryColor={awayVis.primaryColor}
                secondaryColor={awayVis.secondaryColor}
                size={48}
              />
              <div>
                <div className="text-xs text-slate-400">Away</div>
                <div className="font-display text-xl font-bold text-white">{box.away.teamName}</div>
              </div>
            </div>

            <div className="text-center">
              <div className="font-display text-4xl font-extrabold tracking-tight font-mono tabular-nums text-white">
                <span className={box.away.points > box.home.points ? 'text-amber-400' : 'text-slate-300'}>
                  {box.away.points}
                </span>
                <span className="mx-3 text-slate-600">—</span>
                <span className={box.home.points > box.away.points ? 'text-amber-400' : 'text-slate-300'}>
                  {box.home.points}
                </span>
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Final{box.overtimePeriods > 0 ? ` (${box.overtimePeriods}OT)` : ''} · MVP: {box.mvpPlayerName}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3">
              <div className="text-right">
                <div className="text-xs text-slate-400">Home</div>
                <div className="font-display text-xl font-bold text-white">{box.home.teamName}</div>
              </div>
              <TeamLogo
                logoUrl={homeVis.logoUrl}
                abbr={box.home.teamAbbr}
                name={box.home.teamName}
                primaryColor={homeVis.primaryColor}
                secondaryColor={homeVis.secondaryColor}
                size={48}
              />
            </div>
          </div>

          {/* Line Score + Team Interior/Fast-Break/Second-Chance */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-white/10 rounded-md p-3 bg-[#0D1017]">
              <table className="w-full text-xs font-mono tabular-nums">
                <thead>
                  <tr className="text-slate-400 border-b border-white/10">
                    <th className="py-1 text-left font-sans">Team</th>
                    {periodLabels.map((lbl) => (
                      <th key={lbl} className="py-1 text-right">
                        {lbl}
                      </th>
                    ))}
                    <th className="py-1 text-right text-white">T</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  <tr>
                    <td className="py-1.5 font-sans font-medium">{box.away.teamAbbr}</td>
                    {box.away.quarterScores.map((q, i) => (
                      <td key={i} className="py-1.5 text-right text-slate-300">
                        {q}
                      </td>
                    ))}
                    <td className="py-1.5 text-right font-bold text-white">{box.away.points}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 font-sans font-medium">{box.home.teamAbbr}</td>
                    {box.home.quarterScores.map((q, i) => (
                      <td key={i} className="py-1.5 text-right text-slate-300">
                        {q}
                      </td>
                    ))}
                    <td className="py-1.5 text-right font-bold text-white">{box.home.points}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="border border-white/10 rounded-md p-3 bg-[#0D1017] grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-[11px] text-slate-400">Points in Paint</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-white mt-1">
                  {box.away.pointsInPaint} – {box.home.pointsInPaint}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Fast Break PTS</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-white mt-1">
                  {box.away.fastBreakPoints} – {box.home.fastBreakPoints}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">2nd Chance PTS</div>
                <div className="font-mono tabular-nums text-sm font-semibold text-white mt-1">
                  {box.away.secondChancePoints} – {box.home.secondChancePoints}
                </div>
              </div>
            </div>
          </div>

          <p className="text-sm text-slate-300">{box.summary}</p>

          {renderTable(box.away)}
          {renderTable(box.home)}
        </div>
      </div>
    </div>
  );
};
