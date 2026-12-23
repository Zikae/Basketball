import React, { useMemo, useState } from 'react';
import { AlertTriangle, Compass, ShieldCheck, TrendingUp } from 'lucide-react';
import { buildPlayerIdentityDNACard } from '../../engine/simulation/playerIdentity';
import { projectCareerArc } from '../../engine/ratings/careerArcEngine';
import { CoachingStyle, Player } from '../../types/basketball';

interface PlayerIdentityDNASectionProps {
  player: Player;
  teamCoachingStyle?: CoachingStyle;
  teammates?: Player[];
  compact?: boolean;
}

export const PlayerIdentityDNASection: React.FC<PlayerIdentityDNASectionProps> = ({
  player,
  teamCoachingStyle = 'Balanced',
  teammates = [],
  compact = false,
}) => {
  const [showAllRoles, setShowAllRoles] = useState(false);

  const dna = useMemo(
    () => buildPlayerIdentityDNACard(player, teamCoachingStyle, teammates),
    [player, teamCoachingStyle, teammates],
  );
  const arc = useMemo(() => projectCareerArc(player), [player]);

  const visibleRoles = showAllRoles ? dna.roleMastery : dna.roleMastery.slice(0, 6);
  const hist = player.historicalAvailability;

  return (
    <div className="space-y-4">
      {/* Historical 2025-26 Availability Notice (when verified out / waived / rehab) */}
      {hist && (hist.historicalInjuryStatus === 'OUT_FOR_SEASON' || hist.historicalInjuryStatus === 'WAIVED_REHAB') && (
        <div className="bg-[#0D1017] border border-amber-500/40 rounded-md p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-semibold text-amber-300">
                  2025–26 Verified Historical Status: {hist.historicalRosterStatus.replace(/_/g, ' ')} ·{' '}
                  {hist.historicalInjuryStatus.replace(/_/g, ' ')}
                </div>
                <p className="text-slate-300 mt-1 leading-relaxed">{hist.historicalInjuryDetail}</p>
                <div className="text-[11px] text-slate-400 mt-1">
                  Affiliation: {hist.historicalTeamAffiliation} · Historical Games Missed: {hist.historicalGamesMissed} ·{' '}
                  {hist.alternateUniverseNote}
                </div>
              </div>
            </div>
            <a
              href={hist.historicalSourceUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-amber-400 hover:underline whitespace-nowrap shrink-0"
            >
              {hist.historicalSourceName} Source
            </a>
          </div>
        </div>
      )}

      {/* Identity DNA & Fit Separation Header */}
      <div className="bg-[#0D1017] border border-white/10 rounded-md p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 uppercase tracking-wider">
              <Compass className="w-3.5 h-3.5" />
              <span>Player Identity DNA &amp; Contextual Fit</span>
            </div>
            <div className="text-sm font-semibold text-white mt-1">
              Primary Role: <span className="text-amber-300">{dna.primaryRole}</span>
              <span className="text-slate-500 mx-2">·</span>
              Secondary: <span className="text-slate-200">{dna.secondaryRole}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {dna.paceProfile} · {dna.pressureResponse} · {dna.consistencyProfile} · {dna.leadershipStyle} ·
              Tendencies: {dna.tendencyProvenance.replace(/_/g, ' ')}
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2 text-center font-mono tabular-nums">
            {[
              ['IND OVR', String(dna.fitAnalysis.individualOverall), 'text-white'],
              ['ROLE FIT', String(dna.fitAnalysis.roleFit), 'text-emerald-400'],
              ['SCHEME', String(dna.fitAnalysis.schemeFit), 'text-sky-400'],
              ['LINEUP', String(dna.fitAnalysis.lineupFit), 'text-amber-300'],
              ['VALUE', dna.fitAnalysis.teamValueGrade, 'text-amber-400'],
            ].map(([label, value, color]) => (
              <div key={label} className="bg-[#11151E] border border-white/10 rounded px-2.5 py-1.5">
                <div className="text-[10px] text-slate-400 font-sans">{label}</div>
                <div className={`text-sm font-bold mt-0.5 ${color}`}>{value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Strengths, Weaknesses & Shot Zone DNA */}
        <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2' : 'lg:grid-cols-3'} gap-4`}>
          <div className="space-y-2">
            <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
              Signature Strengths
            </div>
            {dna.signatureStrengths.map((s) => (
              <div key={s.label} className="bg-[#11151E] border border-white/10 rounded px-3 py-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">{s.label}</span>
                  <span className="font-mono tabular-nums text-emerald-400 font-bold">{s.rating}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">{s.detail}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-rose-300 uppercase tracking-wider">
              Exploitable Weaknesses &amp; Scouting Notes
            </div>
            {dna.exploitableWeaknesses.length === 0 ? (
              <div className="bg-[#11151E] border border-white/10 rounded px-3 py-2 text-xs text-slate-300">
                Two-way complete profile with no glaring sub-82 structural exploit.
              </div>
            ) : (
              dna.exploitableWeaknesses.map((w) => (
                <div key={w.label} className="bg-[#11151E] border border-white/10 rounded px-3 py-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{w.label}</span>
                    <span className="font-mono tabular-nums text-rose-300 font-bold">{w.rating}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{w.detail}</p>
                </div>
              ))
            )}
            <div className="bg-[#11151E] border border-white/10 rounded px-3 py-2 text-[11px] text-slate-300 space-y-1">
              <div>
                <span className="text-slate-400">Off-Ball:</span> {dna.offBallBehavior}
              </div>
              <div>
                <span className="text-slate-400">Defense:</span> {dna.defensiveProfile}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider">
              Shot Zone Distribution DNA
            </div>
            <div className="bg-[#11151E] border border-white/10 rounded p-3 space-y-2">
              {dna.preferredZones.map((z) => (
                <div key={z.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{z.label}</span>
                    <span className="font-mono tabular-nums text-white font-semibold">{z.sharePct}%</span>
                  </div>
                  <div className="h-1.5 bg-[#090B10] rounded overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded"
                      style={{ width: `${Math.min(100, Math.max(2, z.sharePct))}%` }}
                    />
                  </div>
                </div>
              ))}
              <div className="pt-2 border-t border-white/10 text-[11px] text-slate-400">
                {dna.passingProfile} · {dna.reboundingProfile}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 14-Role Mastery & Career Arc Aging Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 14-Role Mastery */}
        <div className="bg-[#0D1017] border border-white/10 rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Tactical Role Mastery (14 Roles)</span>
            </div>
            <button
              type="button"
              onClick={() => setShowAllRoles((v) => !v)}
              className="text-xs text-slate-300 hover:text-amber-400 whitespace-nowrap shrink-0"
            >
              {showAllRoles ? 'Show Top 6' : 'Show All 14'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {visibleRoles.map((rm) => (
              <div
                key={rm.role}
                className="bg-[#11151E] border border-white/10 rounded px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-white truncate">{rm.role}</div>
                  <div className="text-[10px] text-slate-400">{rm.tier}</div>
                </div>
                <span
                  className={`font-mono tabular-nums text-sm font-bold shrink-0 ${
                    rm.level >= 88
                      ? 'text-amber-400'
                      : rm.level >= 76
                      ? 'text-emerald-400'
                      : 'text-slate-300'
                  }`}
                >
                  {rm.level}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Role-Aware Career Arc & Aging Projection */}
        <div className="bg-[#0D1017] border border-white/10 rounded-md p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 uppercase tracking-wider">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Career Arc &amp; Role-Aware Aging</span>
            </div>
            <span className="text-xs text-slate-300 font-medium">
              {arc.currentPhase} · Peak {arc.peakWindowAges}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-[#11151E] border border-white/10 rounded px-3 py-2">
              <div className="text-[11px] text-slate-400">Physical Athleticism Curve</div>
              <div className="font-semibold text-white mt-0.5">{arc.athleticismTrend}</div>
            </div>
            <div className="bg-[#11151E] border border-white/10 rounded px-3 py-2">
              <div className="text-[11px] text-slate-400">Skill, Shooting &amp; IQ Craft</div>
              <div className="font-semibold text-emerald-400 mt-0.5">{arc.craftTrend}</div>
            </div>
          </div>

          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="text-slate-400 border-b border-white/10 text-right">
                <th className="py-1.5 text-left">Age</th>
                <th className="py-1.5 text-left">Phase</th>
                <th className="py-1.5">Proj OVR</th>
                <th className="py-1.5">Range</th>
                <th className="py-1.5">Ath</th>
                <th className="py-1.5">Craft</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums divide-y divide-white/5 text-slate-200">
              {arc.projections.map((p) => (
                <tr key={p.seasonOffset}>
                  <td className="py-1.5 text-left">{p.age}</td>
                  <td className="py-1.5 text-left font-sans text-slate-300">{p.phase}</td>
                  <td className="py-1.5 text-right font-bold text-white">{p.projectedOverall}</td>
                  <td className="py-1.5 text-right text-slate-400">
                    {p.floorOverall}–{p.upsideOverall}
                  </td>
                  <td
                    className={`py-1.5 text-right ${
                      p.athleticismDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {p.athleticismDelta >= 0 ? `+${p.athleticismDelta}` : p.athleticismDelta}
                  </td>
                  <td
                    className={`py-1.5 text-right ${
                      p.skillCraftDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {p.skillCraftDelta >= 0 ? `+${p.skillCraftDelta}` : p.skillCraftDelta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="text-[11px] text-slate-300 leading-relaxed pt-1 border-t border-white/10">
            {arc.reinventionSuggestion}
          </p>
        </div>
      </div>
    </div>
  );
};
