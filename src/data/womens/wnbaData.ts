import { CoachingStyle, Position } from '../../types/basketball';
import { UniversePlayer, WNBATeam } from '../../types/universe';
import { createUniversePlayer } from '../../engine/universe/playerFactory';

interface WNBATeamSeed {
  id: string;
  city: string;
  name: string;
  abbr: string;
  conference: 'Eastern' | 'Western';
  arena: string;
  capacity: number;
  foundedYear: number;
  primaryColor: string;
  secondaryColor: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  championships: number;
  commissionersCups: number;
  pace: number;
  stars: {
    firstName: string;
    lastName: string;
    pos: Position;
    age: number;
    ht: number;
    wt: number;
    num: number;
    ovr: number;
    arch: string;
    nat: string;
    three?: number;
    playmaking?: number;
    defense?: number;
    rebounding?: number;
  }[];
}

// Dynamic WNBA franchise registry (all 13 active 2025 franchises, including Golden State Valkyries)
const WNBA_TEAM_SEEDS: WNBATeamSeed[] = [
  {
    id: 'wnba_ny',
    city: 'New York',
    name: 'Liberty',
    abbr: 'NYL',
    conference: 'Eastern',
    arena: 'Barclays Center',
    capacity: 17732,
    foundedYear: 1997,
    primaryColor: '#6ECEB2',
    secondaryColor: '#000000',
    headCoach: 'Sandy Brondello',
    coachingStyle: 'Motion Offense',
    championships: 1,
    commissionersCups: 1,
    pace: 80,
    stars: [
      { firstName: 'Breanna', lastName: 'Stewart', pos: 'PF', age: 30, ht: 76, wt: 170, num: 30, ovr: 95, arch: 'Two-Way 3-Level Star', nat: 'US', three: 8, defense: 10, rebounding: 6 },
      { firstName: 'Sabrina', lastName: 'Ionescu', pos: 'PG', age: 27, ht: 71, wt: 165, num: 20, ovr: 91, arch: 'Deep-Range Playmaker', nat: 'US', three: 15, playmaking: 10 },
      { firstName: 'Jonquel', lastName: 'Jones', pos: 'C', age: 31, ht: 78, wt: 215, num: 35, ovr: 91, arch: 'Stretch Rim Protector', nat: 'BS', three: 10, rebounding: 10, defense: 8 },
      { firstName: 'Betnijah', lastName: 'Laney-Hamilton', pos: 'SF', age: 31, ht: 72, wt: 166, num: 44, ovr: 84, arch: '3-and-D Wing', nat: 'US', defense: 10, three: 5 },
      { firstName: 'Leonie', lastName: 'Fiebich', pos: 'SF', age: 25, ht: 76, wt: 175, num: 13, ovr: 82, arch: 'Lengthy 3-and-D Wing', nat: 'DE', three: 11, defense: 8 },
    ],
  },
  {
    id: 'wnba_min',
    city: 'Minnesota',
    name: 'Lynx',
    abbr: 'MIN',
    conference: 'Western',
    arena: 'Target Center',
    capacity: 18798,
    foundedYear: 1999,
    primaryColor: '#236192',
    secondaryColor: '#78BE20',
    headCoach: 'Cheryl Reeve',
    coachingStyle: 'Motion Offense',
    championships: 4,
    commissionersCups: 1,
    pace: 79,
    stars: [
      { firstName: 'Napheesa', lastName: 'Collier', pos: 'PF', age: 28, ht: 73, wt: 180, num: 24, ovr: 95, arch: 'Two-Way Franchise Forward', nat: 'US', defense: 14, rebounding: 8, three: 6 },
      { firstName: 'Kayla', lastName: 'McBride', pos: 'SG', age: 32, ht: 71, wt: 174, num: 21, ovr: 86, arch: 'Sharpshooting Wing', nat: 'US', three: 14, defense: 5 },
      { firstName: 'Courtney', lastName: 'Williams', pos: 'PG', age: 30, ht: 68, wt: 133, num: 10, ovr: 84, arch: 'Mid-Range Floor General', nat: 'US', playmaking: 9, defense: 4 },
      { firstName: 'Alanna', lastName: 'Smith', pos: 'C', age: 28, ht: 76, wt: 180, num: 8, ovr: 83, arch: 'Switchable Stretch Big', nat: 'AU', three: 8, defense: 10 },
      { firstName: 'Bridget', lastName: 'Carleton', pos: 'SF', age: 27, ht: 73, wt: 175, num: 6, ovr: 81, arch: 'Corner 3-and-D Specialist', nat: 'CA', three: 12, defense: 6 },
    ],
  },
  {
    id: 'wnba_lv',
    city: 'Las Vegas',
    name: 'Aces',
    abbr: 'LVA',
    conference: 'Western',
    arena: 'Michelob ULTRA Arena',
    capacity: 12000,
    foundedYear: 1997,
    primaryColor: '#A7A8AA',
    secondaryColor: '#C8102E',
    headCoach: 'Becky Hammon',
    coachingStyle: 'Fast Pace',
    championships: 2,
    commissionersCups: 1,
    pace: 82,
    stars: [
      { firstName: "A'ja", lastName: 'Wilson', pos: 'C', age: 28, ht: 76, wt: 195, num: 22, ovr: 98, arch: 'Generational Two-Way Anchor', nat: 'US', defense: 15, rebounding: 12 },
      { firstName: 'Jackie', lastName: 'Young', pos: 'SG', age: 27, ht: 72, wt: 165, num: 0, ovr: 90, arch: 'Two-Way Combo Scorer', nat: 'US', three: 9, defense: 9, playmaking: 6 },
      { firstName: 'Chelsea', lastName: 'Gray', pos: 'PG', age: 32, ht: 71, wt: 170, num: 12, ovr: 88, arch: 'Point Gawd Playmaker', nat: 'US', playmaking: 16, three: 6 },
      { firstName: 'Jewell', lastName: 'Loyd', pos: 'SG', age: 31, ht: 70, wt: 165, num: 24, ovr: 86, arch: 'Three-Level Shot Creator', nat: 'US', three: 9 },
      { firstName: 'Kiah', lastName: 'Stokes', pos: 'C', age: 32, ht: 75, wt: 191, num: 41, ovr: 77, arch: 'Defensive Rim Protector', nat: 'US', defense: 12, rebounding: 10 },
    ],
  },
  {
    id: 'wnba_ind',
    city: 'Indiana',
    name: 'Fever',
    abbr: 'IND',
    conference: 'Eastern',
    arena: 'Gainbridge Fieldhouse',
    capacity: 17274,
    foundedYear: 2000,
    primaryColor: '#041E42',
    secondaryColor: '#C8102E',
    headCoach: 'Stephanie White',
    coachingStyle: 'Fast Pace',
    championships: 1,
    commissionersCups: 0,
    pace: 83,
    stars: [
      { firstName: 'Caitlin', lastName: 'Clark', pos: 'PG', age: 23, ht: 72, wt: 152, num: 22, ovr: 93, arch: 'Logo-Range Offensive Engine', nat: 'US', three: 17, playmaking: 16 },
      { firstName: 'Aliyah', lastName: 'Boston', pos: 'C', age: 23, ht: 77, wt: 220, num: 7, ovr: 88, arch: 'Interior Anchor & Hub', nat: 'US', rebounding: 11, defense: 8 },
      { firstName: 'Kelsey', lastName: 'Mitchell', pos: 'SG', age: 29, ht: 68, wt: 160, num: 0, ovr: 87, arch: 'Electric Perimeter Scorer', nat: 'US', three: 13 },
      { firstName: 'DeWanna', lastName: 'Bonner', pos: 'SF', age: 37, ht: 76, wt: 143, num: 25, ovr: 83, arch: 'Veteran Stretch Wing', nat: 'US', three: 7, defense: 6 },
      { firstName: 'Natasha', lastName: 'Howard', pos: 'PF', age: 33, ht: 74, wt: 165, num: 6, ovr: 82, arch: 'Two-Way Transition Forward', nat: 'US', defense: 9, rebounding: 7 },
    ],
  },
  {
    id: 'wnba_sea',
    city: 'Seattle',
    name: 'Storm',
    abbr: 'SEA',
    conference: 'Western',
    arena: 'Climate Pledge Arena',
    capacity: 18100,
    foundedYear: 2000,
    primaryColor: '#2C5234',
    secondaryColor: '#FE5000',
    headCoach: 'Noelle Quinn',
    coachingStyle: 'Defensive Pressure',
    championships: 4,
    commissionersCups: 1,
    pace: 80,
    stars: [
      { firstName: 'Nneka', lastName: 'Ogwumike', pos: 'PF', age: 34, ht: 74, wt: 174, num: 3, ovr: 89, arch: 'Hyper-Efficient Two-Way Forward', nat: 'US', defense: 8, rebounding: 8 },
      { firstName: 'Skylar', lastName: 'Diggins-Smith', pos: 'PG', age: 34, ht: 69, wt: 145, num: 4, ovr: 87, arch: 'Attacking Two-Way Guard', nat: 'US', playmaking: 11, defense: 7 },
      { firstName: 'Ezi', lastName: 'Magbegor', pos: 'C', age: 25, ht: 76, wt: 176, num: 13, ovr: 86, arch: 'Elite Rim Protector', nat: 'AU', defense: 14, rebounding: 9 },
      { firstName: 'Gabby', lastName: 'Williams', pos: 'SF', age: 28, ht: 71, wt: 172, num: 5, ovr: 84, arch: 'Lockdown Point Forward', nat: 'FR', defense: 14, playmaking: 7 },
      { firstName: 'Alysha', lastName: 'Clark', pos: 'SF', age: 37, ht: 71, wt: 167, num: 7, ovr: 78, arch: 'Veteran 3-and-D Wing', nat: 'US', three: 9, defense: 9 },
    ],
  },
  {
    id: 'wnba_phx',
    city: 'Phoenix',
    name: 'Mercury',
    abbr: 'PHX',
    conference: 'Western',
    arena: 'PHX Arena',
    capacity: 17071,
    foundedYear: 1997,
    primaryColor: '#201747',
    secondaryColor: '#CB6015',
    headCoach: 'Nate Tibbetts',
    coachingStyle: 'Perimeter Oriented',
    championships: 3,
    commissionersCups: 0,
    pace: 81,
    stars: [
      { firstName: 'Alyssa', lastName: 'Thomas', pos: 'PF', age: 33, ht: 74, wt: 185, num: 25, ovr: 92, arch: 'Triple-Double Engine', nat: 'US', playmaking: 15, defense: 12, rebounding: 11, three: -15 },
      { firstName: 'Kahleah', lastName: 'Copper', pos: 'SG', age: 30, ht: 73, wt: 165, num: 2, ovr: 89, arch: 'Explosive Slasher & Scorer', nat: 'US', three: 7, defense: 6 },
      { firstName: 'Satou', lastName: 'Sabally', pos: 'SF', age: 27, ht: 76, wt: 175, num: 0, ovr: 88, arch: 'Unicorn Point Forward', nat: 'DE', three: 9, playmaking: 7, rebounding: 6 },
      { firstName: 'Sami', lastName: 'Whitcomb', pos: 'SG', age: 36, ht: 70, wt: 145, num: 32, ovr: 79, arch: 'Catch-and-Shoot Specialist', nat: 'AU', three: 13 },
      { firstName: 'Kalani', lastName: 'Brown', pos: 'C', age: 28, ht: 79, wt: 245, num: 21, ovr: 78, arch: 'Interior Paint Presence', nat: 'US', rebounding: 9 },
    ],
  },
  {
    id: 'wnba_dal',
    city: 'Dallas',
    name: 'Wings',
    abbr: 'DAL',
    conference: 'Western',
    arena: 'College Park Center',
    capacity: 7000,
    foundedYear: 1998,
    primaryColor: '#0C2340',
    secondaryColor: '#C4D600',
    headCoach: 'Chris Koclanes',
    coachingStyle: 'Fast Pace',
    championships: 3,
    commissionersCups: 0,
    pace: 82,
    stars: [
      { firstName: 'Arike', lastName: 'Ogunbowale', pos: 'SG', age: 28, ht: 68, wt: 165, num: 24, ovr: 90, arch: 'Clutch Volume Scorer', nat: 'US', three: 11, playmaking: 6 },
      { firstName: 'Paige', lastName: 'Bueckers', pos: 'PG', age: 23, ht: 72, wt: 141, num: 5, ovr: 88, arch: 'Three-Level Floor General', nat: 'US', three: 12, playmaking: 12, defense: 7 },
      { firstName: 'DiJonai', lastName: 'Carrington', pos: 'SG', age: 27, ht: 71, wt: 175, num: 21, ovr: 83, arch: 'Perimeter Lockdown Guard', nat: 'US', defense: 14 },
      { firstName: 'NaLyssa', lastName: 'Smith', pos: 'PF', age: 24, ht: 76, wt: 185, num: 1, ovr: 81, arch: 'Athletic Glass Cleaner', nat: 'US', rebounding: 10 },
      { firstName: 'Teaira', lastName: 'McCowan', pos: 'C', age: 28, ht: 79, wt: 239, num: 7, ovr: 81, arch: 'Dominant Interior Rebounder', nat: 'US', rebounding: 14 },
    ],
  },
  {
    id: 'wnba_atl',
    city: 'Atlanta',
    name: 'Dream',
    abbr: 'ATL',
    conference: 'Eastern',
    arena: 'Gateway Center Arena',
    capacity: 3500,
    foundedYear: 2008,
    primaryColor: '#C8102E',
    secondaryColor: '#418FDE',
    headCoach: 'Karl Smesko',
    coachingStyle: 'Perimeter Oriented',
    championships: 0,
    commissionersCups: 0,
    pace: 79,
    stars: [
      { firstName: 'Rhyne', lastName: 'Howard', pos: 'SF', age: 25, ht: 74, wt: 175, num: 10, ovr: 87, arch: 'Two-Way 3-Point Wing', nat: 'US', three: 11, defense: 8 },
      { firstName: 'Allisha', lastName: 'Gray', pos: 'SG', age: 30, ht: 72, wt: 167, num: 15, ovr: 87, arch: 'Efficient 3-and-D Scorer', nat: 'US', three: 10, defense: 9 },
      { firstName: 'Brittney', lastName: 'Griner', pos: 'C', age: 34, ht: 81, wt: 205, num: 42, ovr: 86, arch: 'Post Scorer & Shot Blocker', nat: 'US', defense: 11, rebounding: 9 },
      { firstName: 'Brionna', lastName: 'Jones', pos: 'C', age: 29, ht: 75, wt: 215, num: 24, ovr: 85, arch: 'Physical Paint Finisher', nat: 'US', rebounding: 9 },
      { firstName: 'Jordin', lastName: 'Canada', pos: 'PG', age: 29, ht: 66, wt: 135, num: 3, ovr: 82, arch: 'Pesky On-Ball Playmaker', nat: 'US', playmaking: 11, defense: 12 },
    ],
  },
  {
    id: 'wnba_chi',
    city: 'Chicago',
    name: 'Sky',
    abbr: 'CHI',
    conference: 'Eastern',
    arena: 'Wintrust Arena',
    capacity: 10387,
    foundedYear: 2006,
    primaryColor: '#418FDE',
    secondaryColor: '#FFCD00',
    headCoach: 'Tyler Marsh',
    coachingStyle: 'Inside Oriented',
    championships: 1,
    commissionersCups: 0,
    pace: 78,
    stars: [
      { firstName: 'Angel', lastName: 'Reese', pos: 'PF', age: 23, ht: 75, wt: 165, num: 5, ovr: 86, arch: 'Relentless Glass Cleaner', nat: 'US', rebounding: 17, defense: 9, three: -14 },
      { firstName: 'Kamilla', lastName: 'Cardoso', pos: 'C', age: 24, ht: 79, wt: 215, num: 10, ovr: 84, arch: 'Towering Rim Protector', nat: 'BR', rebounding: 12, defense: 12 },
      { firstName: 'Courtney', lastName: 'Vandersloot', pos: 'PG', age: 36, ht: 68, wt: 137, num: 22, ovr: 82, arch: 'Veteran Floor General', nat: 'US', playmaking: 15 },
      { firstName: 'Ariel', lastName: 'Atkins', pos: 'SG', age: 28, ht: 68, wt: 167, num: 7, ovr: 84, arch: 'All-Defense 3-and-D Guard', nat: 'US', defense: 13, three: 9 },
      { firstName: 'Rebecca', lastName: 'Allen', pos: 'SF', age: 32, ht: 74, wt: 162, num: 9, ovr: 78, arch: 'Stretch Wing Defender', nat: 'AU', three: 10, defense: 8 },
    ],
  },
  {
    id: 'wnba_la',
    city: 'Los Angeles',
    name: 'Sparks',
    abbr: 'LAS',
    conference: 'Western',
    arena: 'Crypto.com Arena',
    capacity: 19060,
    foundedYear: 1997,
    primaryColor: '#552583',
    secondaryColor: '#FDB927',
    headCoach: 'Lynne Roberts',
    coachingStyle: 'Balanced',
    championships: 3,
    commissionersCups: 0,
    pace: 80,
    stars: [
      { firstName: 'Kelsey', lastName: 'Plum', pos: 'PG', age: 30, ht: 68, wt: 145, num: 10, ovr: 89, arch: 'Dynamic Off-Dribble Guard', nat: 'US', three: 13, playmaking: 9 },
      { firstName: 'Dearica', lastName: 'Hamby', pos: 'PF', age: 31, ht: 75, wt: 189, num: 5, ovr: 86, arch: 'Transition Scoring Forward', nat: 'US', rebounding: 9 },
      { firstName: 'Cameron', lastName: 'Brink', pos: 'C', age: 23, ht: 76, wt: 170, num: 22, ovr: 84, arch: 'Shot-Blocking Stretch Big', nat: 'US', defense: 16, rebounding: 8, three: 5 },
      { firstName: 'Rickea', lastName: 'Jackson', pos: 'SF', age: 24, ht: 74, wt: 175, num: 2, ovr: 83, arch: 'Smooth Three-Level Wing', nat: 'US', three: 7 },
      { firstName: 'Azurá', lastName: 'Stevens', pos: 'PF', age: 29, ht: 78, wt: 180, num: 23, ovr: 80, arch: 'Stretch Frontcourt Wing', nat: 'US', three: 8, rebounding: 7 },
    ],
  },
  {
    id: 'wnba_con',
    city: 'Connecticut',
    name: 'Sun',
    abbr: 'CON',
    conference: 'Eastern',
    arena: 'Mohegan Sun Arena',
    capacity: 9323,
    foundedYear: 1999,
    primaryColor: '#DC4405',
    secondaryColor: '#0A2240',
    headCoach: 'Rachid Meziane',
    coachingStyle: 'Defensive Pressure',
    championships: 0,
    commissionersCups: 0,
    pace: 76,
    stars: [
      { firstName: 'Marina', lastName: 'Mabrey', pos: 'SG', age: 28, ht: 71, wt: 170, num: 3, ovr: 84, arch: 'High-Volume Perimeter Shooter', nat: 'US', three: 13, playmaking: 6 },
      { firstName: 'Tina', lastName: 'Charles', pos: 'C', age: 36, ht: 76, wt: 192, num: 31, ovr: 84, arch: 'Hall-of-Fame Post Scorer', nat: 'US', rebounding: 11 },
      { firstName: 'Natasha', lastName: 'Cloud', pos: 'PG', age: 33, ht: 70, wt: 160, num: 9, ovr: 83, arch: 'Defensive Floor General', nat: 'US', playmaking: 12, defense: 12 },
      { firstName: 'Olivia', lastName: 'Nelson-Ododa', pos: 'C', age: 24, ht: 77, wt: 173, num: 10, ovr: 78, arch: 'Mobile Rim Runner', nat: 'US', defense: 8, rebounding: 8 },
      { firstName: 'Lindsay', lastName: 'Allen', pos: 'PG', age: 30, ht: 68, wt: 145, num: 15, ovr: 77, arch: 'Steady Ball Handler', nat: 'US', playmaking: 9 },
    ],
  },
  {
    id: 'wnba_was',
    city: 'Washington',
    name: 'Mystics',
    abbr: 'WAS',
    conference: 'Eastern',
    arena: 'CareFirst Arena',
    capacity: 4200,
    foundedYear: 1998,
    primaryColor: '#0C2340',
    secondaryColor: '#C8102E',
    headCoach: 'Sydney Johnson',
    coachingStyle: 'Balanced',
    championships: 1,
    commissionersCups: 0,
    pace: 78,
    stars: [
      { firstName: 'Shakira', lastName: 'Austin', pos: 'C', age: 24, ht: 77, wt: 190, num: 0, ovr: 84, arch: 'Athletic Two-Way Center', nat: 'US', defense: 9, rebounding: 9 },
      { firstName: 'Brittney', lastName: 'Sykes', pos: 'SG', age: 31, ht: 69, wt: 154, num: 7, ovr: 84, arch: 'Relentless Defensive Slasher', nat: 'US', defense: 14 },
      { firstName: 'Stefanie', lastName: 'Dolson', pos: 'C', age: 33, ht: 77, wt: 235, num: 31, ovr: 80, arch: 'Stretch Five & Screen Setter', nat: 'US', three: 11 },
      { firstName: 'Aaliyah', lastName: 'Edwards', pos: 'PF', age: 22, ht: 75, wt: 190, num: 24, ovr: 80, arch: 'Physical Young Forward', nat: 'CA', rebounding: 8, defense: 7 },
      { firstName: 'Jade', lastName: 'Melbourne', pos: 'PG', age: 22, ht: 70, wt: 145, num: 5, ovr: 77, arch: 'Uptempo Young Lead Guard', nat: 'AU', playmaking: 8 },
    ],
  },
  {
    id: 'wnba_gsv',
    city: 'Golden State',
    name: 'Valkyries',
    abbr: 'GSV',
    conference: 'Western',
    arena: 'Chase Center',
    capacity: 18064,
    foundedYear: 2025,
    primaryColor: '#B896D4',
    secondaryColor: '#111111',
    headCoach: 'Natalie Nakase',
    coachingStyle: 'Motion Offense',
    championships: 0,
    commissionersCups: 0,
    pace: 80,
    stars: [
      { firstName: 'Kayla', lastName: 'Thornton', pos: 'SF', age: 32, ht: 73, wt: 190, num: 5, ovr: 81, arch: 'Tough 3-and-D Veteran', nat: 'US', defense: 10, three: 7 },
      { firstName: 'Tiffany', lastName: 'Hayes', pos: 'SG', age: 35, ht: 70, wt: 155, num: 15, ovr: 82, arch: 'Sixth-Woman Scoring Spark', nat: 'US', three: 7 },
      { firstName: 'Temi', lastName: 'Fagbenle', pos: 'C', age: 32, ht: 76, wt: 180, num: 14, ovr: 80, arch: 'Running Rim Protector', nat: 'GB', defense: 9, rebounding: 8 },
      { firstName: 'Julie', lastName: 'Vanloo', pos: 'PG', age: 32, ht: 68, wt: 140, num: 35, ovr: 78, arch: 'FIBA Sharpshooting PG', nat: 'BE', three: 11, playmaking: 9 },
      { firstName: 'Kate', lastName: 'Martin', pos: 'SG', age: 24, ht: 72, wt: 172, num: 20, ovr: 77, arch: 'High-IQ Glue Wing', nat: 'US', three: 7, defense: 6 },
    ],
  },
];

