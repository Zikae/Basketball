import { US_STATE_ASSOCIATIONS } from './highSchool/stateAssociations';
import { HIGH_SCHOOL_SEEDS } from './highSchool/schools';
import { VERIFIED_HIGH_SCHOOL_PLAYERS } from './highSchool/rosters';
import { INTERNATIONAL_COUNTRIES, INTERNATIONAL_LEAGUES } from './international/countriesAndLeagues';
import { INTERNATIONAL_CLUB_SEEDS } from './international/clubs';
import { VERIFIED_INTL_PLAYERS } from './international/rosters';
import { NBA_TEAM_SEEDS } from './nba/teams';
import { getAllCollegeSchoolTuples } from './college/schools';
import { CareerState, DataReviewQueueItem } from '../types/basketball';

export interface StateCoverageRow {
  stateCode: string;
  stateName: string;
  associationAbbr: string;
  region: string;
  schoolsCount: number;
  schoolsWithVerifiedRosters: number;
  verifiedPlayersCount: number;
}

export interface CountryCoverageRow {
  countryCode: string;
  countryName: string;
  region: string;
  clubsCount: number;
  clubsWithVerifiedRosters: number;
  verifiedPlayersCount: number;
}

export interface GlobalCoverageSummary {
  totalHighSchools: number;
  statesCoveredCount: number; // out of 51 (50 states + DC)
  totalStateAssociations: number;
  hsVerifiedRosterPrograms: number;
  hsRosterUnavailablePrograms: number;
  hsVerifiedPlayers: number;
  totalCollegeSchools: number;
  totalNbaTeams: number;
  totalIntlCountries: number;
  totalIntlLeagues: number;
  totalIntlClubs: number;
  intlClubsInMultipleComps: number;
  intlVerifiedRosterClubs: number;
  intlRosterUnavailableClubs: number;
  intlVerifiedPlayers: number;
  duplicateIdsFound: string[];
  stateBreakdown: StateCoverageRow[];
  countryBreakdown: CountryCoverageRow[];
  reviewQueue: DataReviewQueueItem[];
}

/**
 * Computes real, live, programmatic database coverage metrics and data review queue items.
 * Never claims 100% real-world coverage; reports exact counts from the active datasets.
 */
