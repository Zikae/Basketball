import { CoachingStyle, Position } from '../../types/basketball';
import { MedalTableRow, NationalTeam, UniversePlayer } from '../../types/universe';
import { createUniversePlayer } from '../../engine/universe/playerFactory';

interface FederationSeed {
  countryCode: string;
  countryName: string;
  federationName: string;
  fibaZone: NationalTeam['fibaZone'];
  primaryColor: string;
  secondaryColor: string;
  mens: {
    fibaRank: number;
    coach: string;
    style: CoachingStyle;
    olympicGolds: number;
    worldCupGolds: number;
    continentalTitles: number;
    stars: { firstName: string; lastName: string; pos: Position; age: number; ht: number; ovr: number; naturalized?: boolean }[];
  };
  womens: {
    fibaRank: number;
    coach: string;
    style: CoachingStyle;
    olympicGolds: number;
    worldCupGolds: number;
    continentalTitles: number;
    stars: { firstName: string; lastName: string; pos: Position; age: number; ht: number; ovr: number; naturalized?: boolean }[];
  };
}

const FEDERATION_SEEDS: FederationSeed[] = [
  {
    countryCode: 'US',
    countryName: 'United States',
    federationName: 'USA Basketball',
    fibaZone: 'FIBA Americas',
    primaryColor: '#0A3161',
    secondaryColor: '#B31942',
    mens: {
      fibaRank: 1,
      coach: 'Steve Kerr',
      style: 'Fast Pace',
      olympicGolds: 17,
      worldCupGolds: 5,
      continentalTitles: 7,
      stars: [
        { firstName: 'Stephen', lastName: 'Curry', pos: 'PG', age: 37, ht: 74, ovr: 95 },
        { firstName: 'Anthony', lastName: 'Edwards', pos: 'SG', age: 23, ht: 76, ovr: 94 },
        { firstName: 'Jayson', lastName: 'Tatum', pos: 'SF', age: 27, ht: 80, ovr: 95 },
        { firstName: 'Kevin', lastName: 'Durant', pos: 'PF', age: 36, ht: 83, ovr: 94 },
        { firstName: 'Anthony', lastName: 'Davis', pos: 'C', age: 32, ht: 82, ovr: 94 },
        { firstName: 'Devin', lastName: 'Booker', pos: 'SG', age: 28, ht: 78, ovr: 91 },
      ],
    },
    womens: {
      fibaRank: 1,
      coach: 'Cheryl Reeve',
      style: 'Motion Offense',
      olympicGolds: 10,
      worldCupGolds: 11,
      continentalTitles: 4,
      stars: [
        { firstName: 'Sabrina', lastName: 'Ionescu', pos: 'PG', age: 27, ht: 71, ovr: 91 },
        { firstName: 'Caitlin', lastName: 'Clark', pos: 'PG', age: 23, ht: 72, ovr: 93 },
        { firstName: 'Jackie', lastName: 'Young', pos: 'SG', age: 27, ht: 72, ovr: 90 },
        { firstName: 'Breanna', lastName: 'Stewart', pos: 'PF', age: 30, ht: 76, ovr: 95 },
        { firstName: 'Napheesa', lastName: 'Collier', pos: 'PF', age: 28, ht: 73, ovr: 95 },
        { firstName: "A'ja", lastName: 'Wilson', pos: 'C', age: 28, ht: 76, ovr: 98 },
      ],
    },
  },
  {
    countryCode: 'FR',
    countryName: 'France',
    federationName: 'Fédération Française de BasketBall (FFBB)',
    fibaZone: 'FIBA Europe',
    primaryColor: '#002395',
    secondaryColor: '#ED2939',
    mens: {
      fibaRank: 4,
      coach: 'Frédéric Fauthoux',
      style: 'Defensive Pressure',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 1,
      stars: [
        { firstName: 'Victor', lastName: 'Wembanyama', pos: 'C', age: 21, ht: 88, ovr: 95 },
        { firstName: 'Rudy', lastName: 'Gobert', pos: 'C', age: 32, ht: 85, ovr: 86 },
        { firstName: 'Guerschon', lastName: 'Yabusele', pos: 'PF', age: 29, ht: 80, ovr: 84 },
        { firstName: 'Bilal', lastName: 'Coulibaly', pos: 'SF', age: 20, ht: 80, ovr: 82 },
        { firstName: 'Evan', lastName: 'Fournier', pos: 'SG', age: 32, ht: 78, ovr: 82 },
      ],
    },
    womens: {
      fibaRank: 3,
      coach: 'Jean-Aimé Toupane',
      style: 'Defensive Pressure',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 2,
      stars: [
        { firstName: 'Gabby', lastName: 'Williams', pos: 'SF', age: 28, ht: 71, ovr: 87 },
        { firstName: 'Marine', lastName: 'Johannès', pos: 'SG', age: 30, ht: 70, ovr: 87 },
        { firstName: 'Janelle', lastName: 'Salaün', pos: 'PF', age: 23, ht: 74, ovr: 84 },
        { firstName: 'Iliana', lastName: 'Rupert', pos: 'C', age: 23, ht: 76, ovr: 84 },
        { firstName: 'Valériane', lastName: 'Ayayi', pos: 'SF', age: 30, ht: 73, ovr: 83 },
      ],
    },
  },
  {
    countryCode: 'RS',
    countryName: 'Serbia',
    federationName: 'Košarkaški savez Srbije (KSS)',
    fibaZone: 'FIBA Europe',
    primaryColor: '#C6363C',
    secondaryColor: '#0C4076',
    mens: {
      fibaRank: 2,
      coach: 'Svetislav Pešić',
      style: 'Motion Offense',
      olympicGolds: 0,
      worldCupGolds: 2,
      continentalTitles: 3,
      stars: [
        { firstName: 'Nikola', lastName: 'Jokić', pos: 'C', age: 30, ht: 83, ovr: 98 },
        { firstName: 'Bogdan', lastName: 'Bogdanović', pos: 'SG', age: 32, ht: 77, ovr: 86 },
        { firstName: 'Vasilije', lastName: 'Micić', pos: 'PG', age: 31, ht: 76, ovr: 83 },
        { firstName: 'Nikola', lastName: 'Jović', pos: 'PF', age: 21, ht: 82, ovr: 82 },
        { firstName: 'Aleksa', lastName: 'Avramović', pos: 'PG', age: 30, ht: 76, ovr: 81 },
      ],
    },
    womens: {
      fibaRank: 8,
      coach: 'Marina Maljković',
      style: 'Defensive Pressure',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 2,
      stars: [
        { firstName: 'Yvonne', lastName: 'Anderson', pos: 'PG', age: 35, ht: 69, ovr: 82, naturalized: true },
        { firstName: 'Jovana', lastName: 'Nogić', pos: 'SG', age: 27, ht: 71, ovr: 81 },
        { firstName: 'Tina', lastName: 'Krajišnik', pos: 'C', age: 34, ht: 75, ovr: 80 },
      ],
    },
  },
  {
    countryCode: 'DE',
    countryName: 'Germany',
    federationName: 'Deutscher Basketball Bund (DBB)',
    fibaZone: 'FIBA Europe',
    primaryColor: '#111111',
    secondaryColor: '#FFCE00',
    mens: {
      fibaRank: 3,
      coach: 'Álex Mumbrú',
      style: 'Balanced',
      olympicGolds: 0,
      worldCupGolds: 1,
      continentalTitles: 1,
      stars: [
        { firstName: 'Franz', lastName: 'Wagner', pos: 'SF', age: 23, ht: 82, ovr: 90 },
        { firstName: 'Dennis', lastName: 'Schröder', pos: 'PG', age: 31, ht: 73, ovr: 85 },
        { firstName: 'Moritz', lastName: 'Wagner', pos: 'C', age: 28, ht: 83, ovr: 83 },
        { firstName: 'Daniel', lastName: 'Theis', pos: 'C', age: 33, ht: 80, ovr: 81 },
        { firstName: 'Andreas', lastName: 'Obst', pos: 'SG', age: 28, ht: 75, ovr: 80 },
      ],
    },
    womens: {
      fibaRank: 11,
      coach: 'Lisa Thomaidis',
      style: 'Balanced',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 0,
      stars: [
        { firstName: 'Satou', lastName: 'Sabally', pos: 'SF', age: 27, ht: 76, ovr: 89 },
        { firstName: 'Leonie', lastName: 'Fiebich', pos: 'SF', age: 25, ht: 76, ovr: 84 },
        { firstName: 'Nyara', lastName: 'Sabally', pos: 'C', age: 25, ht: 77, ovr: 82 },
      ],
    },
  },
  {
    countryCode: 'CA',
    countryName: 'Canada',
    federationName: 'Canada Basketball',
    fibaZone: 'FIBA Americas',
    primaryColor: '#D80621',
    secondaryColor: '#FFFFFF',
    mens: {
      fibaRank: 5,
      coach: 'Jordi Fernández',
      style: 'Fast Pace',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 0,
      stars: [
        { firstName: 'Shai', lastName: 'Gilgeous-Alexander', pos: 'PG', age: 26, ht: 78, ovr: 97 },
        { firstName: 'Jamal', lastName: 'Murray', pos: 'PG', age: 28, ht: 76, ovr: 88 },
        { firstName: 'RJ', lastName: 'Barrett', pos: 'SF', age: 24, ht: 78, ovr: 86 },
        { firstName: 'Dillon', lastName: 'Brooks', pos: 'SF', age: 29, ht: 78, ovr: 82 },
        { firstName: 'Luguentz', lastName: 'Dort', pos: 'SG', age: 26, ht: 76, ovr: 83 },
      ],
    },
    womens: {
      fibaRank: 6,
      coach: 'Víctor Lapeña',
      style: 'Defensive Pressure',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 3,
      stars: [
        { firstName: 'Kia', lastName: 'Nurse', pos: 'SG', age: 29, ht: 72, ovr: 82 },
        { firstName: 'Bridget', lastName: 'Carleton', pos: 'SF', age: 27, ht: 73, ovr: 83 },
        { firstName: 'Aaliyah', lastName: 'Edwards', pos: 'PF', age: 22, ht: 75, ovr: 82 },
        { firstName: 'Kayla', lastName: 'Alexander', pos: 'C', age: 34, ht: 76, ovr: 80 },
      ],
    },
  },
  {
    countryCode: 'AU',
    countryName: 'Australia',
    federationName: 'Basketball Australia',
    fibaZone: 'FIBA Oceania',
    primaryColor: '#00843D',
    secondaryColor: '#FFCD00',
    mens: {
      fibaRank: 6,
      coach: 'Brian Goorjian',
      style: 'Motion Offense',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 2,
      stars: [
        { firstName: 'Josh', lastName: 'Giddey', pos: 'PG', age: 22, ht: 80, ovr: 85 },
        { firstName: 'Dyson', lastName: 'Daniels', pos: 'SG', age: 22, ht: 79, ovr: 85 },
        { firstName: 'Patty', lastName: 'Mills', pos: 'PG', age: 36, ht: 72, ovr: 80 },
        { firstName: 'Jock', lastName: 'Landale', pos: 'C', age: 29, ht: 83, ovr: 81 },
      ],
    },
    womens: {
      fibaRank: 2,
      coach: 'Sandy Brondello',
      style: 'Motion Offense',
      olympicGolds: 0,
      worldCupGolds: 1,
      continentalTitles: 0,
      stars: [
        { firstName: 'Ezi', lastName: 'Magbegor', pos: 'C', age: 25, ht: 76, ovr: 88 },
        { firstName: 'Alanna', lastName: 'Smith', pos: 'PF', age: 28, ht: 76, ovr: 86 },
        { firstName: 'Steph', lastName: 'Talbot', pos: 'SF', age: 30, ht: 74, ovr: 82 },
        { firstName: 'Sami', lastName: 'Whitcomb', pos: 'SG', age: 36, ht: 70, ovr: 81, naturalized: true },
        { firstName: 'Jade', lastName: 'Melbourne', pos: 'PG', age: 22, ht: 70, ovr: 80 },
      ],
    },
  },
  {
    countryCode: 'ES',
    countryName: 'Spain',
    federationName: 'Federación Española de Baloncesto (FEB)',
    fibaZone: 'FIBA Europe',
    primaryColor: '#AA151B',
    secondaryColor: '#F1BF00',
    mens: {
      fibaRank: 7,
      coach: 'Sergio Scariolo',
      style: 'Zone Defense',
      olympicGolds: 0,
      worldCupGolds: 2,
      continentalTitles: 4,
      stars: [
        { firstName: 'Santi', lastName: 'Aldama', pos: 'PF', age: 24, ht: 84, ovr: 84 },
        { firstName: 'Willy', lastName: 'Hernangómez', pos: 'C', age: 30, ht: 83, ovr: 83 },
        { firstName: 'Lorenzo', lastName: 'Brown', pos: 'PG', age: 34, ht: 77, ovr: 82, naturalized: true },
        { firstName: 'Juancho', lastName: 'Hernangómez', pos: 'PF', age: 29, ht: 81, ovr: 81 },
      ],
    },
    womens: {
      fibaRank: 5,
      coach: 'Miguel Méndez',
      style: 'Motion Offense',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 4,
      stars: [
        { firstName: 'Megan', lastName: 'Gustafson', pos: 'C', age: 28, ht: 75, ovr: 85, naturalized: true },
        { firstName: 'Alba', lastName: 'Torrens', pos: 'SF', age: 35, ht: 75, ovr: 84 },
        { firstName: 'María', lastName: 'Conde', pos: 'SF', age: 28, ht: 73, ovr: 85 },
        { firstName: 'Raquel', lastName: 'Carrera', pos: 'C', age: 23, ht: 75, ovr: 83 },
      ],
    },
  },
  {
    countryCode: 'GR',
    countryName: 'Greece',
    federationName: 'Hellenic Basketball Federation (EOK)',
    fibaZone: 'FIBA Europe',
    primaryColor: '#0D5EAF',
    secondaryColor: '#FFFFFF',
    mens: {
      fibaRank: 9,
      coach: 'Vassilis Spanoulis',
      style: 'Inside Oriented',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 2,
      stars: [
        { firstName: 'Giannis', lastName: 'Antetokounmpo', pos: 'PF', age: 30, ht: 83, ovr: 97 },
        { firstName: 'Kostas', lastName: 'Sloukas', pos: 'PG', age: 35, ht: 75, ovr: 83 },
        { firstName: 'Thomas', lastName: 'Walkup', pos: 'PG', age: 32, ht: 76, ovr: 81, naturalized: true },
        { firstName: 'Georgios', lastName: 'Papagiannis', pos: 'C', age: 27, ht: 86, ovr: 80 },
      ],
    },
    womens: {
      fibaRank: 15,
      coach: 'Petros Prekas',
      style: 'Balanced',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 0,
      stars: [
        { firstName: 'Mariella', lastName: 'Fasoula', pos: 'C', age: 27, ht: 76, ovr: 82 },
        { firstName: 'Artemis', lastName: 'Spanou', pos: 'PF', age: 32, ht: 74, ovr: 81 },
      ],
    },
  },
  {
    countryCode: 'SI',
    countryName: 'Slovenia',
    federationName: 'Košarkarska zveza Slovenije (KZS)',
    fibaZone: 'FIBA Europe',
    primaryColor: '#005DA4',
    secondaryColor: '#78BE20',
    mens: {
      fibaRank: 11,
      coach: 'Aleksander Sekulić',
      style: 'Pick-and-Roll Heavy',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 1,
      stars: [
        { firstName: 'Luka', lastName: 'Dončić', pos: 'PG', age: 26, ht: 79, ovr: 97 },
        { firstName: 'Josh', lastName: 'Nebo', pos: 'C', age: 27, ht: 81, ovr: 82, naturalized: true },
        { firstName: 'Vlatko', lastName: 'Čančar', pos: 'PF', age: 28, ht: 80, ovr: 79 },
      ],
    },
    womens: {
      fibaRank: 18,
      coach: 'Georgios Dikaioulakos',
      style: 'Perimeter Oriented',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 0,
      stars: [
        { firstName: 'Eva', lastName: 'Lisec', pos: 'C', age: 29, ht: 76, ovr: 81 },
        { firstName: 'Teja', lastName: 'Oblak', pos: 'PG', age: 34, ht: 68, ovr: 80 },
      ],
    },
  },
  {
    countryCode: 'BE',
    countryName: 'Belgium',
    federationName: 'Basketball Belgium',
    fibaZone: 'FIBA Europe',
    primaryColor: '#E30613',
    secondaryColor: '#FFD100',
    mens: {
      fibaRank: 24,
      coach: 'Dario Gjergja',
      style: 'Balanced',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 0,
      stars: [
        { firstName: 'Toumani', lastName: 'Camara', pos: 'SF', age: 24, ht: 79, ovr: 83 },
        { firstName: 'Retin', lastName: 'Obasohan', pos: 'PG', age: 31, ht: 74, ovr: 80 },
      ],
    },
    womens: {
      fibaRank: 4,
      coach: 'Rachid Meziane',
      style: 'Motion Offense',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 1,
      stars: [
        { firstName: 'Emma', lastName: 'Meesseman', pos: 'PF', age: 31, ht: 76, ovr: 94 },
        { firstName: 'Julie', lastName: 'Allemand', pos: 'PG', age: 28, ht: 68, ovr: 86 },
        { firstName: 'Julie', lastName: 'Vanloo', pos: 'PG', age: 32, ht: 68, ovr: 82 },
        { firstName: 'Kyara', lastName: 'Linskens', pos: 'C', age: 28, ht: 76, ovr: 83 },
      ],
    },
  },
  {
    countryCode: 'JP',
    countryName: 'Japan',
    federationName: 'Japan Basketball Association (JBA)',
    fibaZone: 'FIBA Asia',
    primaryColor: '#BC002D',
    secondaryColor: '#FFFFFF',
    mens: {
      fibaRank: 16,
      coach: 'Tom Hovasse',
      style: 'Perimeter Oriented',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 2,
      stars: [
        { firstName: 'Rui', lastName: 'Hachimura', pos: 'PF', age: 27, ht: 80, ovr: 84 },
        { firstName: 'Yuki', lastName: 'Kawamura', pos: 'PG', age: 24, ht: 68, ovr: 80 },
        { firstName: 'Josh', lastName: 'Hawkinson', pos: 'C', age: 29, ht: 82, ovr: 80, naturalized: true },
      ],
    },
    womens: {
      fibaRank: 9,
      coach: 'Toru Onzuka',
      style: 'Perimeter Oriented',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 6,
      stars: [
        { firstName: 'Mai', lastName: 'Yamamoto', pos: 'PG', age: 25, ht: 64, ovr: 83 },
        { firstName: 'Maki', lastName: 'Takada', pos: 'C', age: 35, ht: 73, ovr: 82 },
        { firstName: 'Saki', lastName: 'Hayashi', pos: 'SF', age: 30, ht: 68, ovr: 81 },
      ],
    },
  },
  {
    countryCode: 'NG',
    countryName: 'Nigeria',
    federationName: 'Nigeria Basketball Federation (NBBF)',
    fibaZone: 'FIBA Africa',
    primaryColor: '#008751',
    secondaryColor: '#FFFFFF',
    mens: {
      fibaRank: 20,
      coach: 'Abdulrahman Mohammed',
      style: 'Fast Pace',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 1,
      stars: [
        { firstName: 'Josh', lastName: 'Okogie', pos: 'SG', age: 26, ht: 76, ovr: 81 },
        { firstName: 'Precious', lastName: 'Achiuwa', pos: 'PF', age: 25, ht: 80, ovr: 81 },
        { firstName: 'Chimezie', lastName: 'Metu', pos: 'C', age: 28, ht: 82, ovr: 80 },
      ],
    },
    womens: {
      fibaRank: 10,
      coach: 'Rena Wakama',
      style: 'Defensive Pressure',
      olympicGolds: 0,
      worldCupGolds: 0,
      continentalTitles: 6,
      stars: [
        { firstName: 'Ezinne', lastName: 'Kalu', pos: 'PG', age: 32, ht: 68, ovr: 83 },
        { firstName: 'Amy', lastName: 'Okonkwo', pos: 'PF', age: 28, ht: 74, ovr: 83 },
        { firstName: 'Promise', lastName: 'Amukamara', pos: 'SG', age: 31, ht: 69, ovr: 80 },
      ],
    },
  },
];