const DEPTH_FIRST = ['Maya', 'Jordan', 'Talia', 'Sienna', 'Nadia', 'Brianna', 'Chloe', 'Mila', 'Zoe', 'Elena'];
const DEPTH_LAST = ['Brooks', 'Vance', 'Ellis', 'Morales', 'Keller', 'Grant', 'Hayes', 'Patel', 'Sato', 'Novak'];
const BENCH_POS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C', 'SG', 'PF'];

export function buildWNBADataset(): {
  teams: Record<string, WNBATeam>;
  players: Record<string, UniversePlayer>;
} {
  const teams: Record<string, WNBATeam> = {};
  const players: Record<string, UniversePlayer> = {};

  WNBA_TEAM_SEEDS.forEach((seed, tIdx) => {
    const rosterIds: string[] = [];

    seed.stars.forEach((st, sIdx) => {
      const pid = `${seed.id}_p_${sIdx + 1}`;
      const p = createUniversePlayer({
        id: pid,
        firstName: st.firstName,
        lastName: st.lastName,
        position: st.pos,
        age: st.age,
        heightInches: st.ht,
        weightLbs: st.wt,
        jerseyNumber: st.num,
        teamId: seed.id,
        league: 'INTL',
        targetOvr: st.ovr,
        archetype: st.arch,
        gender: 'W',
        provenanceClass: 'verified_real_world',
        universeRatingContext: 'WNBA_SIM_OVR',
        nationalityCode: st.nat,
        emphasis: {
          three: st.three,
          playmaking: st.playmaking,
          defense: st.defense,
          rebounding: st.rebounding,
        },
      });
      players[pid] = p;
      rosterIds.push(pid);
    });

    // Add 7 simulation rotation/bench players for full 12-player WNBA roster
    for (let b = 0; b < 7; b++) {
      const pid = `${seed.id}_bench_${b + 1}`;
      const pos = BENCH_POS[b];
      const ht = pos === 'C' ? 76 : pos === 'PF' ? 74 : pos === 'SF' ? 72 : pos === 'SG' ? 70 : 68;
      const p = createUniversePlayer({
        id: pid,
        firstName: DEPTH_FIRST[(tIdx * 3 + b) % DEPTH_FIRST.length],
        lastName: DEPTH_LAST[(tIdx * 5 + b * 2) % DEPTH_LAST.length],
        position: pos,
        age: 22 + ((tIdx + b) % 8),
        heightInches: ht,
        weightLbs: ht * 2 + 24,
        jerseyNumber: 31 + b * 3,
        teamId: seed.id,
        league: 'INTL',
        targetOvr: 73 + ((tIdx + b) % 5),
        archetype: b < 3 ? 'Rotation Specialist' : 'Developmental Reserve',
        gender: 'W',
        provenanceClass: 'generated_simulation',
        universeRatingContext: 'WNBA_SIM_OVR',
        nationalityCode: b === 5 ? 'AU' : b === 6 ? 'FR' : 'US',
      });
      players[pid] = p;
      rosterIds.push(pid);
    }

    const rosterObjs = rosterIds.map((id) => players[id]);
    const avgTop8 = Math.round(
      rosterObjs
        .slice()
        .sort((a, b) => b.overall - a.overall)
        .slice(0, 8)
        .reduce((s, p) => s + p.overall, 0) / 8,
    );

    teams[seed.id] = {
      id: seed.id,
      city: seed.city,
      name: seed.name,
      fullName: `${seed.city} ${seed.name}`,
      abbr: seed.abbr,
      conference: seed.conference,
      arena: seed.arena,
      capacity: seed.capacity,
      foundedYear: seed.foundedYear,
      primaryColor: seed.primaryColor,
      secondaryColor: seed.secondaryColor,
      headCoach: seed.headCoach,
      coachingStyle: seed.coachingStyle,
      championships: seed.championships,
      commissionersCups: seed.commissionersCups,
      pace: seed.pace,
      teamOverall: avgTop8,
      offStrength: Math.min(99, avgTop8 + 1),
      defStrength: Math.min(99, avgTop8),
      provenanceClass: 'verified_real_world',
      dataStatus: 'VERIFIED_LEAGUE_SOURCE',
      sourceName: 'WNBA.com Official Franchise Directory (2025 Active Teams; WNBA_SIM_OVR ratings)',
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

  return { teams, players };
}
