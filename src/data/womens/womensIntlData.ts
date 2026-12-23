import { CoachingStyle, Position } from '../../types/basketball';
import { UniversePlayer, WomensIntlClub } from '../../types/universe';
import { createUniversePlayer } from '../../engine/universe/playerFactory';

interface WomensClubSeed {
  id: string;
  name: string;
  shortName: string;
  abbr: string;
  countryCode: string;
  countryName: string;
  city: string;
  leagueId: 'EUROLEAGUE_W' | 'WNBL';
  leagueName: string;
  primaryColor: string;
  secondaryColor: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  titles: number;
  pace: number;
  stars: { firstName: string; lastName: string; pos: Position; age: number; ht: number; ovr: number; nat: string }[];
}

const WOMENS_CLUB_SEEDS: WomensClubSeed[] = [
  {
    id: 'wclub_fener',
    name: 'Fenerbahçe Opet',
    shortName: 'Fenerbahçe',
    abbr: 'FEN',
    countryCode: 'TR',
    countryName: 'Turkey',
    city: 'Istanbul',
    leagueId: 'EUROLEAGUE_W',
    leagueName: 'EuroLeague Women',
    primaryColor: '#002D72',
    secondaryColor: '#F6EB14',
    headCoach: 'Valérie Garnier',
    coachingStyle: 'Motion Offense',
    titles: 2,
    pace: 75,
    stars: [
      { firstName: 'Emma', lastName: 'Meesseman', pos: 'PF', age: 31, ht: 76, ovr: 94, nat: 'BE' },
      { firstName: 'Julie', lastName: 'Allemand', pos: 'PG', age: 28, ht: 68, ovr: 85, nat: 'BE' },
      { firstName: 'Alperi', lastName: 'Onar', pos: 'PG', age: 29, ht: 67, ovr: 81, nat: 'TR' },
    ],
  },
  {
    id: 'wclub_mersin',
    name: 'ÇBK Mersin',
    shortName: 'Mersin',
    abbr: 'CBK',
    countryCode: 'TR',
    countryName: 'Turkey',
    city: 'Mersin',
    leagueId: 'EUROLEAGUE_W',
    leagueName: 'EuroLeague Women',
    primaryColor: '#004B87',
    secondaryColor: '#F39200',
    headCoach: 'Víctor Lapeña',
    coachingStyle: 'Pick-and-Roll Heavy',
    titles: 0,
    pace: 74,
    stars: [
      { firstName: 'Marine', lastName: 'Johannès', pos: 'SG', age: 30, ht: 70, ovr: 87, nat: 'FR' },
      { firstName: 'Iliana', lastName: 'Rupert', pos: 'C', age: 23, ht: 76, ovr: 84, nat: 'FR' },
    ],
  },
  {
    id: 'wclub_praha',
    name: 'ZVVZ USK Praha',
    shortName: 'USK Praha',
    abbr: 'USK',
    countryCode: 'CZ',
    countryName: 'Czechia',
    city: 'Prague',
    leagueId: 'EUROLEAGUE_W',
    leagueName: 'EuroLeague Women',
    primaryColor: '#0038A8',
    secondaryColor: '#FFD100',
    headCoach: 'Natália Hejková',
    coachingStyle: 'Motion Offense',
    titles: 1,
    pace: 73,
    stars: [
      { firstName: 'María', lastName: 'Conde', pos: 'SF', age: 28, ht: 73, ovr: 85, nat: 'ES' },
      { firstName: 'Valériane', lastName: 'Ayayi', pos: 'SF', age: 30, ht: 73, ovr: 84, nat: 'FR' },
    ],
  },
  {
    id: 'wclub_valencia',
    name: 'Valencia Basket Women',
    shortName: 'Valencia',
    abbr: 'VAL',
    countryCode: 'ES',
    countryName: 'Spain',
    city: 'Valencia',
    leagueId: 'EUROLEAGUE_W',
    leagueName: 'EuroLeague Women',
    primaryColor: '#EB6608',
    secondaryColor: '#111111',
    headCoach: 'Rubén Burgos',
    coachingStyle: 'Defensive Pressure',
    titles: 0,
    pace: 73,
    stars: [
      { firstName: 'Alba', lastName: 'Torrens', pos: 'SF', age: 35, ht: 75, ovr: 84, nat: 'ES' },
      { firstName: 'Raquel', lastName: 'Carrera', pos: 'C', age: 23, ht: 75, ovr: 83, nat: 'ES' },
    ],
  },
  {
    id: 'wclub_schio',
    name: 'Beretta Famila Schio',
    shortName: 'Famila Schio',
    abbr: 'SCH',
    countryCode: 'IT',
    countryName: 'Italy',
    city: 'Schio',
    leagueId: 'EUROLEAGUE_W',
    leagueName: 'EuroLeague Women',
    primaryColor: '#D64309',
    secondaryColor: '#FFFFFF',
    headCoach: 'Georgios Dikaioulakos',
    coachingStyle: 'Balanced',
    titles: 0,
    pace: 72,
    stars: [
      { firstName: 'Janelle', lastName: 'Salaün', pos: 'PF', age: 23, ht: 74, ovr: 84, nat: 'FR' },
      { firstName: 'Costanza', lastName: 'Verona', pos: 'PG', age: 25, ht: 67, ovr: 80, nat: 'IT' },
    ],
  },
  {
    id: 'wclub_avenida',
    name: 'Perfumerías Avenida',
    shortName: 'Avenida',
    abbr: 'AVE',
    countryCode: 'ES',
    countryName: 'Spain',
    city: 'Salamanca',
    leagueId: 'EUROLEAGUE_W',
    leagueName: 'EuroLeague Women',
    primaryColor: '#004F9F',
    secondaryColor: '#FFFFFF',
    headCoach: 'Anna Montañana',
    coachingStyle: 'Defensive Pressure',
    titles: 1,
    pace: 72,
    stars: [
      { firstName: 'Silvia', lastName: 'Domínguez', pos: 'PG', age: 38, ht: 65, ovr: 81, nat: 'ES' },
      { firstName: 'Laura', lastName: 'Gil', pos: 'PF', age: 32, ht: 75, ovr: 82, nat: 'ES' },
    ],
  },
  {
    id: 'wclub_southside',
    name: 'Southside Flyers',
    shortName: 'Southside Flyers',
    abbr: 'SSF',
    countryCode: 'AU',
    countryName: 'Australia',
    city: 'Melbourne',
    leagueId: 'WNBL',
    leagueName: 'WNBL Australia',
    primaryColor: '#00A3E0',
    secondaryColor: '#0F172A',
    headCoach: 'Kristi Harrower',
    coachingStyle: 'Fast Pace',
    titles: 2,
    pace: 76,
    stars: [
      { firstName: 'Rebecca', lastName: 'Cole', pos: 'SG', age: 33, ht: 70, ovr: 81, nat: 'AU' },
      { firstName: 'Maddison', lastName: 'Rocchi', pos: 'PG', age: 26, ht: 66, ovr: 79, nat: 'AU' },
    ],
  },
  {
    id: 'wclub_perth',
    name: 'Perth Lynx',
    shortName: 'Perth Lynx',
    abbr: 'PER',
    countryCode: 'AU',
    countryName: 'Australia',
    city: 'Perth',
    leagueId: 'WNBL',
    leagueName: 'WNBL Australia',
    primaryColor: '#DA291C',
    secondaryColor: '#111111',
    headCoach: 'Ryan Petrik',
    coachingStyle: 'Perimeter Oriented',
    titles: 1,
    pace: 78,
    stars: [
      { firstName: 'Anneli', lastName: 'Maley', pos: 'PF', age: 26, ht: 73, ovr: 83, nat: 'AU' },
      { firstName: 'Amy', lastName: 'Atwell', pos: 'SF', age: 26, ht: 72, ovr: 81, nat: 'AU' },
    ],
  },
];

