import React from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  FastForward,
  Play,
  SkipForward,
  Sliders,
  Trophy,
  Zap,
} from 'lucide-react';
import { TeamLogo } from '../../components/common/TeamLogo';
import { evaluateLegacyAndHallOfFame } from '../../engine/awards/awardsEngine';
import { ensureCareerLife } from '../../engine/career/careerLifeEngine';
import { computePlayerAverages } from '../../engine/statistics/statsEngine';
import { CareerState, LeagueType } from '../../types/basketball';

interface CareerDashboardPageProps {
  state: CareerState;
  onEnterGameDay: () => void;
  onSimNextGame: () => void;
  onSimDay: () => void;
  onSimWeek: () => void;
  onSimSeason: () => void;
  onAdvanceHSPlayoffs: (full: boolean) => void;
  onReturnToHighSchool: () => void;
  onGraduateHSToRecruiting: () => void;
  onSignIntlClubOffer: (clubId: string) => void;
  onAdvanceIntlPlayoffs: (full: boolean) => void;
  onDeclareForDraftFromIntl: () => void;
  onContinueIntlCareer: () => void;
  onRunConfTourneys: () => void;
  onAdvanceMarchMadness: (full: boolean) => void;
  onReturnToCollege: () => void;
  onEnterTransferPortal: () => void;
  onDeclareForDraft: () => void;
  onAdvanceNBAPlayoffs: (full: boolean) => void;
  onStartNextNBASeason: () => void;
  onRetire: () => void;
  onNavigate: (tab: string) => void;
  onSelectBoxScore: (boxScoreId: string) => void;
  onSelectPlayer: (playerId: string) => void;
  onSelectTeam: (teamId: string, league: LeagueType) => void;
}

