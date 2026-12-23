import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, X } from 'lucide-react';
import { RealismPresetId } from '../../types/basketball';

interface BasketballEncyclopediaModalProps {
  currentRealismPreset?: RealismPresetId;
  onSelectRealismPreset?: (preset: RealismPresetId) => void;
  onClose: () => void;
}

const METRICS_GLOSSARY: { term: string; formula: string; explanation: string }[] = [
  {
    term: 'True Shooting % (TS%)',
    formula: 'PTS / (2 * (FGA + 0.44 * FTA))',
    explanation: 'Comprehensive shooting efficiency weighing 2-pointers, 3-pointers, and free throws together. NBA average is ~57.7%.',
  },
  {
    term: 'Effective Field Goal % (eFG%)',
    formula: '(FGM + 0.5 * 3PM) / FGA',
    explanation: 'Adjusts field-goal percentage for the extra point value of three-point makes.',
  },
  {
    term: 'Usage Rate (USG%)',
    formula: 'Share of team possessions finished via FGA, FTA, or TOV while on court',
    explanation: 'Measures offensive load. Role players typically sit 14–19%; primary franchise stars operate between 28–36%.',
  },
  {
    term: 'Per-36 & Per-100 Possessions',
    formula: 'Rate normalized to 36 minutes or 100 team possessions',
    explanation: 'Enables fair pace-adjusted and minute-adjusted comparisons between starters, sixth men, and bench bigs.',
  },
  {
    term: 'Assist Opportunities & Potential Assists',
    formula: 'Passes directly leading to a shooting attempt or shooting foul',
    explanation: 'Separates playmaking creation from teammate conversion luck. Each made assisted basket links 1:1 to a single assist event.',
  },
  {
    term: 'Rim Contests vs Blocks',
    formula: 'Vertical paint challenges tracked separately from credited swats',
    explanation: 'High-IQ rim anchors alter far more shots than they block; separating contests from blocks preserves authentic BPG curves.',
  },
  {
    term: 'Deflections vs Steals',
    formula: 'Passing-lane disruptions tracked alongside live-ball steals',
    explanation: 'Distinguishes active perimeter hands from pure steal totals so offense-first guards do not pile up unrealistic SPG.',
  },
];

const RULESET_GUIDE: { name: string; clock: string; foulOut: string; notes: string }[] = [
  {
    name: 'NBA Professional',
    clock: '4 × 12 min · 24s shot clock (14s OREB reset)',
    foulOut: '6 personal fouls · 23\'9" / 22\' corner 3PT arc',
    notes: '82-game regular season, NBA Cup, Play-In Tournament, and best-of-7 NBA Playoffs.',
  },
  {
    name: 'NCAA Division I',
    clock: '2 × 20 min halves · 30s shot clock (20s OREB reset)',
    foulOut: '5 personal fouls · 22\'1.75" 3PT arc',
    notes: 'Conference regular seasons, conference tournaments, and 68-team single-elimination March Madness.',
  },
  {
    name: 'FIBA / EuroLeague International',
    clock: '4 × 10 min · 24s shot clock (14s OREB reset)',
    foulOut: '5 personal fouls · 6.75m (22\'1.75") 3PT arc',
    notes: 'Live ball off the rim (no offensive basket interference once ball hits cylinder), physical half-court execution.',
  },
  {
    name: 'High School Varsity (NFHS)',
    clock: '4 × 8 min · 35s shot clock (select states)',
    foulOut: '5 personal fouls · 19\'9" 3PT arc',
    notes: 'State classifications, district schedules, and single-elimination state championships.',
  },
];

const ROLE_GUIDE: { role: string; summary: string }[] = [
  { role: 'Heliocentric Engine', summary: 'Primary ball-dominant initiator generating both elite scoring volume and high-leverage kickouts.' },
  { role: 'Lead Point Guard', summary: 'Pass-first floor general organizing half-court sets, pick-and-roll reads, and tempo.' },
  { role: 'Scoring Point Guard', summary: 'Score-first guard prioritizing pull-up shooting, rim pressure, and secondary creation.' },
  { role: 'Off-Ball Movement Shooter', summary: 'Relentless relocator bending defenses through screens, handoffs, and deep gravity.' },
  { role: 'Playmaking Center / Post Hub', summary: 'Frontcourt offensive hub initiating actions from the high post, elbows, and low block.' },
  { role: 'Point Forward', summary: 'Oversized wing/forward who initiates transition and half-court pick-and-rolls.' },
  { role: 'Isolation Scorer', summary: 'Three-level shot-maker capable of creating clean late-clock looks against switches.' },
  { role: 'Stretch Big / Pop Big', summary: 'Frontcourt spacer who clears the paint via pick-and-pop threes and trail shots.' },
  { role: 'Rim Runner / Roll Man', summary: 'Vertical lob threat and offensive glass crasher finishing at high efficiency near the basket.' },
  { role: 'Wing Stopper / POA Defender', summary: 'Primary defensive assignment tasked with containing opposing stars and navigating screens.' },
  { role: 'Rim Protector', summary: 'Anchor defending the restricted area through vertical contests, weak-side help, and blocks.' },
  { role: 'Connector', summary: 'High-IQ quick-decision passer keeping the ball moving with low turnovers and smart cuts.' },
];