export function computeGlobalCoverageSummary(state?: CareerState | null): GlobalCoverageSummary {
  const hsList = state?.highSchoolTeams ? Object.values(state.highSchoolTeams) : HIGH_SCHOOL_SEEDS;
  const intlList = state?.intlClubs ? Object.values(state.intlClubs) : INTERNATIONAL_CLUB_SEEDS;

  // Duplicate ID audit across all global entities
  const seen = new Set<string>();
  const duplicateIdsFound: string[] = [];
  const checkId = (id: string) => {
    if (seen.has(id)) duplicateIdsFound.push(id);
    seen.add(id);
  };
  hsList.forEach((s) => checkId(s.id));
  intlList.forEach((c) => checkId(c.id));
  NBA_TEAM_SEEDS.forEach((n) => checkId(n.id));

  // HS verified player counts by school
  const hsPlayersBySchool: Record<string, number> = {};
  for (const p of VERIFIED_HIGH_SCHOOL_PLAYERS) {
    hsPlayersBySchool[p.schoolId] = (hsPlayersBySchool[p.schoolId] ?? 0) + 1;
  }

  // Intl verified player counts by club
  const intlPlayersByClub: Record<string, number> = {};
  for (const p of VERIFIED_INTL_PLAYERS) {
    intlPlayersByClub[p.clubId] = (intlPlayersByClub[p.clubId] ?? 0) + 1;
  }

  const stateBreakdown: StateCoverageRow[] = US_STATE_ASSOCIATIONS.map((assoc) => {
    const inState = hsList.filter((s) => s.stateCode === assoc.stateCode);
    const verifiedPrograms = inState.filter((s) => (hsPlayersBySchool[s.id] ?? 0) > 0).length;
    const verifiedPlayers = inState.reduce((sum, s) => sum + (hsPlayersBySchool[s.id] ?? 0), 0);
    return {
      stateCode: assoc.stateCode,
      stateName: assoc.stateName,
      associationAbbr: assoc.associationAbbr,
      region: assoc.region,
      schoolsCount: inState.length,
      schoolsWithVerifiedRosters: verifiedPrograms,
      verifiedPlayersCount: verifiedPlayers,
    };
  });

  const countryBreakdown: CountryCoverageRow[] = INTERNATIONAL_COUNTRIES.map((country) => {
    const inCountry = intlList.filter((c) => c.countryCode === country.code);
    const verifiedClubs = inCountry.filter((c) => (intlPlayersByClub[c.id] ?? 0) > 0).length;
    const verifiedPlayers = inCountry.reduce((sum, c) => sum + (intlPlayersByClub[c.id] ?? 0), 0);
    return {
      countryCode: country.code,
      countryName: country.name,
      region: country.region,
      clubsCount: inCountry.length,
      clubsWithVerifiedRosters: verifiedClubs,
      verifiedPlayersCount: verifiedPlayers,
    };
  });

  const reviewQueue: DataReviewQueueItem[] = [];
  for (const s of hsList) {
    if (s.rosterCompleteness === 'ROSTER_UNAVAILABLE') {
      reviewQueue.push({
        id: `rq_hs_roster_${s.id}`,
        entityType: s.schoolType === 'Academy' ? 'ACADEMY' : s.schoolType === 'Prep' ? 'PREP_SCHOOL' : 'HIGH_SCHOOL',
        entityId: s.id,
        entityName: `${s.commonName} (${s.stateCode})`,
        issueType: 'ROSTER_UNAVAILABLE',
        severity: 'Info',
        details: 'School directory identity verified; current varsity roster not individually verified (uses labeled GENERATED_SIMULATION depth).',
      });
    } else if (s.rosterCompleteness === 'ROSTER_VERIFIED_PARTIAL_FIELDS') {
      reviewQueue.push({
        id: `rq_hs_partial_${s.id}`,
        entityType: s.schoolType === 'Academy' ? 'ACADEMY' : s.schoolType === 'Prep' ? 'PREP_SCHOOL' : 'HIGH_SCHOOL',
        entityId: s.id,
        entityName: `${s.commonName} (${s.stateCode})`,
        issueType: 'PARTIAL_ROSTER',
        severity: 'Review',
        details: `${hsPlayersBySchool[s.id] ?? 0} verified 2025–26 players; some heights/jerseys marked Not Listed and bench spots filled with GENERATED_SIMULATION.`,
      });
    }
  }

  for (const c of intlList) {
    if (c.rosterCompleteness === 'ROSTER_UNAVAILABLE') {
      reviewQueue.push({
        id: `rq_intl_roster_${c.id}`,
        entityType: 'INTERNATIONAL_PRO',
        entityId: c.id,
        entityName: `${c.shortName} (${c.countryCode})`,
        issueType: 'ROSTER_UNAVAILABLE',
        severity: 'Info',
        details: 'Club identity & competition memberships verified; active first-team roster uses labeled GENERATED_SIMULATION placeholders.',
      });
    } else if (c.coachStatus === 'PARTIALLY_VERIFIED') {
      reviewQueue.push({
        id: `rq_intl_coach_${c.id}`,
        entityType: 'INTERNATIONAL_PRO',
        entityId: c.id,
        entityName: `${c.shortName} (${c.countryCode})`,
        issueType: 'UNVERIFIED_COACH',
        severity: 'Review',
        details: `Head coach (${c.headCoach}) marked PARTIALLY_VERIFIED due to mid-season coaching transitions.`,
      });
    }
  }

  const statesCoveredCount = stateBreakdown.filter((r) => r.schoolsCount > 0).length;
  const hsVerifiedRosterPrograms = hsList.filter((s) => (hsPlayersBySchool[s.id] ?? 0) > 0).length;
  const intlVerifiedRosterClubs = intlList.filter((c) => (intlPlayersByClub[c.id] ?? 0) > 0).length;

  return {
    totalHighSchools: hsList.length,
    statesCoveredCount,
    totalStateAssociations: US_STATE_ASSOCIATIONS.length,
    hsVerifiedRosterPrograms,
    hsRosterUnavailablePrograms: hsList.length - hsVerifiedRosterPrograms,
    hsVerifiedPlayers: VERIFIED_HIGH_SCHOOL_PLAYERS.length,
    totalCollegeSchools: getAllCollegeSchoolTuples().length,
    totalNbaTeams: NBA_TEAM_SEEDS.length,
    totalIntlCountries: INTERNATIONAL_COUNTRIES.length,
    totalIntlLeagues: INTERNATIONAL_LEAGUES.length,
    totalIntlClubs: intlList.length,
    intlClubsInMultipleComps: intlList.filter((c) => c.continentalLeagueIds.length > 0 && c.domesticLeagueId !== c.continentalLeagueIds[0]).length,
    intlVerifiedRosterClubs,
    intlRosterUnavailableClubs: intlList.length - intlVerifiedRosterClubs,
    intlVerifiedPlayers: VERIFIED_INTL_PLAYERS.length,
    duplicateIdsFound,
    stateBreakdown,
    countryBreakdown,
    reviewQueue,
  };
}