const POS_LIST: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

export function buildNationalTeamsDataset(): {
  teams: Record<string, NationalTeam>;
  players: Record<string, UniversePlayer>;
  initialMedalTable: MedalTableRow[];
} {
  const teams: Record<string, NationalTeam> = {};
  const players: Record<string, UniversePlayer> = {};
  const initialMedalTable: MedalTableRow[] = [];

  for (const fed of FEDERATION_SEEDS) {
    (['M', 'W'] as const).forEach((gender) => {
      const cfg = gender === 'M' ? fed.mens : fed.womens;
      const teamId = `nt_${gender.toLowerCase()}_${fed.countryCode.toLowerCase()}`;
      const rosterIds: string[] = [];
      let naturalizedPlayerId: string | null = null;

      cfg.stars.forEach((st, idx) => {
        const pid = `${teamId}_star_${idx + 1}`;
        if (st.naturalized && !naturalizedPlayerId) {
          naturalizedPlayerId = pid;
        }
        players[pid] = createUniversePlayer({
          id: pid,
          firstName: st.firstName,
          lastName: st.lastName,
          position: st.pos,
          age: st.age,
          heightInches: st.ht,
          weightLbs: gender === 'M' ? st.ht * 2 + 52 : st.ht * 2 + 16,
          jerseyNumber: 4 + idx * 3,
          teamId,
          league: 'INTL',
          targetOvr: st.ovr,
          archetype: st.naturalized ? 'Naturalized Senior International' : 'Senior National Team Anchor',
          gender,
          provenanceClass: 'verified_real_world',
          universeRatingContext: 'FIBA_NT_SIM_OVR',
          nationalityCode: fed.countryCode,
          naturalizedForCode: st.naturalized ? fed.countryCode : undefined,
        });
        rosterIds.push(pid);
      });

      // Fill to 12-man FIBA senior tournament squad
      const needed = 12 - cfg.stars.length;
      for (let i = 0; i < needed; i++) {
        const pid = `${teamId}_squad_${i + 1}`;
        const pos = POS_LIST[(cfg.stars.length + i) % 5];
        const ht =
          gender === 'M'
            ? pos === 'C'
              ? 83
              : pos === 'PF'
              ? 81
              : pos === 'SF'
              ? 79
              : pos === 'SG'
              ? 76
              : 74
            : pos === 'C'
            ? 76
            : pos === 'PF'
            ? 74
            : pos === 'SF'
            ? 72
            : pos === 'SG'
            ? 70
            : 68;
        const baseOvr = Math.max(71, Math.min(86, 86 - cfg.fibaRank * 0.45 - i * 0.7));
        players[pid] = createUniversePlayer({
          id: pid,
          firstName: `${fed.countryCode}`,
          lastName: `${gender === 'M' ? 'National' : 'Senior'} #${i + 1}`,
          position: pos,
          age: 23 + (i % 8),
          heightInches: ht,
          weightLbs: gender === 'M' ? ht * 2 + 48 : ht * 2 + 16,
          jerseyNumber: 20 + i * 2,
          teamId,
          league: 'INTL',
          targetOvr: Math.round(baseOvr),
          archetype: 'FIBA Senior Rotation',
          gender,
          provenanceClass: 'generated_simulation',
          universeRatingContext: 'FIBA_NT_SIM_OVR',
          nationalityCode: fed.countryCode,
        });
        rosterIds.push(pid);
      }

      const avgTop8 = Math.round(
        rosterIds
          .map((id) => players[id].overall)
          .sort((a, b) => b - a)
          .slice(0, 8)
          .reduce((a, b) => a + b, 0) / 8,
      );

      teams[teamId] = {
        id: teamId,
        countryCode: fed.countryCode,
        countryName: fed.countryName,
        federationName: fed.federationName,
        fibaZone: fed.fibaZone,
        gender,
        fibaRank: cfg.fibaRank,
        primaryColor: fed.primaryColor,
        secondaryColor: fed.secondaryColor,
        headCoach: cfg.coach,
        coachingStyle: cfg.style,
        pace: gender === 'M' ? 76 : 75,
        teamOverall: avgTop8,
        olympicGolds: cfg.olympicGolds,
        worldCupGolds: cfg.worldCupGolds,
        continentalTitles: cfg.continentalTitles,
        rosterIds,
        naturalizedPlayerId,
        provenanceClass: 'verified_real_world',
        sourceName: 'FIBA.basketball Senior World Rankings & Federation Directory (FIBA_NT_SIM_OVR)',
      };

      initialMedalTable.push({
        countryCode: fed.countryCode,
        countryName: fed.countryName,
        gender,
        gold: cfg.olympicGolds + cfg.worldCupGolds,
        silver: Math.max(0, Math.floor((14 - cfg.fibaRank) / 4)),
        bronze: Math.max(0, Math.floor((16 - cfg.fibaRank) / 4)),
      });
    });
  }

  return { teams, players, initialMedalTable };
}
