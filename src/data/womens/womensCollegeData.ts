import { CoachingStyle, Position } from '../../types/basketball';
import { UniversePlayer, WomensCollegeTeam } from '../../types/universe';
import { createUniversePlayer } from '../../engine/universe/playerFactory';

interface NCAAWSeed {
  id: string;
  schoolName: string;
  nickname: string;
  abbr: string;
  conference: string;
  city: string;
  state: string;
  arena: string;
  primaryColor: string;
  secondaryColor: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  nationalTitles: number;
  prestige: number;
  pace: number;
  stars: { firstName: string; lastName: string; pos: Position; age: number; ht: number; ovr: number; arch: string }[];
}

const NCAAW_SEEDS: NCAAWSeed[] = [
  {
    id: 'ncaaw_sc',
    schoolName: 'South Carolina',
    nickname: 'Gamecocks',
    abbr: 'SCAR',
    conference: 'SEC',
    city: 'Columbia',
    state: 'SC',
    arena: 'Colonial Life Arena',
    primaryColor: '#73000A',
    secondaryColor: '#000000',
    headCoach: 'Dawn Staley',
    coachingStyle: 'Defensive Pressure',
    nationalTitles: 3,
    prestige: 98,
    pace: 72,
    stars: [
      { firstName: 'Chloe', lastName: 'Kitts', pos: 'PF', age: 20, ht: 74, ovr: 86, arch: 'Versatile Power Forward' },
      { firstName: 'MiLaysia', lastName: 'Fulwiley', pos: 'SG', age: 20, ht: 70, ovr: 87, arch: 'Electric Transition Guard' },
      { firstName: 'Joyce', lastName: 'Edwards', pos: 'PF', age: 19, ht: 75, ovr: 86, arch: 'Two-Way Star Forward' },
    ],
  },
  {
    id: 'ncaaw_uconn',
    schoolName: 'UConn',
    nickname: 'Huskies',
    abbr: 'CONN',
    conference: 'Big East',
    city: 'Storrs',
    state: 'CT',
    arena: 'Gampel Pavilion',
    primaryColor: '#000E2F',
    secondaryColor: '#FFFFFF',
    headCoach: 'Geno Auriemma',
    coachingStyle: 'Motion Offense',
    nationalTitles: 12,
    prestige: 99,
    pace: 73,
    stars: [
      { firstName: 'Sarah', lastName: 'Strong', pos: 'PF', age: 19, ht: 74, ovr: 90, arch: 'Point-Forward Phenom' },
      { firstName: 'Azzi', lastName: 'Fudd', pos: 'SG', age: 22, ht: 71, ovr: 89, arch: 'Pure Three-Point Sniper' },
      { firstName: 'KK', lastName: 'Arnold', pos: 'PG', age: 20, ht: 69, ovr: 82, arch: 'Lockdown Tempo Guard' },
    ],
  },
  {
    id: 'ncaaw_ucla',
    schoolName: 'UCLA',
    nickname: 'Bruins',
    abbr: 'UCLA',
    conference: 'Big Ten',
    city: 'Los Angeles',
    state: 'CA',
    arena: 'Pauley Pavilion',
    primaryColor: '#2774AE',
    secondaryColor: '#FFD100',
    headCoach: 'Cori Close',
    coachingStyle: 'Balanced',
    nationalTitles: 0,
    prestige: 92,
    pace: 72,
    stars: [
      { firstName: 'Lauren', lastName: 'Betts', pos: 'C', age: 21, ht: 79, ovr: 91, arch: 'Dominant Paint Anchor' },
      { firstName: 'Kiki', lastName: 'Rice', pos: 'PG', age: 21, ht: 71, ovr: 86, arch: 'Two-Way Floor General' },
      { firstName: 'Gabriela', lastName: 'Jaquez', pos: 'SF', age: 21, ht: 72, ovr: 82, arch: 'Relentless Hustle Wing' },
    ],
  },
  {
    id: 'ncaaw_usc',
    schoolName: 'USC',
    nickname: 'Trojans',
    abbr: 'USC',
    conference: 'Big Ten',
    city: 'Los Angeles',
    state: 'CA',
    arena: 'Galen Center',
    primaryColor: '#990000',
    secondaryColor: '#FFC72C',
    headCoach: 'Lindsay Gottlieb',
    coachingStyle: 'Fast Pace',
    nationalTitles: 2,
    prestige: 91,
    pace: 74,
    stars: [
      { firstName: 'JuJu', lastName: 'Watkins', pos: 'SG', age: 20, ht: 74, ovr: 93, arch: 'Generational Scoring Wing' },
      { firstName: 'Kennedy', lastName: 'Smith', pos: 'SF', age: 19, ht: 73, ovr: 83, arch: '3-and-D Lockdown Wing' },
      { firstName: 'Kayleigh', lastName: 'Heckel', pos: 'PG', age: 19, ht: 69, ovr: 80, arch: 'Speedy Lead Guard' },
    ],
  },
  {
    id: 'ncaaw_tex',
    schoolName: 'Texas',
    nickname: 'Longhorns',
    abbr: 'TEX',
    conference: 'SEC',
    city: 'Austin',
    state: 'TX',
    arena: 'Moody Center',
    primaryColor: '#BF5700',
    secondaryColor: '#FFFFFF',
    headCoach: 'Vic Schaefer',
    coachingStyle: 'Defensive Pressure',
    nationalTitles: 1,
    prestige: 90,
    pace: 70,
    stars: [
      { firstName: 'Madison', lastName: 'Booker', pos: 'SF', age: 20, ht: 73, ovr: 89, arch: 'Mid-Range Point Wing' },
      { firstName: 'Rori', lastName: 'Harmon', pos: 'PG', age: 22, ht: 66, ovr: 86, arch: 'All-Defense Floor General' },
      { firstName: 'Kyla', lastName: 'Oldacre', pos: 'C', age: 21, ht: 78, ovr: 81, arch: 'Physical Interior Big' },
    ],
  },
  {
    id: 'ncaaw_nd',
    schoolName: 'Notre Dame',
    nickname: 'Fighting Irish',
    abbr: 'ND',
    conference: 'ACC',
    city: 'South Bend',
    state: 'IN',
    arena: 'Purcell Pavilion',
    primaryColor: '#0C2340',
    secondaryColor: '#C99700',
    headCoach: 'Niele Ivey',
    coachingStyle: 'Fast Pace',
    nationalTitles: 2,
    prestige: 91,
    pace: 74,
    stars: [
      { firstName: 'Hannah', lastName: 'Hidalgo', pos: 'PG', age: 20, ht: 66, ovr: 91, arch: 'Ball-Hawking Scoring Guard' },
      { firstName: 'Cassandre', lastName: 'Prosper', pos: 'SF', age: 20, ht: 74, ovr: 81, arch: 'Athletic Two-Way Wing' },
      { firstName: 'Kate', lastName: 'Koval', pos: 'C', age: 19, ht: 77, ovr: 82, arch: 'Rim-Protecting Post Big' },
    ],
  },
  {
    id: 'ncaaw_lsu',
    schoolName: 'LSU',
    nickname: 'Tigers',
    abbr: 'LSU',
    conference: 'SEC',
    city: 'Baton Rouge',
    state: 'LA',
    arena: 'Pete Maravich Assembly Center',
    primaryColor: '#461D7C',
    secondaryColor: '#FDD023',
    headCoach: 'Kim Mulkey',
    coachingStyle: 'Fast Pace',
    nationalTitles: 1,
    prestige: 90,
    pace: 75,
    stars: [
      { firstName: "Flau'jae", lastName: 'Johnson', pos: 'SG', age: 21, ht: 70, ovr: 88, arch: 'Two-Way Transition Star' },
      { firstName: 'Mikaylah', lastName: 'Williams', pos: 'SG', age: 20, ht: 72, ovr: 87, arch: 'Three-Level Wing Scorer' },
      { firstName: 'Kailyn', lastName: 'Gilbert', pos: 'PG', age: 21, ht: 68, ovr: 81, arch: 'Attacking Spark Guard' },
    ],
  },
  {
    id: 'ncaaw_duke',
    schoolName: 'Duke',
    nickname: 'Blue Devils',
    abbr: 'DUKE',
    conference: 'ACC',
    city: 'Durham',
    state: 'NC',
    arena: 'Cameron Indoor Stadium',
    primaryColor: '#003087',
    secondaryColor: '#FFFFFF',
    headCoach: 'Kara Lawson',
    coachingStyle: 'Defensive Pressure',
    nationalTitles: 0,
    prestige: 86,
    pace: 69,
    stars: [
      { firstName: 'Toby', lastName: 'Fournier', pos: 'PF', age: 19, ht: 74, ovr: 86, arch: 'Explosive Rim-Finishing Forward' },
      { firstName: 'Ashlon', lastName: 'Jackson', pos: 'SG', age: 21, ht: 72, ovr: 83, arch: '3-and-D Perimeter Guard' },
    ],
  },
  {
    id: 'ncaaw_tcu',
    schoolName: 'TCU',
    nickname: 'Horned Frogs',
    abbr: 'TCU',
    conference: 'Big 12',
    city: 'Fort Worth',
    state: 'TX',
    arena: 'Schollmaier Arena',
    primaryColor: '#4D1979',
    secondaryColor: '#A3A9AC',
    headCoach: 'Mark Campbell',
    coachingStyle: 'Perimeter Oriented',
    nationalTitles: 0,
    prestige: 82,
    pace: 71,
    stars: [
      { firstName: 'Olivia', lastName: 'Miles', pos: 'PG', age: 22, ht: 70, ovr: 87, arch: 'Creative Pass-First General' },
      { firstName: 'Donovyn', lastName: 'Hunter', pos: 'SG', age: 20, ht: 72, ovr: 80, arch: 'Lengthy Combo Guard' },
    ],
  },
  {
    id: 'ncaaw_ncsu',
    schoolName: 'NC State',
    nickname: 'Wolfpack',
    abbr: 'NCST',
    conference: 'ACC',
    city: 'Raleigh',
    state: 'NC',
    arena: 'Reynolds Coliseum',
    primaryColor: '#CC0000',
    secondaryColor: '#000000',
    headCoach: 'Wes Moore',
    coachingStyle: 'Balanced',
    nationalTitles: 0,
    prestige: 85,
    pace: 71,
    stars: [
      { firstName: 'Zoe', lastName: 'Brooks', pos: 'PG', age: 20, ht: 70, ovr: 85, arch: 'Slashing Playmaker' },
      { firstName: 'Zamareya', lastName: 'Jones', pos: 'SG', age: 19, ht: 67, ovr: 80, arch: 'Sharpshooting Guard' },
    ],
  },
  {
    id: 'ncaaw_ou',
    schoolName: 'Oklahoma',
    nickname: 'Sooners',
    abbr: 'OU',
    conference: 'SEC',
    city: 'Norman',
    state: 'OK',
    arena: 'Lloyd Noble Center',
    primaryColor: '#841617',
    secondaryColor: '#FDF9D8',
    headCoach: 'Jennie Baranczyk',
    coachingStyle: 'Fast Pace',
    nationalTitles: 0,
    prestige: 85,
    pace: 76,
    stars: [
      { firstName: 'Raegan', lastName: 'Beers', pos: 'C', age: 21, ht: 76, ovr: 87, arch: 'Double-Double Post Anchor' },
      { firstName: 'Payton', lastName: 'Verhulst', pos: 'SG', age: 22, ht: 73, ovr: 83, arch: 'Tall Perimeter Shooter' },
    ],
  },
  {
    id: 'ncaaw_tenn',
    schoolName: 'Tennessee',
    nickname: 'Lady Vols',
    abbr: 'TENN',
    conference: 'SEC',
    city: 'Knoxville',
    state: 'TN',
    arena: 'Thompson-Boling Arena',
    primaryColor: '#FF8200',
    secondaryColor: '#FFFFFF',
    headCoach: 'Kim Caldwell',
    coachingStyle: 'Fast Pace',
    nationalTitles: 8,
    prestige: 90,
    pace: 78,
    stars: [
      { firstName: 'Talaysia', lastName: 'Cooper', pos: 'SG', age: 21, ht: 72, ovr: 85, arch: 'Full-Court Press Disruptor' },
      { firstName: 'Zee', lastName: 'Spearman', pos: 'PF', age: 21, ht: 76, ovr: 81, arch: 'Stretch Interior Forward' },
    ],
  },
  {
    id: 'ncaaw_iowa',
    schoolName: 'Iowa',
    nickname: 'Hawkeyes',
    abbr: 'IOWA',
    conference: 'Big Ten',
    city: 'Iowa City',
    state: 'IA',
    arena: 'Carver-Hawkeye Arena',
    primaryColor: '#FFCD00',
    secondaryColor: '#000000',
    headCoach: 'Jan Jensen',
    coachingStyle: 'Motion Offense',
    nationalTitles: 0,
    prestige: 85,
    pace: 73,
    stars: [
      { firstName: 'Hannah', lastName: 'Stuelke', pos: 'PF', age: 21, ht: 74, ovr: 85, arch: 'Rim-Running Forward' },
      { firstName: 'Taylor', lastName: 'McCabe', pos: 'SG', age: 21, ht: 69, ovr: 79, arch: 'Catch-and-Shoot Specialist' },
    ],
  },
  {
    id: 'ncaaw_stan',
    schoolName: 'Stanford',
    nickname: 'Cardinal',
    abbr: 'STAN',
    conference: 'ACC',
    city: 'Stanford',
    state: 'CA',
    arena: 'Maples Pavilion',
    primaryColor: '#8C1515',
    secondaryColor: '#FFFFFF',
    headCoach: 'Kate Paye',
    coachingStyle: 'Motion Offense',
    nationalTitles: 3,
    prestige: 89,
    pace: 70,
    stars: [
      { firstName: 'Nunu', lastName: 'Agara', pos: 'PF', age: 20, ht: 74, ovr: 84, arch: 'Versatile Inside-Out Forward' },
      { firstName: 'Chloe', lastName: 'Clardy', pos: 'PG', age: 20, ht: 69, ovr: 80, arch: 'Quick Two-Way Guard' },
    ],
  },
  {
    id: 'ncaaw_bay',
    schoolName: 'Baylor',
    nickname: 'Bears',
    abbr: 'BAY',
    conference: 'Big 12',
    city: 'Waco',
    state: 'TX',
    arena: 'Foster Pavilion',
    primaryColor: '#154734',
    secondaryColor: '#FFB81C',
    headCoach: 'Nicki Collen',
    coachingStyle: 'Balanced',
    nationalTitles: 3,
    prestige: 86,
    pace: 72,
    stars: [
      { firstName: 'Darianna', lastName: 'Littlepage-Buggs', pos: 'SF', age: 21, ht: 73, ovr: 84, arch: 'Glass-Cleaning Wing' },
      { firstName: 'Bella', lastName: 'Fontleroy', pos: 'PF', age: 21, ht: 72, ovr: 82, arch: 'Stretch Four Defender' },
    ],
  },
  {
    id: 'ncaaw_osu',
    schoolName: 'Ohio State',
    nickname: 'Buckeyes',
    abbr: 'OSU',
    conference: 'Big Ten',
    city: 'Columbus',
    state: 'OH',
    arena: 'Value City Arena',
    primaryColor: '#BB0000',
    secondaryColor: '#666666',
    headCoach: 'Kevin McGuff',
    coachingStyle: 'Defensive Pressure',
    nationalTitles: 0,
    prestige: 85,
    pace: 75,
    stars: [
      { firstName: 'Jaloni', lastName: 'Cambridge', pos: 'PG', age: 19, ht: 67, ovr: 86, arch: 'Blurring Tempo Guard' },
      { firstName: 'Chance', lastName: 'Gray', pos: 'SG', age: 21, ht: 69, ovr: 82, arch: 'Perimeter Shot Maker' },
    ],
  },
];

