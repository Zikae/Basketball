import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, MapPin, Search, Shield, Sparkles, Star } from 'lucide-react';
import { TeamLogo } from '../../components/common/TeamLogo';
import { formatHeight } from '../../engine/ratings/overall';
import { CareerState, CollegeTeam, RecruitingOffer } from '../../types/basketball';

interface RecruitingPageProps {
  state: CareerState;
  onCommitSchool: (schoolId: string) => void;
  onBeginCollegeSeason: () => void;
  onCommitTransfer: (schoolId: string) => void;
  onSelectTeam: (teamId: string, league: 'NCAA' | 'NBA') => void;
}

const TIER_ORDER: RecruitingOffer['tier'][] = ['Elite', 'Major', 'Mid-Major', 'Small D1'];

export const RecruitingPage: React.FC<RecruitingPageProps> = ({
  state,
  onCommitSchool,
  onBeginCollegeSeason,
  onCommitTransfer,
  onSelectTeam,
}) => {
  const user = state.players[state.myPlayer.playerId];
  const profile = state.myPlayer.recruitingProfile;
  const isTransfer = state.stage === 'TRANSFER_PORTAL';
  const isCommitment = state.stage === 'COMMITMENT';

  const [activeTier, setActiveTier] = useState<string>('All');
  const [showSandboxPicker, setShowSandboxPicker] = useState(false);
  const [search, setSearch] = useState('');
  const [confFilter, setConfFilter] = useState('ALL');
  const [page, setPage] = useState(0);

  const confById = useMemo(
    () => Object.fromEntries(state.collegeConferences.map((c) => [c.id, c])),
    [state.collegeConferences],
  );

  const offers = isTransfer ? state.transferOffers : profile?.offers ?? [];
  const filteredOffers = useMemo(() => {
    if (activeTier === 'All') return offers;
    return offers.filter((o) => o.tier === activeTier);
  }, [offers, activeTier]);

  const allSchoolsFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.values(state.collegeTeams)
      .filter((t) => {
        if (isTransfer && user && t.id === user.teamId) return false;
        if (confFilter !== 'ALL' && t.conferenceId !== confFilter) return false;
        if (!q) return true;
        return (
          t.commonName.toLowerCase().includes(q) ||
          t.officialName.toLowerCase().includes(q) ||
          t.mascot.toLowerCase().includes(q) ||
          t.state.toLowerCase().includes(q) ||
          t.abbr.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.prestige - a.prestige || a.commonName.localeCompare(b.commonName));
  }, [state.collegeTeams, search, confFilter, isTransfer, user]);

  const pageSize = 24;
  const totalPages = Math.max(1, Math.ceil(allSchoolsFiltered.length / pageSize));
  const pagedSchools = allSchoolsFiltered.slice(page * pageSize, (page + 1) * pageSize);

  if (!user) return null;

  // COMMITMENT ANNOUNCEMENT VIEW
  if (isCommitment) {
    const school = state.collegeTeams[user.teamId];
    const conf = school ? confById[school.conferenceId] : null;
    const teammates = Object.values(state.players)
      .filter((p) => p.teamId === user.teamId)
      .sort((a, b) => b.overall - a.overall)
      .slice(0, 6);

    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div
          className="rounded-lg border border-white/10 p-8 relative overflow-hidden"
          style={{
            background: school
              ? `linear-gradient(135deg, ${school.primaryColor}38 0%, #11151E 55%, #0D1017 100%)`
              : '#11151E',
          }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              {school && (
                <TeamLogo
                  logoUrl={school.logoUrl}
                  abbr={school.abbr}
                  name={school.commonName}
                  primaryColor={school.primaryColor}
                  secondaryColor={school.secondaryColor}
                  size={84}
                />
              )}
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
                  Official Commitment Announcement
                </div>
                <h1 className="font-display text-4xl font-extrabold text-white tracking-tight mt-1">
                  {user.firstName} {user.lastName} Commits to {school?.commonName} {school?.mascot}
                </h1>
                <p className="text-sm text-slate-300 mt-1.5">
                  {school?.officialName} · {conf?.name} · {school?.city}, {school?.state}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onBeginCollegeSeason}
              className="whitespace-nowrap shrink-0 inline-flex items-center gap-2 px-6 py-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors"
            >
              Begin {state.seasonLabel} NCAA Season
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {state.myPlayer.commitmentCoachQuote && (
            <blockquote className="mt-6 p-4 rounded-md bg-black/30 border border-white/10 text-sm text-slate-200 italic leading-relaxed">
              {state.myPlayer.commitmentCoachQuote}
            </blockquote>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
            <div className="bg-[#0D1017]/90 border border-white/10 rounded-md p-4">
              <div className="text-xs text-slate-400">Projected Role</div>
              <div className="font-display text-2xl font-bold text-amber-400 mt-1">
                {state.myPlayer.collegeRole}
              </div>
            </div>
            <div className="bg-[#0D1017]/90 border border-white/10 rounded-md p-4">
              <div className="text-xs text-slate-400">Team Overall</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-white mt-1">
                {school?.teamOverall ?? 75} OVR
              </div>
            </div>
            <div className="bg-[#0D1017]/90 border border-white/10 rounded-md p-4">
              <div className="text-xs text-slate-400">Home Arena</div>
              <div className="text-sm font-semibold text-white mt-2 truncate">
                {school?.arena ?? 'Campus Arena'}
              </div>
            </div>
            <div className="bg-[#0D1017]/90 border border-white/10 rounded-md p-4">
              <div className="text-xs text-slate-400">Coaching Style</div>
              <div className="text-sm font-semibold text-white mt-2">
                {school?.coachingStyle ?? 'Balanced'}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6">
          <h2 className="font-display text-xl font-bold text-white tracking-wide mb-4">
            Projected Core Rotation at {school?.commonName}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {teammates.map((p) => (
              <div
                key={p.id}
                className={`p-3.5 rounded-md border flex items-center justify-between ${
                  p.isUser
                    ? 'bg-amber-500/10 border-amber-500/40'
                    : 'bg-[#0D1017] border-white/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    {p.firstName} {p.lastName} {p.isUser ? '(You)' : ''}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {p.position} · {p.classYear ?? 'FR'} · {formatHeight(p.heightInches)} ·{' '}
                    {p.dataProvenance === 'verified_real'
                      ? 'Verified Real'
                      : p.isUser
                      ? 'MyPlayer'
                      : 'Generated'}
                  </div>
                </div>
                <div className="font-mono tabular-nums text-lg font-bold text-amber-400 pl-3">
                  {p.overall}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const handleChooseSchool = (schoolId: string) => {
    if (isTransfer) {
      onCommitTransfer(schoolId);
    } else {
      onCommitSchool(schoolId);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#11151E] border border-white/10 rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              {isTransfer ? 'NCAA Transfer Portal' : 'NCAA Division I Recruiting Hub'}
            </div>
            <h1 className="font-display text-3xl font-extrabold text-white tracking-tight mt-1">
              {isTransfer
                ? `${user.firstName} ${user.lastName} — Transfer Portal Destinations`
                : `${user.firstName} ${user.lastName} — High School Recruiting Board`}
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              {user.position} · {user.archetype} · {formatHeight(user.heightInches)} ·{' '}
              {user.weightLbs} lbs · {user.overall} OVR
              {!isTransfer && ` · ${state.myPlayer.highSchool} (${state.myPlayer.hometown}, ${state.myPlayer.stateOrRegion})`}
            </p>
          </div>

          {!isTransfer && profile && (
            <div className="flex flex-wrap items-center gap-4">
              <div className="bg-[#0D1017] border border-white/10 rounded-md px-4 py-3 text-center">
                <div className="text-[11px] text-slate-400">Star Rating</div>
                <div className="flex items-center justify-center gap-0.5 text-amber-400 mt-1">
                  {Array.from({ length: profile.stars }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-amber-400" />
                  ))}
                </div>
              </div>
              <div className="bg-[#0D1017] border border-white/10 rounded-md px-4 py-3 text-center">
                <div className="text-[11px] text-slate-400">National Rank</div>
                <div className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
                  #{profile.nationalRank}
                </div>
              </div>
              <div className="bg-[#0D1017] border border-white/10 rounded-md px-4 py-3 text-center">
                <div className="text-[11px] text-slate-400">{user.position} Rank</div>
                <div className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
                  #{profile.positionRank}
                </div>
              </div>
              <div className="bg-[#0D1017] border border-white/10 rounded-md px-4 py-3 text-center">
                <div className="text-[11px] text-slate-400">Scout Grade</div>
                <div className="font-mono tabular-nums text-xl font-bold text-amber-400 mt-0.5">
                  {profile.grade}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Scouting Report */}
        {!isTransfer && profile && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-5 pt-5 border-t border-white/10">
            <div className="lg:col-span-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Scouting Summary
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">{profile.scoutingSummary}</p>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-1.5">
                Key Strengths
              </div>
              <ul className="space-y-1 text-sm text-slate-200">
                {profile.strengths.map((s) => (
                  <li key={s} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-400 mb-1.5">
                Development Areas
              </div>
              <ul className="space-y-1 text-sm text-slate-300">
                {profile.weaknesses.map((w) => (
                  <li key={w} className="flex items-center gap-2">
                    <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Mode Switch: Scholarship Offers vs Sandbox All-362 Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSandboxPicker(false)}
            className={`whitespace-nowrap shrink-0 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              !showSandboxPicker
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'bg-[#11151E] border border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            {isTransfer ? `Transfer Offers (${offers.length})` : `Scholarship Offers (${offers.length})`}
          </button>
          {state.settings.sandboxDirectSchoolPick && (
            <button
              type="button"
              onClick={() => setShowSandboxPicker(true)}
              className={`whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                showSandboxPicker
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'bg-[#11151E] border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              Sandbox: Choose Any of 362 D1 Schools
            </button>
          )}
        </div>

        {!showSandboxPicker && (
          <div className="flex flex-wrap items-center gap-1.5">
            {['All', ...TIER_ORDER].map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setActiveTier(tier)}
                className={`whitespace-nowrap shrink-0 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                  activeTier === tier
                    ? 'bg-white/15 text-white'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Offers Grid */}
      {!showSandboxPicker ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredOffers.map((offer) => {
            const school = state.collegeTeams[offer.schoolId];
            if (!school) return null;
            const conf = confById[school.conferenceId];
            return (
              <div
                key={offer.schoolId}
                className="bg-[#11151E] border border-white/10 rounded-lg p-5 flex flex-col justify-between hover:border-amber-500/40 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectTeam(school.id, 'NCAA')}
                      className="flex items-center gap-3 text-left group min-w-0"
                    >
                      <TeamLogo
                        logoUrl={school.logoUrl}
                        abbr={school.abbr}
                        name={school.commonName}
                        primaryColor={school.primaryColor}
                        secondaryColor={school.secondaryColor}
                        size={44}
                      />
                      <div className="min-w-0">
                        <div className="font-display text-lg font-bold text-white group-hover:text-amber-400 transition-colors truncate">
                          {school.commonName} {school.mascot}
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          {conf?.shortName ?? conf?.name} · {offer.tier} · {school.city}, {school.state}
                        </div>
                      </div>
                    </button>
                    <div className="text-right shrink-0">
                      <div className="font-mono tabular-nums text-base font-bold text-amber-400">
                        {offer.interestScore}%
                      </div>
                      <div className="text-[11px] text-slate-400">Interest</div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 mt-3 leading-relaxed">{offer.pitch}</p>

                  <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-white/10 text-xs">
                    <div>
                      <div className="text-slate-400 text-[11px]">Projected Role</div>
                      <div className="font-semibold text-white mt-0.5 truncate">{offer.projectedRole}</div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[11px]">Est. MPG</div>
                      <div className="font-mono tabular-nums font-semibold text-white mt-0.5">
                        {offer.projectedMinutes} min
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[11px]">Program OVR</div>
                      <div className="font-mono tabular-nums font-semibold text-white mt-0.5">
                        {school.teamOverall} · P{school.prestige}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleChooseSchool(school.id)}
                    className="flex-1 py-2.5 px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors"
                  >
                    {isTransfer ? `Transfer to ${school.commonName}` : `Commit to ${school.commonName}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectTeam(school.id, 'NCAA')}
                    className="py-2.5 px-3 rounded-md bg-[#0D1017] border border-white/10 hover:border-white/25 text-slate-300 text-xs transition-colors"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* SANDBOX DIRECT PICKER ACROSS ALL 362 D1 SCHOOLS */
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search all 362 NCAA Division I schools by name, mascot, or state..."
                className="w-full pl-9 pr-3 py-2 rounded-md bg-[#0D1017] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>
            <select
              value={confFilter}
              onChange={(e) => {
                setConfFilter(e.target.value);
                setPage(0);
              }}
              aria-label="Filter by conference"
              className="px-3 py-2 rounded-md bg-[#0D1017] border border-white/10 text-sm text-white focus:outline-none focus:border-amber-500"
            >
              <option value="ALL">All 31 Conferences ({Object.keys(state.collegeTeams).length} Schools)</option>
              {state.collegeConferences.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.tier})
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-slate-400">
            Showing {pagedSchools.length} of {allSchoolsFiltered.length} Division I programs (Page {page + 1} of{' '}
            {totalPages})
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {pagedSchools.map((school: CollegeTeam) => {
              const conf = confById[school.conferenceId];
              return (
                <div
                  key={school.id}
                  className="bg-[#0D1017] border border-white/10 rounded-md p-3.5 flex items-center justify-between gap-3 hover:border-amber-500/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectTeam(school.id, 'NCAA')}
                    className="flex items-center gap-3 min-w-0 text-left"
                  >
                    <TeamLogo
                      logoUrl={school.logoUrl}
                      abbr={school.abbr}
                      name={school.commonName}
                      primaryColor={school.primaryColor}
                      secondaryColor={school.secondaryColor}
                      size={38}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {school.commonName} {school.mascot}
                      </div>
                      <div className="text-xs text-slate-400 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>
                          {conf?.shortName} · {school.city}, {school.state} · {school.teamOverall} OVR
                        </span>
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChooseSchool(school.id)}
                    className="whitespace-nowrap shrink-0 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors"
                  >
                    Commit
                  </button>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="px-3 py-1.5 rounded bg-[#0D1017] border border-white/10 text-xs text-slate-300 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs font-mono text-slate-400">
                Page {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="px-3 py-1.5 rounded bg-[#0D1017] border border-white/10 text-xs text-slate-300 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