const EURO_FIRST = ['Clara', 'Sofia', 'Nina', 'Lina', 'Petra', 'Katarina', 'Marta', 'Hannah', 'Eva', 'Lara'];
const EURO_LAST = ['Kovacic', 'Moretti', 'Fernandez', 'Dupont', 'Lindholm', 'Kaya', 'Bauer', 'Silva', 'Vargas', 'Reid'];
const POS_CYCLE: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

export function buildWomensIntlDataset(): {
  clubs: Record<string, WomensIntlClub>;
  players: Record<string, UniversePlayer>;
} {
  const clubs: Record<string, WomensIntlClub> = {};
  const players: Record<string, UniversePlayer> = {};

  WOMENS_CLUB_SEEDS.forEach((seed, idx) => {
    const rosterIds: string[] = [];
    seed.stars.forEach((st, sIdx) => {
      const pid = `${seed.id}_v_${sIdx + 1}`;
      players[pid] = createUniversePlayer({
        id: pid,
        firstName: st.firstName,
        lastName: st.lastName,
        position: st.pos,
        age: st.age,
        heightInches: st.ht,
        weightLbs: st.ht * 2 + 18,
        jerseyNumber: 4 + sIdx * 6,
        teamId: seed.id,
        league: 'INTL',
        targetOvr: st.ovr,
        archetype: 'EuroLeague / FIBA Star',
        gender: 'W',
        provenanceClass: 'verified_real_world',
        universeRatingContext: 'FIBA_W_SIM_OVR',
        nationalityCode: st.nat,
      });
      rosterIds.push(pid);
    });

    for (let g = 0; g < 10 - seed.stars.length; g++) {
      const pid = `${seed.id}_g_${g + 1}`;
      const pos = POS_CYCLE[(seed.stars.length + g) % POS_CYCLE.length];
      const ht = pos === 'C' ? 76 : pos === 'PF' ? 74 : pos === 'SF' ? 72 : pos === 'SG' ? 70 : 68;
      players[pid] = createUniversePlayer({
        id: pid,
        firstName: EURO_FIRST[(idx * 3 + g) % EURO_FIRST.length],
        lastName: EURO_LAST[(idx * 4 + g * 2) % EURO_LAST.length],
        position: pos,
        age: 22 + ((idx + g) % 9),
        heightInches: ht,
        weightLbs: ht * 2 + 16,
        jerseyNumber: 12 + g * 3,
        teamId: seed.id,
        league: 'INTL',
        targetOvr: 73 + ((idx + g) % 6),
        archetype: 'International Rotation Pro',
        gender: 'W',
        provenanceClass: 'generated_simulation',
        universeRatingContext: 'FIBA_W_SIM_OVR',
        nationalityCode: seed.countryCode,
      });
      rosterIds.push(pid);
    }

    const avgOvr = Math.round(
      rosterIds
        .map((id) => players[id].overall)
        .sort((a, b) => b - a)
        .slice(0, 7)
        .reduce((a, b) => a + b, 0) / 7,
    );

    clubs[seed.id] = {
      id: seed.id,
      name: seed.name,
      shortName: seed.shortName,
      abbr: seed.abbr,
      countryCode: seed.countryCode,
      countryName: seed.countryName,
      city: seed.city,
      leagueId: seed.leagueId,
      leagueName: seed.leagueName,
      primaryColor: seed.primaryColor,
      secondaryColor: seed.secondaryColor,
      headCoach: seed.headCoach,
      coachingStyle: seed.coachingStyle,
      titles: seed.titles,
      pace: seed.pace,
      teamOverall: avgOvr,
      provenanceClass: 'verified_real_world',
      sourceName: `${seed.leagueName} Official Club Directory (FIBA_W_SIM_OVR ratings)`,
      record: {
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
        offRating: 100,
        defRating: 100,
        netRating: 0,
      },
      rosterIds,
    };
  });

  return { clubs, players };
}
