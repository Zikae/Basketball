import {
  HighSchoolProgramType,
  HighSchoolScheduleReason,
  HighSchoolTeam,
  ScheduledGame,
} from '../../types/basketball';
import {
  areStatesAdjacent,
  estimateTravelMilesBetweenSchools,
  isRemoteState,
  resolveProgramType,
} from './schoolGeographyService';

function formatDateOffset(seasonYear: number, monthStart: number, dayStart: number, offsetDays: number): string {
  const dt = new Date(Date.UTC(seasonYear - 1, monthStart - 1, dayStart + offsetDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface VerifiedMatchupSeed {
  homeId: string;
  awayId: string;
  day: number;
  reason: HighSchoolScheduleReason;
  eventName?: string;
  neutralSite?: boolean;
  neutralSiteLocation?: string;
}

/**
 * Curated verified 2025–26 marquee high-school matchups, national prep circuits, holiday classics,
 * and local district/league rivalries. Only scheduled if both canonical school IDs exist in the database.
 */
export const VERIFIED_2025_26_HS_MATCHUPS: VerifiedMatchupSeed[] = [
  // Nike EYBL Scholastic Conference & Showcase Clashes
  { homeId: 'hs_montverde_fl', awayId: 'hs_spire_academy_oh', day: 18, reason: 'NATIONAL_PREP_CIRCUIT', eventName: 'Nike EYBL Scholastic Showcase', neutralSite: true, neutralSiteLocation: 'Montverde, FL' },
  { homeId: 'hs_montverde_fl', awayId: 'hs_la_lumiere_in', day: 34, reason: 'NATIONAL_PREP_CIRCUIT', eventName: 'Nike EYBL Scholastic East', neutralSite: true, neutralSiteLocation: 'Springfield, MA (Hoophall)' },
  { homeId: 'hs_montverde_fl', awayId: 'hs_oak_hill_va', day: 50, reason: 'NATIONAL_PREP_CIRCUIT', eventName: 'Nike EYBL Scholastic East', neutralSite: false },
  { homeId: 'hs_montverde_fl', awayId: 'hs_brewster_nh', day: 66, reason: 'NATIONAL_PREP_CIRCUIT', eventName: 'Nike EYBL Scholastic East', neutralSite: true, neutralSiteLocation: 'La Porte, IN' },
  { homeId: 'hs_montverde_fl', awayId: 'hs_luhi_ny', day: 82, reason: 'NATIONAL_PREP_CIRCUIT', eventName: 'Nike EYBL Scholastic East', neutralSite: false },
  { homeId: 'hs_az_compass_az', awayId: 'hs_link_academy_mo', day: 22, reason: 'NATIONAL_PREP_CIRCUIT', eventName: 'Nike EYBL Scholastic West', neutralSite: true, neutralSiteLocation: 'Phoenix, AZ' },
  { homeId: 'hs_az_compass_az', awayId: 'hs_cia_bella_vista_az', day: 46, reason: 'NATIONAL_PREP_CIRCUIT', eventName: 'Nike EYBL Scholastic West', neutralSite: false },
  { homeId: 'hs_az_compass_az', awayId: 'hs_wasatch_academy_ut', day: 62, reason: 'NATIONAL_PREP_CIRCUIT', eventName: 'Nike EYBL Scholastic West', neutralSite: false },
  { homeId: 'hs_link_academy_mo', awayId: 'hs_wasatch_academy_ut', day: 38, reason: 'NATIONAL_PREP_CIRCUIT', eventName: 'Nike EYBL Scholastic West', neutralSite: true, neutralSiteLocation: 'Springfield, MA (Hoophall)' },
  { homeId: 'hs_link_academy_mo', awayId: 'hs_cia_bella_vista_az', day: 74, reason: 'NATIONAL_PREP_CIRCUIT', eventName: 'Nike EYBL Scholastic West', neutralSite: false },
  { homeId: 'hs_spire_academy_oh', awayId: 'hs_la_lumiere_in', day: 42, reason: 'NATIONAL_PREP_CIRCUIT', eventName: 'Nike EYBL Scholastic East', neutralSite: false },
  { homeId: 'hs_brewster_nh', awayId: 'hs_cats_academy_ma', day: 28, reason: 'NATIONAL_PREP_CIRCUIT', eventName: 'NEPSAC / EYBL Scholastic', neutralSite: false },
  { homeId: 'hs_img_academy_fl', awayId: 'hs_montverde_fl', day: 70, reason: 'VERIFIED_RIVALRY', eventName: 'Sunshine State Prep Rivalry', neutralSite: false },
  { homeId: 'hs_prolific_prep_ca', awayId: 'hs_dynamic_prep_tx', day: 40, reason: 'NATIONAL_SHOWCASE', eventName: 'Hoophall Classic National Showcase', neutralSite: true, neutralSiteLocation: 'Springfield, MA' },
  // City of Palms Classic & Holiday Tournaments (Explicit Event Reason for Elite National Contenders)
  { homeId: 'hs_paul_vi_va', awayId: 'hs_columbus_fl', day: 35, reason: 'HOLIDAY_TOURNAMENT', eventName: 'City of Palms Classic', neutralSite: true, neutralSiteLocation: 'Fort Myers, FL' },
  { homeId: 'hs_sierra_canyon_ca', awayId: 'hs_calvary_christian_fl', day: 36, reason: 'HOLIDAY_TOURNAMENT', eventName: 'City of Palms Classic', neutralSite: true, neutralSiteLocation: 'Fort Myers, FL' },
  { homeId: 'hs_archbishop_stepinac_ny', awayId: 'hs_wheeler_ga', day: 58, reason: 'NATIONAL_SHOWCASE', eventName: 'Hoophall Classic', neutralSite: true, neutralSiteLocation: 'Springfield, MA' },
  { homeId: 'hs_rainier_beach_wa', awayId: 'hs_sierra_canyon_ca', day: 44, reason: 'HOLIDAY_TOURNAMENT', eventName: 'Les Schwab Invitational Showcase', neutralSite: true, neutralSiteLocation: 'Hillsboro, OR' },
  { homeId: 'hs_paul_vi_va', awayId: 'hs_archbishop_stepinac_ny', day: 60, reason: 'NATIONAL_SHOWCASE', eventName: 'Hoophall Classic', neutralSite: true, neutralSiteLocation: 'Springfield, MA' },
  // Iconic Local League & District Rivalries
  { homeId: 'hs_sierra_canyon_ca', awayId: 'hs_harvard_westlake_ca', day: 54, reason: 'DISTRICT_LEAGUE', eventName: 'Mission League Showdown', neutralSite: false },
  { homeId: 'hs_harvard_westlake_ca', awayId: 'hs_sierra_canyon_ca', day: 86, reason: 'DISTRICT_LEAGUE', eventName: 'Mission League Rematch', neutralSite: false },
  { homeId: 'hs_mater_dei_ca', awayId: 'hs_st_john_bosco_ca', day: 52, reason: 'DISTRICT_LEAGUE', eventName: 'Trinity League Classic', neutralSite: false },
  { homeId: 'hs_st_john_bosco_ca', awayId: 'hs_mater_dei_ca', day: 84, reason: 'DISTRICT_LEAGUE', eventName: 'Trinity League Rematch', neutralSite: false },
  { homeId: 'hs_paul_vi_va', awayId: 'hs_dematha_md', day: 50, reason: 'DISTRICT_LEAGUE', eventName: 'WCAC Rivalry', neutralSite: false },
  { homeId: 'hs_gonzaga_dc', awayId: 'hs_dematha_md', day: 68, reason: 'DISTRICT_LEAGUE', eventName: 'WCAC Rivalry', neutralSite: false },
  { homeId: 'hs_paul_vi_va', awayId: 'hs_gonzaga_dc', day: 78, reason: 'DISTRICT_LEAGUE', eventName: 'WCAC Championship Preview', neutralSite: false },
  { homeId: 'hs_duncanville_tx', awayId: 'hs_desoto_tx', day: 48, reason: 'DISTRICT_LEAGUE', eventName: 'UIL District 11-6A', neutralSite: false },
  { homeId: 'hs_duncanville_tx', awayId: 'hs_waxahachie_tx', day: 64, reason: 'DISTRICT_LEAGUE', eventName: 'UIL District 11-6A', neutralSite: false },
  { homeId: 'hs_duncanville_tx', awayId: 'hs_cedar_hill_tx', day: 76, reason: 'DISTRICT_LEAGUE', eventName: 'UIL District 11-6A', neutralSite: false },
  { homeId: 'hs_east_anchorage_ak', awayId: 'hs_west_anchorage_ak', day: 48, reason: 'DISTRICT_LEAGUE', eventName: 'Cook Inlet Conference', neutralSite: false },
  { homeId: 'hs_east_anchorage_ak', awayId: 'hs_dimond_ak', day: 64, reason: 'DISTRICT_LEAGUE', eventName: 'Cook Inlet Conference', neutralSite: false },
  { homeId: 'hs_punahou_hi', awayId: 'hs_saint_louis_hi', day: 52, reason: 'DISTRICT_LEAGUE', eventName: 'ILH Division I', neutralSite: false },
  { homeId: 'hs_punahou_hi', awayId: 'hs_iolani_hi', day: 70, reason: 'DISTRICT_LEAGUE', eventName: 'ILH Division I', neutralSite: false },
  { homeId: 'hs_springs_valley_in', awayId: 'hs_paoli_in', day: 54, reason: 'DISTRICT_LEAGUE', eventName: 'Orange County / PLAC Rivalry', neutralSite: false },
  { homeId: 'hs_springs_valley_in', awayId: 'hs_orleans_in', day: 72, reason: 'DISTRICT_LEAGUE', eventName: 'Patoka Lake Athletic Conference', neutralSite: false },
];

export interface OpponentCandidate {
  opponent: HighSchoolTeam;
  distanceMiles: number;
  sameState: boolean;
  borderingState: boolean;
  sameDistrictOrLeague: boolean;
  sameClassification: boolean;
  tier: 1 | 2 | 3 | 4 | 5;
  reason: HighSchoolScheduleReason;
  score: number;
}

export function normalizeLeagueKey(raw: string | undefined): string {
  return (raw ?? '')
    .toLowerCase()
    .replace(/\/.*$/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function areSameDistrictOrLeague(a: HighSchoolTeam, b: HighSchoolTeam): boolean {
  const keyA = normalizeLeagueKey(a.districtOrLeague ?? a.conferenceOrCircuit);
  const keyB = normalizeLeagueKey(b.districtOrLeague ?? b.conferenceOrCircuit);
  if (!keyA || !keyB || keyA === 'independent' || keyB === 'independent') return false;
  if (keyA === keyB) {
    // Ensure generic names like "metro conference" or "district 1 5a" stay within the same state unless known cross-state league
    const crossStateLeagues = ['wcac', 'nike eybl scholastic', 'nepsac', 'grind session'];
    if (crossStateLeagues.some((lg) => keyA.includes(lg))) return true;
    return a.stateCode === b.stateCode;
  }
  return false;
}

/**
 * Builds a geographically realistic, program-type-aware prioritized opponent pool for a given school.
 * Guarantees traditional schools prioritize district/league -> same-state -> nearby bordering-state
 * and NEVER receive random cross-country opponents.
 */
export function buildOpponentPoolForSchool(
  school: HighSchoolTeam,
  allSchools: HighSchoolTeam[],
): OpponentCandidate[] {
  const pType = resolveProgramType(school);
  const remote = isRemoteState(school.stateCode);
  const results: OpponentCandidate[] = [];

  for (const opp of allSchools) {
    if (opp.id === school.id) continue;
    const oppType = resolveProgramType(opp);
    const sameState = opp.stateCode === school.stateCode;
    const bordering = areStatesAdjacent(school.stateCode, opp.stateCode);
    const sameLeague = areSameDistrictOrLeague(school, opp);
    const sameClass = sameState && opp.classification === school.classification;
    const dist = estimateTravelMilesBetweenSchools(school, opp);
    const prestigeDiff = Math.abs(school.prestige - opp.prestige);
    const isRival = (school.rivals ?? []).includes(opp.id) || (opp.rivals ?? []).includes(school.id);

    // HARD GEOGRAPHY GUARDRAILS BY PROGRAM TYPE
    if (remote && (pType === 'Traditional State-Association' || pType === 'Regional Private League')) {
      // Alaska & Hawaii traditional/local schools MUST play in-state opponents (never random Lower 48 flights)
      if (!sameState) continue;
    }

    if (pType === 'National Prep Academy' || pType === 'Independent Circuit') {
      const oppIsPrep = oppType === 'National Prep Academy' || oppType === 'Independent Circuit';
      if (sameLeague) {
        results.push({
          opponent: opp,
          distanceMiles: dist,
          sameState,
          borderingState: bordering,
          sameDistrictOrLeague: true,
          sameClassification: sameClass,
          tier: 1,
          reason: 'NATIONAL_PREP_CIRCUIT',
          score: 140 - prestigeDiff * 1.2 - Math.min(25, dist / 120),
        });
      } else if (oppIsPrep) {
        results.push({
          opponent: opp,
          distanceMiles: dist,
          sameState,
          borderingState: bordering,
          sameDistrictOrLeague: false,
          sameClassification: false,
          tier: 2,
          reason: dist > 400 ? 'NATIONAL_SHOWCASE' : 'NATIONAL_PREP_CIRCUIT',
          score: 105 - prestigeDiff * 1.3 - Math.min(25, dist / 140),
        });
      } else if ((sameState || bordering) && dist <= 260 && opp.prestige >= 84) {
        results.push({
          opponent: opp,
          distanceMiles: dist,
          sameState,
          borderingState: bordering,
          sameDistrictOrLeague: false,
          sameClassification: false,
          tier: 3,
          reason: sameState ? 'IN_STATE_LOCAL' : 'BORDER_STATE_REGIONAL',
          score: 75 - dist / 15 - prestigeDiff,
        });
      } else if (opp.prestige >= 92 && dist <= 1600) {
        results.push({
          opponent: opp,
          distanceMiles: dist,
          sameState,
          borderingState: bordering,
          sameDistrictOrLeague: false,
          sameClassification: false,
          tier: 4,
          reason: 'NATIONAL_SHOWCASE',
          score: 55 - prestigeDiff,
        });
      }
      continue;
    }

    // Traditional State-Association or Regional Private League
    // Never schedule against remote-state AK/HI schools if this school is on the mainland
    if (!remote && isRemoteState(opp.stateCode)) continue;

    // Traditional schools generally avoid National Prep Academies unless same-state/bordering elite showcase
    if (
      (oppType === 'National Prep Academy' || oppType === 'Independent Circuit') &&
      !(school.prestige >= 91 && dist <= 260)
    ) {
      continue;
    }

    if (sameLeague) {
      results.push({
        opponent: opp,
        distanceMiles: dist,
        sameState,
        borderingState: bordering,
        sameDistrictOrLeague: true,
        sameClassification: sameClass,
        tier: 1,
        reason: 'DISTRICT_LEAGUE',
        score: 220 - Math.min(40, dist / 5) - prestigeDiff * 0.5 + (isRival ? 35 : 0),
      });
    } else if (sameState && sameClass) {
      results.push({
        opponent: opp,
        distanceMiles: dist,
        sameState: true,
        borderingState: true,
        sameDistrictOrLeague: false,
        sameClassification: true,
        tier: 2,
        reason: isRival ? 'VERIFIED_RIVALRY' : 'SAME_CLASSIFICATION',
        score: 165 - Math.min(55, dist / 6) - prestigeDiff * 0.8 + (isRival ? 30 : 0),
      });
    } else if (sameState) {
      results.push({
        opponent: opp,
        distanceMiles: dist,
        sameState: true,
        borderingState: true,
        sameDistrictOrLeague: false,
        sameClassification: false,
        tier: 2,
        reason: isRival ? 'VERIFIED_RIVALRY' : 'IN_STATE_LOCAL',
        score: 140 - Math.min(60, dist / 6) - prestigeDiff * 0.9 + (isRival ? 25 : 0),
      });
    } else if (bordering && dist <= 340) {
      results.push({
        opponent: opp,
        distanceMiles: dist,
        sameState: false,
        borderingState: true,
        sameDistrictOrLeague: false,
        sameClassification: false,
        tier: 3,
        reason: 'BORDER_STATE_REGIONAL',
        score: 88 - dist / 6 - prestigeDiff * 0.9,
      });
    } else if (bordering && dist <= 520) {
      // Wider western/plains states where bordering cities can be ~350-500 miles apart
      results.push({
        opponent: opp,
        distanceMiles: dist,
        sameState: false,
        borderingState: true,
        sameDistrictOrLeague: false,
        sameClassification: false,
        tier: 4,
        reason: 'BORDER_STATE_REGIONAL',
        score: 52 - dist / 12 - prestigeDiff * 0.9,
      });
    } else if (
      (school.prestige >= 92 || (school.nationalRankSeed ?? 999) <= 25) &&
      (opp.prestige >= 91 || (opp.nationalRankSeed ?? 999) <= 25) &&
      dist <= 2600
    ) {
      // Strictly capped optional holiday tournament / national showcase for nationally elite programs ONLY
      results.push({
        opponent: opp,
        distanceMiles: dist,
        sameState: false,
        borderingState: false,
        sameDistrictOrLeague: false,
        sameClassification: false,
        tier: 5,
        reason: 'HOLIDAY_TOURNAMENT',
        score: 25 - prestigeDiff,
      });
    }
  }

  return results.sort((x, y) => y.score - x.score);
}

export interface ScheduleValidationReport {
  totalGames: number;
  selfPlayViolations: number;
  sameDayConflicts: number;
  impossibleBackToBacks: number;
  unexplainedLongDistanceGames: number;
  isValid: boolean;
  issues: string[];
}

export interface HighSchoolScheduleGeographyAudit {
  totalGames: number;
  overall: {
    sameStateGames: number;
    sameStatePct: number;
    borderingOrSameStatePct: number;
    districtOrLeaguePct: number;
    longDistanceGames: number;
    longDistancePct: number;
    longDistanceWithEventReasonPct: number;
    avgAwayMiles: number;
  };
  traditionalSchools: {
    schoolCount: number;
    gameParticipations: number;
    sameStatePct: number;
    borderingOrSameStatePct: number;
    longDistancePct: number;
    avgAwayMiles: number;
  };
  regionalPrivateSchools: {
    schoolCount: number;
    gameParticipations: number;
    sameStatePct: number;
    borderingOrSameStatePct: number;
    avgAwayMiles: number;
  };
  nationalPrepSchools: {
    schoolCount: number;
    gameParticipations: number;
    circuitOrShowcasePct: number;
    avgAwayMiles: number;
  };
  remoteStateSchools: {
    akGames: number;
    akSameStatePct: number;
    hiGames: number;
    hiSameStatePct: number;
  };
  validation: ScheduleValidationReport;
}

const VALID_LONG_DISTANCE_REASONS = new Set<HighSchoolScheduleReason>([
  'NATIONAL_PREP_CIRCUIT',
  'HOLIDAY_TOURNAMENT',
  'NATIONAL_SHOWCASE',
  'VERIFIED_RIVALRY',
  'STATE_PLAYOFF',
]);

/**
 * Validates schedule conflicts and travel plausibility across all generated/verified games.
 */
export function validateHighSchoolSchedule(
  games: ScheduledGame[],
  schools: Record<string, HighSchoolTeam>,
): ScheduleValidationReport {
  let selfPlayViolations = 0;
  let sameDayConflicts = 0;
  let impossibleBackToBacks = 0;
  let unexplainedLongDistanceGames = 0;
  const issues: string[] = [];

  const seenDayTeam = new Set<string>();
  const byTeam: Record<string, ScheduledGame[]> = {};

  for (const g of games) {
    if (g.homeTeamId === g.awayTeamId) {
      selfPlayViolations++;
      issues.push(`Self-play violation on game ${g.id} (${g.homeTeamId})`);
    }
    const keyH = `${g.homeTeamId}_${g.day}`;
    const keyA = `${g.awayTeamId}_${g.day}`;
    if (seenDayTeam.has(keyH)) {
      sameDayConflicts++;
      issues.push(`Same-day conflict for ${g.homeTeamId} on day ${g.day}`);
    }
    if (seenDayTeam.has(keyA)) {
      sameDayConflicts++;
      issues.push(`Same-day conflict for ${g.awayTeamId} on day ${g.day}`);
    }
    seenDayTeam.add(keyH);
    seenDayTeam.add(keyA);

    if (!byTeam[g.homeTeamId]) byTeam[g.homeTeamId] = [];
    if (!byTeam[g.awayTeamId]) byTeam[g.awayTeamId] = [];
    byTeam[g.homeTeamId].push(g);
    byTeam[g.awayTeamId].push(g);

    const home = schools[g.homeTeamId];
    const away = schools[g.awayTeamId];
    if (home && away) {
      const dist = g.travelDistanceMiles ?? estimateTravelMilesBetweenSchools(home, away);
      const isCrossBorderLong = !areStatesAdjacent(home.stateCode, away.stateCode) && dist > 350;
      if (isCrossBorderLong && (!g.scheduleReason || !VALID_LONG_DISTANCE_REASONS.has(g.scheduleReason))) {
        unexplainedLongDistanceGames++;
        issues.push(`Unexplained long-distance game ${g.id}: ${home.commonName} (${home.stateCode}) vs ${away.commonName} (${away.stateCode}), ${dist} mi`);
      }
    }
  }

  // Check back-to-back travel plausibility (no >550 mi travel with <=1 day gap unless same neutral event site)
  for (const [teamId, teamGames] of Object.entries(byTeam)) {
    const sorted = [...teamGames].sort((a, b) => a.day - b.day);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const dayGap = curr.day - prev.day;
      if (dayGap <= 1) {
        const sameEvent = prev.eventName && curr.eventName && prev.eventName === curr.eventName && prev.neutralSite && curr.neutralSite;
        if (!sameEvent) {
          const prevVenue = schools[prev.homeTeamId];
          const currVenue = schools[curr.homeTeamId];
          if (prevVenue && currVenue) {
            const hopDist = estimateTravelMilesBetweenSchools(prevVenue, currVenue);
            if (hopDist > 550) {
              impossibleBackToBacks++;
              issues.push(`Impossible back-to-back travel for ${teamId}: ${hopDist} mi between day ${prev.day} and ${curr.day}`);
            }
          }
        }
      }
    }
  }

  return {
    totalGames: games.length,
    selfPlayViolations,
    sameDayConflicts,
    impossibleBackToBacks,
    unexplainedLongDistanceGames,
    isValid:
      selfPlayViolations === 0 &&
      sameDayConflicts === 0 &&
      impossibleBackToBacks === 0 &&
      unexplainedLongDistanceGames === 0,
    issues: issues.slice(0, 25),
  };
}

/**
 * Generates a geographically realistic, conflict-free 20–24 game High School regular season schedule
 * across days 2..108 respecting state associations, local districts/leagues, remote states (AK/HI),
 * regional private leagues (WCAC, Trinity, Mission), and national prep circuits (EYBL Scholastic).
 */
export function generateGeographicallyRealisticHighSchoolSchedule(
  seasonYear: number,
  schools: Record<string, HighSchoolTeam>,
): ScheduledGame[] {
  const list = Object.values(schools);
  if (list.length < 2) return [];

  const games: ScheduledGame[] = [];
  const gameCounts: Record<string, number> = {};
  const homeCounts: Record<string, number> = {};
  const crossStateCounts: Record<string, number> = {};
  const longDistCounts: Record<string, number> = {};
  const pairCounts: Record<string, number> = {};
  const busyDay = new Set<string>();
  const teamSlots: Record<
    string,
    Array<{ day: number; venueTeamId: string; eventName?: string; neutralSite?: boolean }>
  > = {};

  list.forEach((s) => {
    gameCounts[s.id] = 0;
    homeCounts[s.id] = 0;
    crossStateCounts[s.id] = 0;
    longDistCounts[s.id] = 0;
    teamSlots[s.id] = [];
  });

  const pairKey = (id1: string, id2: string) => (id1 < id2 ? `${id1}__${id2}` : `${id2}__${id1}`);
  let gid = 1;
  const targetGames = 22;

  const canPlayOnDay = (
    teamId: string,
    day: number,
    venueTeamId: string,
    eventName?: string,
    neutralSite?: boolean,
  ): boolean => {
    if (busyDay.has(`${teamId}_${day}`)) return false;
    const nextVenue = schools[venueTeamId];
    if (!nextVenue) return true;
    const slots = teamSlots[teamId] ?? [];
    for (const slot of slots) {
      if (Math.abs(day - slot.day) <= 1) {
        const sameNeutralEvent =
          Boolean(neutralSite) &&
          Boolean(slot.neutralSite) &&
          Boolean(eventName) &&
          slot.eventName === eventName;
        if (!sameNeutralEvent) {
          const prevVenue = schools[slot.venueTeamId];
          if (prevVenue) {
            const hop = estimateTravelMilesBetweenSchools(prevVenue, nextVenue);
            if (hop > 420) return false;
          }
        }
      }
    }
    return true;
  };

  const addGame = (
    home: HighSchoolTeam,
    away: HighSchoolTeam,
    day: number,
    reason: HighSchoolScheduleReason,
    source: 'verified_official' | 'generated_geo_validated',
    opts?: { neutralSite?: boolean; eventName?: string; neutralSiteLocation?: string },
  ): boolean => {
    if (home.id === away.id) return false;
    if (!canPlayOnDay(home.id, day, home.id, opts?.eventName, opts?.neutralSite)) return false;
    if (!canPlayOnDay(away.id, day, home.id, opts?.eventName, opts?.neutralSite)) return false;

    const dist = estimateTravelMilesBetweenSchools(home, away);
    const isCrossState = home.stateCode !== away.stateCode;
    const isPrep =
      resolveProgramType(home) === 'National Prep Academy' ||
      resolveProgramType(away) === 'National Prep Academy' ||
      home.entityType !== 'HIGH_SCHOOL' ||
      away.entityType !== 'HIGH_SCHOOL';
    const isShowcase =
      reason === 'NATIONAL_SHOWCASE' ||
      reason === 'HOLIDAY_TOURNAMENT' ||
      reason === 'NATIONAL_PREP_CIRCUIT';

    busyDay.add(`${home.id}_${day}`);
    busyDay.add(`${away.id}_${day}`);
    gameCounts[home.id]++;
    gameCounts[away.id]++;
    homeCounts[home.id]++;
    if (isCrossState) {
      crossStateCounts[home.id]++;
      crossStateCounts[away.id]++;
    }
    if (!areStatesAdjacent(home.stateCode, away.stateCode) && dist > 350) {
      longDistCounts[home.id]++;
      longDistCounts[away.id]++;
    }
    const pk = pairKey(home.id, away.id);
    pairCounts[pk] = (pairCounts[pk] ?? 0) + 1;

    teamSlots[home.id].push({
      day,
      venueTeamId: home.id,
      eventName: opts?.eventName,
      neutralSite: opts?.neutralSite,
    });
    teamSlots[away.id].push({
      day,
      venueTeamId: home.id,
      eventName: opts?.eventName,
      neutralSite: opts?.neutralSite,
    });

    games.push({
      id: `hs_g_${seasonYear}_${gid++}`,
      day,
      date: formatDateOffset(seasonYear, 11, 14, day),
      league: 'HS',
      homeTeamId: home.id,
      awayTeamId: away.id,
      isConferenceGame: reason === 'DISTRICT_LEAGUE' || reason === 'NATIONAL_PREP_CIRCUIT',
      neutralSite: Boolean(opts?.neutralSite),
      competitionType: isShowcase
        ? 'HS National Showcase'
        : reason === 'DISTRICT_LEAGUE'
        ? 'HS District/Regional'
        : 'HS Regular Season',
      rulesetId: isPrep ? 'HS_PREP' : 'HS_NFHS',
      played: false,
      travelDistanceMiles: dist,
      scheduleReason: reason,
      eventName: opts?.eventName,
      scheduleSource: source,
      neutralSiteLocation: opts?.neutralSiteLocation,
      isCrossState,
    });
    return true;
  };

  // === PASS 1: Seed Verified 2025–26 Marquee Matchups, Circuits & Local Rivalries ===
  for (const seed of VERIFIED_2025_26_HS_MATCHUPS) {
    const h = schools[seed.homeId];
    const a = schools[seed.awayId];
    if (!h || !a) continue;
    addGame(h, a, seed.day, seed.reason, 'verified_official', {
      neutralSite: seed.neutralSite,
      eventName: seed.eventName,
      neutralSiteLocation: seed.neutralSiteLocation,
    });
  }

  // Precompute geographically valid opponent pools for every school
  const pools: Record<string, OpponentCandidate[]> = {};
  for (const s of list) {
    pools[s.id] = buildOpponentPoolForSchool(s, list);
  }

  // === PASS 2: Home-and-Home District / League / Private Conference Core ===
  // Schedule intra-district/league double round-robins (up to 14 league games) between days 20..102
  const leagueBuckets: Record<string, HighSchoolTeam[]> = {};
  for (const s of list) {
    const key = normalizeLeagueKey(s.districtOrLeague ?? s.conferenceOrCircuit);
    if (!key || key === 'independent') continue;
    const crossStateLeagues = ['wcac', 'nike eybl scholastic', 'nepsac', 'grind session'];
    const bucketKey = crossStateLeagues.some((lg) => key.includes(lg)) ? key : `${s.stateCode}__${key}`;
    if (!leagueBuckets[bucketKey]) leagueBuckets[bucketKey] = [];
    leagueBuckets[bucketKey].push(s);
  }

  for (const [bucketKey, members] of Object.entries(leagueBuckets)) {
    if (members.length < 2) continue;
    const isPrepCircuit = bucketKey.includes('eybl scholastic') || bucketKey.includes('grind session');
    const maxLeagueGamesPerPair = members.length <= 4 ? 3 : members.length <= 8 ? 2 : 1;
    let dayCursor = 24;

    for (let rep = 0; rep < maxLeagueGamesPerPair; rep++) {
      for (let i = 0; i < members.length; i++) {
        for (let j = i + 1; j < members.length; j++) {
          const a = members[i];
          const b = members[j];
          const pk = pairKey(a.id, b.id);
          if ((pairCounts[pk] ?? 0) >= maxLeagueGamesPerPair) continue;
          if (gameCounts[a.id] >= targetGames - 4 || gameCounts[b.id] >= targetGames - 4) continue;

          const home = rep % 2 === 0 ? a : b;
          const away = rep % 2 === 0 ? b : a;
          const reason: HighSchoolScheduleReason = isPrepCircuit ? 'NATIONAL_PREP_CIRCUIT' : 'DISTRICT_LEAGUE';

          // Find an open date between day 16 and 104 spaced by 3-5 days
          for (let attempt = 0; attempt < 26; attempt++) {
            const candidateDay = 16 + ((dayCursor + attempt * 4) % 88);
            if (
              addGame(home, away, candidateDay, reason, 'generated_geo_validated', {
                eventName: isPrepCircuit ? home.conferenceOrCircuit : home.districtOrLeague ?? home.conferenceOrCircuit,
              })
            ) {
              dayCursor = (dayCursor + 5) % 88;
              break;
            }
          }
        }
      }
    }
  }

  // === PASS 3: Geographically Tiered Fill (In-State -> Bordering Regional -> Circuit/Showcase) ===
  // Process most-constrained schools first (AK/HI remote states, then small-pool states, then traditional, then prep)
  const orderedSchools = [...list].sort((a, b) => {
    const aRem = isRemoteState(a.stateCode) ? 0 : 1;
    const bRem = isRemoteState(b.stateCode) ? 0 : 1;
    if (aRem !== bRem) return aRem - bRem;
    return (pools[a.id]?.length ?? 0) - (pools[b.id]?.length ?? 0);
  });

  const holidayEvents = [
    { name: 'Holiday Invitational Classic', loc: 'Regional Neutral Arena' },
    { name: 'Winter Hardwood Showcase', loc: 'Metro Showcase Venue' },
    { name: 'MLK Day Hoops Classic', loc: 'Regional Arena' },
  ];

  for (let pass = 0; pass < targetGames; pass++) {
    for (const a of orderedSchools) {
      if (gameCounts[a.id] >= targetGames) continue;
      const pTypeA = resolveProgramType(a);
      const candidates = pools[a.id] ?? [];
      if (candidates.length === 0) continue;

      const maxSamePair = candidates.length <= 4 ? 5 : candidates.length <= 8 ? 3 : 2;
      const maxLongDistForA =
        pTypeA === 'National Prep Academy' || pTypeA === 'Independent Circuit'
          ? 14
          : pTypeA === 'Regional Private League' && a.prestige >= 91
          ? 3
          : a.prestige >= 92 || (a.nationalRankSeed ?? 999) <= 25
          ? 2
          : 0;
      const maxCrossStateForTraditional =
        pTypeA === 'Traditional State-Association'
          ? isRemoteState(a.stateCode)
            ? 0
            : Math.max(4, Math.round(targetGames * 0.35))
          : targetGames;

      let bestCand: OpponentCandidate | null = null;
      let bestScore = -1e9;

      for (const cand of candidates) {
        const b = cand.opponent;
        if (gameCounts[b.id] >= targetGames) continue;

        const pk = pairKey(a.id, b.id);
        const meetings = pairCounts[pk] ?? 0;
        if (meetings >= maxSamePair) continue;

        const isCross = a.stateCode !== b.stateCode;
        const isLong = !areStatesAdjacent(a.stateCode, b.stateCode) && cand.distanceMiles > 350;
        if (isCross && crossStateCounts[a.id] >= maxCrossStateForTraditional && pools[a.id].some((c) => c.sameState && gameCounts[c.opponent.id] < targetGames)) {
          continue;
        }
        if (isLong && (longDistCounts[a.id] >= maxLongDistForA || longDistCounts[b.id] >= (resolveProgramType(b) === 'National Prep Academy' ? 14 : 3))) {
          continue;
        }

        // Strongly reward local same-state/district games and lower meeting counts
        let score = cand.score;
        score -= meetings * 55;
        score += (targetGames - gameCounts[b.id]) * 3;
        // Prefer keeping traditional schools heavily in-state when in-state opponents still need games
        if (pTypeA === 'Traditional State-Association' && cand.sameState) {
          score += 65;
        }
        if (score > bestScore) {
          bestScore = score;
          bestCand = cand;
        }
      }

      // If a small state has very few in-state schools and all direct candidates hit targetGames,
      // allow up to +2 games for nearby bordering-state opponents (NEVER long-distance mainland hops!)
      if (!bestCand) {
        const relaxed = candidates.find((c) => {
          if (gameCounts[c.opponent.id] >= targetGames + 2) return false;
          if (!c.sameState && !c.borderingState && pTypeA === 'Traditional State-Association') return false;
          return (pairCounts[pairKey(a.id, c.opponent.id)] ?? 0) < maxSamePair + 1;
        });
        if (relaxed) bestCand = relaxed;
      }

      if (!bestCand) continue;
      const b = bestCand.opponent;
      const home = homeCounts[a.id] <= homeCounts[b.id] ? a : b;
      const away = home.id === a.id ? b : a;

      const isLongEvent =
        bestCand.reason === 'HOLIDAY_TOURNAMENT' || bestCand.reason === 'NATIONAL_SHOWCASE';
      const ev = isLongEvent ? holidayEvents[(gid + pass) % holidayEvents.length] : undefined;

      // Spread games cleanly across days 2..108, avoiding back-to-backs
      const preferredDay = 3 + ((pass * 5 + (a.prestige % 4)) % 103);
      let placed = false;
      for (let offset = 0; offset < 105; offset += 2) {
        const d = 2 + ((preferredDay + offset) % 106);
        if (
          addGame(home, away, d, bestCand.reason, 'generated_geo_validated', {
            neutralSite: isLongEvent,
            eventName:
              ev?.name ??
              (bestCand.reason === 'NATIONAL_PREP_CIRCUIT'
                ? a.conferenceOrCircuit
                : bestCand.reason === 'DISTRICT_LEAGUE'
                ? a.districtOrLeague ?? a.conferenceOrCircuit
                : undefined),
            neutralSiteLocation: ev?.loc,
          })
        ) {
          placed = true;
          break;
        }
      }
      if (!placed) {
        for (let d = 2; d <= 108; d++) {
          if (
            addGame(home, away, d, bestCand.reason, 'generated_geo_validated', {
              neutralSite: isLongEvent,
              eventName: ev?.name,
              neutralSiteLocation: ev?.loc,
            })
          ) {
            break;
          }
        }
      }
    }
  }

  return games.sort((x, y) => x.day - y.day || x.id.localeCompare(y.id));
}

/**
 * Audits geographic realism across the entire generated high-school schedule, returning exact
 * metrics overall and per program type for the HS Database & Schedule Studio and unit tests.
 */
export function auditHighSchoolScheduleGeography(
  games: ScheduledGame[],
  schools: Record<string, HighSchoolTeam>,
): HighSchoolScheduleGeographyAudit {
  let sameStateGames = 0;
  let borderingOrSameGames = 0;
  let districtGames = 0;
  let longDistGames = 0;
  let longDistWithReason = 0;
  let totalAwayMiles = 0;

  let tradParticipations = 0;
  let tradSameState = 0;
  let tradBorderOrSame = 0;
  let tradLongDist = 0;
  let tradMiles = 0;

  let privParticipations = 0;
  let privSameState = 0;
  let privBorderOrSame = 0;
  let privMiles = 0;

  let prepParticipations = 0;
  let prepCircuitOrShowcase = 0;
  let prepMiles = 0;

  let akGames = 0;
  let akSameState = 0;
  let hiGames = 0;
  let hiSameState = 0;

  const schoolList = Object.values(schools);
  const tradCount = schoolList.filter((s) => resolveProgramType(s) === 'Traditional State-Association').length;
  const privCount = schoolList.filter((s) => resolveProgramType(s) === 'Regional Private League').length;
  const prepCount = schoolList.filter((s) => {
    const pt = resolveProgramType(s);
    return pt === 'National Prep Academy' || pt === 'Independent Circuit';
  }).length;

  for (const g of games) {
    const h = schools[g.homeTeamId];
    const a = schools[g.awayTeamId];
    if (!h || !a) continue;

    const sameState = h.stateCode === a.stateCode;
    const bordering = areStatesAdjacent(h.stateCode, a.stateCode);
    const dist = g.travelDistanceMiles ?? estimateTravelMilesBetweenSchools(h, a);
    const isLong = !bordering && dist > 350;

    if (sameState) sameStateGames++;
    if (sameState || bordering) borderingOrSameGames++;
    if (g.scheduleReason === 'DISTRICT_LEAGUE') districtGames++;
    if (isLong) {
      longDistGames++;
      if (g.scheduleReason && VALID_LONG_DISTANCE_REASONS.has(g.scheduleReason)) {
        longDistWithReason++;
      }
    }
    totalAwayMiles += dist;

    // Track per-participant by program type
    for (const side of [h, a]) {
      const pt: HighSchoolProgramType = resolveProgramType(side);
      if (pt === 'Traditional State-Association') {
        tradParticipations++;
        if (sameState) tradSameState++;
        if (sameState || bordering) tradBorderOrSame++;
        if (isLong) tradLongDist++;
        tradMiles += dist;
      } else if (pt === 'Regional Private League') {
        privParticipations++;
        if (sameState) privSameState++;
        if (sameState || bordering) privBorderOrSame++;
        privMiles += dist;
      } else if (pt === 'National Prep Academy' || pt === 'Independent Circuit') {
        prepParticipations++;
        if (
          g.scheduleReason === 'NATIONAL_PREP_CIRCUIT' ||
          g.scheduleReason === 'NATIONAL_SHOWCASE' ||
          g.scheduleReason === 'HOLIDAY_TOURNAMENT'
        ) {
          prepCircuitOrShowcase++;
        }
        prepMiles += dist;
      }

      if (side.stateCode === 'AK') {
        akGames++;
        if (sameState) akSameState++;
      }
      if (side.stateCode === 'HI') {
        hiGames++;
        if (sameState) hiSameState++;
      }
    }
  }

  const pct = (num: number, den: number) => (den > 0 ? Number(((num / den) * 100).toFixed(1)) : 0);

  return {
    totalGames: games.length,
    overall: {
      sameStateGames,
      sameStatePct: pct(sameStateGames, games.length),
      borderingOrSameStatePct: pct(borderingOrSameGames, games.length),
      districtOrLeaguePct: pct(districtGames, games.length),
      longDistanceGames: longDistGames,
      longDistancePct: pct(longDistGames, games.length),
      longDistanceWithEventReasonPct: longDistGames > 0 ? pct(longDistWithReason, longDistGames) : 100,
      avgAwayMiles: games.length > 0 ? Math.round(totalAwayMiles / games.length) : 0,
    },
    traditionalSchools: {
      schoolCount: tradCount,
      gameParticipations: tradParticipations,
      sameStatePct: pct(tradSameState, tradParticipations),
      borderingOrSameStatePct: pct(tradBorderOrSame, tradParticipations),
      longDistancePct: pct(tradLongDist, tradParticipations),
      avgAwayMiles: tradParticipations > 0 ? Math.round(tradMiles / tradParticipations) : 0,
    },
    regionalPrivateSchools: {
      schoolCount: privCount,
      gameParticipations: privParticipations,
      sameStatePct: pct(privSameState, privParticipations),
      borderingOrSameStatePct: pct(privBorderOrSame, privParticipations),
      avgAwayMiles: privParticipations > 0 ? Math.round(privMiles / privParticipations) : 0,
    },
    nationalPrepSchools: {
      schoolCount: prepCount,
      gameParticipations: prepParticipations,
      circuitOrShowcasePct: pct(prepCircuitOrShowcase, prepParticipations),
      avgAwayMiles: prepParticipations > 0 ? Math.round(prepMiles / prepParticipations) : 0,
    },
    remoteStateSchools: {
      akGames,
      akSameStatePct: pct(akSameState, akGames),
      hiGames,
      hiSameStatePct: pct(hiSameState, hiGames),
    },
    validation: validateHighSchoolSchedule(games, schools),
  };
}

export interface SchoolScheduleGeographySummary {
  schoolId: string;
  totalGames: number;
  homeGames: number;
  awayGames: number;
  neutralGames: number;
  districtGames: number;
  sameStateGames: number;
  sameStatePct: number;
  borderingStateGames: number;
  longDistanceShowcaseGames: number;
  avgTravelMiles: number;
  maxTravelMiles: number;
  verifiedOfficialGames: number;
}

export function getSchoolScheduleGeographySummary(
  schoolId: string,
  games: ScheduledGame[],
  schools: Record<string, HighSchoolTeam>,
): SchoolScheduleGeographySummary {
  const school = schools[schoolId];
  const mine = games.filter((g) => g.homeTeamId === schoolId || g.awayTeamId === schoolId);
  let homeGames = 0;
  let awayGames = 0;
  let neutralGames = 0;
  let districtGames = 0;
  let sameStateGames = 0;
  let borderingStateGames = 0;
  let longDistanceShowcaseGames = 0;
  let totalMiles = 0;
  let maxTravelMiles = 0;
  let verifiedOfficialGames = 0;

  for (const g of mine) {
    const oppId = g.homeTeamId === schoolId ? g.awayTeamId : g.homeTeamId;
    const opp = schools[oppId];
    if (g.neutralSite) neutralGames++;
    else if (g.homeTeamId === schoolId) homeGames++;
    else awayGames++;

    if (g.scheduleReason === 'DISTRICT_LEAGUE') districtGames++;
    if (g.scheduleSource === 'verified_official') verifiedOfficialGames++;

    if (school && opp) {
      const dist = g.travelDistanceMiles ?? estimateTravelMilesBetweenSchools(school, opp);
      totalMiles += dist;
      if (dist > maxTravelMiles) maxTravelMiles = dist;
      if (school.stateCode === opp.stateCode) {
        sameStateGames++;
      } else if (areStatesAdjacent(school.stateCode, opp.stateCode)) {
        borderingStateGames++;
      } else {
        longDistanceShowcaseGames++;
      }
    }
  }

  return {
    schoolId,
    totalGames: mine.length,
    homeGames,
    awayGames,
    neutralGames,
    districtGames,
    sameStateGames,
    sameStatePct: mine.length > 0 ? Number(((sameStateGames / mine.length) * 100).toFixed(1)) : 0,
    borderingStateGames,
    longDistanceShowcaseGames,
    avgTravelMiles: mine.length > 0 ? Math.round(totalMiles / mine.length) : 0,
    maxTravelMiles,
    verifiedOfficialGames,
  };
}