const REALISM_PRESETS: { id: RealismPresetId; title: string; summary: string }[] = [
  {
    id: 'HISTORICAL_SIMULATION',
    title: 'Historical Simulation (2025–26 Default)',
    summary: 'Enforces verified 2025–26 season-ending absences (Lillard, Haliburton, Irving) and calibrated NBA v2.1 statistical curves.',
  },
  {
    id: 'BALANCED_SIMULATION',
    title: 'Balanced Modern',
    summary: 'Calibrated v2.1 statistical engine with standard injury turnover and active trade/progression cadence.',
  },
  {
    id: 'AUTHENTIC_CAREER',
    title: 'Authentic Career Grind',
    summary: 'Strict realism for earned minutes, coach trust, fatigue management, and organic career development.',
  },
  {
    id: 'SANDBOX',
    title: 'Alternate Universe / Sandbox',
    summary: 'Overrides real-world 2025–26 season-ending absences so every star can suit up healthy from Day 1 with sandbox flexibility.',
  },
];

export const BasketballEncyclopediaModal: React.FC<BasketballEncyclopediaModalProps> = ({
  currentRealismPreset = 'HISTORICAL_SIMULATION',
  onSelectRealismPreset,
  onClose,
}) => {
  const [tab, setTab] = useState<'metrics' | 'rulesets' | 'roles' | 'provenance' | 'presets'>('metrics');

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
      aria-label="Basketball Encyclopedia & Realism Guide"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#11151E] border border-white/10 rounded-lg w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-[#0D1017] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-xl font-bold text-white">
              Basketball Encyclopedia &amp; Calibration Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close encyclopedia"
            className="p-1.5 rounded hover:bg-white/10 text-slate-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3 pb-2 border-b border-white/10 flex flex-wrap gap-1.5 bg-[#0D1017]/60">
          {(
            [
              ['metrics', 'Metrics Glossary'],
              ['rulesets', 'Ruleset Guide'],
              ['roles', 'Tactical Roles'],
              ['provenance', 'Data Provenance'],
              ['presets', 'Realism Presets'],
            ] as const
          ).map(([id, label]) => (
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
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto space-y-3 text-xs">
          {tab === 'metrics' &&
            METRICS_GLOSSARY.map((m) => (
              <div key={m.term} className="bg-[#0D1017] border border-white/10 rounded-md p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-white text-sm">{m.term}</span>
                  <span className="font-mono text-[11px] text-amber-400">{m.formula}</span>
                </div>
                <p className="text-slate-300 mt-1.5 leading-relaxed">{m.explanation}</p>
              </div>
            ))}

          {tab === 'rulesets' &&
            RULESET_GUIDE.map((r) => (
              <div key={r.name} className="bg-[#0D1017] border border-white/10 rounded-md p-3.5 space-y-1">
                <div className="font-semibold text-white text-sm">{r.name}</div>
                <div className="font-mono text-[11px] text-amber-400">
                  {r.clock} · {r.foulOut}
                </div>
                <p className="text-slate-300 leading-relaxed">{r.notes}</p>
              </div>
            ))}

          {tab === 'roles' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ROLE_GUIDE.map((r) => (
                <div key={r.role} className="bg-[#0D1017] border border-white/10 rounded-md p-3">
                  <div className="font-semibold text-amber-300">{r.role}</div>
                  <p className="text-slate-300 mt-1 leading-relaxed">{r.summary}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'provenance' && (
            <div className="space-y-3">
              <div className="bg-[#0D1017] border border-white/10 rounded-md p-4 space-y-2">
                <div className="font-semibold text-white text-sm">Honest Data &amp; Roster Provenance Policy</div>
                <p className="text-slate-300 leading-relaxed">
                  Court Legacy strictly separates verified real-world athletes from simulation-generated depth. Real athletes are never fabricated, and unverified logos gracefully fall back to authentic school/club color monograms.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                  <div className="bg-[#11151E] border border-white/10 rounded p-2.5">
                    <div className="font-semibold text-emerald-400">VERIFIED_REAL</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Real-world 2025–26 roster records and verified NBA.com historical availability statuses.
                    </div>
                  </div>
                  <div className="bg-[#11151E] border border-white/10 rounded p-2.5">
                    <div className="font-semibold text-amber-300">DERIVED_ESTIMATE</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Sub-attributes and role tendencies mathematically derived to calibrate against real NBA distributions.
                    </div>
                  </div>
                  <div className="bg-[#11151E] border border-white/10 rounded p-2.5">
                    <div className="font-semibold text-slate-300">GENERATED_SIMULATION</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Clearly labeled fictional depth players filling non-verified college, international, and future draft classes.
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-[#0D1017] border border-white/10 rounded-md p-4 space-y-1.5">
                <div className="font-semibold text-white text-sm">Immutable Baseline vs Mutable Universe Isolation</div>
                <p className="text-slate-300 leading-relaxed">
                  Every new career or franchise save deep-clones the verified 2025–26 baseline snapshot into an isolated universe. Trades, retirements, custom edits, and injuries never mutate the canonical real-world baseline.
                </p>
              </div>
            </div>
          )}

          {tab === 'presets' && (
            <div className="space-y-3">
              {REALISM_PRESETS.map((p) => {
                const active = currentRealismPreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectRealismPreset?.(p.id)}
                    className={`w-full text-left p-4 rounded-md border transition-colors ${
                      active
                        ? 'bg-amber-500/10 border-amber-500/50'
                        : 'bg-[#0D1017] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white text-sm">{p.title}</span>
                      {active && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active
                        </span>
                      )}
                    </div>
                    <p className="text-slate-300 mt-1 leading-relaxed">{p.summary}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
