import {
  CoachingStyle,
  CollegeClassYear,
  LeagueType,
  Player,
  PlayerAttributes,
  PlayerContract,
  Position,
  TeamRecord,
} from '../../types/basketball';
import { FranchiseState } from '../../types/franchise';
import { createEmptyStats } from '../../data/nba/rosters';
import { calculateOverallRating } from '../ratings/overall';
import { evaluateBadges } from '../../data/badges';

export const FREE_AGENT_TEAM_ID = 'FREE_AGENT';

export function playerFullName(p: Player): string {
  return `${p.firstName} ${p.lastName}`.trim();
}

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return { firstName: parts[0] || 'Player', lastName: 'Prospect' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

export function isFreeAgentPlayer(p: Player | undefined | null): boolean {
  if (!p) return false;
  return !p.teamId || p.teamId === 'FA' || p.teamId === 'FREE_AGENT';
}

export function createEmptyTeamRecord(): TeamRecord {
  return {
    wins: 0,
    losses: 0,
    confWins: 0,
    confLosses: 0,
    homeWins: 0,
    homeLosses: 0,
    awayWins: 0,
    awayLosses: 0,
    neutralWins: 0,
    neutralLosses: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    streak: 0,
    last10: [],
    offRating: 110,
    defRating: 110,
    netRating: 0,
  };
}

export interface UnifiedTeamMeta {
  id: string;
  name: string;
  shortName: string;
  abbr: string;
  city: string;
  primaryColor: string;
  secondaryColor: string;
  arena: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  pace: number;
  prestige: number;
  teamOverall: number;
  record: TeamRecord;
  league: LeagueType;
  logoUrl?: string | null;
}

export function getUnifiedTeamMeta(state: FranchiseState, teamId: string): UnifiedTeamMeta | null {
  const nba = state.nbaTeams[teamId];
  if (nba) {
    return {
      id: nba.id,
      name: nba.fullName,
      shortName: nba.name,
      abbr: nba.abbr,
      city: nba.city,
      primaryColor: nba.primaryColor,
      secondaryColor: nba.secondaryColor,
      arena: nba.arena,
      headCoach: nba.headCoach,
      coachingStyle: nba.coachingStyle,
      pace: nba.pace,
      prestige: Math.max(60, Math.min(98, nba.teamOverall + Math.min(10, nba.championships * 2))),
      teamOverall: nba.teamOverall,
      record: nba.record,
      league: 'NBA',
      logoUrl: nba.logoUrl,
    };
  }
  const ncaa = state.collegeTeams[teamId];
  if (ncaa) {
    return {
      id: ncaa.id,
      name: ncaa.commonName,
      shortName: ncaa.commonName,
      abbr: ncaa.abbr,
      city: `${ncaa.city}, ${ncaa.state}`,
      primaryColor: ncaa.primaryColor,
      secondaryColor: ncaa.secondaryColor,
      arena: ncaa.arena,
      headCoach: ncaa.headCoach,
      coachingStyle: ncaa.coachingStyle,
      pace: ncaa.pace,
      prestige: ncaa.prestige,
      teamOverall: ncaa.teamOverall,
      record: ncaa.record,
      league: 'NCAA',
      logoUrl: ncaa.logoUrl,
    };
  }
  const intl = state.intlClubs[teamId];
  if (intl) {
    return {
      id: intl.id,
      name: intl.canonicalName,
      shortName: intl.shortName,
      abbr: intl.abbr,
      city: `${intl.city}, ${intl.countryName}`,
      primaryColor: intl.primaryColor,
      secondaryColor: intl.secondaryColor,
      arena: intl.arena,
      headCoach: intl.headCoach,
      coachingStyle: intl.coachingStyle,
      pace: intl.pace,
      prestige: intl.prestige,
      teamOverall: intl.teamOverall,
      record: intl.record,
      league: 'INTL',
      logoUrl: intl.logoMeta.logoUrl,
    };
  }
  return null;
}

export function createCanonicalGeneratedPlayer(input: {
  id: string;
  fullName: string;
  position: Position;
  age: number;
  heightInches: number;
  weightLbs: number;
  nationality: string;
  league: LeagueType;
  teamId: string;
  archetype: string;
  attributes: PlayerAttributes;
  potential: number;
  jerseyNumber: number;
  contract?: PlayerContract;
  classYear?: CollegeClassYear;
  college?: string;
}): Player {
  const { firstName, lastName } = splitFullName(input.fullName);
  const overall = calculateOverallRating(input.attributes, input.position);
  return {
    id: input.id,
    firstName,
    lastName,
    position: input.position,
    secondaryPosition: input.position === 'PG' ? 'SG' : input.position === 'C' ? 'PF' : 'SF',
    jerseyNumber: input.jerseyNumber,
    age: input.age,
    heightInches: input.heightInches,
    weightLbs: input.weightLbs,
    wingspanInches: input.heightInches + 4,
    standingReachInches: Math.round(input.heightInches * 1.32),
    bodyFrame: input.weightLbs >= 235 ? 'Solid' : input.weightLbs <= 190 ? 'Lean' : 'Athletic',
    preferredHand: 'Right',
    nationality: input.nationality,
    college: input.college,
    classYear: input.classYear,
    nbaExperience: 0,
    teamId: input.teamId,
    league: input.league,
    overall,
    potential: Math.max(overall, input.potential),
    archetype: input.archetype,
    attributes: { ...input.attributes },
    badges: evaluateBadges(input.attributes, input.position),
    contract: input.contract,
    dataProvenance: 'generated_fictional',
    attributesProvenance: 'generated_fictional',
    dataStatus: 'GENERATED_SIMULATION',
    fatigue: 0,
    recentForm: 0,
    injury: null,
    seasonStats: createEmptyStats(),
    careerStats: createEmptyStats(),
  };
}

export function addDaysToDate(isoDate: string, days: number): string {
  const base = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(base.getTime())) return isoDate;
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}