const GEN_FIRST = ['Avery', 'Sydney', 'Peyton', 'Kendall', 'Riley', 'Morgan', 'Taylor', 'Camille', 'Naomi', 'Skylar', 'Harper', 'Brooke'];
const GEN_LAST = ['Miller', 'Bennett', 'Coleman', 'Frazier', 'Horton', 'Dawson', 'Lawson', 'Pruitt', 'Whitaker', 'Caldwell', 'Monroe', 'Vaughn'];
const FILL_POS: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

export function buildWomensCollegeDataset(): {
  teams: Record<string, WomensCollegeTeam>;
  players: Record<string, UniversePlayer>;
} {
  const teams: Record<string, WomensCollegeTeam> = {};
  const players: Record<string, UniversePlayer> = {};

  NCAAW_SEEDS.forEach((seed, idx) => {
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
        weightLbs: st.ht * 2 + 16,
        jerseyNumber: 2 + sIdx * 7,
        teamId: seed.id,
        league: 'NCAA',
        targetOvr: st.ovr,
        archetype: st.arch,
        gender: 'W',
        provenanceClass: 'verified_real_world',
        universeRatingContext: 'NCAAW_SIM_OVR',
        nationalityCode: 'US',
      });
      rosterIds.push(pid);
    });

    const needed = 12 - seed.stars.length;
    for (let g = 0; g < needed; g++) {
      const pid = `${seed.id}_g_${g + 1}`;
      const pos = FILL_POS[(seed.stars.length + g) % FILL_POS.length];
      const ht = pos === 'C' ? 76 : pos === 'PF' ? 74 : pos === 'SF' ? 72 : pos === 'SG' ? 70 : 68;
      const baseOvr = Math.round(seed.prestige * 0.78 - g * 1.4);
      players[pid] = createUniversePlayer({
        id: pid,
        firstName: GEN_FIRST[(idx * 3 + g) % GEN_FIRST.length],
        lastName: GEN_LAST[(idx * 4 + g * 2) % GEN_LAST.length],
        position: pos,
        age: 18 + (g % 4),
        heightInches: ht,
        weightLbs: ht * 2 + 14,
        jerseyNumber: 11 + g * 3,
        teamId: seed.id,
        league: 'NCAA',
        targetOvr: Math.max(66, Math.min(82, baseOvr)),
        archetype: g < 3 ? 'Starter Depth' : 'Rotation Scholar-Athlete',
        gender: 'W',
        provenanceClass: 'generated_simulation',
        universeRatingContext: 'NCAAW_SIM_OVR',
        nationalityCode: 'US',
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

    teams[seed.id] = {
      id: seed.id,
      schoolName: seed.schoolName,
      nickname: seed.nickname,
      abbr: seed.abbr,
      conference: seed.conference,
      city: seed.city,
      state: seed.state,
      arena: seed.arena,
      primaryColor: seed.primaryColor,
      secondaryColor: seed.secondaryColor,
      headCoach: seed.headCoach,
      coachingStyle: seed.coachingStyle,
      nationalTitles: seed.nationalTitles,
      prestige: seed.prestige,
      pace: seed.pace,
      teamOverall: avgOvr,
      provenanceClass: 'verified_real_world',
      verifiedRosterCount: seed.stars.length,
      generatedRosterCount: needed,
      sourceName: 'NCAA.com Women\'s D1 Directory (Verified star anchors + generated depth; NCAAW_SIM_OVR)',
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
