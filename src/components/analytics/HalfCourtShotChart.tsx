import React, { useMemo, useState } from 'react';
import { ShotEvent, ShotZone } from '../../types/basketball';
import { summarizeShotZones } from '../../engine/analytics/scoutingEngine';

interface HalfCourtShotChartProps {
  shots: ShotEvent[];
  title?: string;
  subtitle?: string;
  compact?: boolean;
  showZoneTable?: boolean;
}

export const HalfCourtShotChart: React.FC<HalfCourtShotChartProps> = ({
  shots,
  title = 'Half-Court Shot Chart',
  subtitle,
  compact = false,
  showZoneTable = true,
}) => {
  const [selectedZone, setSelectedZone] = useState<ShotZone | 'ALL'>('ALL');
  const [activeShot, setActiveShot] = useState<ShotEvent | null>(null);

  const zoneSummaries = useMemo(() => summarizeShotZones(shots), [shots]);
  const visibleShots = useMemo(
    () => (selectedZone === 'ALL' ? shots : shots.filter((s) => s.zone === selectedZone)),
    [shots, selectedZone],
  );

  const makes = visibleShots.filter((s) => s.made).length;
  const attempts = visibleShots.length;
  const fgPct = attempts > 0 ? ((makes / attempts) * 100).toFixed(1) : '0.0';
  const threes = visibleShots.filter((s) => s.zone.includes('3'));
  const threeMakes = threes.filter((s) => s.made).length;

  // Map court coordinates (x: 0..100, y: 0..50 where y=0 is baseline, y=50 is halfcourt)
  // onto SVG viewBox 0 0 500 470 (baseline at bottom y=450, halfcourt at top y=20)
  const mapX = (x: number) => 20 + Math.max(0, Math.min(100, x)) * 4.6;
  const mapY = (y: number) => 450 - Math.max(0, Math.min(50, y)) * 8.4;

  return (
    <div className="bg-[#11151E] border border-slate-800/80 rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
            {title}
          </h3>
          {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
          <span className="text-emerald-400 font-semibold">
            {makes}/{attempts} FG ({fgPct}%)
          </span>
          {threes.length > 0 && (
            <span className="text-amber-400">
              {threeMakes}/{threes.length} 3PT
            </span>
          )}
          <select
            aria-label="Filter shot zone"
            value={selectedZone}
            onChange={(e) => setSelectedZone(e.target.value as ShotZone | 'ALL')}
            className="bg-[#090B10] border border-slate-700 rounded-md px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
          >
            <option value="ALL">All Zones ({shots.length})</option>
            {zoneSummaries.map((z) => (
              <option key={z.zone} value={z.zone}>
                {z.zone} ({z.makes}/{z.attempts})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={`grid gap-4 ${showZoneTable && !compact ? 'lg:grid-cols-5' : 'grid-cols-1'}`}>
        <div className={showZoneTable && !compact ? 'lg:col-span-3' : ''}>
          <div className="relative bg-[#0B0E15] border border-slate-800 rounded-lg overflow-hidden">
            <svg
              viewBox="0 0 500 470"
              className={`w-full ${compact ? 'max-h-[280px]' : 'max-h-[370px]'} block mx-auto`}
              role="img"
              aria-label="Basketball half-court shot chart"
            >
              {/* Court wood subtle surface */}
              <rect x="20" y="20" width="460" height="430" fill="#131926" stroke="#334155" strokeWidth="2" />
              {/* Halfcourt circle */}
              <path d="M 195 20 A 55 55 0 0 0 305 20" fill="none" stroke="#334155" strokeWidth="2" />
              {/* Three-point arc */}
              <line x1="52" y1="450" x2="52" y2="338" stroke="#475569" strokeWidth="2" />
              <line x1="448" y1="450" x2="448" y2="338" stroke="#475569" strokeWidth="2" />
              <path
                d="M 52 338 A 208 208 0 0 1 448 338"
                fill="none"
                stroke="#475569"
                strokeWidth="2"
              />
              {/* Paint / Key */}
              <rect x="176" y="276" width="148" height="174" fill="#182032" stroke="#475569" strokeWidth="2" />
              {/* Free throw circle */}
              <circle cx="250" cy="276" r="55" fill="none" stroke="#475569" strokeWidth="2" />
              {/* Restricted area arc */}
              <path d="M 214 412 A 36 36 0 0 1 286 412" fill="none" stroke="#64748B" strokeWidth="1.8" />
              {/* Backboard & Rim */}
              <line x1="222" y1="424" x2="278" y2="424" stroke="#94A3B8" strokeWidth="3" />
              <circle cx="250" cy="412" r="8" fill="none" stroke="#F59E0B" strokeWidth="2.5" />

              {/* Shot markers */}
              {visibleShots.map((shot, idx) => {
                const shotKey = `${shot.id}_${idx}`;
                const cx = mapX(shot.x);
                const cy = mapY(shot.y);
                const isSelected = activeShot === shot;
                if (shot.made) {
                  return (
                    <circle
                      key={shotKey}
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 7.5 : 5.2}
                      fill="#10B981"
                      fillOpacity={0.85}
                      stroke={isSelected ? '#FFFFFF' : '#052E16'}
                      strokeWidth={isSelected ? 2 : 1.2}
                      className="cursor-pointer transition-all"
                      onMouseEnter={() => setActiveShot(shot)}
                      onClick={() => setActiveShot(shot)}
                    />
                  );
                }
                return (
                  <g
                    key={shotKey}
                    transform={`translate(${cx}, ${cy})`}
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveShot(shot)}
                    onClick={() => setActiveShot(shot)}
                  >
                    <line
                      x1={isSelected ? -5.5 : -4}
                      y1={isSelected ? -5.5 : -4}
                      x2={isSelected ? 5.5 : 4}
                      y2={isSelected ? 5.5 : 4}
                      stroke="#F43F5E"
                      strokeWidth={isSelected ? 2.5 : 1.8}
                      strokeLinecap="round"
                    />
                    <line
                      x1={isSelected ? 5.5 : 4}
                      y1={isSelected ? -5.5 : -4}
                      x2={isSelected ? -5.5 : -4}
                      y2={isSelected ? 5.5 : 4}
                      stroke="#F43F5E"
                      strokeWidth={isSelected ? 2.5 : 1.8}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}
            </svg>

            <div className="px-3 py-2 border-t border-slate-800 bg-[#090B10]/90 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Make
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <span className="text-rose-500 font-bold leading-none">×</span> Miss
                </span>
              </div>
              <div className="text-slate-400 truncate max-w-[340px]">
                {activeShot ? (
                  <span>
                    <strong className="text-white">{activeShot.playerName}</strong> · {activeShot.zone} ({activeShot.action}) ·{' '}
                    <span className={activeShot.made ? 'text-emerald-400' : 'text-rose-400'}>
                      {activeShot.made ? `Made (+${activeShot.points})` : 'Missed'}
                    </span>{' '}
                    · Q{activeShot.period} {activeShot.clock} · Quality {activeShot.shotQuality}
                  </span>
                ) : shots.length === 0 ? (
                  'No recorded field-goal attempts yet.'
                ) : (
                  'Hover or click any shot marker for action & defender details.'
                )}
              </div>
            </div>
          </div>
        </div>

        {showZoneTable && !compact && (
          <div className="lg:col-span-2 flex flex-col">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Zone Efficiency Breakdown
            </div>
            {zoneSummaries.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-500 border border-slate-800/70 rounded-lg p-6">
                Play games to build your live shot zone efficiency profile.
              </div>
            ) : (
              <div className="border border-slate-800/80 rounded-lg overflow-hidden">
                <table className="w-full text-[11px]">
                  <thead className="bg-[#090B10] text-slate-400 uppercase text-[10px]">
                    <tr>
                      <th className="text-left px-2 py-2 whitespace-nowrap">Zone</th>
                      <th className="text-right px-1.5 py-2 whitespace-nowrap">FGM-A</th>
                      <th className="text-right px-1.5 py-2 whitespace-nowrap">FG%</th>
                      <th className="text-right px-2 py-2 whitespace-nowrap">Qual</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {zoneSummaries.map((z) => (
                      <tr
                        key={z.zone}
                        onClick={() => setSelectedZone(selectedZone === z.zone ? 'ALL' : z.zone)}
                        className={`cursor-pointer transition-colors ${
                          selectedZone === z.zone
                            ? 'bg-amber-500/15 text-white'
                            : 'hover:bg-slate-800/40 text-slate-300'
                        }`}
                      >
                        <td className="px-2 py-1.5 font-sans text-slate-200 whitespace-nowrap">{z.zone}</td>
                        <td className="text-right px-1.5 py-1.5 whitespace-nowrap">
                          {z.makes}-{z.attempts}
                        </td>
                        <td
                          className={`text-right px-1.5 py-1.5 font-semibold whitespace-nowrap ${
                            z.fgPct >= 50
                              ? 'text-emerald-400'
                              : z.fgPct >= 36
                              ? 'text-amber-300'
                              : 'text-rose-400'
                          }`}
                        >
                          {z.fgPct.toFixed(1)}%
                        </td>
                        <td className="text-right px-2 py-1.5 text-slate-400 whitespace-nowrap">{z.avgQuality}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