export const CareerDashboardPage: React.FC<CareerDashboardPageProps> = ({
  state,
  onEnterGameDay,
  onSimNextGame,
  onSimDay,
  onSimWeek,
  onSimSeason,
  onAdvanceHSPlayoffs,
  onReturnToHighSchool,
  onGraduateHSToRecruiting,
  onSignIntlClubOffer,
  onAdvanceIntlPlayoffs,
  onDeclareForDraftFromIntl,
  onContinueIntlCareer,
  onRunConfTourneys,
  onAdvanceMarchMadness,
  onReturnToCollege,
  onEnterTransferPortal,
  onDeclareForDraft,
  onAdvanceNBAPlayoffs,
  onStartNextNBASeason,
  onRetire,
  onNavigate,
  onSelectBoxScore,
  onSelectPlayer,
  onSelectTeam,
}) => {
  const user = state.players[state.myPlayer.playerId];
  if (!user) return null;

  const isNBA = user.league === 'NBA';
  const isHS = user.league === 'HS';
  const isINTL = user.league === 'INTL';
  const nbaTeam = isNBA ? state.nbaTeams[user.teamId] : undefined;
  const collegeTeam = user.league === 'NCAA' ? state.collegeTeams[user.teamId] : undefined;
  const hsTeam = isHS ? state.highSchoolTeams?.[user.teamId] : undefined;
  const intlTeam = isINTL ? state.intlClubs?.[user.teamId] : undefined;
  const team = nbaTeam ?? collegeTeam ?? hsTeam ?? intlTeam;
  const teamLogoUrl =
    nbaTeam?.logoUrl ??
    collegeTeam?.logoUrl ??
    hsTeam?.logoMeta.logoUrl ??
    intlTeam?.logoMeta.logoUrl ??
    undefined;

  const teamName = nbaTeam
    ? nbaTeam.fullName
    : collegeTeam
    ? `${collegeTeam.commonName} ${collegeTeam.mascot}`
    : hsTeam
    ? hsTeam.officialName
    : intlTeam
    ? intlTeam.canonicalName
    : 'Uncommitted';

  const avg = computePlayerAverages(user.seasonStats);
  const role = isNBA
    ? state.myPlayer.nbaRole
    : isHS
    ? 'Varsity Starter'
    : isINTL
    ? 'First-Team Pro'
    : state.myPlayer.collegeRole;

  const activeSchedule = isNBA
    ? state.nbaSchedule
    : isHS
    ? state.highSchoolSchedule ?? []
    : isINTL
    ? state.intlSchedule ?? []
    : state.collegeSchedule;
  const upcomingGames = activeSchedule
    .filter((g) => !g.played && (g.homeTeamId === user.teamId || g.awayTeamId === user.teamId))
    .slice(0, 5);
  const nextGame = upcomingGames[0];

  const roster = Object.values(state.players)
    .filter((p) => p.teamId === user.teamId)
    .sort((a, b) => b.overall - a.overall);

  const recentLogs = state.myPlayer.gameLog.slice(0, 6);
  const latestNews = state.news.slice(0, 5);

  const legacyEval = evaluateLegacyAndHallOfFame(state);
  const life = ensureCareerLife(state);
  const activeStoryCount = life.storylines.filter((s) => s.status === 'Active').length;

  const getTeamBrief = (id: string, league: LeagueType) => {
    if (league === 'NBA') {
      const t = state.nbaTeams[id];
      return {
        name: t?.fullName ?? id,
        abbr: t?.abbr ?? 'NBA',
        logoUrl: t?.logoUrl,
        primaryColor: t?.primaryColor ?? '#1e293b',
        secondaryColor: t?.secondaryColor ?? '#f8fafc',
        record: t ? `${t.record.wins}-${t.record.losses}` : '0-0',
      };
    }
    if (league === 'HS') {
      const t = state.highSchoolTeams?.[id];
      return {
        name: t?.officialName ?? id,
        abbr: t?.abbr ?? 'HS',
        logoUrl: t?.logoMeta.logoUrl ?? undefined,
        primaryColor: t?.primaryColor ?? '#1e293b',
        secondaryColor: t?.secondaryColor ?? '#f8fafc',
        record: t ? `${t.record.wins}-${t.record.losses}` : '0-0',
      };
    }
    if (league === 'INTL') {
      const t = state.intlClubs?.[id];
      return {
        name: t?.canonicalName ?? id,
        abbr: t?.abbr ?? 'INTL',
        logoUrl: t?.logoMeta.logoUrl ?? undefined,
        primaryColor: t?.primaryColor ?? '#1e293b',
        secondaryColor: t?.secondaryColor ?? '#f8fafc',
        record: t ? `${t.record.wins}-${t.record.losses}` : '0-0',
      };
    }
    const t = state.collegeTeams[id];
    return {
      name: t ? `${t.commonName} ${t.mascot}` : id,
      abbr: t?.abbr ?? 'NCAA',
      logoUrl: t?.logoUrl,
      primaryColor: t?.primaryColor ?? '#1e293b',
      secondaryColor: t?.secondaryColor ?? '#f8fafc',
      record: t ? `${t.record.wins}-${t.record.losses}` : '0-0',
    };
  };

  return (
    <div className="space-y-6">
      {/* STAGE-SPECIFIC ACTION BANNER */}
      {state.stage === 'HS_STATE_PLAYOFFS' && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              High School Postseason · State &amp; National Championship Bracket
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              16-Team High School Playoffs Are Live
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Simulate round-by-round or complete the championship bracket to earn All-American honors and enter the HS offseason.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('highschool')}
              className="px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 text-xs font-semibold text-white"
            >
              Open HS Bracket
            </button>
            <button
              type="button"
              onClick={() => onAdvanceHSPlayoffs(false)}
              className="px-4 py-2.5 rounded-md bg-white/15 hover:bg-white/20 text-xs font-semibold text-white"
            >
              Sim Next Round
            </button>
            <button
              type="button"
              onClick={() => onAdvanceHSPlayoffs(true)}
              className="px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
            >
              Sim Full Playoffs
            </button>
          </div>
        </div>
      )}

      {state.stage === 'HS_OFFSEASON' && (
        <div className="bg-[#11151E] border border-amber-500/40 rounded-lg p-6 space-y-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              High School Offseason Decision · {state.seasonLabel} Complete
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              Choose Your Next Pathway Step
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {user.classYear === 'SR' || (state.myPlayer.hsYearsCompleted ?? 0) >= 4
                ? 'You have graduated high school! Enter NCAA Division I Recruiting (all 362 schools) or turn pro overseas immediately.'
                : `You completed your ${user.classYear ?? 'HS'} varsity season at ${teamName}. Return for another high school season, jump early to NCAA recruiting, or sign an overseas pro contract.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {user.classYear !== 'SR' && (state.myPlayer.hsYearsCompleted ?? 0) < 4 && (
              <button
                type="button"
                onClick={onReturnToHighSchool}
                className="px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 hover:border-white/30 text-sm font-semibold text-white"
              >
                Return to {hsTeam?.commonName ?? 'High School'}
              </button>
            )}
            <button
              type="button"
              onClick={onGraduateHSToRecruiting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm"
            >
              Enter NCAA Division I Recruiting
              <ArrowRight className="w-4 h-4" />
            </button>
            {(state.intlOffers ?? [])[0] && (
              <button
                type="button"
                onClick={() => onSignIntlClubOffer((state.intlOffers ?? [])[0].clubId)}
                className="px-4 py-2.5 rounded-md bg-[#0D1017] border border-sky-500/40 hover:border-sky-400 text-sm font-semibold text-sky-300"
              >
                Sign Overseas Pro ({(state.intlOffers ?? [])[0].clubName})
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('international')}
              className="px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 hover:border-white/30 text-xs font-semibold text-slate-300"
            >
              View All Overseas Offers ({(state.intlOffers ?? []).length})
            </button>
          </div>
        </div>
      )}

      {state.stage === 'INTL_PLAYOFFS' && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              International Postseason · EuroLeague Final Four &amp; Domestic Finals
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              Continental &amp; Domestic Playoffs Active
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Simulate the EuroLeague Quarterfinals, Final Four, and domestic league championships.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('international')}
              className="px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 text-xs font-semibold text-white"
            >
              Open International Hub
            </button>
            <button
              type="button"
              onClick={() => onAdvanceIntlPlayoffs(false)}
              className="px-4 py-2.5 rounded-md bg-white/15 hover:bg-white/20 text-xs font-semibold text-white"
            >
              Sim Next Round
            </button>
            <button
              type="button"
              onClick={() => onAdvanceIntlPlayoffs(true)}
              className="px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
            >
              Sim Full Playoffs
            </button>
          </div>
        </div>
      )}

      {state.stage === 'INTL_OFFSEASON' && (
        <div className="bg-[#11151E] border border-amber-500/40 rounded-lg p-6 space-y-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              International Pro Offseason · {state.seasonLabel} Complete
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              Global Free Agency &amp; NBA Draft Window
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Continue your overseas career with {intlTeam?.shortName ?? 'your club'}, evaluate {(state.intlOffers ?? []).length} international club offers, or declare for the {state.seasonYear} NBA Draft.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onContinueIntlCareer}
              className="px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 hover:border-white/30 text-sm font-semibold text-white"
            >
              Continue with {intlTeam?.shortName ?? 'Club'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('international')}
              className="px-4 py-2.5 rounded-md bg-[#0D1017] border border-sky-500/40 hover:border-sky-400 text-sm font-semibold text-sky-300"
            >
              Review Overseas Club Offers ({(state.intlOffers ?? []).length})
            </button>
            <button
              type="button"
              onClick={onDeclareForDraftFromIntl}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm"
            >
              Declare for {state.seasonYear} NBA Draft
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onRetire}
              className="px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/10 hover:border-rose-400/50 text-xs font-semibold text-slate-300"
            >
              Retire as International Legend
            </button>
          </div>
        </div>
      )}

      {state.stage === 'COLLEGE_CONF_TOURNAMENT' && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              Championship Week · All 31 D1 Conferences
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              Conference Tournaments Ready — Selection Sunday Awaits
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Simulate all 31 Division I conference tournaments to crown automatic qualifiers and reveal the 68-team March Madness bracket.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('college')}
              className="whitespace-nowrap px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 text-xs font-semibold text-white hover:border-white/30"
            >
              Inspect Brackets
            </button>
            <button
              type="button"
              onClick={onRunConfTourneys}
              className="whitespace-nowrap inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
            >
              Sim Conference Tournaments & Selection Sunday
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {state.stage === 'COLLEGE_MARCH_MADNESS' && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              NCAA Division I Men&apos;s Basketball Tournament
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              68-Team March Madness Bracket Is Live
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {state.marchMadness?.selection.seeds[user.teamId]
                ? `${collegeTeam?.commonName} earned a #${state.marchMadness.selection.seeds[user.teamId].seed} seed in the ${state.marchMadness.selection.seeds[user.teamId].region} Region!`
                : `${collegeTeam?.commonName} missed the 68-team field. Simulate the tournament to enter the offseason.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('college')}
              className="whitespace-nowrap px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 text-xs font-semibold text-white"
            >
              View 68-Team Bracket
            </button>
            <button
              type="button"
              onClick={() => onAdvanceMarchMadness(false)}
              className="whitespace-nowrap px-4 py-2.5 rounded-md bg-white/15 hover:bg-white/20 text-xs font-semibold text-white"
            >
              Sim Next Round
            </button>
            <button
              type="button"
              onClick={() => onAdvanceMarchMadness(true)}
              className="whitespace-nowrap px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
            >
              Sim Full March Madness
            </button>
          </div>
        </div>
      )}

      {state.stage === 'COLLEGE_OFFSEASON' && (
        <div className="bg-[#11151E] border border-amber-500/40 rounded-lg p-6 space-y-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              College Offseason Decision · {state.seasonLabel} Complete
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              Choose Your Next Career Move
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              {state.myPlayer.collegeYearsCompleted >= 4
                ? 'Your 4-year NCAA eligibility is complete. Declare for the NBA Draft to begin your pro career.'
                : `You have completed ${state.myPlayer.collegeYearsCompleted} college season(s). Return to ${collegeTeam?.commonName}, explore the Transfer Portal, or declare for the NBA Draft.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {state.myPlayer.collegeYearsCompleted < 4 && (
              <>
                <button
                  type="button"
                  onClick={onReturnToCollege}
                  className="px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 hover:border-white/30 text-sm font-semibold text-white"
                >
                  Return to {collegeTeam?.commonName}
                </button>
                <button
                  type="button"
                  onClick={onEnterTransferPortal}
                  className="px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 hover:border-amber-500/50 text-sm font-semibold text-amber-300"
                >
                  Enter NCAA Transfer Portal
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onDeclareForDraft}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm"
            >
              Declare for the {state.seasonYear} NBA Draft
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {state.stage === 'NBA_PLAYOFFS' && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              {state.seasonLabel} NBA Playoffs · Best-of-7
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              Play-In Complete — 16-Team NBA Playoff Bracket Active
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Simulate round-by-round or complete the NBA Finals to crown a champion and Finals MVP.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('nba')}
              className="px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 text-xs font-semibold text-white"
            >
              Open Playoff Bracket
            </button>
            <button
              type="button"
              onClick={() => onAdvanceNBAPlayoffs(false)}
              className="px-4 py-2.5 rounded-md bg-white/15 hover:bg-white/20 text-xs font-semibold text-white"
            >
              Sim Next Round
            </button>
            <button
              type="button"
              onClick={() => onAdvanceNBAPlayoffs(true)}
              className="px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
            >
              Sim Full Playoffs
            </button>
          </div>
        </div>
      )}

      {state.stage === 'NBA_FREE_AGENCY' && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-lg p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              NBA Free Agency Open
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              Your Contract Expired — {state.freeAgentOffers.length} Franchise Offers Waiting
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Review multi-year offers, projected roles, and salary terms in the NBA Hub to sign your next deal.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('nba')}
            className="whitespace-nowrap inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
          >
            Review Free Agency Offers
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {state.stage === 'NBA_OFFSEASON' && (
        <div className="bg-[#11151E] border border-amber-500/40 rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              NBA Offseason · {state.seasonLabel} Complete
            </div>
            <h2 className="font-display text-2xl font-bold text-white mt-0.5">
              Ready for Your Next NBA Season
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              You have {user.contract?.yearsRemaining ?? 1} year(s) left on your deal with {teamName}. Advance to opening night or retire into the Hall of Fame.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={onRetire}
              className="px-4 py-2.5 rounded-md bg-[#0D1017] border border-white/15 hover:border-rose-400/50 text-xs font-semibold text-slate-300"
            >
              Announce Retirement
            </button>
            <button
              type="button"
              onClick={onStartNextNBASeason}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
            >
              Start {state.seasonYear}–{String(state.seasonYear + 1).slice(-2)} NBA Season
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {state.stage === 'RETIRED' && (
        <div className="bg-[#11151E] border border-amber-500/50 rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-3 text-amber-400">
            <Trophy className="w-6 h-6" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em]">
              Career Legacy & Hall of Fame Plaque
            </span>
          </div>
          <h2 className="font-display text-3xl font-extrabold text-white">
            {user.firstName} {user.lastName} — {legacyEval.tierLabel}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#0D1017] border border-white/10 rounded-md p-4">
              <div className="text-xs text-slate-400">Legacy Score</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-amber-400 mt-1">
                {state.myPlayer.legacyScore}
              </div>
            </div>
            <div className="bg-[#0D1017] border border-white/10 rounded-md p-4">
              <div className="text-xs text-slate-400">Hall of Fame</div>
              <div className="text-lg font-bold text-emerald-400 mt-1">
                {state.myPlayer.hallOfFameInducted ? 'Inducted' : 'Honored Alum'}
              </div>
            </div>
            <div className="bg-[#0D1017] border border-white/10 rounded-md p-4">
              <div className="text-xs text-slate-400">Championships</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-white mt-1">
                {state.myPlayer.championships.length}
              </div>
            </div>
            <div className="bg-[#0D1017] border border-white/10 rounded-md p-4">
              <div className="text-xs text-slate-400">Retired Jerseys</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-white mt-1">
                {state.myPlayer.retiredJerseys.length}
              </div>
            </div>
          </div>
          {state.myPlayer.retiredJerseys.length > 0 && (
            <div className="text-xs text-slate-300">
              Jersey #{user.jerseyNumber} retired by:{' '}
              {state.myPlayer.retiredJerseys.map((j) => `${j.teamName} (${j.year})`).join(' · ')}
            </div>
          )}
        </div>
      )}

      {/* TOP SUMMARY HERO */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#11151E] border border-white/10 rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {team && (
                <button
                  type="button"
                  onClick={() => onSelectTeam(team.id, user.league)}
                  className="shrink-0"
                >
                  <TeamLogo
                    logoUrl={teamLogoUrl}
                    abbr={team.abbr}
                    name={teamName}
                    primaryColor={team.primaryColor}
                    secondaryColor={team.secondaryColor}
                    size={62}
                  />
                </button>
              )}
              <div>
                <div className="text-xs text-slate-400">
                  {state.seasonLabel} {user.league} · {role} · {user.archetype}
                </div>
                <h1 className="font-display text-3xl font-extrabold text-white tracking-tight">
                  {user.firstName} {user.lastName}
                </h1>
                <div className="text-sm text-slate-300 mt-0.5">
                  <button
                    type="button"
                    onClick={() => team && onSelectTeam(team.id, user.league)}
                    className="hover:text-amber-400 font-medium transition-colors"
                  >
                    {teamName}
                  </button>{' '}
                  <span className="font-mono tabular-nums text-slate-400">
                    ({team ? `${team.record.wins}-${team.record.losses}` : '0-0'}
                    {!isNBA && collegeTeam
                      ? ` · ${collegeTeam.record.confWins}-${collegeTeam.record.confLosses} Conf`
                      : ''}
                    )
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Overall</div>
                <div className="font-mono tabular-nums text-3xl font-extrabold text-amber-400 leading-none">
                  {user.overall}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('myplayer')}
                className="whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-amber-300 text-xs font-semibold transition-colors"
              >
                <Sliders className="w-3.5 h-3.5" />
                ∞ Upgrade
              </button>
            </div>
          </div>

          {/* Season Stat Strip */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 mt-5 pt-5 border-t border-white/10 text-center">
            {[
              ['PPG', avg.ppg],
              ['RPG', avg.rpg],
              ['APG', avg.apg],
              ['FG%', `${avg.fgPct}%`],
              ['3P%', `${avg.tpPct}%`],
              ['MPG', avg.mpg],
            ].map(([lbl, val]) => (
              <div key={String(lbl)} className="bg-[#0D1017] border border-white/5 rounded-md py-2.5 px-2">
                <div className="text-[11px] text-slate-400">{lbl}</div>
                <div className="font-mono tabular-nums text-base font-bold text-white mt-0.5">{val}</div>
              </div>
            ))}
          </div>

          {/* Simulation Control Bar */}
          {(state.stage === 'HS_SEASON' ||
            state.stage === 'COLLEGE_SEASON' ||
            state.stage === 'INTL_SEASON' ||
            state.stage === 'NBA_SEASON') && (
            <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={onEnterGameDay}
                className="whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
              >
                <Zap className="w-3.5 h-3.5 fill-slate-950" />
                Enter Game Day
              </button>
              <button
                type="button"
                onClick={onSimNextGame}
                className="whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#0D1017] border border-white/15 hover:border-amber-500/50 text-white font-semibold text-xs transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                Quick Sim
              </button>
              <button
                type="button"
                onClick={onSimDay}
                className="whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#0D1017] border border-white/15 hover:border-white/30 text-slate-200 font-medium text-xs transition-colors"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Sim 1 Day
              </button>
              <button
                type="button"
                onClick={onSimWeek}
                className="whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#0D1017] border border-white/15 hover:border-white/30 text-slate-200 font-medium text-xs transition-colors"
              >
                <Calendar className="w-3.5 h-3.5" />
                Sim 1 Week
              </button>
              <button
                type="button"
                onClick={onSimSeason}
                className="whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#0D1017] border border-white/15 hover:border-amber-500/40 text-amber-300 font-medium text-xs transition-colors"
              >
                <FastForward className="w-3.5 h-3.5" />
                Sim Season
              </button>
            </div>
          )}

          {/* Career Life Pulse Strip */}
          <div className="mt-4 pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-slate-300">
              <span>
                Readiness <strong className="text-emerald-400">{life.readiness}</strong>
              </span>
              <span>
                Confidence <strong className="text-amber-400">{life.confidence}</strong>
              </span>
              <span>
                Chemistry <strong className="text-sky-400">{life.teamChemistry}</strong>
              </span>
              <span>
                Prep Slots <strong className="text-white">{life.weeklyActionsRemaining}/3</strong>
              </span>
            </div>
            <div className="flex items-center gap-3">
              {activeStoryCount > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('careerlife')}
                  className="text-amber-400 hover:underline font-semibold"
                >
                  {activeStoryCount} Active Storyline{activeStoryCount > 1 ? 's' : ''} →
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('careerlife')}
                className="text-slate-300 hover:text-white font-medium"
              >
                Open Career Life
              </button>
            </div>
          </div>
        </div>

        {/* Next Matchup Card */}
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-6 flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Upcoming Matchup
            </div>
            {nextGame ? (
              (() => {
                const isHome = nextGame.homeTeamId === user.teamId;
                const oppId = isHome ? nextGame.awayTeamId : nextGame.homeTeamId;
                const opp = getTeamBrief(oppId, nextGame.league);
                return (
                  <div className="mt-4 space-y-4">
                    <div className="flex items-center gap-3.5">
                      <TeamLogo
                        logoUrl={opp.logoUrl}
                        abbr={opp.abbr}
                        name={opp.name}
                        primaryColor={opp.primaryColor}
                        secondaryColor={opp.secondaryColor}
                        size={52}
                      />
                      <div className="min-w-0">
                        <div className="text-xs text-amber-400 font-semibold">
                          {nextGame.date} · {isHome ? 'Home' : 'Away'} · {nextGame.competitionType}
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectTeam(oppId, nextGame.league)}
                          className="font-display text-xl font-bold text-white hover:text-amber-400 text-left truncate block"
                        >
                          {isHome ? 'vs' : '@'} {opp.name}
                        </button>
                        <div className="text-xs font-mono text-slate-400">Record: {opp.record}</div>
                      </div>
                    </div>

                    {upcomingGames.length > 1 && (
                      <div className="pt-3 border-t border-white/10 space-y-1.5">
                        <div className="text-[11px] uppercase tracking-wider text-slate-500">
                          Following Games
                        </div>
                        {upcomingGames.slice(1, 4).map((ug) => {
                          const h = ug.homeTeamId === user.teamId;
                          const o = getTeamBrief(h ? ug.awayTeamId : ug.homeTeamId, ug.league);
                          return (
                            <div key={ug.id} className="flex items-center justify-between text-xs text-slate-300">
                              <span className="truncate">
                                {h ? 'vs' : '@'} {o.name}
                              </span>
                              <span className="font-mono text-slate-500 shrink-0 pl-2">{ug.date.slice(5)}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="mt-4 text-sm text-slate-400">
                Regular season schedule complete. Use the stage banner above to continue into postseason or offseason play.
              </div>
            )}
          </div>

          <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
            <span>Coach Trust: {Math.round(state.myPlayer.coachTrust)}/100</span>
            <span>{user.injury ? `Injured (${user.injury.gamesRemaining}G)` : 'Healthy'}</span>
          </div>
        </div>
      </div>

      {/* LOWER 3-COLUMN GRID: RECENT GAMES, TEAM LEADERS, NEWS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Games */}
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">Recent Performances</h2>
            <button
              type="button"
              onClick={() => onNavigate('myplayer')}
              className="text-xs text-amber-400 hover:underline"
            >
              Full Log
            </button>
          </div>
          {recentLogs.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              Simulate your first game to track box scores, game grades, and milestones.
            </p>
          ) : (
            <div className="space-y-2">
              {recentLogs.map((g) => (
                <button
                  key={g.gameId}
                  type="button"
                  onClick={() => state.boxScores[g.gameId] && onSelectBoxScore(g.gameId)}
                  className="w-full text-left p-3 rounded-md bg-[#0D1017] border border-white/10 hover:border-amber-500/40 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white truncate">
                      {g.isHome ? 'vs' : '@'} {g.opponentName}
                    </span>
                    <span className={`font-mono font-bold ${g.result === 'W' ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {g.result} {g.teamScore}-{g.opponentScore}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mt-1">
                    <span>
                      {g.stats.points} PTS · {g.stats.rebounds} REB · {g.stats.assists} AST
                    </span>
                    <span className="text-amber-400 font-semibold">Grade {g.grade}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Team Rotation */}
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">Team Depth Chart</h2>
            {team && (
              <button
                type="button"
                onClick={() => onSelectTeam(team.id, user.league)}
                className="text-xs text-amber-400 hover:underline"
              >
                Full Roster
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            {roster.slice(0, 7).map((p, idx) => {
              const pAvg = computePlayerAverages(p.seasonStats);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPlayer(p.id)}
                  className={`w-full text-left px-3 py-2 rounded-md border flex items-center justify-between text-xs transition-colors ${
                    p.isUser
                      ? 'bg-amber-500/10 border-amber-500/40'
                      : 'bg-[#0D1017] border-white/5 hover:border-white/20'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-slate-500 font-mono mr-2">{idx < 5 ? `S${idx + 1}` : `B${idx - 4}`}</span>
                    <span className="font-semibold text-white">
                      {p.firstName} {p.lastName}
                    </span>{' '}
                    <span className="text-slate-400">{p.position}</span>
                  </div>
                  <div className="font-mono tabular-nums text-slate-300 shrink-0 pl-2">
                    {p.seasonStats.gamesPlayed > 0 ? `${pAvg.ppg}p` : '—'} ·{' '}
                    <span className="text-amber-400 font-bold">{p.overall}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Headlines & Milestones */}
        <div className="bg-[#11151E] border border-white/10 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">League Wire</h2>
            <button
              type="button"
              onClick={() => onNavigate('awards')}
              className="text-xs text-amber-400 hover:underline"
            >
              All News
            </button>
          </div>
          <div className="space-y-2.5">
            {latestNews.map((item) => (
              <div key={item.id} className="pb-2.5 border-b border-white/5 last:border-0 last:pb-0">
                <div className="text-[11px] text-amber-400 font-medium">
                  {item.category} · {item.date}
                </div>
                <div className="text-xs font-semibold text-white mt-0.5 leading-snug">{item.headline}</div>
                <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{item.summary}</p>
              </div>
            ))}
          </div>
          {state.myPlayer.milestones.length > 0 && (
            <div className="pt-2 border-t border-white/10 flex items-center gap-2 text-xs text-emerald-400">
              <Award className="w-4 h-4 shrink-0" />
              <span className="truncate">Latest Milestone: {state.myPlayer.milestones[0].title}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
