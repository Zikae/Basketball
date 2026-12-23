import { applyArchetype, ARCHETYPES_BY_POSITION, classifyDynamicArchetype } from '../archetypes';
import { evaluateBadges } from '../badges';
import { calculateOverallRating } from '../../engine/ratings/overall';
import {
  CollegeClassYear,
  DataStatus,
  HighSchoolTeam,
  Player,
  PlayerSeasonStats,
  Position,
} from '../../types/basketball';

export interface VerifiedHighSchoolPlayerSeed {
  schoolId: string;
  firstName: string;
  lastName: string;
  position: Position;
  classYear: CollegeClassYear;
  gradYear: number;
  estimatedOvr: number; // HS_SIM_OVR context (estimated simulation rating)
  heightInches?: number;
  heightDisplayOverride?: string;
  nationality?: string;
  sourceUrl: string;
  dataStatus: DataStatus;
}

/**
 * Verified 2025–26 boys' varsity high-school roster entries retrieved via Nike EYBL Scholastic,
 * MaxPreps, On3, Paul VI Athletics, LuHi Athletics, and City of Palms Classic (snapshot 2026-12-22).
 * All individual gameplay attributes are transparently marked `ESTIMATED` (`HS_SIM_OVR`).
 */
export const VERIFIED_HIGH_SCHOOL_PLAYERS: VerifiedHighSchoolPlayerSeed[] = [
  // Montverde Academy (FL)
  { schoolId: 'hs_montverde_fl', firstName: 'Joe', lastName: 'Philon', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 90, heightInches: 79, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_montverde_fl', firstName: 'Dhani', lastName: 'Miller', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightInches: 76, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_montverde_fl', firstName: 'Javion', lastName: 'Tyndale', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_montverde_fl', firstName: 'Kevin', lastName: 'Thomas', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 87, heightInches: 80, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_montverde_fl', firstName: 'Lincoln', lastName: 'Cosby', position: 'SF', classYear: 'JR', gradYear: 2027, estimatedOvr: 88, heightInches: 81, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_montverde_fl', firstName: 'Oneal', lastName: 'Delancy', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 86, heightInches: 75, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_montverde_fl', firstName: 'Nikos', lastName: 'Koulisanis', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, nationality: 'Greek', heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_montverde_fl', firstName: 'Sebastien', lastName: 'Ndour', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },

  // Sierra Canyon (CA)
  { schoolId: 'hs_sierra_canyon_ca', firstName: 'Josh', lastName: 'Lowery', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 90, heightInches: 75, sourceUrl: 'https://www.on3.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sierra_canyon_ca', firstName: 'JJ', lastName: 'Sati-Grier', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 88, heightInches: 74, sourceUrl: 'https://www.on3.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Christopher Columbus (FL)
  { schoolId: 'hs_columbus_fl', firstName: 'Akol', lastName: 'Nyok', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 89, heightInches: 84, sourceUrl: 'https://www.maxpreps.com/fl/miami/columbus-explorers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_columbus_fl', firstName: 'Tai', lastName: 'Bell', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 88, heightInches: 74, sourceUrl: 'https://www.maxpreps.com/fl/miami/columbus-explorers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_columbus_fl', firstName: 'Martin', lastName: 'Sibal', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/fl/miami/columbus-explorers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_columbus_fl', firstName: 'Martin', lastName: 'Simko', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/fl/miami/columbus-explorers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // IMG Academy (FL)
  { schoolId: 'hs_img_academy_fl', firstName: 'Cole', lastName: 'Cloer', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 89, heightInches: 79, sourceUrl: 'https://www.maxpreps.com/fl/bradenton/img-academy-ascenders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_img_academy_fl', firstName: 'Omer', lastName: 'Ziyaettin', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 86, nationality: 'Turkish', heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/fl/bradenton/img-academy-ascenders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_img_academy_fl', firstName: 'Ahmadou', lastName: 'Touray', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/fl/bradenton/img-academy-ascenders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_img_academy_fl', firstName: 'Jack', lastName: 'Liu', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/fl/bradenton/img-academy-ascenders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Oak Hill Academy (VA)
  { schoolId: 'hs_oak_hill_va', firstName: 'Kamari', lastName: 'Lawson', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightInches: 74, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_oak_hill_va', firstName: 'LJ', lastName: 'Smith IV', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 88, heightInches: 76, sourceUrl: 'https://www.ohaathletics.com/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_oak_hill_va', firstName: 'Korie', lastName: 'Corbett', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_oak_hill_va', firstName: 'Ethan', lastName: 'Mgbako', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 86, heightInches: 79, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_oak_hill_va', firstName: 'Janon', lastName: 'Singh', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_oak_hill_va', firstName: 'Jayden', lastName: 'Newell', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_oak_hill_va', firstName: 'Zyon', lastName: 'McGlone', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },

  // Brewster Academy (NH)
  { schoolId: 'hs_brewster_nh', firstName: 'Darien', lastName: 'Moore', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 87, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_brewster_nh', firstName: 'Antonio', lastName: 'Pemberton', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 87, heightInches: 73, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_brewster_nh', firstName: 'Markus', lastName: 'Kerr', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_brewster_nh', firstName: 'Michai', lastName: 'White', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_brewster_nh', firstName: 'Reece', lastName: 'Ayala', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_brewster_nh', firstName: 'Kevin', lastName: 'Wheatley Jr.', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_brewster_nh', firstName: 'Kaiden', lastName: 'Francis', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },

  // St. Paul VI Catholic (VA)
  { schoolId: 'hs_paul_vi_va', firstName: 'Jordan', lastName: 'Smith Jr.', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 92, heightInches: 75, sourceUrl: 'https://www.paulvi.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_paul_vi_va', firstName: 'Lawrence', lastName: 'Brown III', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.paulvi.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_paul_vi_va', firstName: 'Dylan', lastName: 'Harsanyi', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.paulvi.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_paul_vi_va', firstName: 'Braydon', lastName: 'Young', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.paulvi.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_paul_vi_va', firstName: 'Farrell', lastName: 'Djossinou', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.paulvi.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_paul_vi_va', firstName: 'Ryan', lastName: 'Bahr', position: 'SG', classYear: 'SO', gradYear: 2028, estimatedOvr: 82, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.paulvi.net/', dataStatus: 'VERIFIED_OFFICIAL' },

  // Long Island Lutheran (NY)
  { schoolId: 'hs_luhi_ny', firstName: 'Dylan', lastName: 'Mingo', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 91, heightInches: 77, sourceUrl: 'https://www.luhiathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_luhi_ny', firstName: 'Kayden', lastName: 'Allen', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightInches: 78, sourceUrl: 'https://www.luhiathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_luhi_ny', firstName: 'Henry', lastName: 'Beckett', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.luhiathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_luhi_ny', firstName: 'Peyton', lastName: 'Howell', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_luhi_ny', firstName: 'Moussa', lastName: 'Kamissoko', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 86, heightInches: 80, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_luhi_ny', firstName: 'TJ', lastName: 'Crumble', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightInches: 80, sourceUrl: 'https://www.luhiathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_luhi_ny', firstName: 'Myles', lastName: 'Duckett', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.luhiathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },

  // Duncanville (TX)
  { schoolId: 'hs_duncanville_tx', firstName: 'Christopher', lastName: 'Hunt Jr.', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 87, heightInches: 75, sourceUrl: 'https://www.maxpreps.com/tx/duncanville/duncanville-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_duncanville_tx', firstName: 'Jordan', lastName: 'Brooks', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightInches: 79, sourceUrl: 'https://www.maxpreps.com/tx/duncanville/duncanville-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_duncanville_tx', firstName: 'Ryland', lastName: 'Groom', position: 'PG', classYear: 'SO', gradYear: 2028, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.on3.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_duncanville_tx', firstName: 'Xavion', lastName: 'Lawson-Kennedy', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/tx/duncanville/duncanville-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_duncanville_tx', firstName: 'Luckie', lastName: 'Harbert III', position: 'C', classYear: 'SO', gradYear: 2028, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.on3.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Prolific Prep (CA)
  { schoolId: 'hs_prolific_prep_ca', firstName: 'Caleb', lastName: 'Holt', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 92, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_prolific_prep_ca', firstName: 'Nasir', lastName: 'Anderson', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 88, heightInches: 75, sourceUrl: 'https://www.maxpreps.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_prolific_prep_ca', firstName: 'Bruce', lastName: 'Branch III', position: 'SF', classYear: 'JR', gradYear: 2027, estimatedOvr: 87, heightInches: 79, sourceUrl: 'https://www.maxpreps.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_prolific_prep_ca', firstName: 'Aaron', lastName: 'Ona Embo', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 85, nationality: 'French', heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_prolific_prep_ca', firstName: 'Breydan', lastName: 'Worth', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
];

const SIM_FIRST_NAMES = [
  'Jaylen', 'Marcus', 'Trey', 'Devon', 'Caleb', 'Malik', 'Jordan', 'Isaiah', 'Darius', 'Noah',
  'Cameron', 'Bryce', 'Kobe', 'Tyler', 'Elijah', 'Xavier', 'Micah', 'Landon', 'Carter', 'Aiden',
  'Kendall', 'Jalen', 'Devin', 'Mason', 'Lucas', 'Julian', 'Dominic', 'Gavin', 'Trevor', 'Miles',
];

const SIM_LAST_NAMES = [
  'Carter', 'Brooks', 'Reed', 'Hayes', 'Coleman', 'Jenkins', 'Bryant', 'Foster', 'Howard', 'Sanders',
  'Price', 'Bennett', 'Wood', 'Barnes', 'Ross', 'Henderson', 'Patterson', 'Hughes', 'Washington', 'Butler',
  'Simmons', 'Perry', 'Powell', 'Long', 'Griffin', 'Alexander', 'Russell', 'Diaz', 'Myers', 'Ford',
];

function emptyStats(): PlayerSeasonStats {
  return {
    gamesPlayed: 0, gamesStarted: 0, minutes: 0, points: 0, rebounds: 0, offensiveRebounds: 0,
    defensiveRebounds: 0, assists: 0, steals: 0, blocks: 0, turnovers: 0, fouls: 0,
    fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, plusMinus: 0, doubleDoubles: 0, tripleDoubles: 0,
  };
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function defaultHeightForPosition(pos: Position, seed: number): number {
  const base: Record<Position, number> = { PG: 73, SG: 75, SF: 78, PF: 80, C: 82 };
  return base[pos] + (seed % 3) - 1;
}

function classAge(cy: CollegeClassYear): number {
  return cy === 'FR' ? 15 : cy === 'SO' ? 16 : cy === 'JR' ? 17 : 18;
}

/**
 * Builds playable 9-man rosters for all high schools:
 * - Verified real players are added first with authentic provenance and `ESTIMATED` simulation attributes.
 * - Remaining roster slots are filled with explicitly labeled `GENERATED_SIMULATION` players so games
 *   can be simulated cleanly without fabricating real high-school athletes.
 */
export function buildInitialHighSchoolPlayers(
  schools: Record<string, HighSchoolTeam>,
): Record<string, Player> {
  const players: Record<string, Player> = {};
  const bySchool: Record<string, VerifiedHighSchoolPlayerSeed[]> = {};

  for (const seed of VERIFIED_HIGH_SCHOOL_PLAYERS) {
    if (!bySchool[seed.schoolId]) bySchool[seed.schoolId] = [];
    bySchool[seed.schoolId].push(seed);
  }

  for (const school of Object.values(schools)) {
    const verifiedList = bySchool[school.id] ?? [];
    school.verifiedRosterCount = verifiedList.length;

    const usedPositions: Position[] = [];
    let jerseyCursor = 1;

    verifiedList.forEach((v, idx) => {
      const h = hashSeed(`${school.id}_${v.firstName}_${v.lastName}`);
      const archs = ARCHETYPES_BY_POSITION[v.position];
      const arch = archs[h % archs.length];
      const attrs = applyArchetype(v.position, arch.id, v.estimatedOvr);
      const ovr = calculateOverallRating(attrs, v.position, false);
      const height = v.heightInches ?? defaultHeightForPosition(v.position, h);
      const weight = Math.round(height * 2.52 + (v.position === 'C' ? 14 : -4));
      const pid = `hs_real_${school.id}_${idx}`;
      usedPositions.push(v.position);

      players[pid] = {
        id: pid,
        firstName: v.firstName,
        lastName: v.lastName,
        position: v.position,
        jerseyNumber: jerseyCursor++,
        age: classAge(v.classYear),
        heightInches: height,
        heightDisplayOverride: v.heightDisplayOverride,
        weightLbs: weight,
        wingspanInches: height + 3,
        standingReachInches: Math.round(height * 1.25),
        bodyFrame: v.position === 'C' || v.position === 'PF' ? 'Solid' : 'Athletic',
        preferredHand: h % 7 === 0 ? 'Left' : 'Right',
        nationality: v.nationality ?? 'American',
        classYear: v.classYear,
        highSchoolClassYear: v.gradYear,
        nbaExperience: 0,
        teamId: school.id,
        league: 'HS',
        overall: ovr,
        potential: Math.min(97, ovr + 6),
        archetype: classifyDynamicArchetype(attrs, v.position),
        attributes: attrs,
        badges: evaluateBadges(attrs, v.position),
        dataProvenance: 'verified_real',
        attributesProvenance: 'derived_estimate',
        dataStatus: v.dataStatus,
        ratingContext: 'HS_SIM_OVR',
        sourceUrl: v.sourceUrl,
        lastVerifiedAt: '2026-12-22',
        fatigue: 0,
        recentForm: 0,
        injury: null,
        seasonStats: emptyStats(),
        careerStats: emptyStats(),
      };
    });

    // Ensure every school has a balanced 9-player simulation rotation (clearly labeled GENERATED_SIMULATION)
    const targetSlots: Position[] = ['PG', 'SG', 'SF', 'PF', 'C', 'PG', 'SG', 'SF', 'PF'];
    const neededPositions: Position[] = [];
    const counts: Record<Position, number> = { PG: 0, SG: 0, SF: 0, PF: 0, C: 0 };
    usedPositions.forEach((p) => { counts[p]++; });

    for (const pos of targetSlots) {
      if (usedPositions.length + neededPositions.length >= 9) break;
      if (counts[pos] === 0) {
        neededPositions.push(pos);
        counts[pos]++;
      }
    }
    let fillIdx = 0;
    while (usedPositions.length + neededPositions.length < 9) {
      neededPositions.push(targetSlots[fillIdx % targetSlots.length]);
      fillIdx++;
    }

    const baseSchoolRating = Math.max(64, Math.min(86, Math.round(school.prestige * 0.86)));
    const classes: CollegeClassYear[] = ['SR', 'JR', 'SR', 'JR', 'SO', 'FR'];

    neededPositions.forEach((pos, idx) => {
      const seed = hashSeed(`${school.id}_sim_${idx}_${pos}`);
      const fn = SIM_FIRST_NAMES[seed % SIM_FIRST_NAMES.length];
      const ln = SIM_LAST_NAMES[(seed >> 4) % SIM_LAST_NAMES.length];
      const cy = classes[(seed >> 2) % classes.length];
      const tierPenalty = verifiedList.length >= 5 ? 7 : idx < 3 ? 0 : idx < 5 ? 3 : 6;
      const targetOvr = Math.max(58, Math.min(88, baseSchoolRating - tierPenalty + ((seed % 5) - 2)));
      const archs = ARCHETYPES_BY_POSITION[pos];
      const arch = archs[seed % archs.length];
      const attrs = applyArchetype(pos, arch.id, targetOvr);
      const ovr = calculateOverallRating(attrs, pos, false);
      const height = defaultHeightForPosition(pos, seed);
      const pid = `hs_sim_${school.id}_${idx}`;

      players[pid] = {
        id: pid,
        firstName: fn,
        lastName: ln,
        position: pos,
        jerseyNumber: jerseyCursor++,
        age: classAge(cy),
        heightInches: height,
        weightLbs: Math.round(height * 2.48),
        wingspanInches: height + 3,
        standingReachInches: Math.round(height * 1.25),
        bodyFrame: pos === 'C' || pos === 'PF' ? 'Solid' : 'Lean',
        preferredHand: seed % 8 === 0 ? 'Left' : 'Right',
        nationality: 'American',
        classYear: cy,
        highSchoolClassYear: cy === 'SR' ? 2026 : cy === 'JR' ? 2027 : cy === 'SO' ? 2028 : 2029,
        nbaExperience: 0,
        teamId: school.id,
        league: 'HS',
        overall: ovr,
        potential: Math.min(92, ovr + 7),
        archetype: classifyDynamicArchetype(attrs, pos),
        attributes: attrs,
        badges: evaluateBadges(attrs, pos),
        dataProvenance: 'generated_fictional',
        attributesProvenance: 'generated_fictional',
        dataStatus: 'GENERATED_SIMULATION',
        ratingContext: 'HS_SIM_OVR',
        fatigue: 0,
        recentForm: 0,
        injury: null,
        seasonStats: emptyStats(),
        careerStats: emptyStats(),
      };
    });
  }

  return players;
}
