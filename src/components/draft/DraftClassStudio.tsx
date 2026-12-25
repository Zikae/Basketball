import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, ShieldCheck } from 'lucide-react';
import {
  getCanonicalDraftClass,
  getDraftEligibilityRuleset,
  getSupportedDraftYears,
  validateCrossYearDraftIntegrity,
  validateDraftClassRecord,
} from '../../engine/drafting/draftClassRegistry';
import { CareerState } from '../../types/basketball';

interface DraftClassStudioProps {
  state: CareerState;
  initialYear?: number;
  onSelectPlayer?: (playerId: string) => void;
}

export const DraftClassStudio: React.FC<DraftClassStudioProps> = ({
  state,
  initialYear,
  onSelectPlayer,
}) => {
  const supportedYears = useMemo(
    () => getSupportedDraftYears(state.seasonYear),
    [state.seasonYear],
  );
  const [selectedYear, setSelectedYear] = useState<number>(initialYear ?? state.seasonYear);
  const [search, setSearch] = useState('');

  const classRecord = useMemo(
    () => validateDraftClassRecord(getCanonicalDraftClass(state, selectedYear), state),
    [selectedYear, state],
  );
  const ruleset = useMemo(() => getDraftEligibilityRuleset(selectedYear), [selectedYear]);
  const crossYearValidation = useMemo(() => {
    const classes = [2026, 2027, 2028].map((yr) => getCanonicalDraftClass(state, yr));
    return validateCrossYearDraftIntegrity(classes);
  }, [state]);

  const filteredProspects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return classRecord.prospects;
    return classRecord.prospects.filter((p) =>
      `${p.name} ${p.collegeName} ${p.position} ${p.tier} ${p.projectedRange}`
        .toLowerCase()
        .includes(q),
    );
  }, [classRecord, search]);

  const handleExportReport = () => {
    const payload = {
      draftYear: selectedYear,
      classId: classRecord.classId,
      classStatus: classRecord.classStatus,
      competitionSnapshot: classRecord.competitionSnapshot,
      completenessPct: classRecord.completenessPct,
      ruleset,
      validationStatus: classRecord.validationStatus,
      validationWarnings: classRecord.validationWarnings,
      crossYearAudit: crossYearValidation,
      prospectCount: classRecord.prospects.length,
      prospects: classRecord.prospects.slice(0, 60),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `draft-class-${selectedYear}-audit.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusTone = (status: string) => {
    if (status === 'HISTORICAL_FINAL') return 'text-sky-300 border-sky-500/40 bg-sky-500/10';
    if (status === 'CURRENT_ACTIVE') return 'text-amber-300 border-amber-500/40 bg-amber-500/10';
    if (status === 'FUTURE_PROJECTED') return 'text-purple-300 border-purple-500/40 bg-purple-500/10';
    return 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10';
  };

  const primarySource = classRecord.sourceMetadata[0];
  const isClean = classRecord.validationStatus !== 'ERRORS' && crossYearValidation.isValid;
  const allErrors = [
    ...(classRecord.validationStatus === 'ERRORS' ? classRecord.validationWarnings : []),
    ...crossYearValidation.errors,
  ];

  return (
    <div className="space-y-5" data-testid="draft-class-studio">
      {/* Header & Year Selector */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              Canonical Annual Draft Class Registry · Zero Cross-Year Leakage
            </div>
            <h2 className="font-display text-2xl font-extrabold text-white mt-0.5">
              {selectedYear} NBA Draft Class Explorer
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              {primarySource?.note ?? classRecord.competitionSnapshot}
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#0D1017] border border-white/15 hover:border-amber-500/50 text-xs font-semibold text-slate-200"
          >
            <Download className="w-3.5 h-3.5" />
            Export Audit JSON
          </button>
        </div>

        {/* Year Buttons */}
        <div className="flex flex-wrap gap-1.5">
          {supportedYears.map((yr) => (
            <button
              key={yr}
              type="button"
              data-testid={`draft-class-year-${yr}`}
              onClick={() => setSelectedYear(yr)}
              className={`px-3 py-1.5 rounded text-xs font-mono font-bold transition-colors ${
                selectedYear === yr
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#0D1017] border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>

        {/* Status, Completeness & Ruleset Metadata Strip */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs pt-2 border-t border-white/10">
          <div className="bg-[#0D1017] border border-white/10 rounded p-3">
            <div className="text-slate-400">Class Status</div>
            <div
              className={`inline-block mt-1 px-2 py-0.5 rounded border text-[11px] font-mono font-bold ${statusTone(
                classRecord.classStatus,
              )}`}
            >
              {classRecord.classStatus}
            </div>
          </div>
          <div className="bg-[#0D1017] border border-white/10 rounded p-3">
            <div className="text-slate-400">Snapshot &amp; Coverage</div>
            <div className="text-white font-semibold mt-1 truncate">
              {classRecord.competitionSnapshot}
            </div>
            <div className="text-[11px] text-slate-400 font-mono">
              {classRecord.completenessPct}% Class Coverage
            </div>
          </div>
          <div className="bg-[#0D1017] border border-white/10 rounded p-3">
            <div className="text-slate-400">Eligibility Ruleset</div>
            <div className="text-white font-semibold mt-1 font-mono">{ruleset.rulesetVersion}</div>
            <div className="text-[11px] text-slate-400">
              Min Age {ruleset.minAgeCalendarYear} · {ruleset.yearsPostHsGraduation} Yr Post-HS · Intl {ruleset.intlAutoEligibleAge}
            </div>
          </div>
          <div className="bg-[#0D1017] border border-white/10 rounded p-3">
            <div className="text-slate-400">Cross-Year Integrity (2026–2028)</div>
            <div className="mt-1 flex items-center gap-1.5 font-semibold" data-testid="cross-year-integrity-status">
              {isClean ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-400">Verified Clean (0 Leaks)</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                  <span className="text-rose-400">{allErrors.length} Issues</span>
                </>
              )}
            </div>
          </div>
        </div>

        {allErrors.length > 0 && (
          <div className="p-3 rounded bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 space-y-1">
            {allErrors.map((err, i) => (
              <div key={i}>• {err}</div>
            ))}
          </div>
        )}
      </div>

      {/* Prospect Table */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <h3 className="font-display text-lg font-bold text-white">
              {selectedYear} Cohort Prospects ({filteredProspects.length})
            </h3>
          </div>
          <input
            type="text"
            aria-label="Filter draft class prospects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by player, school, position..."
            className="bg-[#090B10] border border-white/15 rounded px-3 py-1.5 text-xs text-white w-64 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="text-slate-400 border-b border-white/10 text-left">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 px-2">Player</th>
                <th className="py-2 px-2">Pos</th>
                <th className="py-2 px-2">School / Club</th>
                <th className="py-2 px-2">Cohort</th>
                <th className="py-2 px-2">Tier / Projection</th>
                <th className="py-2 px-2">Provenance</th>
                <th className="py-2 pl-2 text-right">OVR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {filteredProspects.slice(0, 60).map((p, idx) => (
                <tr key={p.playerId} className="hover:bg-white/[0.03]">
                  <td className="py-2 pr-2 font-mono text-slate-500">#{idx + 1}</td>
                  <td className="py-2 px-2 font-semibold text-white">
                    {state.players[p.playerId] && onSelectPlayer ? (
                      <button
                        type="button"
                        onClick={() => onSelectPlayer(p.playerId)}
                        className="hover:text-amber-400 text-left"
                      >
                        {p.name}
                      </button>
                    ) : (
                      p.name
                    )}
                  </td>
                  <td className="py-2 px-2 font-mono text-amber-400">{p.position}</td>
                  <td className="py-2 px-2 text-slate-300">{p.collegeName}</td>
                  <td className="py-2 px-2 font-mono text-slate-400">{p.draftYear ?? selectedYear}</td>
                  <td className="py-2 px-2 text-slate-300">{p.projectedRange}</td>
                  <td className="py-2 px-2 font-mono text-[11px] text-slate-400">
                    {p.provenance ?? 'REAL_ESTIMATED'}
                  </td>
                  <td className="py-2 pl-2 text-right font-mono font-bold text-white">
                    {p.overall > 0 ? p.overall : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
