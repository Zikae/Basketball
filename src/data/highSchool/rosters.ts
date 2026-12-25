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

  // Sierra Canyon (CA) — MaxPreps / On3 / CIF-SS 2025-26
  { schoolId: 'hs_sierra_canyon_ca', firstName: 'Brandon', lastName: 'McCoy', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 94, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/ca/chatsworth/sierra-canyon-trailblazers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sierra_canyon_ca', firstName: 'Maximo', lastName: 'Adams', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 91, heightInches: 79, sourceUrl: 'https://www.maxpreps.com/ca/chatsworth/sierra-canyon-trailblazers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sierra_canyon_ca', firstName: 'Josh', lastName: 'Lowery', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 90, heightInches: 75, sourceUrl: 'https://www.on3.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sierra_canyon_ca', firstName: 'JJ', lastName: 'Sati-Grier', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 88, heightInches: 74, sourceUrl: 'https://www.on3.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sierra_canyon_ca', firstName: 'Jordan', lastName: 'Mize', position: 'SF', classYear: 'SO', gradYear: 2028, estimatedOvr: 86, heightInches: 79, sourceUrl: 'https://www.maxpreps.com/ca/chatsworth/sierra-canyon-trailblazers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sierra_canyon_ca', firstName: 'Jordan', lastName: 'Askew', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/chatsworth/sierra-canyon-trailblazers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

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

  // Calvary Christian Academy (FL) — 11 verified (COMPLETE_VERIFIED, MaxPreps 2025-26)
  { schoolId: 'hs_calvary_christian_fl', firstName: 'Cayden', lastName: 'Daughtry', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 90, heightInches: 74, sourceUrl: 'https://www.maxpreps.com/fl/fort-lauderdale/calvary-christian-academy-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_calvary_christian_fl', firstName: 'Collin', lastName: 'Paul', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 90, heightInches: 80, sourceUrl: 'https://www.maxpreps.com/fl/fort-lauderdale/calvary-christian-academy-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_calvary_christian_fl', firstName: 'Kenneth', lastName: 'Francis Jr.', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 87, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/fl/fort-lauderdale/calvary-christian-academy-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_calvary_christian_fl', firstName: 'Chaunce', lastName: 'Stewart', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightInches: 83, sourceUrl: 'https://www.maxpreps.com/fl/fort-lauderdale/calvary-christian-academy-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_calvary_christian_fl', firstName: 'Aiden', lastName: 'Bolden', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightInches: 79, sourceUrl: 'https://www.maxpreps.com/fl/fort-lauderdale/calvary-christian-academy-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_calvary_christian_fl', firstName: 'Joshua', lastName: 'Jones', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 85, heightInches: 76, sourceUrl: 'https://www.maxpreps.com/fl/fort-lauderdale/calvary-christian-academy-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_calvary_christian_fl', firstName: 'Jacob', lastName: 'Zhu', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightInches: 72, sourceUrl: 'https://www.maxpreps.com/fl/fort-lauderdale/calvary-christian-academy-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_calvary_christian_fl', firstName: 'Nick', lastName: 'Guida', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightInches: 76, sourceUrl: 'https://www.maxpreps.com/fl/fort-lauderdale/calvary-christian-academy-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_calvary_christian_fl', firstName: 'Kameron', lastName: 'McCall', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightInches: 78, sourceUrl: 'https://www.maxpreps.com/fl/fort-lauderdale/calvary-christian-academy-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_calvary_christian_fl', firstName: 'Jadus', lastName: 'Sorhaindo', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 82, heightInches: 80, sourceUrl: 'https://www.maxpreps.com/fl/fort-lauderdale/calvary-christian-academy-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_calvary_christian_fl', firstName: 'Xavier', lastName: 'Lebron', position: 'PG', classYear: 'SO', gradYear: 2028, estimatedOvr: 81, heightInches: 72, sourceUrl: 'https://www.maxpreps.com/fl/fort-lauderdale/calvary-christian-academy-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Archbishop Stepinac (NY) — 10 verified (COMPLETE_VERIFIED, MaxPreps / CHSAA 2025-26)
  { schoolId: 'hs_archbishop_stepinac_ny', firstName: 'Jasiah', lastName: 'Jervis', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 92, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/ny/white-plains/archbishop-stepinac-crusaders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_archbishop_stepinac_ny', firstName: 'Adonis', lastName: 'Ratliff', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 91, heightInches: 81, sourceUrl: 'https://www.maxpreps.com/ny/white-plains/archbishop-stepinac-crusaders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_archbishop_stepinac_ny', firstName: 'Darius', lastName: 'Ratliff', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 91, heightInches: 82, sourceUrl: 'https://www.maxpreps.com/ny/white-plains/archbishop-stepinac-crusaders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_archbishop_stepinac_ny', firstName: 'Jack', lastName: 'Coco', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightInches: 72, sourceUrl: 'https://www.maxpreps.com/ny/white-plains/archbishop-stepinac-crusaders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_archbishop_stepinac_ny', firstName: 'AndruwRay', lastName: 'Rosario', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightInches: 73, sourceUrl: 'https://www.maxpreps.com/ny/white-plains/archbishop-stepinac-crusaders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_archbishop_stepinac_ny', firstName: 'Patrice', lastName: 'Piquant', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightInches: 82, sourceUrl: 'https://www.maxpreps.com/ny/white-plains/archbishop-stepinac-crusaders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_archbishop_stepinac_ny', firstName: 'Larry', lastName: 'Jenkins', position: 'SG', classYear: 'SO', gradYear: 2028, estimatedOvr: 83, heightInches: 78, sourceUrl: 'https://www.maxpreps.com/ny/white-plains/archbishop-stepinac-crusaders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_archbishop_stepinac_ny', firstName: 'Elijah', lastName: 'Novotny', position: 'PF', classYear: 'SO', gradYear: 2028, estimatedOvr: 82, heightInches: 79, sourceUrl: 'https://www.maxpreps.com/ny/white-plains/archbishop-stepinac-crusaders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_archbishop_stepinac_ny', firstName: 'Ethan', lastName: 'Riullano', position: 'PG', classYear: 'FR', gradYear: 2029, estimatedOvr: 80, heightInches: 73, sourceUrl: 'https://www.maxpreps.com/ny/white-plains/archbishop-stepinac-crusaders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_archbishop_stepinac_ny', firstName: 'Tristan', lastName: 'Robinson', position: 'SG', classYear: 'FR', gradYear: 2029, estimatedOvr: 80, heightInches: 74, sourceUrl: 'https://www.maxpreps.com/ny/white-plains/archbishop-stepinac-crusaders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // St. John Bosco (CA) — 13 verified (COMPLETE_VERIFIED, Bosco Athletics 2025-26)
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'Chace', lastName: 'Patterson', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 88, heightInches: 76, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'David', lastName: 'Conerly', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 87, heightInches: 79, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'King', lastName: 'Harris', position: 'PG', classYear: 'FR', gradYear: 2029, estimatedOvr: 85, heightInches: 74, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'Sean', lastName: 'Monroe', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightInches: 70, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'Aaron', lastName: 'Anderson', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 84, heightInches: 76, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'Dominic', lastName: 'Dunn', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightInches: 74, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'Bryce', lastName: 'Bible', position: 'PF', classYear: 'FR', gradYear: 2029, estimatedOvr: 84, heightInches: 80, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'Travon', lastName: 'Gail', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightInches: 79, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'William', lastName: 'Hazelrig', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightInches: 79, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'Jacob', lastName: 'Aldridge', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 82, heightInches: 75, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'Jaxson', lastName: 'Chevalier', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 81, heightInches: 72, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'Cyril', lastName: 'Botros', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 81, heightInches: 72, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },
  { schoolId: 'hs_st_john_bosco_ca', firstName: 'Joem', lastName: 'Fidello', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 80, heightInches: 70, sourceUrl: 'https://boscoathletics.org/', dataStatus: 'VERIFIED_OFFICIAL' },

  // AZ Compass Prep (AZ) — 11 verified (COMPLETE_VERIFIED, EYBL Scholastic / MaxPreps 2025-26)
  { schoolId: 'hs_az_compass_az', firstName: 'Kalek', lastName: 'House', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 89, heightInches: 75, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_az_compass_az', firstName: 'Kaden', lastName: 'House', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 89, heightInches: 77, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_az_compass_az', firstName: 'Quincy', lastName: 'Wadley', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightInches: 77, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_az_compass_az', firstName: 'DeMarcus', lastName: 'Henry', position: 'SF', classYear: 'JR', gradYear: 2027, estimatedOvr: 88, heightInches: 80, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_az_compass_az', firstName: 'Elijah', lastName: 'Summers', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightInches: 79, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_az_compass_az', firstName: 'Oliver', lastName: 'Bishop', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 85, heightInches: 83, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_az_compass_az', firstName: 'Alex', lastName: 'Ensor', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightInches: 85, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_az_compass_az', firstName: 'Rajan', lastName: 'Roberts', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightInches: 73, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_az_compass_az', firstName: 'Willie', lastName: 'Piggott', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightInches: 76, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_az_compass_az', firstName: 'Tripp', lastName: 'Haywood', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightInches: 76, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_az_compass_az', firstName: 'Malachi', lastName: 'Kaffey', position: 'PG', classYear: 'SO', gradYear: 2028, estimatedOvr: 82, heightInches: 72, sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },

  // Wasatch Academy (UT) — 12 verified (COMPLETE_VERIFIED, Nike EYBL Scholastic 2025-26)
  { schoolId: 'hs_wasatch_academy_ut', firstName: 'Junior', lastName: 'County', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_wasatch_academy_ut', firstName: 'Katrelle', lastName: 'Harmon', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_wasatch_academy_ut', firstName: 'Chidi', lastName: 'Nwigwe', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 87, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_wasatch_academy_ut', firstName: 'Medard', lastName: 'Dabire', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_wasatch_academy_ut', firstName: 'Joel', lastName: 'Dalzon', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_wasatch_academy_ut', firstName: 'Bernardo', lastName: 'Ferreira', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_wasatch_academy_ut', firstName: 'Jayden', lastName: 'Johnson', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_wasatch_academy_ut', firstName: 'Vuk', lastName: 'Lazarevic', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, nationality: 'Serbian', heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_wasatch_academy_ut', firstName: 'Manu', lastName: 'Manciel', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_wasatch_academy_ut', firstName: 'Damir', lastName: 'Volzhyn', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_wasatch_academy_ut', firstName: 'Mana', lastName: 'Winitana', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 82, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_wasatch_academy_ut', firstName: 'Strahinja', lastName: 'Zelic', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, nationality: 'Serbian', heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },

  // La Lumiere (IN) — 12 verified (COMPLETE_VERIFIED, Nike EYBL Scholastic 2025-26)
  { schoolId: 'hs_la_lumiere_in', firstName: 'Jonathan', lastName: 'Sanderson', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_la_lumiere_in', firstName: 'Devin', lastName: 'Cleveland', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_la_lumiere_in', firstName: 'Jacob', lastName: 'Webber', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_la_lumiere_in', firstName: 'Rivers', lastName: 'Knight', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_la_lumiere_in', firstName: 'Peyton', lastName: 'Kemp', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_la_lumiere_in', firstName: 'Gabe', lastName: 'Weis', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_la_lumiere_in', firstName: 'Ferlandes', lastName: 'Wright', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_la_lumiere_in', firstName: 'Charlie', lastName: 'Yalden', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_la_lumiere_in', firstName: 'Gan-Erdene', lastName: 'Solongo', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, nationality: 'Mongolian', heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_la_lumiere_in', firstName: 'Cuba', lastName: 'Smith', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_la_lumiere_in', firstName: 'Ben', lastName: 'Levy', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 82, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_la_lumiere_in', firstName: 'Will', lastName: 'Chang', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 81, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },

  // Christ School (NC) — 13 verified (COMPLETE_VERIFIED, Nike EYBL Scholastic 2025-26)
  { schoolId: 'hs_christ_school_nc', firstName: 'Kingston', lastName: 'Whitty', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_christ_school_nc', firstName: 'Trevor', lastName: 'Manhertz', position: 'SF', classYear: 'JR', gradYear: 2027, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_christ_school_nc', firstName: 'Dacen', lastName: 'Petty', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_christ_school_nc', firstName: 'Tyler', lastName: 'Jones', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_christ_school_nc', firstName: 'Koen', lastName: 'Booker', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_christ_school_nc', firstName: 'Skyler', lastName: 'Ellis', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_christ_school_nc', firstName: 'Micah', lastName: 'Goodlow', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_christ_school_nc', firstName: 'Job', lastName: 'Gresham', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_christ_school_nc', firstName: 'Hudson', lastName: 'Hatch', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 82, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_christ_school_nc', firstName: 'Jeremy', lastName: 'Horton', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 82, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_christ_school_nc', firstName: 'B.J.', lastName: 'Houston', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 82, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_christ_school_nc', firstName: 'William', lastName: 'Robinson', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 82, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_christ_school_nc', firstName: 'Dylan', lastName: 'Twitty', position: 'SF', classYear: 'SO', gradYear: 2028, estimatedOvr: 81, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },

  // Link Academy (MO) — 8 verified (Nike EYBL Scholastic 2025-26)
  { schoolId: 'hs_link_academy_mo', firstName: 'Tajh', lastName: 'Ariza', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 92, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_link_academy_mo', firstName: 'Davion', lastName: 'Thompson', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 90, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_link_academy_mo', firstName: 'Luca', lastName: 'Foster', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_link_academy_mo', firstName: 'Carlos', lastName: 'Medlock Jr.', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_link_academy_mo', firstName: 'Cameron', lastName: 'Barnes', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 87, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_link_academy_mo', firstName: 'Keonte', lastName: 'Greybear', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_link_academy_mo', firstName: 'Akshay', lastName: 'Setti', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_link_academy_mo', firstName: 'Wyatt', lastName: 'Clemence', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },

  // SPIRE Academy (OH) — 8 verified (Nike EYBL Scholastic 2025-26)
  { schoolId: 'hs_spire_academy_oh', firstName: 'King', lastName: 'Gibson', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 91, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_spire_academy_oh', firstName: 'Alexander', lastName: 'Constanza', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 90, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_spire_academy_oh', firstName: 'Tarris', lastName: 'Bouie', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 89, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_spire_academy_oh', firstName: 'Aiden', lastName: 'Derkack', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_spire_academy_oh', firstName: 'Darrell', lastName: 'Davis', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_spire_academy_oh', firstName: 'Jaylan', lastName: 'Mitchell', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_spire_academy_oh', firstName: 'Anthony', lastName: 'Goring', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_spire_academy_oh', firstName: 'Aidan', lastName: 'Dayco-Green', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },

  // CIA Bella Vista (AZ) — 8 verified (Nike EYBL Scholastic 2025-26)
  { schoolId: 'hs_cia_bella_vista_az', firstName: 'Miles', lastName: 'Sadler', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 89, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cia_bella_vista_az', firstName: 'Aliou', lastName: 'Dioum', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cia_bella_vista_az', firstName: 'Amoi', lastName: 'Dut', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cia_bella_vista_az', firstName: 'Liam', lastName: 'Mitakaro', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cia_bella_vista_az', firstName: 'Jalen', lastName: 'White', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cia_bella_vista_az', firstName: 'Mohamed', lastName: 'Ndau', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cia_bella_vista_az', firstName: 'Gildas', lastName: 'Gimmenez', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cia_bella_vista_az', firstName: 'Lyris', lastName: 'Robinson', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },

  // CATS Academy (MA) — 8 verified (Nike EYBL Scholastic 2025-26)
  { schoolId: 'hs_cats_academy_ma', firstName: 'Ater Make', lastName: 'Bol', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cats_academy_ma', firstName: 'Valdis', lastName: 'Valters', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, nationality: 'Latvian', heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cats_academy_ma', firstName: 'Jaxson', lastName: 'Terry', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cats_academy_ma', firstName: 'Cheick-Oumar', lastName: 'Fadiga', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cats_academy_ma', firstName: 'Josiah', lastName: 'Adamson', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cats_academy_ma', firstName: 'Nicolas', lastName: 'Mitrovic', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cats_academy_ma', firstName: 'Desmond', lastName: 'Bellot Jr.', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },
  { schoolId: 'hs_cats_academy_ma', firstName: 'Avery', lastName: 'Council', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://nikeeyblscholastic.com/', dataStatus: 'VERIFIED_LEAGUE_SOURCE' },

  // Dynamic Prep (TX) — 3 verified (MaxPreps 2025-26)
  { schoolId: 'hs_dynamic_prep_tx', firstName: 'Dakari', lastName: 'Spear', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 90, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/tx/irving/dynamic-prep-bears/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_dynamic_prep_tx', firstName: 'Kamden', lastName: 'McGilveary', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/tx/irving/dynamic-prep-bears/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_dynamic_prep_tx', firstName: 'David', lastName: 'Baliraine', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 87, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/tx/irving/dynamic-prep-bears/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Rainier Beach (WA) — 11 verified (COMPLETE_VERIFIED, MaxPreps 2025-26)
  { schoolId: 'hs_rainier_beach_wa', firstName: 'Tyran', lastName: 'Stokes', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 95, heightInches: 80, sourceUrl: 'https://www.maxpreps.com/wa/seattle/rainier-beach-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_rainier_beach_wa', firstName: 'JJ', lastName: 'Crawford', position: 'SG', classYear: 'FR', gradYear: 2029, estimatedOvr: 86, heightInches: 76, sourceUrl: 'https://www.maxpreps.com/wa/seattle/rainier-beach-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_rainier_beach_wa', firstName: 'Micah', lastName: 'Ili-Meneese', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 85, heightInches: 76, sourceUrl: 'https://www.maxpreps.com/wa/seattle/rainier-beach-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_rainier_beach_wa', firstName: 'Marques', lastName: 'Ili-Meneese', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightInches: 76, sourceUrl: 'https://www.maxpreps.com/wa/seattle/rainier-beach-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_rainier_beach_wa', firstName: 'Wesley', lastName: 'Armstrong', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 84, heightInches: 78, sourceUrl: 'https://www.maxpreps.com/wa/seattle/rainier-beach-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_rainier_beach_wa', firstName: 'Kam', lastName: 'Babbs', position: 'SF', classYear: 'JR', gradYear: 2027, estimatedOvr: 84, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/wa/seattle/rainier-beach-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_rainier_beach_wa', firstName: 'Tariq', lastName: 'Shabazz', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightInches: 72, sourceUrl: 'https://www.maxpreps.com/wa/seattle/rainier-beach-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_rainier_beach_wa', firstName: 'Achillies', lastName: 'Reyna', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightInches: 79, sourceUrl: 'https://www.maxpreps.com/wa/seattle/rainier-beach-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_rainier_beach_wa', firstName: 'Louis', lastName: 'Harris', position: 'PF', classYear: 'FR', gradYear: 2029, estimatedOvr: 82, heightInches: 80, sourceUrl: 'https://www.maxpreps.com/wa/seattle/rainier-beach-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_rainier_beach_wa', firstName: 'Knowledge', lastName: 'Wright', position: 'PG', classYear: 'SO', gradYear: 2028, estimatedOvr: 81, heightInches: 68, sourceUrl: 'https://www.maxpreps.com/wa/seattle/rainier-beach-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_rainier_beach_wa', firstName: 'Gavin', lastName: 'Guillermo-Juangco', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 80, heightInches: 71, sourceUrl: 'https://www.maxpreps.com/wa/seattle/rainier-beach-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Sunnyslope (AZ) — 9 verified (AZPreps365 2025-26)
  { schoolId: 'hs_sunnyslope_az', firstName: 'Rider', lastName: 'Portela', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 89, heightInches: 78, sourceUrl: 'https://www.azpreps365.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sunnyslope_az', firstName: 'Darius', lastName: 'Wabbington', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 89, heightInches: 82, sourceUrl: 'https://www.azpreps365.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sunnyslope_az', firstName: 'Cristian', lastName: 'Simmons', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 87, heightInches: 79, sourceUrl: 'https://www.azpreps365.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sunnyslope_az', firstName: 'Delton', lastName: 'Prescott', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 87, heightInches: 71, sourceUrl: 'https://www.azpreps365.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sunnyslope_az', firstName: 'Nash', lastName: 'Parmley', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightInches: 79, sourceUrl: 'https://www.azpreps365.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sunnyslope_az', firstName: 'Drakes', lastName: 'Arvizu', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightInches: 73, sourceUrl: 'https://www.azpreps365.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sunnyslope_az', firstName: 'Jaylin', lastName: 'Ideran', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightInches: 74, sourceUrl: 'https://www.azpreps365.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sunnyslope_az', firstName: 'Kadin', lastName: 'Williams', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 82, heightInches: 75, sourceUrl: 'https://www.azpreps365.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_sunnyslope_az', firstName: 'Cassius', lastName: 'Fischer', position: 'PG', classYear: 'SO', gradYear: 2028, estimatedOvr: 80, heightInches: 70, sourceUrl: 'https://www.azpreps365.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Gonzaga College High School (DC) — 15 verified (COMPLETE_VERIFIED, MaxPreps 2025-26)
  { schoolId: 'hs_gonzaga_dc', firstName: 'Allen', lastName: 'Mbuyamba', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 87, heightInches: 76, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Matthew', lastName: 'Wilbon', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightInches: 76, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Patrick', lastName: 'Shime', position: 'SF', classYear: 'SO', gradYear: 2028, estimatedOvr: 85, heightInches: 80, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Dave', lastName: 'Mbuyamba', position: 'PF', classYear: 'SO', gradYear: 2028, estimatedOvr: 85, heightInches: 79, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Jahlil', lastName: 'Waheed', position: 'SG', classYear: 'SO', gradYear: 2028, estimatedOvr: 84, heightInches: 78, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Jack', lastName: 'Lynch', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 84, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Phinn', lastName: 'BonSalle', position: 'SF', classYear: 'JR', gradYear: 2027, estimatedOvr: 84, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Chase', lastName: 'Peterson', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightInches: 71, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Tj', lastName: 'Farrington', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightInches: 68, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Chase', lastName: 'Hogg', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 82, heightInches: 71, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Jacob', lastName: 'Williams', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 82, heightInches: 73, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Aiden', lastName: 'Williams', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 81, heightInches: 68, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Matteo', lastName: 'Jones', position: 'SG', classYear: 'SO', gradYear: 2028, estimatedOvr: 81, heightInches: 73, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Axton', lastName: 'Scott', position: 'SG', classYear: 'FR', gradYear: 2029, estimatedOvr: 80, heightInches: 73, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_gonzaga_dc', firstName: 'Dylan', lastName: 'Higginbotham', position: 'PG', classYear: 'FR', gradYear: 2029, estimatedOvr: 79, heightInches: 69, sourceUrl: 'https://www.maxpreps.com/dc/washington/gonzaga-eagles/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // DeMatha Catholic (MD) — 9 verified (DMV Hoops Live 2025-26)
  { schoolId: 'hs_dematha_md', firstName: 'Ashton', lastName: 'Meeks', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 89, heightInches: 72, sourceUrl: 'https://www.dematha.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_dematha_md', firstName: 'Jared', lastName: 'Jeffers', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 88, heightInches: 82, sourceUrl: 'https://www.dematha.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_dematha_md', firstName: 'Danny', lastName: 'Abass', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 87, heightInches: 80, sourceUrl: 'https://www.dematha.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_dematha_md', firstName: 'Jordan', lastName: 'Stevens', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightInches: 77, sourceUrl: 'https://www.dematha.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_dematha_md', firstName: 'Jaden', lastName: 'Shoultz', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightInches: 76, sourceUrl: 'https://www.dematha.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_dematha_md', firstName: 'Jonathan', lastName: 'Farley', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 85, heightInches: 78, sourceUrl: 'https://www.dematha.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_dematha_md', firstName: 'Jaylen', lastName: 'Ortiz-Olfus', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightInches: 72, sourceUrl: 'https://www.dematha.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_dematha_md', firstName: 'Major', lastName: 'Jones', position: 'PG', classYear: 'SO', gradYear: 2028, estimatedOvr: 82, heightInches: 70, sourceUrl: 'https://www.dematha.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_dematha_md', firstName: 'Isa', lastName: 'Camp', position: 'PG', classYear: 'SO', gradYear: 2028, estimatedOvr: 81, heightInches: 68, sourceUrl: 'https://www.dematha.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Harvard-Westlake (CA) — 9 verified (CIF-SS / MaxPreps 2025-26)
  { schoolId: 'hs_harvard_westlake_ca', firstName: 'Pierce', lastName: 'Thompson', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/ca/studio-city/harvard-westlake-wolverines/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_harvard_westlake_ca', firstName: 'Jackson', lastName: 'Thomas', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/ca/studio-city/harvard-westlake-wolverines/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_harvard_westlake_ca', firstName: 'Cole', lastName: 'Holden', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightInches: 75, sourceUrl: 'https://www.maxpreps.com/ca/studio-city/harvard-westlake-wolverines/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_harvard_westlake_ca', firstName: 'Dominic', lastName: 'Fontenette', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/studio-city/harvard-westlake-wolverines/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_harvard_westlake_ca', firstName: 'Joseph', lastName: 'Sterling', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/studio-city/harvard-westlake-wolverines/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_harvard_westlake_ca', firstName: 'Alex', lastName: 'Floyd', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/studio-city/harvard-westlake-wolverines/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_harvard_westlake_ca', firstName: 'Miles', lastName: 'Dodson', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/studio-city/harvard-westlake-wolverines/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_harvard_westlake_ca', firstName: 'Dekoda', lastName: 'Ray', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/studio-city/harvard-westlake-wolverines/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_harvard_westlake_ca', firstName: 'Nairobi', lastName: 'Ebi', position: 'PF', classYear: 'FR', gradYear: 2029, estimatedOvr: 82, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/studio-city/harvard-westlake-wolverines/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Mater Dei (CA) — 11 verified (COMPLETE_VERIFIED, Mater Dei Athletics / MaxPreps 2025-26)
  { schoolId: 'hs_mater_dei_ca', firstName: 'Clancy', lastName: 'Cervenak', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/santa-ana/mater-dei-monarchs/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mater_dei_ca', firstName: 'Evan', lastName: 'Harnett', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/santa-ana/mater-dei-monarchs/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mater_dei_ca', firstName: 'Weston', lastName: 'Van Niekerk', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/santa-ana/mater-dei-monarchs/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mater_dei_ca', firstName: 'Brandon', lastName: 'Cortez', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/santa-ana/mater-dei-monarchs/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mater_dei_ca', firstName: 'Andy', lastName: 'Peng', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/santa-ana/mater-dei-monarchs/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mater_dei_ca', firstName: 'Noah', lastName: 'Brennan', position: 'C', classYear: 'SO', gradYear: 2028, estimatedOvr: 84, heightInches: 79, sourceUrl: 'https://www.maxpreps.com/ca/santa-ana/mater-dei-monarchs/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mater_dei_ca', firstName: 'Jackson', lastName: 'Mooney', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/santa-ana/mater-dei-monarchs/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mater_dei_ca', firstName: 'Miles', lastName: 'Mekdara', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/santa-ana/mater-dei-monarchs/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mater_dei_ca', firstName: 'Leo', lastName: 'Carbayo', position: 'SF', classYear: 'JR', gradYear: 2027, estimatedOvr: 82, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/santa-ana/mater-dei-monarchs/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mater_dei_ca', firstName: 'Cruz', lastName: 'Putnam', position: 'PG', classYear: 'SO', gradYear: 2028, estimatedOvr: 82, heightInches: 71, sourceUrl: 'https://www.maxpreps.com/ca/santa-ana/mater-dei-monarchs/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mater_dei_ca', firstName: 'Jack', lastName: 'Vukovic', position: 'PF', classYear: 'FR', gradYear: 2029, estimatedOvr: 81, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ca/santa-ana/mater-dei-monarchs/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // North Crowley (TX) — 7 verified (UIL Texas 2025-26)
  { schoolId: 'hs_north_crowley_tx', firstName: 'Isaak', lastName: 'Hayes', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightInches: 72, sourceUrl: 'https://www.uiltexas.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_north_crowley_tx', firstName: 'Amaurie', lastName: 'Hall', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 87, heightInches: 79, sourceUrl: 'https://www.uiltexas.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_north_crowley_tx', firstName: 'Dontre', lastName: 'Grandberry', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightInches: 73, sourceUrl: 'https://www.uiltexas.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_north_crowley_tx', firstName: 'Tiylyan', lastName: 'Harris', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightInches: 73, sourceUrl: 'https://www.uiltexas.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_north_crowley_tx', firstName: 'Robert', lastName: 'Ferguson', position: 'SF', classYear: 'FR', gradYear: 2029, estimatedOvr: 84, heightInches: 76, sourceUrl: 'https://www.uiltexas.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_north_crowley_tx', firstName: 'Kyran', lastName: 'Anderson', position: 'SG', classYear: 'FR', gradYear: 2029, estimatedOvr: 83, heightInches: 72, sourceUrl: 'https://www.uiltexas.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_north_crowley_tx', firstName: 'Kaelan', lastName: 'Anderson', position: 'PG', classYear: 'FR', gradYear: 2029, estimatedOvr: 82, heightInches: 71, sourceUrl: 'https://www.uiltexas.org/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Bartlett (TN) — 8 verified (TSSAA / MaxPreps 2025-26)
  { schoolId: 'hs_bartlett_tn', firstName: 'Ethan', lastName: 'Gatewood', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightInches: 79, sourceUrl: 'https://www.maxpreps.com/tn/bartlett/bartlett-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_bartlett_tn', firstName: 'Amaury', lastName: 'St. Ann', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/tn/bartlett/bartlett-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_bartlett_tn', firstName: 'Barry', lastName: 'Byears', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 84, heightInches: 73, sourceUrl: 'https://www.maxpreps.com/tn/bartlett/bartlett-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_bartlett_tn', firstName: 'Cooper', lastName: 'Tierce', position: 'PG', classYear: 'SO', gradYear: 2028, estimatedOvr: 83, heightInches: 74, sourceUrl: 'https://www.maxpreps.com/tn/bartlett/bartlett-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_bartlett_tn', firstName: 'Chase', lastName: 'Henry', position: 'SF', classYear: 'SO', gradYear: 2028, estimatedOvr: 83, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/tn/bartlett/bartlett-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_bartlett_tn', firstName: 'Pierce', lastName: 'Washington', position: 'SF', classYear: 'SO', gradYear: 2028, estimatedOvr: 83, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/tn/bartlett/bartlett-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_bartlett_tn', firstName: 'Kaleb', lastName: 'Taylor', position: 'PF', classYear: 'FR', gradYear: 2029, estimatedOvr: 82, heightInches: 77, sourceUrl: 'https://www.maxpreps.com/tn/bartlett/bartlett-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_bartlett_tn', firstName: 'Eli', lastName: 'Turner', position: 'C', classYear: 'FR', gradYear: 2029, estimatedOvr: 82, heightInches: 78, sourceUrl: 'https://www.maxpreps.com/tn/bartlett/bartlett-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Principia (MO) — 6 verified (MaxPreps 2025-26)
  { schoolId: 'hs_principia_mo', firstName: 'Ron', lastName: 'Henry', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/mo/st-louis/principia-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_principia_mo', firstName: 'Sekou', lastName: 'Cisse', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/mo/st-louis/principia-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_principia_mo', firstName: 'Colton', lastName: 'Walters', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/mo/st-louis/principia-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_principia_mo', firstName: 'Wyatt', lastName: 'Slay', position: 'SF', classYear: 'JR', gradYear: 2027, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/mo/st-louis/principia-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_principia_mo', firstName: 'Majok', lastName: 'Ater', position: 'PF', classYear: 'FR', gradYear: 2029, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/mo/st-louis/principia-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_principia_mo', firstName: 'Piotr', lastName: 'Rychlewski', position: 'SG', classYear: 'FR', gradYear: 2029, estimatedOvr: 83, nationality: 'Polish', heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/mo/st-louis/principia-panthers/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Mt. Vernon (IN) — 6 verified (MaxPreps 2025-26)
  { schoolId: 'hs_mt_vernon_in', firstName: 'Luke', lastName: 'Ertel', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/in/fortville/mt-vernon-marauders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mt_vernon_in', firstName: 'Amari', lastName: 'Smith', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/in/fortville/mt-vernon-marauders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mt_vernon_in', firstName: 'Ben', lastName: 'Schaeffer', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/in/fortville/mt-vernon-marauders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mt_vernon_in', firstName: 'Jayden', lastName: 'Fentress', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/in/fortville/mt-vernon-marauders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mt_vernon_in', firstName: 'Mason', lastName: 'Meyer', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/in/fortville/mt-vernon-marauders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_mt_vernon_in', firstName: 'Owen', lastName: 'Daugherty', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 83, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/in/fortville/mt-vernon-marauders/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Wheeler (GA) — 5 verified (MaxPreps 2025-26)
  { schoolId: 'hs_wheeler_ga', firstName: 'Colben', lastName: 'Landrew', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 89, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ga/marietta/wheeler-wildcats/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_wheeler_ga', firstName: 'Jaron', lastName: 'Saulsberry', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 87, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ga/marietta/wheeler-wildcats/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_wheeler_ga', firstName: 'Kevin', lastName: 'Savage', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 87, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ga/marietta/wheeler-wildcats/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_wheeler_ga', firstName: 'Lamarrion', lastName: 'Lewis', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ga/marietta/wheeler-wildcats/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_wheeler_ga', firstName: 'LJ', lastName: 'Montoban', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/ga/marietta/wheeler-wildcats/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Wisconsin Lutheran (WI) — 5 verified (MaxPreps 2025-26)
  { schoolId: 'hs_wisconsin_lutheran_wi', firstName: 'Kager', lastName: 'Knueppel', position: 'SF', classYear: 'JR', gradYear: 2027, estimatedOvr: 88, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/wi/milwaukee/wisconsin-lutheran-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_wisconsin_lutheran_wi', firstName: 'Kyree', lastName: 'Carter', position: 'PG', classYear: 'SR', gradYear: 2026, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/wi/milwaukee/wisconsin-lutheran-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_wisconsin_lutheran_wi', firstName: 'Riley', lastName: 'Walz', position: 'SG', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/wi/milwaukee/wisconsin-lutheran-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_wisconsin_lutheran_wi', firstName: 'Christian', lastName: 'Young', position: 'PF', classYear: 'SR', gradYear: 2026, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/wi/milwaukee/wisconsin-lutheran-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_wisconsin_lutheran_wi', firstName: 'Caden', lastName: 'McGowan', position: 'C', classYear: 'SR', gradYear: 2026, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/wi/milwaukee/wisconsin-lutheran-vikings/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Greensboro Day (NC) — 5 verified (Greensboro News & Record / NCISAA 2025-26)
  { schoolId: 'hs_greensboro_day_nc', firstName: 'Grant', lastName: 'Duggins', position: 'SF', classYear: 'SR', gradYear: 2026, estimatedOvr: 87, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/nc/greensboro/greensboro-day-bengals/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_greensboro_day_nc', firstName: 'Micah', lastName: 'Gunter', position: 'PG', classYear: 'JR', gradYear: 2027, estimatedOvr: 86, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/nc/greensboro/greensboro-day-bengals/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_greensboro_day_nc', firstName: 'Andrew', lastName: 'Juergens', position: 'SG', classYear: 'JR', gradYear: 2027, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/nc/greensboro/greensboro-day-bengals/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_greensboro_day_nc', firstName: 'Mason', lastName: 'Robinson', position: 'PF', classYear: 'JR', gradYear: 2027, estimatedOvr: 85, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/nc/greensboro/greensboro-day-bengals/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { schoolId: 'hs_greensboro_day_nc', firstName: 'Thomas', lastName: 'Bowes', position: 'C', classYear: 'JR', gradYear: 2027, estimatedOvr: 84, heightDisplayOverride: 'Not Listed', sourceUrl: 'https://www.maxpreps.com/nc/greensboro/greensboro-day-bengals/basketball/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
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
    school.rosterCompleteness =
      verifiedList.length >= 10
        ? 'COMPLETE_VERIFIED'
        : verifiedList.length > 0
        ? 'ROSTER_VERIFIED_PARTIAL_FIELDS'
        : 'ROSTER_UNAVAILABLE';
    school.rosterAuditStatus =
      verifiedList.length >= 10
        ? 'verified_complete'
        : verifiedList.length > 0
        ? 'verified_partial'
        : 'roster_unavailable';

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
        lastVerifiedAt: '2026-04-15',
        fatigue: 0,
        recentForm: 0,
        injury: null,
        seasonStats: emptyStats(),
        careerStats: emptyStats(),
      };
    });

    // Ensure every school has at least a balanced 10-player simulation rotation (clearly labeled GENERATED_SIMULATION)
    const targetSlots: Position[] = ['PG', 'SG', 'SF', 'PF', 'C', 'PG', 'SG', 'SF', 'PF', 'C'];
    const neededPositions: Position[] = [];
    const counts: Record<Position, number> = { PG: 0, SG: 0, SF: 0, PF: 0, C: 0 };
    usedPositions.forEach((p) => { counts[p]++; });

    for (const pos of targetSlots) {
      if (usedPositions.length + neededPositions.length >= 10) break;
      if (counts[pos] === 0) {
        neededPositions.push(pos);
        counts[pos]++;
      }
    }
    let fillIdx = 0;
    while (usedPositions.length + neededPositions.length < 10) {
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
