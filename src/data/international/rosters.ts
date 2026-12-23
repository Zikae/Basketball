import { applyArchetype, ARCHETYPES_BY_POSITION, classifyDynamicArchetype } from '../archetypes';
import { evaluateBadges } from '../badges';
import { calculateOverallRating } from '../../engine/ratings/overall';
import {
  DataStatus,
  InternationalClub,
  Player,
  PlayerSeasonStats,
  Position,
} from '../../types/basketball';

export interface VerifiedIntlPlayerSeed {
  clubId: string;
  firstName: string;
  lastName: string;
  position: Position;
  age: number;
  nationality: string;
  estimatedOvr: number; // INTL_SIM_OVR context (estimated simulation rating, never NBA 2K OVR)
  heightInches?: number;
  sourceUrl: string;
  dataStatus: DataStatus;
}

/**
 * Verified 2025–26 international pro club rosters retrieved from EuroLeague Official,
 * NBL Official, B.League, RealGM, Eurobasket, and Latinbasket (snapshot 2026-12-22).
 * All individual attributes & OVR are explicitly labeled `ESTIMATED` (`INTL_SIM_OVR`).
 */
export const VERIFIED_INTL_PLAYERS: VerifiedIntlPlayerSeed[] = [
  // Olympiacos Piraeus (2025-26 EuroLeague Champions)
  { clubId: 'club_olympiacos_gr', firstName: 'Sasha', lastName: 'Vezenkov', position: 'PF', age: 30, nationality: 'Bulgarian', estimatedOvr: 92, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_olympiacos_gr', firstName: 'Evan', lastName: 'Fournier', position: 'SG', age: 33, nationality: 'French', estimatedOvr: 89, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_olympiacos_gr', firstName: 'Thomas', lastName: 'Walkup', position: 'PG', age: 33, nationality: 'Greek', estimatedOvr: 85, heightInches: 76, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_olympiacos_gr', firstName: 'Nikola', lastName: 'Milutinov', position: 'C', age: 31, nationality: 'Serbian', estimatedOvr: 88, heightInches: 84, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_olympiacos_gr', firstName: 'Tyler', lastName: 'Dorsey', position: 'SG', age: 30, nationality: 'Greek', estimatedOvr: 84, heightInches: 77, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_olympiacos_gr', firstName: 'Kostas', lastName: 'Papanikolaou', position: 'SF', age: 35, nationality: 'Greek', estimatedOvr: 83, heightInches: 80, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_olympiacos_gr', firstName: 'Alec', lastName: 'Peters', position: 'PF', age: 30, nationality: 'American', estimatedOvr: 84, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_olympiacos_gr', firstName: 'Moustapha', lastName: 'Fall', position: 'C', age: 33, nationality: 'French', estimatedOvr: 84, heightInches: 86, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_olympiacos_gr', firstName: 'Monte', lastName: 'Morris', position: 'PG', age: 30, nationality: 'American', estimatedOvr: 85, heightInches: 74, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_olympiacos_gr', firstName: 'Tyson', lastName: 'Ward', position: 'SF', age: 28, nationality: 'American', estimatedOvr: 83, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },

  // Real Madrid
  { clubId: 'club_real_madrid_es', firstName: 'Facundo', lastName: 'Campazzo', position: 'PG', age: 34, nationality: 'Argentine', estimatedOvr: 90, heightInches: 70, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_real_madrid_es', firstName: 'Mario', lastName: 'Hezonja', position: 'SF', age: 30, nationality: 'Croatian', estimatedOvr: 90, heightInches: 80, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_real_madrid_es', firstName: 'Théo', lastName: 'Maledon', position: 'PG', age: 24, nationality: 'French', estimatedOvr: 87, heightInches: 76, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_real_madrid_es', firstName: 'Gabriel', lastName: 'Deck', position: 'SF', age: 30, nationality: 'Argentine', estimatedOvr: 86, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_real_madrid_es', firstName: 'Trey', lastName: 'Lyles', position: 'PF', age: 30, nationality: 'Canadian', estimatedOvr: 86, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_real_madrid_es', firstName: 'Chuma', lastName: 'Okeke', position: 'PF', age: 27, nationality: 'American', estimatedOvr: 84, heightInches: 79, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_real_madrid_es', firstName: 'Andrés', lastName: 'Feliz', position: 'PG', age: 28, nationality: 'Dominican', estimatedOvr: 83, heightInches: 74, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_real_madrid_es', firstName: 'Sergio', lastName: 'Llull', position: 'SG', age: 38, nationality: 'Spanish', estimatedOvr: 81, heightInches: 75, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_real_madrid_es', firstName: 'Alberto', lastName: 'Abalde', position: 'SG', age: 30, nationality: 'Spanish', estimatedOvr: 82, heightInches: 79, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_real_madrid_es', firstName: 'Izan', lastName: 'Almansa', position: 'C', age: 20, nationality: 'Spanish', estimatedOvr: 82, heightInches: 82, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },

  // Panathinaikos AKTOR Athens
  { clubId: 'club_panathinaikos_gr', firstName: 'Kendrick', lastName: 'Nunn', position: 'SG', age: 30, nationality: 'American', estimatedOvr: 92, heightInches: 75, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_panathinaikos_gr', firstName: 'T.J.', lastName: 'Shorts II', position: 'PG', age: 28, nationality: 'American', estimatedOvr: 89, heightInches: 69, sourceUrl: 'https://basketball.realgm.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_panathinaikos_gr', firstName: 'Mathias', lastName: 'Lessort', position: 'C', age: 30, nationality: 'French', estimatedOvr: 90, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_panathinaikos_gr', firstName: 'Kostas', lastName: 'Sloukas', position: 'PG', age: 35, nationality: 'Greek', estimatedOvr: 87, heightInches: 75, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_panathinaikos_gr', firstName: 'Juancho', lastName: 'Hernangómez', position: 'PF', age: 30, nationality: 'Spanish', estimatedOvr: 86, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_panathinaikos_gr', firstName: 'Cedi', lastName: 'Osman', position: 'SF', age: 30, nationality: 'Turkish', estimatedOvr: 86, heightInches: 79, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_panathinaikos_gr', firstName: 'Jerian', lastName: 'Grant', position: 'PG', age: 33, nationality: 'American', estimatedOvr: 84, heightInches: 76, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_panathinaikos_gr', firstName: 'Kostas', lastName: 'Mitoglou', position: 'PF', age: 29, nationality: 'Greek', estimatedOvr: 84, heightInches: 82, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_panathinaikos_gr', firstName: 'Marius', lastName: 'Grigonis', position: 'SG', age: 31, nationality: 'Lithuanian', estimatedOvr: 83, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_panathinaikos_gr', firstName: 'Nikos', lastName: 'Rogkavopoulos', position: 'SF', age: 24, nationality: 'Greek', estimatedOvr: 82, heightInches: 80, sourceUrl: 'https://basketball.realgm.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Fenerbahçe Beko Istanbul
  { clubId: 'club_fenerbahce_tr', firstName: 'Wade', lastName: 'Baldwin IV', position: 'PG', age: 29, nationality: 'American', estimatedOvr: 89, heightInches: 76, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_fenerbahce_tr', firstName: 'Talen', lastName: 'Horton-Tucker', position: 'SG', age: 25, nationality: 'American', estimatedOvr: 88, heightInches: 76, sourceUrl: 'https://basketball.realgm.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_fenerbahce_tr', firstName: 'Nigel', lastName: 'Hayes-Davis', position: 'PF', age: 31, nationality: 'American', estimatedOvr: 90, heightInches: 80, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_fenerbahce_tr', firstName: 'Marko', lastName: 'Gudurić', position: 'SG', age: 30, nationality: 'Serbian', estimatedOvr: 85, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_fenerbahce_tr', firstName: 'Bonzie', lastName: 'Colson', position: 'SF', age: 29, nationality: 'American', estimatedOvr: 85, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_fenerbahce_tr', firstName: 'Tarik', lastName: 'Biberović', position: 'SF', age: 24, nationality: 'Turkish', estimatedOvr: 84, heightInches: 79, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_fenerbahce_tr', firstName: 'Devon', lastName: 'Hall', position: 'SG', age: 30, nationality: 'American', estimatedOvr: 83, heightInches: 77, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_fenerbahce_tr', firstName: 'Nicolò', lastName: 'Melli', position: 'PF', age: 34, nationality: 'Italian', estimatedOvr: 83, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_fenerbahce_tr', firstName: 'Khem', lastName: 'Birch', position: 'C', age: 33, nationality: 'Canadian', estimatedOvr: 83, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_fenerbahce_tr', firstName: 'Artūrs', lastName: 'Žagars', position: 'PG', age: 25, nationality: 'Latvian', estimatedOvr: 82, heightInches: 75, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },

  // AS Monaco Basket
  { clubId: 'club_as_monaco_fr', firstName: 'Mike', lastName: 'James', position: 'PG', age: 35, nationality: 'American', estimatedOvr: 91, heightInches: 73, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_as_monaco_fr', firstName: 'Elie', lastName: 'Okobo', position: 'SG', age: 28, nationality: 'French', estimatedOvr: 87, heightInches: 75, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_as_monaco_fr', firstName: 'Alpha', lastName: 'Diallo', position: 'SF', age: 28, nationality: 'American', estimatedOvr: 88, heightInches: 79, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_as_monaco_fr', firstName: 'Daniel', lastName: 'Theis', position: 'C', age: 33, nationality: 'German', estimatedOvr: 86, heightInches: 80, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_as_monaco_fr', firstName: 'Jaron', lastName: 'Blossomgame', position: 'PF', age: 32, nationality: 'American', estimatedOvr: 84, heightInches: 79, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_as_monaco_fr', firstName: 'Matthew', lastName: 'Strazel', position: 'PG', age: 23, nationality: 'French', estimatedOvr: 83, heightInches: 72, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_as_monaco_fr', firstName: 'Nick', lastName: 'Calathes', position: 'PG', age: 36, nationality: 'Greek', estimatedOvr: 82, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_as_monaco_fr', firstName: 'Nemanja', lastName: 'Nedović', position: 'SG', age: 34, nationality: 'Serbian', estimatedOvr: 83, heightInches: 75, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_as_monaco_fr', firstName: 'Donatas', lastName: 'Motiejūnas', position: 'C', age: 35, nationality: 'Lithuanian', estimatedOvr: 82, heightInches: 84, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },

  // FC Barcelona
  { clubId: 'club_fc_barcelona_es', firstName: 'Tosan', lastName: 'Evbuomwan', position: 'PF', age: 24, nationality: 'British', estimatedOvr: 84, heightInches: 79, sourceUrl: 'https://www.eurohoops.net/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_fc_barcelona_es', firstName: 'Tyrese', lastName: 'Martin', position: 'SF', age: 26, nationality: 'American', estimatedOvr: 84, heightInches: 78, sourceUrl: 'https://www.eurohoops.net/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_fc_barcelona_es', firstName: 'Aleksander', lastName: 'Balcerowski', position: 'C', age: 25, nationality: 'Polish', estimatedOvr: 83, heightInches: 85, sourceUrl: 'https://www.eurohoops.net/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_fc_barcelona_es', firstName: 'Stanley', lastName: 'Umude', position: 'SG', age: 26, nationality: 'American', estimatedOvr: 83, heightInches: 78, sourceUrl: 'https://www.eurohoops.net/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_fc_barcelona_es', firstName: 'Umoja', lastName: 'Gibson', position: 'PG', age: 27, nationality: 'American', estimatedOvr: 82, heightInches: 73, sourceUrl: 'https://www.eurohoops.net/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Partizan Belgrade
  { clubId: 'club_partizan_rs', firstName: 'Carlik', lastName: 'Jones', position: 'PG', age: 28, nationality: 'South Sudanese', estimatedOvr: 87, heightInches: 73, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_partizan_rs', firstName: 'Shake', lastName: 'Milton', position: 'SG', age: 29, nationality: 'American', estimatedOvr: 86, heightInches: 77, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_partizan_rs', firstName: 'Sterling', lastName: 'Brown', position: 'SG', age: 30, nationality: 'American', estimatedOvr: 85, heightInches: 77, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_partizan_rs', firstName: 'Isaac', lastName: 'Bonga', position: 'SF', age: 26, nationality: 'German', estimatedOvr: 85, heightInches: 80, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_partizan_rs', firstName: 'Vanja', lastName: 'Marinković', position: 'SG', age: 28, nationality: 'Serbian', estimatedOvr: 83, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_partizan_rs', firstName: 'Lamar', lastName: 'Stevens', position: 'PF', age: 28, nationality: 'American', estimatedOvr: 84, heightInches: 79, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_partizan_rs', firstName: 'Kevarrius', lastName: 'Hayes', position: 'C', age: 28, nationality: 'American', estimatedOvr: 83, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_partizan_rs', firstName: 'Aleksej', lastName: 'Pokuševski', position: 'PF', age: 24, nationality: 'Serbian', estimatedOvr: 82, heightInches: 84, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },

  // Crvena Zvezda Belgrade
  { clubId: 'club_crvena_zvezda_rs', firstName: 'Codi', lastName: 'Miller-McIntyre', position: 'PG', age: 31, nationality: 'Bulgarian', estimatedOvr: 86, heightInches: 75, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_crvena_zvezda_rs', firstName: 'Chima', lastName: 'Moneke', position: 'PF', age: 29, nationality: 'Nigerian', estimatedOvr: 87, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_crvena_zvezda_rs', firstName: 'Jordan', lastName: 'Nwora', position: 'SF', age: 27, nationality: 'Nigerian', estimatedOvr: 86, heightInches: 80, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_crvena_zvezda_rs', firstName: 'Nikola', lastName: 'Kalinić', position: 'SF', age: 34, nationality: 'Serbian', estimatedOvr: 84, heightInches: 80, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_crvena_zvezda_rs', firstName: 'Semi', lastName: 'Ojeleye', position: 'PF', age: 31, nationality: 'American', estimatedOvr: 84, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_crvena_zvezda_rs', firstName: 'Johnathan', lastName: 'Motley', position: 'C', age: 30, nationality: 'American', estimatedOvr: 86, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_crvena_zvezda_rs', firstName: 'Joel', lastName: 'Bolomboy', position: 'C', age: 31, nationality: 'American', estimatedOvr: 85, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_crvena_zvezda_rs', firstName: 'Jared', lastName: 'Butler', position: 'PG', age: 25, nationality: 'American', estimatedOvr: 84, heightInches: 75, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },

  // Žalgiris Kaunas
  { clubId: 'club_zalgiris_lt', firstName: 'Sylvain', lastName: 'Francisco', position: 'PG', age: 28, nationality: 'French', estimatedOvr: 89, heightInches: 73, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_zalgiris_lt', firstName: 'Carsen', lastName: 'Edwards', position: 'SG', age: 27, nationality: 'American', estimatedOvr: 87, heightInches: 71, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_zalgiris_lt', firstName: 'Ąžuolas', lastName: 'Tubelis', position: 'PF', age: 23, nationality: 'Lithuanian', estimatedOvr: 86, heightInches: 82, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_zalgiris_lt', firstName: 'Moses', lastName: 'Wright', position: 'C', age: 27, nationality: 'American', estimatedOvr: 85, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_zalgiris_lt', firstName: 'Edgaras', lastName: 'Ulanovas', position: 'SF', age: 33, nationality: 'Lithuanian', estimatedOvr: 83, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_zalgiris_lt', firstName: 'Arnas', lastName: 'Butkevičius', position: 'SF', age: 33, nationality: 'Lithuanian', estimatedOvr: 82, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_zalgiris_lt', firstName: 'Laurynas', lastName: 'Birutis', position: 'C', age: 28, nationality: 'Lithuanian', estimatedOvr: 82, heightInches: 84, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_zalgiris_lt', firstName: 'Deividas', lastName: 'Sirvydis', position: 'SG', age: 25, nationality: 'Lithuanian', estimatedOvr: 82, heightInches: 80, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },

  // FC Bayern Munich
  { clubId: 'club_bayern_de', firstName: 'Rokas', lastName: 'Jokubaitis', position: 'PG', age: 25, nationality: 'Lithuanian', estimatedOvr: 86, heightInches: 76, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_bayern_de', firstName: 'Andreas', lastName: 'Obst', position: 'SG', age: 29, nationality: 'German', estimatedOvr: 85, heightInches: 75, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_bayern_de', firstName: 'Vladimir', lastName: 'Lučić', position: 'SF', age: 36, nationality: 'Serbian', estimatedOvr: 84, heightInches: 80, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_bayern_de', firstName: 'Johannes', lastName: 'Voigtmann', position: 'C', age: 33, nationality: 'German', estimatedOvr: 85, heightInches: 83, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_bayern_de', firstName: 'Oscar', lastName: 'da Silva', position: 'PF', age: 27, nationality: 'German', estimatedOvr: 83, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_bayern_de', firstName: 'MarJon', lastName: 'Beauchamp', position: 'SF', age: 25, nationality: 'American', estimatedOvr: 84, heightInches: 79, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_bayern_de', firstName: 'Johannes', lastName: 'Thiemann', position: 'PF', age: 31, nationality: 'German', estimatedOvr: 84, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_bayern_de', firstName: 'Justus', lastName: 'Hollatz', position: 'PG', age: 24, nationality: 'German', estimatedOvr: 81, heightInches: 75, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },

  // Anadolu Efes Istanbul
  { clubId: 'club_anadolu_efes_tr', firstName: 'Shane', lastName: 'Larkin', position: 'PG', age: 33, nationality: 'Turkish', estimatedOvr: 90, heightInches: 71, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_anadolu_efes_tr', firstName: 'Jordan', lastName: 'Loyd', position: 'SG', age: 32, nationality: 'American', estimatedOvr: 86, heightInches: 76, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_anadolu_efes_tr', firstName: 'Vincent', lastName: 'Poirier', position: 'C', age: 32, nationality: 'French', estimatedOvr: 87, heightInches: 84, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_anadolu_efes_tr', firstName: 'Isaïa', lastName: 'Cordinier', position: 'SF', age: 29, nationality: 'French', estimatedOvr: 86, heightInches: 77, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_anadolu_efes_tr', firstName: 'PJ', lastName: 'Dozier', position: 'SG', age: 29, nationality: 'American', estimatedOvr: 85, heightInches: 78, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_anadolu_efes_tr', firstName: 'Rolands', lastName: 'Šmits', position: 'PF', age: 30, nationality: 'Latvian', estimatedOvr: 84, heightInches: 81, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_anadolu_efes_tr', firstName: 'Georgios', lastName: 'Papagiannis', position: 'C', age: 28, nationality: 'Greek', estimatedOvr: 84, heightInches: 87, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_anadolu_efes_tr', firstName: 'Ercan', lastName: 'Osmani', position: 'PF', age: 27, nationality: 'Turkish', estimatedOvr: 83, heightInches: 82, sourceUrl: 'https://www.euroleaguebasketball.net/', dataStatus: 'VERIFIED_OFFICIAL' },

  // Sydney Kings (2025-26 NBL Champions)
  { clubId: 'club_sydney_kings_au', firstName: 'Xavier', lastName: 'Cooks', position: 'PF', age: 30, nationality: 'Australian', estimatedOvr: 86, heightInches: 80, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_sydney_kings_au', firstName: 'Kendric', lastName: 'Davis', position: 'PG', age: 26, nationality: 'American', estimatedOvr: 86, heightInches: 72, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_sydney_kings_au', firstName: 'Torrey', lastName: 'Craig', position: 'SF', age: 35, nationality: 'American', estimatedOvr: 84, heightInches: 78, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_sydney_kings_au', firstName: 'Matthew', lastName: 'Dellavedova', position: 'PG', age: 35, nationality: 'Australian', estimatedOvr: 81, heightInches: 75, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_sydney_kings_au', firstName: 'Jaylin', lastName: 'Galloway', position: 'SG', age: 23, nationality: 'Australian', estimatedOvr: 81, heightInches: 78, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_sydney_kings_au', firstName: 'Shaun', lastName: 'Bruce', position: 'PG', age: 34, nationality: 'Australian', estimatedOvr: 78, heightInches: 75, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },

  // Melbourne United (NBL)
  { clubId: 'club_melbourne_united_au', firstName: 'Chris', lastName: 'Goulding', position: 'SG', age: 37, nationality: 'Australian', estimatedOvr: 84, heightInches: 76, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_melbourne_united_au', firstName: 'Milton', lastName: 'Doyle', position: 'SG', age: 32, nationality: 'American', estimatedOvr: 84, heightInches: 76, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_melbourne_united_au', firstName: 'Jesse', lastName: 'Edwards', position: 'C', age: 25, nationality: 'Dutch', estimatedOvr: 84, heightInches: 84, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_melbourne_united_au', firstName: 'Tyson', lastName: 'Walker', position: 'PG', age: 25, nationality: 'American', estimatedOvr: 83, heightInches: 73, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_melbourne_united_au', firstName: 'Shea', lastName: 'Ili', position: 'PG', age: 33, nationality: 'New Zealander', estimatedOvr: 82, heightInches: 72, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_melbourne_united_au', firstName: 'Finn', lastName: 'Delany', position: 'PF', age: 30, nationality: 'New Zealander', estimatedOvr: 82, heightInches: 79, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },

  // Perth Wildcats (NBL)
  { clubId: 'club_perth_wildcats_au', firstName: 'Jo', lastName: 'Lual-Acuil Jr.', position: 'C', age: 31, nationality: 'South Sudanese', estimatedOvr: 85, heightInches: 84, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_perth_wildcats_au', firstName: 'Kristian', lastName: 'Doolittle', position: 'PF', age: 28, nationality: 'American', estimatedOvr: 84, heightInches: 79, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_perth_wildcats_au', firstName: 'Dylan', lastName: 'Windler', position: 'SF', age: 29, nationality: 'American', estimatedOvr: 84, heightInches: 79, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_perth_wildcats_au', firstName: 'Ben', lastName: 'Henshall', position: 'SG', age: 21, nationality: 'Australian', estimatedOvr: 82, heightInches: 77, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_perth_wildcats_au', firstName: 'Mason', lastName: 'Jones', position: 'PG', age: 27, nationality: 'American', estimatedOvr: 83, heightInches: 76, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },
  { clubId: 'club_perth_wildcats_au', firstName: 'Jesse', lastName: 'Wagstaff', position: 'PF', age: 39, nationality: 'Australian', estimatedOvr: 78, heightInches: 80, sourceUrl: 'https://nbl.com.au/', dataStatus: 'VERIFIED_OFFICIAL' },

  // Japan B.League (Chiba Jets & Alvark Tokyo)
  { clubId: 'club_chiba_jets_jp', firstName: 'Yuki', lastName: 'Togashi', position: 'PG', age: 32, nationality: 'Japanese', estimatedOvr: 84, heightInches: 66, sourceUrl: 'https://www.bleague.jp/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_chiba_jets_jp', firstName: 'Matt', lastName: 'Costello', position: 'C', age: 32, nationality: 'American', estimatedOvr: 84, heightInches: 82, sourceUrl: 'https://www.bleague.jp/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_chiba_jets_jp', firstName: 'Shuta', lastName: 'Hara', position: 'SG', age: 32, nationality: 'Japanese', estimatedOvr: 80, heightInches: 74, sourceUrl: 'https://www.bleague.jp/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_alvark_tokyo_jp', firstName: 'Brandon', lastName: 'Davies', position: 'C', age: 34, nationality: 'American', estimatedOvr: 86, heightInches: 82, sourceUrl: 'https://www.bleague.jp/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_alvark_tokyo_jp', firstName: 'Sebas', lastName: 'Saiz', position: 'PF', age: 31, nationality: 'Spanish', estimatedOvr: 84, heightInches: 81, sourceUrl: 'https://www.bleague.jp/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_alvark_tokyo_jp', firstName: 'Ryan', lastName: 'Rossiter', position: 'PF', age: 36, nationality: 'American', estimatedOvr: 82, heightInches: 81, sourceUrl: 'https://www.bleague.jp/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_alvark_tokyo_jp', firstName: 'Kai', lastName: 'Toews', position: 'PG', age: 27, nationality: 'Japanese', estimatedOvr: 81, heightInches: 74, sourceUrl: 'https://www.bleague.jp/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // China CBA (Liaoning & Guangdong)
  { clubId: 'club_liaoning_cn', firstName: 'Zhao', lastName: 'Jiwei', position: 'PG', age: 30, nationality: 'Chinese', estimatedOvr: 84, heightInches: 72, sourceUrl: 'https://www.cbaleague.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_liaoning_cn', firstName: 'Sharife', lastName: 'Cooper', position: 'PG', age: 24, nationality: 'American', estimatedOvr: 84, heightInches: 73, sourceUrl: 'https://www.cbaleague.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_liaoning_cn', firstName: 'Cameron', lastName: 'Oliver', position: 'C', age: 29, nationality: 'American', estimatedOvr: 84, heightInches: 80, sourceUrl: 'https://www.cbaleague.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_liaoning_cn', firstName: 'Fu', lastName: 'Hao', position: 'PF', age: 28, nationality: 'Chinese', estimatedOvr: 81, heightInches: 82, sourceUrl: 'https://www.cbaleague.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_guangdong_cn', firstName: 'Hu', lastName: 'Mingxuan', position: 'SG', age: 27, nationality: 'Chinese', estimatedOvr: 84, heightInches: 75, sourceUrl: 'https://www.cbaleague.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_guangdong_cn', firstName: 'Xu', lastName: 'Jie', position: 'PG', age: 25, nationality: 'Chinese', estimatedOvr: 82, heightInches: 71, sourceUrl: 'https://www.cbaleague.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_guangdong_cn', firstName: 'Edmond', lastName: 'Sumner', position: 'SG', age: 30, nationality: 'American', estimatedOvr: 85, heightInches: 76, sourceUrl: 'https://www.cbaleague.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Africa BAL (Petro de Luanda)
  { clubId: 'club_petro_luanda_ao', firstName: 'Childe', lastName: 'Dundão', position: 'PG', age: 27, nationality: 'Angolan', estimatedOvr: 83, heightInches: 67, sourceUrl: 'https://bal.nba.com/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },

  // Brazil NBB (Flamengo)
  { clubId: 'club_flamengo_br', firstName: 'Guilherme', lastName: 'Deodato', position: 'SF', age: 34, nationality: 'Brazilian', estimatedOvr: 82, heightInches: 76, sourceUrl: 'https://lnb.com.br/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_flamengo_br', firstName: 'Shaquille', lastName: 'Johnson', position: 'SG', age: 35, nationality: 'American', estimatedOvr: 83, heightInches: 75, sourceUrl: 'https://lnb.com.br/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_flamengo_br', firstName: 'Franco', lastName: 'Baralle', position: 'PG', age: 26, nationality: 'Argentine', estimatedOvr: 82, heightInches: 72, sourceUrl: 'https://lnb.com.br/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
  { clubId: 'club_flamengo_br', firstName: 'Wesley', lastName: 'Ferreira', position: 'PF', age: 30, nationality: 'Brazilian', estimatedOvr: 81, heightInches: 79, sourceUrl: 'https://lnb.com.br/', dataStatus: 'VERIFIED_REPUTABLE_SOURCE' },
];

const INTL_SIM_FIRST: Record<InternationalClub['region'], string[]> = {
  Europe: ['Luka', 'Nikola', 'Mateo', 'Stefan', 'Marko', 'Hugo', 'Tomas', 'Filip', 'Jan', 'Andrea', 'Emil', 'Dario'],
  'Asia-Pacific': ['Liam', 'Kenji', 'Lachlan', 'Wei', 'Haruto', 'Min-Jun', 'Jayson', 'Jack', 'Ren', 'Hao', 'Toby', 'Riku'],
  Africa: ['Amadou', 'Moussa', 'Youssef', 'Kofi', 'Chidi', 'Tarek', 'Jean-Luc', 'Samba', 'Oumar', 'Diogo', 'Karim', 'Femi'],
  Americas: ['Lucas', 'Gabriel', 'Mateo', 'Diego', 'Carlos', 'Rafael', 'Santiago', 'Thiago', 'Marcus', 'Jordan', 'Luis', 'Bruno'],
};

const INTL_SIM_LAST: Record<InternationalClub['region'], string[]> = {
  Europe: ['Kovačević', 'Navarro', 'Bianchi', 'Moreau', 'Weber', 'Petrov', 'Vasilis', 'Kazlauskas', 'Demir', 'Novak', 'Ricci', 'Lindqvist'],
  'Asia-Pacific': ['Mitchell', 'Tanaka', 'McDonald', 'Zhang', 'Sato', 'Kim', 'Santos', 'Reid', 'Nakamura', 'Chen', 'Walker', 'Lee'],
  Africa: ['Diallo', 'Mensah', 'Traoré', 'El-Sayed', 'Ndiaye', 'Kouyaté', 'Silva', 'Benali', 'Camara', 'Okafor', 'Toure', 'Mendes'],
  Americas: ['Oliveira', 'Rodríguez', 'Fernández', 'Martínez', 'Silva', 'Morales', 'González', 'Pereira', 'Bautista', 'Vargas', 'Clarke', 'Cruz'],
};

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

function defaultHeight(pos: Position, seed: number): number {
  const base: Record<Position, number> = { PG: 74, SG: 76, SF: 79, PF: 81, C: 84 };
  return base[pos] + (seed % 3) - 1;
}

/**
 * Builds playable 10-man rosters for all international pro clubs.
 * Verified real players come first with authentic provenance and `ESTIMATED` simulation attributes.
 * Remaining rotation slots are explicitly badged `GENERATED_SIMULATION` so unverified bench players
 * are never misrepresented as real athletes.
 */
export function buildInitialInternationalPlayers(
  clubs: Record<string, InternationalClub>,
): Record<string, Player> {
  const players: Record<string, Player> = {};
  const byClub: Record<string, VerifiedIntlPlayerSeed[]> = {};

  for (const seed of VERIFIED_INTL_PLAYERS) {
    if (!byClub[seed.clubId]) byClub[seed.clubId] = [];
    byClub[seed.clubId].push(seed);
  }

  for (const club of Object.values(clubs)) {
    const verifiedList = byClub[club.id] ?? [];
    club.verifiedRosterCount = verifiedList.length;

    const usedPositions: Position[] = [];
    let jersey = 2;

    verifiedList.forEach((v, idx) => {
      const h = hashSeed(`${club.id}_${v.firstName}_${v.lastName}`);
      const archs = ARCHETYPES_BY_POSITION[v.position];
      const arch = archs[h % archs.length];
      const attrs = applyArchetype(v.position, arch.id, v.estimatedOvr);
      const ovr = calculateOverallRating(attrs, v.position, false);
      const height = v.heightInches ?? defaultHeight(v.position, h);
      const weight = Math.round(height * 2.75 + (v.position === 'C' ? 16 : -2));
      const pid = `intl_real_${club.id}_${idx}`;
      usedPositions.push(v.position);

      players[pid] = {
        id: pid,
        firstName: v.firstName,
        lastName: v.lastName,
        position: v.position,
        jerseyNumber: jersey++,
        age: v.age,
        heightInches: height,
        weightLbs: weight,
        wingspanInches: height + 3,
        standingReachInches: Math.round(height * 1.26),
        bodyFrame: v.position === 'C' || v.position === 'PF' ? 'Broad' : 'Athletic',
        preferredHand: h % 7 === 0 ? 'Left' : 'Right',
        nationality: v.nationality,
        nbaExperience: 0,
        teamId: club.id,
        league: 'INTL',
        overall: ovr,
        potential: Math.min(95, ovr + (v.age <= 24 ? 5 : 1)),
        archetype: classifyDynamicArchetype(attrs, v.position),
        attributes: attrs,
        badges: evaluateBadges(attrs, v.position),
        dataProvenance: 'verified_real',
        attributesProvenance: 'derived_estimate',
        dataStatus: v.dataStatus,
        ratingContext: 'INTL_SIM_OVR',
        sourceUrl: v.sourceUrl,
        lastVerifiedAt: '2026-12-22',
        fatigue: 0,
        recentForm: 0,
        injury: null,
        seasonStats: emptyStats(),
        careerStats: emptyStats(),
      };
    });

    // Ensure every club has a balanced 10-man FIBA rotation
    const targetSlots: Position[] = ['PG', 'SG', 'SF', 'PF', 'C', 'PG', 'SG', 'SF', 'PF', 'C'];
    const neededPositions: Position[] = [];
    const counts: Record<Position, number> = { PG: 0, SG: 0, SF: 0, PF: 0, C: 0 };
    usedPositions.forEach((p) => { counts[p]++; });

    for (const pos of targetSlots) {
      if (usedPositions.length + neededPositions.length >= 10) break;
      if (counts[pos] < 2) {
        neededPositions.push(pos);
        counts[pos]++;
      }
    }
    let fIdx = 0;
    while (usedPositions.length + neededPositions.length < 10) {
      neededPositions.push(targetSlots[fIdx % targetSlots.length]);
      fIdx++;
    }

    const baseClubOvr = Math.max(72, Math.min(88, Math.round(club.prestige * 0.9)));
    const firstPool = INTL_SIM_FIRST[club.region];
    const lastPool = INTL_SIM_LAST[club.region];

    neededPositions.forEach((pos, idx) => {
      const seed = hashSeed(`${club.id}_sim_${idx}_${pos}`);
      const fn = firstPool[seed % firstPool.length];
      const ln = lastPool[(seed >> 3) % lastPool.length];
      const age = 20 + (seed % 13);
      const tierPenalty = verifiedList.length >= 6 ? 7 : idx < 3 ? 0 : idx < 6 ? 3 : 6;
      const targetOvr = Math.max(68, Math.min(89, baseClubOvr - tierPenalty + ((seed % 5) - 2)));
      const archs = ARCHETYPES_BY_POSITION[pos];
      const arch = archs[seed % archs.length];
      const attrs = applyArchetype(pos, arch.id, targetOvr);
      const ovr = calculateOverallRating(attrs, pos, false);
      const height = defaultHeight(pos, seed);
      const pid = `intl_sim_${club.id}_${idx}`;

      players[pid] = {
        id: pid,
        firstName: fn,
        lastName: ln,
        position: pos,
        jerseyNumber: jersey++,
        age,
        heightInches: height,
        weightLbs: Math.round(height * 2.7),
        wingspanInches: height + 3,
        standingReachInches: Math.round(height * 1.26),
        bodyFrame: pos === 'C' || pos === 'PF' ? 'Solid' : 'Athletic',
        preferredHand: seed % 8 === 0 ? 'Left' : 'Right',
        nationality: club.countryName,
        nbaExperience: 0,
        teamId: club.id,
        league: 'INTL',
        overall: ovr,
        potential: Math.min(91, ovr + (age <= 23 ? 5 : 1)),
        archetype: classifyDynamicArchetype(attrs, pos),
        attributes: attrs,
        badges: evaluateBadges(attrs, pos),
        dataProvenance: 'generated_fictional',
        attributesProvenance: 'generated_fictional',
        dataStatus: 'GENERATED_SIMULATION',
        ratingContext: 'INTL_SIM_OVR',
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
