import React, { useState } from 'react';
import { Play, Sliders, Trophy, X } from 'lucide-react';
import { GameBoxScore } from '../../types/basketball';
import { DefensiveIdentity, FranchiseState, OffensiveSystem, TeamTacticalProfile } from '../../types/franchise';
import { getUnifiedTeamMeta } from '../../engine/franchise/franchiseHelpers';
import { simFranchiseSingleGame } from '../../engine/franchise/franchiseSeasonEngine';

interface FranchiseGameDayModalProps {
  state: FranchiseState;
  gameId: string;
  onClose: () => void;
  onComplete: (nextState: FranchiseState) => void;
}

export const FranchiseGameDayModal: React.FC<FranchiseGameDayModalProps> = ({
  state,
  gameId,
  onClose,
  onComplete,
}) => {
  const game = state.schedule.find((g) => g.id === gameId);
  const baseTac = state.tactics[state.controlledTeamId];
  const [liveTac, setLiveTac] = useState<TeamTacticalProfile>(baseTac);
  const [boxScore, setBoxScore] = useState<GameBoxScore | null>(null);
  const [pendingState, setPendingState] = useState<FranchiseState | null>(null);
  const [viewLog, setViewLog] = useState<'box' | 'pbp'>('box');

  if (!game || !liveTac) return null;

  const homeMeta = getUnifiedTeamMeta(state, game.homeTeamId);
  const awayMeta = getUnifiedTeamMeta(state, game.awayTeamId);

  const handleTipOff = () => {
    const res = simFranchiseSingleGame(state, gameId, liveTac);
    setPendingState(res.state);
    setBoxScore(res.boxScore);
  };

  const handleFinish = () => {
    if (pendingState) onComplete(pendingState);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#0D1119] border border-slate-700 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-[#11151E]">
          <div>
            <p className="text-[11px] font-mono uppercase text-amber-400">{game.date} · {game.competitionType}</p>
            <h2 className="text-lg font-bold text-white">
              {awayMeta?.name ?? game.awayTeamId} @ {homeMeta?.name ?? game.homeTeamId}
            </h2>
          </div>
          <button onClick={boxScore ? handleFinish : onClose} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {!boxScore ? (
            <div className="space-y-5">
              <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4 flex items-center justify-between">
                <div className="text-center flex-1">
                  <p className="text-xs font-mono text-slate-400">AWAY</p>
                  <p className="text-xl font-black text-white">{awayMeta?.abbr}</p>
                  <p className="text-xs text-slate-400">{awayMeta?.record.wins}-{awayMeta?.record.losses}</p>
                </div>
                <span className="font-mono text-sm font-bold text-amber-400 px-4">VS</span>
                <div className="text-center flex-1">
                  <p className="text-xs font-mono text-slate-400">HOME</p>
                  <p className="text-xl font-black text-white">{homeMeta?.abbr}</p>
                  <p className="text-xs text-slate-400">{homeMeta?.record.wins}-{homeMeta?.record.losses}</p>
                </div>
              </div>

              <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" /> Sideline Gameplan & Coaching Adjustments
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Offensive System</label>
                    <select
                      value={liveTac.offensiveSystem}
                      onChange={(e) => setLiveTac({ ...liveTac, offensiveSystem: e.target.value as OffensiveSystem })}
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-white"
                    >
                      {(['Pace-and-Space', 'Five-Out', 'Motion Offense', 'Spread Pick-and-Roll', 'Post-Centric', 'Transition-Heavy', 'Balanced Attack'] as OffensiveSystem[]).map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 block mb-1">Defensive Coverage</label>
                    <select
                      value={liveTac.defensiveIdentity}
                      onChange={(e) => setLiveTac({ ...liveTac, defensiveIdentity: e.target.value as DefensiveIdentity })}
                      className="w-full px-3 py-2 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-white"
                    >
                      {(['Man-to-Man', 'Switch-Heavy', 'Drop Coverage', 'Blitz Coverage', '2-3 Zone', 'Pack-the-Paint', 'Full-Court Pressure'] as DefensiveIdentity[]).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Pace</span>
                      <span className="font-mono text-amber-400 font-bold">{liveTac.pace}</span>
                    </div>
                    <input type="range" min={25} max={95} value={liveTac.pace} onChange={(e) => setLiveTac({ ...liveTac, pace: Number(e.target.value) })} className="w-full accent-amber-500" />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">3-Point Emphasis</span>
                      <span className="font-mono text-amber-400 font-bold">{liveTac.threePointEmphasis}</span>
                    </div>
                    <input type="range" min={20} max={95} value={liveTac.threePointEmphasis} onChange={(e) => setLiveTac({ ...liveTac, threePointEmphasis: Number(e.target.value) })} className="w-full accent-amber-500" />
                  </div>
                </div>
              </div>

              <button
                onClick={handleTipOff}
                data-testid="tip-off-game-btn"
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-current" /> Tip Off & Simulate with Live Tactics
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Final Scoreboard */}
              <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-mono text-slate-400">{boxScore.away.teamName}</p>
                  <p className="text-3xl font-mono font-black text-white tabular-nums">{boxScore.away.points}</p>
                  <p className="text-[11px] font-mono text-slate-400">
                    FG {boxScore.away.fgm}/{boxScore.away.fga} · 3PT {boxScore.away.tpm}/{boxScore.away.tpa}
                  </p>
                </div>
                <div className="text-center">
                  <span className="text-[11px] font-mono uppercase text-amber-400">FINAL{boxScore.overtimePeriods > 0 ? ` (${boxScore.overtimePeriods}OT)` : ''}</span>
                  <p className="text-xs text-slate-300 mt-1 flex items-center justify-center gap-1">
                    <Trophy className="w-3.5 h-3.5 text-amber-400" /> MVP: {boxScore.mvpPlayerName}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-mono text-slate-400">{boxScore.home.teamName}</p>
                  <p className="text-3xl font-mono font-black text-white tabular-nums">{boxScore.home.points}</p>
                  <p className="text-[11px] font-mono text-slate-400">
                    FG {boxScore.home.fgm}/{boxScore.home.fga} · 3PT {boxScore.home.tpm}/{boxScore.home.tpa}
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <button onClick={() => setViewLog('box')} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${viewLog === 'box' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                  Box Score
                </button>
                <button onClick={() => setViewLog('pbp')} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${viewLog === 'pbp' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                  Key Play-by-Play ({boxScore.playByPlay?.length ?? 0})
                </button>
              </div>

              {viewLog === 'box' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[boxScore.away, boxScore.home].map((tb) => (
                    <div key={tb.teamId} className="bg-[#11151E] border border-slate-800 rounded-xl p-3">
                      <p className="text-xs font-bold text-amber-400 mb-2">{tb.teamName}</p>
                      <table className="w-full text-[11px] font-mono">
                        <thead>
                          <tr className="text-slate-500 border-b border-slate-800">
                            <th className="text-left py-1">Player</th>
                            <th className="text-right">MIN</th>
                            <th className="text-right">PTS</th>
                            <th className="text-right">REB</th>
                            <th className="text-right">AST</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tb.players.filter((pl) => pl.minutes > 0).slice(0, 9).map((pl) => (
                            <tr key={pl.playerId} className="border-b border-slate-800/50 text-slate-200">
                              <td className="py-1 font-sans truncate max-w-[130px]">{pl.playerName}</td>
                              <td className="text-right">{pl.minutes}</td>
                              <td className="text-right font-bold text-white">{pl.points}</td>
                              <td className="text-right">{pl.rebounds}</td>
                              <td className="text-right">{pl.assists}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4 max-h-64 overflow-y-auto space-y-1.5 text-xs">
                  {(boxScore.playByPlay ?? []).slice(-35).map((ev) => (
                    <div key={ev.id} className="flex justify-between gap-2 text-slate-300 border-b border-slate-800/50 pb-1">
                      <span><strong className="font-mono text-amber-400">Q{ev.period} {ev.clock}</strong> · {ev.text}</span>
                      <span className="font-mono text-slate-400 shrink-0">{ev.awayScore}-{ev.homeScore}</span>
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={handleFinish}
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
              >
                Save Game Result & Return to Front Office
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
