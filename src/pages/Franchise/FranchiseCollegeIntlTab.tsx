import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Globe, GraduationCap, ShieldAlert, UserPlus } from 'lucide-react';
import { FranchiseState } from '../../types/franchise';
import { playerFullName } from '../../engine/franchise/franchiseHelpers';
import {
  checkIntlRosterCompliance,
  executeIntlTransferBuyoutAction,
  getCollegeScholarshipSummary,
  getIntlLeagueRuleProfile,
  performCollegeRecruitAction,
  promoteIntlAcademyProspectAction,
  setCollegeNilStrategyAction,
} from '../../engine/franchise/franchiseCollegeIntlEngine';

interface FranchiseCollegeIntlTabProps {
  state: FranchiseState;
  onUpdateState: (next: FranchiseState) => void;
}

export const FranchiseCollegeIntlTab: React.FC<FranchiseCollegeIntlTabProps> = ({ state, onUpdateState }) => {
  const [filterPortal, setFilterPortal] = useState<'ALL' | 'HS' | 'PORTAL'>('ALL');
  const [intlSearch, setIntlSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  if (state.activeLeague === 'NCAA') {
    const summary = getCollegeScholarshipSummary(state, state.controlledTeamId);
    const filteredRecruits = state.collegeRecruits
      .filter((r) =>
        filterPortal === 'ALL' ? true : filterPortal === 'PORTAL' ? r.isTransferPortal : !r.isTransferPortal,
      )
      .sort((a, b) => b.stars - a.stars || b.interestInUser - a.interestInUser);

    return (
      <div className="space-y-5">
        {notice && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex justify-between">
            <span>{notice}</span>
            <button onClick={() => setNotice(null)} className="underline">Dismiss</button>
          </div>
        )}

        {/* Program KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Open Scholarships</p>
            <p className="text-2xl font-mono font-bold text-amber-400 mt-1">{summary.openScholarships} / {summary.scholarshipCap}</p>
            <p className="text-[11px] text-slate-400">{summary.graduatingSeniors} Seniors Graduating</p>
          </div>
          <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Incoming Commits</p>
            <p className="text-2xl font-mono font-bold text-emerald-400 mt-1">{summary.committedIncoming}</p>
            <p className="text-[11px] text-slate-400">Enrolling Next Fall</p>
          </div>
          <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Program Prestige</p>
            <p className="text-2xl font-mono font-bold text-white mt-1">{summary.prestige}/99</p>
            <p className="text-[11px] text-slate-400">National Recruiting Pull</p>
          </div>
          <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">Sim NIL Collective</p>
            <p className="text-2xl font-mono font-bold text-sky-400 mt-1">${summary.nilCollectiveBudgetM.toFixed(2)}M</p>
            <p className="text-[10px] text-slate-500">Modeled simulation budget</p>
          </div>
          <div className="bg-[#11151E] border border-slate-800 rounded-xl p-4">
            <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">NIL Allocation Strategy</p>
            <select
              value={state.collegeNilStrategy}
              onChange={(e) => onUpdateState(setCollegeNilStrategyAction(state, e.target.value as FranchiseState['collegeNilStrategy']))}
              className="w-full px-2 py-1.5 rounded bg-[#0B0F17] border border-slate-700 text-xs text-white"
            >
              {(['Retention First', 'Star Recruits', 'Transfer Portal Heavy', 'Balanced Roster'] as const).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Recruiting & Transfer Portal Board */}
        <div className="bg-[#11151E] border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-amber-400" /> Recruiting Board & Transfer Portal ({filteredRecruits.length})
            </h2>
            <div className="flex gap-1 bg-[#0B0F17] p-0.5 rounded-lg border border-slate-800 text-xs">
              {(['ALL', 'HS', 'PORTAL'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilterPortal(f)}
                  className={`px-3 py-1 rounded font-semibold ${filterPortal === f ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
                >
                  {f === 'ALL' ? 'All Targets' : f === 'HS' ? 'High School' : 'Transfer Portal'}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400 bg-[#0C1018]">
                  <th className="py-2.5 px-3">Prospect</th>
                  <th className="py-2.5 px-2">Pos</th>
                  <th className="py-2.5 px-2">Stars</th>
                  <th className="py-2.5 px-2">Origin / Priority</th>
                  <th className="py-2.5 px-2 text-right">Proj OVR / POT</th>
                  <th className="py-2.5 px-2 text-right">Est. NIL</th>
                  <th className="py-2.5 px-2 text-right">Interest</th>
                  <th className="py-2.5 px-3 text-right">Recruiting Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredRecruits.slice(0, 30).map((r) => {
                  const committedToUs = r.committedSchoolId === state.controlledTeamId;
                  return (
                    <tr key={r.id} className="hover:bg-slate-800/35">
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-white">{r.name}</p>
                        <p className="text-[10px] text-slate-400">{r.archetype} {r.isTransferPortal ? '· PORTAL' : `· ${r.stateCode}`}</p>
                      </td>
                      <td className="py-2.5 px-2 font-mono text-amber-400">{r.position}</td>
                      <td className="py-2.5 px-2 font-mono text-amber-300">{'★'.repeat(r.stars)}</td>
                      <td className="py-2.5 px-2">
                        <p className="text-slate-300">{r.highSchoolName}</p>
                        <p className="text-[10px] text-slate-500">Wants: {r.priorityFactor}</p>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">
                        <span className="text-white font-bold">{r.projectedOvr}</span> / <span className="text-sky-400">{r.potential}</span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-300">${r.nilExpectationK}K</td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-400">{r.interestInUser}%</td>
                      <td className="py-2.5 px-3 text-right">
                        {committedToUs ? (
                          <span className="text-emerald-400 font-bold font-mono inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> COMMITTED
                          </span>
                        ) : r.committedSchoolId ? (
                          <span className="text-slate-500 font-mono">Signed Elsewhere</span>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                const res = performCollegeRecruitAction(state, r.id, 'PITCH');
                                onUpdateState(res.state);
                                setNotice(res.message);
                              }}
                              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                            >
                              Pitch
                            </button>
                            <button
                              onClick={() => {
                                const res = performCollegeRecruitAction(state, r.id, 'OFFER_SCHOLARSHIP');
                                onUpdateState(res.state);
                                setNotice(res.message);
                              }}
                              disabled={r.scholarshipOffered}
                              className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 disabled:bg-emerald-500/20 disabled:text-emerald-300 text-slate-950 font-bold text-[11px]"
                            >
                              {r.scholarshipOffered ? 'Offered ✓' : 'Offer'}
                            </button>
                            <button
                              onClick={() => {
                                const res = performCollegeRecruitAction(state, r.id, 'SCHEDULE_VISIT');
                                onUpdateState(res.state);
                                setNotice(res.message);
                              }}
                              disabled={r.visitScheduled}
                              className="px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-40 text-sky-300 text-[11px]"
                            >
                              {r.visitScheduled ? 'Visited' : 'Visit'}
                            </button>
                            <button
                              onClick={() => {
                                const res = performCollegeRecruitAction(state, r.id, 'NIL_PITCH');
                                onUpdateState(res.state);
                                setNotice(res.message);
                              }}
                              className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px]"
                            >
                              NIL
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // INTERNATIONAL CLUB OPERATIONS
  const club = state.intlClubs[state.controlledTeamId];
  const rules = getIntlLeagueRuleProfile(club?.domesticLeagueId ?? 'euroleague', state.intlLeagues);
  const compliance = club ? checkIntlRosterCompliance(state, club.id) : null;
  const fin = state.finances[state.controlledTeamId];

  const transferTargets = useMemo(() => {
    const q = intlSearch.trim().toLowerCase();
    return Object.values(state.players)
      .filter((p) => p.league === 'INTL' && p.teamId !== state.controlledTeamId && (!q || playerFullName(p).toLowerCase().includes(q)))
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 35);
  }, [state.players, state.controlledTeamId, intlSearch]);

  return (
    <div className="space-y-5">
      {notice && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex justify-between">
          <span>{notice}</span>
          <button onClick={() => setNotice(null)} className="underline">Dismiss</button>
        </div>
      )}

      {/* Rules & Registration Compliance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Globe className="w-4 h-4 text-amber-400" /> {rules.leagueName} Registration & Compliance
            </h2>
            <span className={`font-mono text-xs font-bold ${compliance?.compliant ? 'text-emerald-400' : 'text-rose-400'}`}>
              {compliance?.compliant ? 'COMPLIANT' : 'VIOLATION ALERT'}
            </span>
          </div>
          <p className="text-xs text-slate-400">{rules.ruleSummary}</p>
          {compliance && (
            <div className="grid grid-cols-3 gap-3 font-mono text-xs">
              <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                <p className="text-[10px] text-slate-400">DOMESTIC PLAYERS</p>
                <p className="text-lg font-bold text-white">{compliance.domesticCount} / {compliance.minDomesticPlayers}+</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                <p className="text-[10px] text-slate-400">FOREIGN IMPORTS</p>
                <p className="text-lg font-bold text-amber-400">{compliance.foreignCount} / {compliance.maxForeignPlayers} max</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800">
                <p className="text-[10px] text-slate-400">TRANSFER BUDGET</p>
                <p className="text-lg font-bold text-emerald-400">${(fin?.transferBudgetM ?? 0).toFixed(2)}M</p>
              </div>
            </div>
          )}
          {compliance && compliance.issues.length > 0 && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/40 text-xs text-rose-300 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div>{compliance.issues.join(' ')}</div>
            </div>
          )}
        </div>

        {/* Youth Academy Pipeline */}
        <div className="lg:col-span-5 bg-[#11151E] border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2 mb-3">
            <Award className="w-4 h-4 text-sky-400" /> Club Youth Academy Pipeline
          </h2>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {state.intlAcademyProspects.map((ap) => (
              <div key={ap.id} className="p-2.5 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-white">
                    {ap.name} <span className="font-mono text-amber-400">{ap.position}</span>
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    Age {ap.age} · {ap.nationality} · OVR {ap.overall} / POT {ap.potential}
                  </p>
                </div>
                <button
                  disabled={ap.promoted}
                  onClick={() => {
                    const res = promoteIntlAcademyProspectAction(state, ap.id);
                    onUpdateState(res.state);
                    setNotice(res.message);
                  }}
                  className="px-2.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-[11px]"
                >
                  {ap.promoted ? 'Promoted' : 'Promote'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* International Transfer & Buyout Market */}
      <div className="bg-[#11151E] border border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-emerald-400" /> International Transfer & Buyout Market
          </h2>
          <input
            value={intlSearch}
            onChange={(e) => setIntlSearch(e.target.value)}
            placeholder="Search international players..."
            className="px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-slate-700 text-xs text-white w-60"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
          {transferTargets.map((p) => {
            const clubName = state.intlClubs[p.teamId]?.shortName ?? 'Free Agent';
            const estBuyout = p.teamId && p.teamId !== 'FREE_AGENT' ? Number(Math.max(0.2, (p.overall - 66) * 0.14).toFixed(2)) : 0;
            const estWage = Number(Math.max(0.3, (p.overall - 64) * 0.12).toFixed(2));
            return (
              <div key={p.id} className="p-3 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-white">
                    {playerFullName(p)} <span className="font-mono text-amber-400">{p.position}</span>
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {clubName} · {p.nationality} · OVR {p.overall} · Buyout ~${estBuyout.toFixed(2)}M
                  </p>
                </div>
                <button
                  onClick={() => {
                    const res = executeIntlTransferBuyoutAction(state, p.id, estBuyout, estWage);
                    onUpdateState(res.state);
                    setNotice(res.message);
                  }}
                  className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] shrink-0"
                >
                  Trigger Buyout
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
