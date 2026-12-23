import { CoachingStyle, Position } from '../../types/basketball';
import {
  HistoricalEraDefinition,
  HistoricalEraId,
  HistoricalTeamSnapshot,
  UniversePlayer,
  WhatIfScenarioTemplate,
} from '../../types/universe';
import { createUniversePlayer } from '../../engine/universe/playerFactory';

export const HISTORICAL_ERAS: HistoricalEraDefinition[] = [
  {
    id: '1976_77_PRE3PT',
    label: '1976–77 Pre-3PT Era',
    seasonLabel: '1976–77',
    rulesetId: 'ERA_1970S_PRE3PT',
    headline: 'ABA–NBA Merger & No 3-Point Line',
    rulesSummary: 'No 3-point line (0 3PA), 24s shot clock, fast transition tempo, dominant centers & mid-range wings.',
    threePointLineActive: false,
    targetAvgPpg: 106.5,
    targetThreeRatePct: 0,
    historicalChampion: 'Portland Trail Blazers',
    historicalMvp: 'Kareem Abdul-Jabbar',
    provenanceNotes: 'historical_verified franchises & season-appropriate star anchors; reconstructed bench depth.',
  },
  {
    id: '1985_86_GOLDEN',
    label: '1985–86 Golden Era',
    seasonLabel: '1985–86',
    rulesetId: 'ERA_1980S_NBA',
    headline: 'Bird’s Celtics vs Showtime Lakers vs Young Jordan',
    rulesSummary: '3PT arc active (~4–6 3PA/g), uptempo passing offenses, physical paint defense.',
    threePointLineActive: true,
    targetAvgPpg: 110.2,
    targetThreeRatePct: 4.5,
    historicalChampion: 'Boston Celtics',
    historicalMvp: 'Larry Bird',
    provenanceNotes: 'Season-accurate ratings (e.g., 2nd-year Jordan 91 vs Prime Larry Bird 98).',
  },
  {
    id: '1995_96_PHYSICAL',
    label: '1995–96 Physical Era',
    seasonLabel: '1995–96',
    rulesetId: 'ERA_1990S_PHYSICAL',
    headline: '72-Win Bulls, Sonic Boom & Half-Court Grit',
    rulesSummary: 'Shortened 22ft arc, rugged hand-checking, slower half-court grind, post-up anchors.',
    threePointLineActive: true,
    targetAvgPpg: 99.5,
    targetThreeRatePct: 19.5,
    historicalChampion: 'Chicago Bulls',
    historicalMvp: 'Michael Jordan',
    provenanceNotes: 'Includes Seattle SuperSonics (authentic pre-relocation franchise) and 72-10 Bulls core.',
  },
  {
    id: '2003_04_DEADBALL',
    label: '2003–04 Deadball Era',
    seasonLabel: '2003–04',
    rulesetId: 'ERA_2000S_DEADBALL',
    headline: 'Pistons Defense, Prime KG/Duncan & Rookie LeBron',
    rulesSummary: 'Slowest modern pace (~89 poss), legal zone defenses, tough mid-range shotmaking.',
    threePointLineActive: true,
    targetAvgPpg: 93.4,
    targetThreeRatePct: 18.8,
    historicalChampion: 'Detroit Pistons',
    historicalMvp: 'Kevin Garnett',
    provenanceNotes: 'Rookie LeBron James (84 OVR) & Rookie Dwyane Wade (82 OVR) calibrated strictly to 2003–04 age/role.',
  },
  {
    id: '2015_16_PACE_SPACE',
    label: '2015–16 Pace-and-Space',
    seasonLabel: '2015–16',
    rulesetId: 'ERA_2010S_PACE_SPACE',
    headline: '73-Win Warriors, Cavs Comeback & OKC Thunder',
    rulesSummary: 'Switching defenses, pull-up 3-point surge, small-ball lineups.',
    threePointLineActive: true,
    targetAvgPpg: 102.7,
    targetThreeRatePct: 28.5,
    historicalChampion: 'Cleveland Cavaliers',
    historicalMvp: 'Stephen Curry',
    provenanceNotes: 'Verified 2015–16 contenders including 73-9 Warriors, Cavs, Thunder, and 67-win Spurs.',
  },
  {
    id: 'ALL_TIME_LEGENDS',
    label: 'All-Time Franchise Legends',
    seasonLabel: 'All-Time',
    rulesetId: 'ERA_2020S_MODERN',
    headline: 'Peak Franchise Icons Collide',
    rulesSummary: 'Modern spacing ruleset featuring curated All-Time Franchise Legend squads.',
    threePointLineActive: true,
    targetAvgPpg: 112.0,
    targetThreeRatePct: 35.0,
    historicalChampion: 'Exhibition Series',
    historicalMvp: 'All-Time Showcase',
    provenanceNotes: 'Separate All-Time Legends sandbox — strictly isolated from realistic single-season historical eras.',
  },
];

interface HistTeamSeed {
  id: string;
  city: string;
  name: string;
  abbr: string;
  conference: 'Eastern' | 'Western';
  primaryColor: string;
  secondaryColor: string;
  coach: string;
  style: CoachingStyle;
  pace: number;
  w: number;
  l: number;
  result: string;
  stars: { firstName: string; lastName: string; pos: Position; age: number; ht: number; ovr: number; three?: number; defense?: number; playmaking?: number; rebounding?: number }[];
}

const ERA_TEAMS: Record<HistoricalEraId, HistTeamSeed[]> = {
  '1976_77_PRE3PT': [
    {
      id: 'hist_77_por', city: 'Portland', name: 'Trail Blazers', abbr: 'POR', conference: 'Western',
      primaryColor: '#E03A3E', secondaryColor: '#000000', coach: 'Jack Ramsay', style: 'Motion Offense', pace: 106, w: 49, l: 33, result: 'NBA Champion',
      stars: [
        { firstName: 'Bill', lastName: 'Walton', pos: 'C', age: 24, ht: 83, ovr: 95, defense: 14, rebounding: 14, playmaking: 12 },
        { firstName: 'Maurice', lastName: 'Lucas', pos: 'PF', age: 24, ht: 81, ovr: 89, rebounding: 10, defense: 8 },
        { firstName: 'Lionel', lastName: 'Hollins', pos: 'PG', age: 23, ht: 75, ovr: 84, defense: 10, playmaking: 8 },
      ],
    },
    {
      id: 'hist_77_phi', city: 'Philadelphia', name: '76ers', abbr: 'PHI', conference: 'Eastern',
      primaryColor: '#006BB6', secondaryColor: '#ED174C', coach: 'Gene Shue', style: 'Fast Pace', pace: 108, w: 50, l: 32, result: 'NBA Finals',
      stars: [
        { firstName: 'Julius', lastName: 'Erving', pos: 'SF', age: 26, ht: 79, ovr: 96, defense: 9 },
        { firstName: 'George', lastName: 'McGinnis', pos: 'PF', age: 26, ht: 80, ovr: 89, rebounding: 11 },
        { firstName: 'Doug', lastName: 'Collins', pos: 'SG', age: 25, ht: 78, ovr: 86 },
      ],
    },
    {
      id: 'hist_77_lal', city: 'Los Angeles', name: 'Lakers', abbr: 'LAL', conference: 'Western',
      primaryColor: '#552583', secondaryColor: '#FDB927', coach: 'Jerry West', style: 'Inside Oriented', pace: 104, w: 53, l: 29, result: 'West Finals',
      stars: [
        { firstName: 'Kareem', lastName: 'Abdul-Jabbar', pos: 'C', age: 29, ht: 86, ovr: 98, defense: 13, rebounding: 13 },
        { firstName: 'Lucius', lastName: 'Allen', pos: 'PG', age: 29, ht: 74, ovr: 83, playmaking: 9 },
        { firstName: 'Kermit', lastName: 'Washington', pos: 'PF', age: 25, ht: 80, ovr: 82, rebounding: 11 },
      ],
    },
    {
      id: 'hist_77_den', city: 'Denver', name: 'Nuggets', abbr: 'DEN', conference: 'Western',
      primaryColor: '#0E2240', secondaryColor: '#FEC524', coach: 'Larry Brown', style: 'Fast Pace', pace: 110, w: 50, l: 32, result: 'West Semis',
      stars: [
        { firstName: 'David', lastName: 'Thompson', pos: 'SG', age: 22, ht: 76, ovr: 94 },
        { firstName: 'Dan', lastName: 'Issel', pos: 'C', age: 28, ht: 81, ovr: 90, rebounding: 9 },
        { firstName: 'Bobby', lastName: 'Jones', pos: 'PF', age: 25, ht: 81, ovr: 88, defense: 16 },
      ],
    },
    {
      id: 'hist_77_hou', city: 'Houston', name: 'Rockets', abbr: 'HOU', conference: 'Eastern',
      primaryColor: '#CE1141', secondaryColor: '#FDB927', coach: 'Tom Nissalke', style: 'Inside Oriented', pace: 102, w: 49, l: 33, result: 'East Finals',
      stars: [
        { firstName: 'Moses', lastName: 'Malone', pos: 'C', age: 21, ht: 82, ovr: 89, rebounding: 17 },
        { firstName: 'Rudy', lastName: 'Tomjanovich', pos: 'PF', age: 28, ht: 80, ovr: 88 },
        { firstName: 'Calvin', lastName: 'Murphy', pos: 'PG', age: 28, ht: 69, ovr: 87 },
      ],
    },
    {
      id: 'hist_77_bos', city: 'Boston', name: 'Celtics', abbr: 'BOS', conference: 'Eastern',
      primaryColor: '#007A33', secondaryColor: '#BA9653', coach: 'Tom Heinsohn', style: 'Fast Pace', pace: 106, w: 44, l: 38, result: 'East Semis',
      stars: [
        { firstName: 'Dave', lastName: 'Cowens', pos: 'C', age: 28, ht: 81, ovr: 91, rebounding: 13, defense: 10 },
        { firstName: 'Jo Jo', lastName: 'White', pos: 'PG', age: 30, ht: 75, ovr: 88, playmaking: 9 },
        { firstName: 'John', lastName: 'Havlicek', pos: 'SF', age: 36, ht: 77, ovr: 85, defense: 9 },
      ],
    },
  ],
  '1985_86_GOLDEN': [
    {
      id: 'hist_86_bos', city: 'Boston', name: 'Celtics', abbr: 'BOS', conference: 'Eastern',
      primaryColor: '#007A33', secondaryColor: '#FFFFFF', coach: 'K.C. Jones', style: 'Motion Offense', pace: 101, w: 67, l: 15, result: 'NBA Champion',
      stars: [
        { firstName: 'Larry', lastName: 'Bird', pos: 'SF', age: 29, ht: 81, ovr: 98, three: 14, playmaking: 12, rebounding: 9 },
        { firstName: 'Kevin', lastName: 'McHale', pos: 'PF', age: 28, ht: 82, ovr: 93, defense: 11 },
        { firstName: 'Robert', lastName: 'Parish', pos: 'C', age: 32, ht: 85, ovr: 88, rebounding: 10 },
        { firstName: 'Dennis', lastName: 'Johnson', pos: 'PG', age: 31, ht: 76, ovr: 86, defense: 13, playmaking: 8 },
      ],
    },
    {
      id: 'hist_86_lal', city: 'Los Angeles', name: 'Lakers', abbr: 'LAL', conference: 'Western',
      primaryColor: '#552583', secondaryColor: '#FDB927', coach: 'Pat Riley', style: 'Fast Pace', pace: 105, w: 62, l: 20, result: 'West Finals',
      stars: [
        { firstName: 'Magic', lastName: 'Johnson', pos: 'PG', age: 26, ht: 81, ovr: 97, playmaking: 18, rebounding: 7 },
        { firstName: 'Kareem', lastName: 'Abdul-Jabbar', pos: 'C', age: 38, ht: 86, ovr: 91 },
        { firstName: 'James', lastName: 'Worthy', pos: 'SF', age: 24, ht: 81, ovr: 90 },
        { firstName: 'Michael', lastName: 'Cooper', pos: 'SG', age: 29, ht: 77, ovr: 84, defense: 15 },
      ],
    },
    {
      id: 'hist_86_hou', city: 'Houston', name: 'Rockets', abbr: 'HOU', conference: 'Western',
      primaryColor: '#CE1141', secondaryColor: '#FDB927', coach: 'Bill Fitch', style: 'Inside Oriented', pace: 103, w: 51, l: 31, result: 'NBA Finals',
      stars: [
        { firstName: 'Hakeem', lastName: 'Olajuwon', pos: 'C', age: 23, ht: 84, ovr: 93, defense: 14, rebounding: 12 },
        { firstName: 'Ralph', lastName: 'Sampson', pos: 'PF', age: 25, ht: 88, ovr: 89, rebounding: 10 },
        { firstName: 'Rodney', lastName: 'McCray', pos: 'SF', age: 24, ht: 79, ovr: 83, defense: 9 },
      ],
    },
    {
      id: 'hist_86_chi', city: 'Chicago', name: 'Bulls', abbr: 'CHI', conference: 'Eastern',
      primaryColor: '#CE1141', secondaryColor: '#000000', coach: 'Stan Albeck', style: 'Fast Pace', pace: 102, w: 30, l: 52, result: 'East First Round (63-pt Playoff Game)',
      stars: [
        { firstName: 'Michael', lastName: 'Jordan', pos: 'SG', age: 22, ht: 78, ovr: 92, defense: 10 },
        { firstName: 'Orlando', lastName: 'Woolridge', pos: 'SF', age: 26, ht: 81, ovr: 83 },
        { firstName: 'Charles', lastName: 'Oakley', pos: 'PF', age: 22, ht: 81, ovr: 81, rebounding: 13 },
      ],
    },
    {
      id: 'hist_86_mil', city: 'Milwaukee', name: 'Bucks', abbr: 'MIL', conference: 'Eastern',
      primaryColor: '#00471B', secondaryColor: '#EEE1C6', coach: 'Don Nelson', style: 'Defensive Pressure', pace: 101, w: 57, l: 25, result: 'East Finals',
      stars: [
        { firstName: 'Sidney', lastName: 'Moncrief', pos: 'SG', age: 28, ht: 76, ovr: 91, defense: 16 },
        { firstName: 'Terry', lastName: 'Cummings', pos: 'PF', age: 24, ht: 81, ovr: 89 },
        { firstName: 'Paul', lastName: 'Pressey', pos: 'SF', age: 27, ht: 77, ovr: 85, playmaking: 10, defense: 12 },
      ],
    },
    {
      id: 'hist_86_det', city: 'Detroit', name: 'Pistons', abbr: 'DET', conference: 'Eastern',
      primaryColor: '#C8102E', secondaryColor: '#1D42BA', coach: 'Chuck Daly', style: 'Defensive Pressure', pace: 102, w: 46, l: 36, result: 'East First Round',
      stars: [
        { firstName: 'Isiah', lastName: 'Thomas', pos: 'PG', age: 24, ht: 73, ovr: 93, playmaking: 15 },
        { firstName: 'Bill', lastName: 'Laimbeer', pos: 'C', age: 28, ht: 83, ovr: 85, rebounding: 12 },
        { firstName: 'Joe', lastName: 'Dumars', pos: 'SG', age: 22, ht: 75, ovr: 81, defense: 11 },
      ],
    },
  ],
  '1995_96_PHYSICAL': [
    {
      id: 'hist_96_chi', city: 'Chicago', name: 'Bulls', abbr: 'CHI', conference: 'Eastern',
      primaryColor: '#CE1141', secondaryColor: '#000000', coach: 'Phil Jackson', style: 'Motion Offense', pace: 91, w: 72, l: 10, result: 'NBA Champion (72-10)',
      stars: [
        { firstName: 'Michael', lastName: 'Jordan', pos: 'SG', age: 32, ht: 78, ovr: 99, defense: 14, three: 6 },
        { firstName: 'Scottie', lastName: 'Pippen', pos: 'SF', age: 30, ht: 80, ovr: 94, defense: 16, playmaking: 10 },
        { firstName: 'Dennis', lastName: 'Rodman', pos: 'PF', age: 34, ht: 79, ovr: 87, rebounding: 18, defense: 16 },
        { firstName: 'Toni', lastName: 'Kukoč', pos: 'PF', age: 27, ht: 82, ovr: 85, playmaking: 8, three: 8 },
      ],
    },
    {
      id: 'hist_96_sea', city: 'Seattle', name: 'SuperSonics', abbr: 'SEA', conference: 'Western',
      primaryColor: '#00653A', secondaryColor: '#FFC200', coach: 'George Karl', style: 'Defensive Pressure', pace: 93, w: 64, l: 18, result: 'NBA Finals',
      stars: [
        { firstName: 'Gary', lastName: 'Payton', pos: 'PG', age: 27, ht: 76, ovr: 94, defense: 17, playmaking: 11 },
        { firstName: 'Shawn', lastName: 'Kemp', pos: 'PF', age: 26, ht: 82, ovr: 92, rebounding: 12 },
        { firstName: 'Detlef', lastName: 'Schrempf', pos: 'SF', age: 33, ht: 82, ovr: 87, three: 9 },
        { firstName: 'Hersey', lastName: 'Hawkins', pos: 'SG', age: 29, ht: 75, ovr: 84, three: 11 },
      ],
    },
    {
      id: 'hist_96_orl', city: 'Orlando', name: 'Magic', abbr: 'ORL', conference: 'Eastern',
      primaryColor: '#0077C0', secondaryColor: '#C4CED4', coach: 'Brian Hill', style: 'Inside Oriented', pace: 93, w: 60, l: 22, result: 'East Finals',
      stars: [
        { firstName: "Shaquille", lastName: "O'Neal", pos: 'C', age: 23, ht: 85, ovr: 96, rebounding: 13, defense: 10 },
        { firstName: 'Penny', lastName: 'Hardaway', pos: 'PG', age: 24, ht: 79, ovr: 93, playmaking: 12 },
        { firstName: 'Horace', lastName: 'Grant', pos: 'PF', age: 30, ht: 82, ovr: 85, defense: 11, rebounding: 9 },
      ],
    },
    {
      id: 'hist_96_uta', city: 'Utah', name: 'Jazz', abbr: 'UTA', conference: 'Western',
      primaryColor: '#4B286D', secondaryColor: '#00A9E0', coach: 'Jerry Sloan', style: 'Pick-and-Roll Heavy', pace: 90, w: 55, l: 27, result: 'West Finals',
      stars: [
        { firstName: 'Karl', lastName: 'Malone', pos: 'PF', age: 32, ht: 81, ovr: 95, rebounding: 11 },
        { firstName: 'John', lastName: 'Stockton', pos: 'PG', age: 33, ht: 73, ovr: 93, playmaking: 18, defense: 12 },
        { firstName: 'Jeff', lastName: 'Hornacek', pos: 'SG', age: 32, ht: 75, ovr: 85, three: 12 },
      ],
    },
    {
      id: 'hist_96_sas', city: 'San Antonio', name: 'Spurs', abbr: 'SAS', conference: 'Western',
      primaryColor: '#000000', secondaryColor: '#C4CED4', coach: 'Bob Hill', style: 'Inside Oriented', pace: 92, w: 59, l: 23, result: 'West Semis',
      stars: [
        { firstName: 'David', lastName: 'Robinson', pos: 'C', age: 30, ht: 85, ovr: 96, defense: 16, rebounding: 12 },
        { firstName: 'Sean', lastName: 'Elliott', pos: 'SF', age: 27, ht: 80, ovr: 86, three: 9 },
        { firstName: 'Avery', lastName: 'Johnson', pos: 'PG', age: 30, ht: 70, ovr: 83, playmaking: 11 },
      ],
    },
    {
      id: 'hist_96_hou', city: 'Houston', name: 'Rockets', abbr: 'HOU', conference: 'Western',
      primaryColor: '#CE1141', secondaryColor: '#002D62', coach: 'Rudy Tomjanovich', style: 'Inside Oriented', pace: 93, w: 48, l: 34, result: 'West Semis',
      stars: [
        { firstName: 'Hakeem', lastName: 'Olajuwon', pos: 'C', age: 33, ht: 84, ovr: 96, defense: 16, rebounding: 11 },
        { firstName: 'Clyde', lastName: 'Drexler', pos: 'SG', age: 33, ht: 79, ovr: 89 },
        { firstName: 'Robert', lastName: 'Horry', pos: 'PF', age: 25, ht: 81, ovr: 82, three: 9 },
      ],
    },
  ],
  '2003_04_DEADBALL': [
    {
      id: 'hist_04_det', city: 'Detroit', name: 'Pistons', abbr: 'DET', conference: 'Eastern',
      primaryColor: '#C8102E', secondaryColor: '#1D42BA', coach: 'Larry Brown', style: 'Defensive Pressure', pace: 88, w: 54, l: 28, result: 'NBA Champion',
      stars: [
        { firstName: 'Ben', lastName: 'Wallace', pos: 'C', age: 29, ht: 81, ovr: 91, defense: 18, rebounding: 17 },
        { firstName: 'Chauncey', lastName: 'Billups', pos: 'PG', age: 27, ht: 75, ovr: 89, playmaking: 10, three: 9 },
        { firstName: 'Richard', lastName: 'Hamilton', pos: 'SG', age: 25, ht: 78, ovr: 88 },
        { firstName: 'Rasheed', lastName: 'Wallace', pos: 'PF', age: 29, ht: 82, ovr: 88, defense: 12, three: 6 },
        { firstName: 'Tayshaun', lastName: 'Prince', pos: 'SF', age: 23, ht: 81, ovr: 84, defense: 13 },
      ],
    },
    {
      id: 'hist_04_lal', city: 'Los Angeles', name: 'Lakers', abbr: 'LAL', conference: 'Western',
      primaryColor: '#552583', secondaryColor: '#FDB927', coach: 'Phil Jackson', style: 'Motion Offense', pace: 91, w: 56, l: 26, result: 'NBA Finals',
      stars: [
        { firstName: 'Kobe', lastName: 'Bryant', pos: 'SG', age: 25, ht: 78, ovr: 96, defense: 11 },
        { firstName: "Shaquille", lastName: "O'Neal", pos: 'C', age: 31, ht: 85, ovr: 95, rebounding: 12 },
        { firstName: 'Karl', lastName: 'Malone', pos: 'PF', age: 40, ht: 81, ovr: 84 },
        { firstName: 'Gary', lastName: 'Payton', pos: 'PG', age: 35, ht: 76, ovr: 84, defense: 10 },
      ],
    },
    {
      id: 'hist_04_min', city: 'Minnesota', name: 'Timberwolves', abbr: 'MIN', conference: 'Western',
      primaryColor: '#0C2340', secondaryColor: '#236192', coach: 'Flip Saunders', style: 'Balanced', pace: 89, w: 58, l: 24, result: 'West Finals (MVP Season)',
      stars: [
        { firstName: 'Kevin', lastName: 'Garnett', pos: 'PF', age: 27, ht: 83, ovr: 98, defense: 16, rebounding: 15, playmaking: 8 },
        { firstName: 'Sam', lastName: 'Cassell', pos: 'PG', age: 34, ht: 75, ovr: 88, playmaking: 11 },
        { firstName: 'Latrell', lastName: 'Sprewell', pos: 'SG', age: 33, ht: 77, ovr: 85 },
      ],
    },
    {
      id: 'hist_04_sas', city: 'San Antonio', name: 'Spurs', abbr: 'SAS', conference: 'Western',
      primaryColor: '#000000', secondaryColor: '#C4CED4', coach: 'Gregg Popovich', style: 'Defensive Pressure', pace: 88, w: 57, l: 25, result: 'West Semis',
      stars: [
        { firstName: 'Tim', lastName: 'Duncan', pos: 'PF', age: 27, ht: 83, ovr: 98, defense: 16, rebounding: 14 },
        { firstName: 'Tony', lastName: 'Parker', pos: 'PG', age: 21, ht: 74, ovr: 86, playmaking: 9 },
        { firstName: 'Manu', lastName: 'Ginóbili', pos: 'SG', age: 26, ht: 78, ovr: 86, three: 7 },
      ],
    },
    {
      id: 'hist_04_cle', city: 'Cleveland', name: 'Cavaliers', abbr: 'CLE', conference: 'Eastern',
      primaryColor: '#860038', secondaryColor: '#FDBB30', coach: 'Paul Silas', style: 'Balanced', pace: 90, w: 35, l: 47, result: 'Rookie LeBron ROY',
      stars: [
        { firstName: 'LeBron', lastName: 'James', pos: 'SF', age: 19, ht: 80, ovr: 84, playmaking: 10 },
        { firstName: 'Carlos', lastName: 'Boozer', pos: 'PF', age: 22, ht: 81, ovr: 84, rebounding: 11 },
        { firstName: 'Zydrunas', lastName: 'Ilgauskas', pos: 'C', age: 28, ht: 87, ovr: 84 },
      ],
    },
    {
      id: 'hist_04_ind', city: 'Indiana', name: 'Pacers', abbr: 'IND', conference: 'Eastern',
      primaryColor: '#002D62', secondaryColor: '#FDBB30', coach: 'Rick Carlisle', style: 'Defensive Pressure', pace: 88, w: 61, l: 21, result: 'East Finals',
      stars: [
        { firstName: 'Jermaine', lastName: "O'Neal", pos: 'PF', age: 25, ht: 83, ovr: 92, defense: 13, rebounding: 11 },
        { firstName: 'Ron', lastName: 'Artest', pos: 'SF', age: 24, ht: 79, ovr: 90, defense: 17 },
        { firstName: 'Reggie', lastName: 'Miller', pos: 'SG', age: 38, ht: 79, ovr: 82, three: 15 },
      ],
    },
  ],
  '2015_16_PACE_SPACE': [
    {
      id: 'hist_16_gsw', city: 'Golden State', name: 'Warriors', abbr: 'GSW', conference: 'Western',
      primaryColor: '#1D428A', secondaryColor: '#FFC72C', coach: 'Steve Kerr', style: 'Perimeter Oriented', pace: 99, w: 73, l: 9, result: 'NBA Finals (73-9)',
      stars: [
        { firstName: 'Stephen', lastName: 'Curry', pos: 'PG', age: 27, ht: 74, ovr: 98, three: 18, playmaking: 12 },
        { firstName: 'Klay', lastName: 'Thompson', pos: 'SG', age: 25, ht: 78, ovr: 91, three: 16, defense: 10 },
        { firstName: 'Draymond', lastName: 'Green', pos: 'PF', age: 25, ht: 78, ovr: 91, defense: 17, playmaking: 12, rebounding: 9 },
        { firstName: 'Andre', lastName: 'Iguodala', pos: 'SF', age: 32, ht: 78, ovr: 84, defense: 13 },
      ],
    },
    {
      id: 'hist_16_cle', city: 'Cleveland', name: 'Cavaliers', abbr: 'CLE', conference: 'Eastern',
      primaryColor: '#860038', secondaryColor: '#FDBB30', coach: 'Tyronn Lue', style: 'Pick-and-Roll Heavy', pace: 94, w: 57, l: 25, result: 'NBA Champion (3-1 Comeback)',
      stars: [
        { firstName: 'LeBron', lastName: 'James', pos: 'SF', age: 31, ht: 81, ovr: 98, playmaking: 14, defense: 11 },
        { firstName: 'Kyrie', lastName: 'Irving', pos: 'PG', age: 23, ht: 74, ovr: 91, three: 10 },
        { firstName: 'Kevin', lastName: 'Love', pos: 'PF', age: 27, ht: 80, ovr: 87, rebounding: 11, three: 10 },
        { firstName: 'JR', lastName: 'Smith', pos: 'SG', age: 30, ht: 78, ovr: 81, three: 12 },
      ],
    },
    {
      id: 'hist_16_okc', city: 'Oklahoma City', name: 'Thunder', abbr: 'OKC', conference: 'Western',
      primaryColor: '#007AC1', secondaryColor: '#EF3B24', coach: 'Billy Donovan', style: 'Fast Pace', pace: 97, w: 55, l: 27, result: 'West Finals',
      stars: [
        { firstName: 'Kevin', lastName: 'Durant', pos: 'SF', age: 27, ht: 83, ovr: 96, three: 12 },
        { firstName: 'Russell', lastName: 'Westbrook', pos: 'PG', age: 27, ht: 75, ovr: 94, playmaking: 14, rebounding: 9 },
        { firstName: 'Serge', lastName: 'Ibaka', pos: 'PF', age: 26, ht: 82, ovr: 85, defense: 13 },
        { firstName: 'Steven', lastName: 'Adams', pos: 'C', age: 22, ht: 83, ovr: 83, rebounding: 12 },
      ],
    },
    {
      id: 'hist_16_sas', city: 'San Antonio', name: 'Spurs', abbr: 'SAS', conference: 'Western',
      primaryColor: '#000000', secondaryColor: '#C4CED4', coach: 'Gregg Popovich', style: 'Motion Offense', pace: 94, w: 67, l: 15, result: 'West Semis (67-15)',
      stars: [
        { firstName: 'Kawhi', lastName: 'Leonard', pos: 'SF', age: 24, ht: 79, ovr: 95, defense: 17, three: 10 },
        { firstName: 'LaMarcus', lastName: 'Aldridge', pos: 'PF', age: 30, ht: 83, ovr: 90 },
        { firstName: 'Tim', lastName: 'Duncan', pos: 'C', age: 39, ht: 83, ovr: 84, defense: 14 },
      ],
    },
    {
      id: 'hist_16_tor', city: 'Toronto', name: 'Raptors', abbr: 'TOR', conference: 'Eastern',
      primaryColor: '#CE1141', secondaryColor: '#000000', coach: 'Dwane Casey', style: 'Balanced', pace: 93, w: 56, l: 26, result: 'East Finals',
      stars: [
        { firstName: 'Kyle', lastName: 'Lowry', pos: 'PG', age: 29, ht: 72, ovr: 90, three: 11, defense: 10 },
        { firstName: 'DeMar', lastName: 'DeRozan', pos: 'SG', age: 26, ht: 78, ovr: 89 },
        { firstName: 'Jonas', lastName: 'Valančiūnas', pos: 'C', age: 23, ht: 83, ovr: 84, rebounding: 11 },
      ],
    },
    {
      id: 'hist_16_chi', city: 'Chicago', name: 'Bulls', abbr: 'CHI', conference: 'Eastern',
      primaryColor: '#CE1141', secondaryColor: '#000000', coach: 'Fred Hoiberg', style: 'Balanced', pace: 95, w: 42, l: 40, result: 'East Contender',
      stars: [
        { firstName: 'Jimmy', lastName: 'Butler', pos: 'SG', age: 26, ht: 79, ovr: 90, defense: 12 },
        { firstName: 'Derrick', lastName: 'Rose', pos: 'PG', age: 27, ht: 75, ovr: 82, playmaking: 8 },
        { firstName: 'Pau', lastName: 'Gasol', pos: 'C', age: 35, ht: 84, ovr: 86, rebounding: 11 },
      ],
    },
  ],
  ALL_TIME_LEGENDS: [
    {
      id: 'hist_at_lal', city: 'All-Time', name: 'Lakers Legends', abbr: 'LAL', conference: 'Western',
      primaryColor: '#552583', secondaryColor: '#FDB927', coach: 'Pat Riley', style: 'Fast Pace', pace: 101, w: 70, l: 12, result: 'All-Time Showcase',
      stars: [
        { firstName: 'Magic', lastName: 'Johnson', pos: 'PG', age: 27, ht: 81, ovr: 99, playmaking: 18 },
        { firstName: 'Kobe', lastName: 'Bryant', pos: 'SG', age: 28, ht: 78, ovr: 98, defense: 12 },
        { firstName: 'LeBron', lastName: 'James', pos: 'SF', age: 35, ht: 81, ovr: 97, playmaking: 14 },
        { firstName: 'Kareem', lastName: 'Abdul-Jabbar', pos: 'C', age: 28, ht: 86, ovr: 99 },
        { firstName: "Shaquille", lastName: "O'Neal", pos: 'C', age: 28, ht: 85, ovr: 98 },
      ],
    },
    {
      id: 'hist_at_bos', city: 'All-Time', name: 'Celtics Legends', abbr: 'BOS', conference: 'Eastern',
      primaryColor: '#007A33', secondaryColor: '#BA9653', coach: 'Red Auerbach', style: 'Motion Offense', pace: 100, w: 69, l: 13, result: 'All-Time Showcase',
      stars: [
        { firstName: 'Bob', lastName: 'Cousy', pos: 'PG', age: 28, ht: 73, ovr: 93, playmaking: 16 },
        { firstName: 'John', lastName: 'Havlicek', pos: 'SG', age: 29, ht: 77, ovr: 95, defense: 13 },
        { firstName: 'Larry', lastName: 'Bird', pos: 'SF', age: 29, ht: 81, ovr: 99, three: 15 },
        { firstName: 'Kevin', lastName: 'Garnett', pos: 'PF', age: 31, ht: 83, ovr: 96, defense: 17 },
        { firstName: 'Bill', lastName: 'Russell', pos: 'C', age: 28, ht: 82, ovr: 98, defense: 18, rebounding: 18 },
      ],
    },
    {
      id: 'hist_at_chi', city: 'All-Time', name: 'Bulls Legends', abbr: 'CHI', conference: 'Eastern',
      primaryColor: '#CE1141', secondaryColor: '#000000', coach: 'Phil Jackson', style: 'Motion Offense', pace: 98, w: 72, l: 10, result: 'All-Time Showcase',
      stars: [
        { firstName: 'Derrick', lastName: 'Rose', pos: 'PG', age: 22, ht: 75, ovr: 95 },
        { firstName: 'Michael', lastName: 'Jordan', pos: 'SG', age: 28, ht: 78, ovr: 99, defense: 15 },
        { firstName: 'Scottie', lastName: 'Pippen', pos: 'SF', age: 28, ht: 80, ovr: 96, defense: 16 },
        { firstName: 'Dennis', lastName: 'Rodman', pos: 'PF', age: 34, ht: 79, ovr: 91, rebounding: 18 },
        { firstName: 'Artis', lastName: 'Gilmore', pos: 'C', age: 29, ht: 86, ovr: 91 },
      ],
    },
    {
      id: 'hist_at_gsw', city: 'All-Time', name: 'Warriors Legends', abbr: 'GSW', conference: 'Western',
      primaryColor: '#1D428A', secondaryColor: '#FFC72C', coach: 'Steve Kerr', style: 'Perimeter Oriented', pace: 103, w: 71, l: 11, result: 'All-Time Showcase',
      stars: [
        { firstName: 'Stephen', lastName: 'Curry', pos: 'PG', age: 28, ht: 74, ovr: 99, three: 18 },
        { firstName: 'Klay', lastName: 'Thompson', pos: 'SG', age: 26, ht: 78, ovr: 93, three: 16 },
        { firstName: 'Kevin', lastName: 'Durant', pos: 'SF', age: 29, ht: 83, ovr: 98, three: 13 },
        { firstName: 'Draymond', lastName: 'Green', pos: 'PF', age: 26, ht: 78, ovr: 92, defense: 17 },
        { firstName: 'Wilt', lastName: 'Chamberlain', pos: 'C', age: 26, ht: 85, ovr: 99, rebounding: 18 },
      ],
    },
  ],
};

export const WHAT_IF_SCENARIOS: WhatIfScenarioTemplate[] = [
  {
    id: 'whatif_84_jordan_portland',
    title: '1985–86 What-If: Michael Jordan Joins Hakeem in Houston',
    eraId: '1985_86_GOLDEN',
    summary: 'What if the 1984 Draft blockbuster trade happened and young Michael Jordan teamed up with Hakeem Olajuwon in Houston?',
    divergenceNote: 'Moves Michael Jordan (1985–86) from Chicago Bulls to Houston Rockets.',
    mutations: [
      {
        type: 'MOVE_PLAYER',
        description: 'Michael Jordan traded to Houston Rockets alongside Hakeem Olajuwon & Ralph Sampson.',
        playerId: 'hist_86_chi_s_1',
        targetTeamId: 'hist_86_hou',
      },
    ],
  },
  {
    id: 'whatif_96_modern_spacing',
    title: '1995–96 What-If: Modern Five-Out Rules in 1996',
    eraId: '1995_96_PHYSICAL',
    summary: 'Replay the 72-win Bulls vs SuperSonics & Shaq/Penny Magic under 2020s pace-and-space five-out rules.',
    divergenceNote: 'Switches 1995–96 ruleset from ERA_1990S_PHYSICAL to ERA_2020S_MODERN.',
    mutations: [
      {
        type: 'CHANGE_RULESET',
        description: 'Adopted 2020s Modern Five-Out spacing & pace ruleset for 1995–96.',
        rulesetId: 'ERA_2020S_MODERN',
      },
    ],
  },
  {
    id: 'whatif_04_lebron_detroit',
    title: '2003–04 What-If: Detroit Wins the 2003 #1 Lottery Pick',
    eraId: '2003_04_DEADBALL',
    summary: 'Detroit held Memphis’s #2 pick in 2003 — what if the lottery balls jumped one spot and Detroit drafted LeBron James?',
    divergenceNote: 'Moves Rookie LeBron James from Cleveland Cavaliers to the 2003–04 Detroit Pistons.',
    mutations: [
      {
        type: 'MOVE_PLAYER',
        description: 'Rookie LeBron James joins Ben Wallace, Chauncey Billups, and Rip Hamilton in Detroit.',
        playerId: 'hist_04_cle_s_1',
        targetTeamId: 'hist_04_det',
      },
    ],
  },
  {
    id: 'whatif_16_healthy_rose',
    title: '2015–16 What-If: Prime Healthy Derrick Rose in Chicago',
    eraId: '2015_16_PACE_SPACE',
    summary: 'What if Derrick Rose never suffered his knee injuries and entered 2015–16 at peak MVP form alongside Jimmy Butler?',
    divergenceNote: 'Restores Derrick Rose to healthy prime 94 OVR in Chicago.',
    mutations: [
      {
        type: 'BOOST_HEALTH',
        description: 'Derrick Rose restored to peak healthy MVP form (+12 OVR).',
        playerId: 'hist_16_chi_s_2',
        ratingDelta: 12,
      },
    ],
  },
  {
    id: 'whatif_16_kd_joins_spurs',
    title: '2015–16 What-If: Kevin Durant Teams With Kawhi in San Antonio',
    eraId: '2015_16_PACE_SPACE',
    summary: 'What if Kevin Durant joined Gregg Popovich and Kawhi Leonard in San Antonio to challenge the 73-win Warriors?',
    divergenceNote: 'Moves Kevin Durant from Oklahoma City Thunder to San Antonio Spurs.',
    mutations: [
      {
        type: 'MOVE_PLAYER',
        description: 'Kevin Durant joins Kawhi Leonard and LaMarcus Aldridge in San Antonio.',
        playerId: 'hist_16_okc_s_1',
        targetTeamId: 'hist_16_sas',
      },
    ],
  },
  {
    id: 'whatif_77_early_3pt',
    title: '1976–77 What-If: NBA Adopts ABA 3-Point Line Immediately',
    eraId: '1976_77_PRE3PT',
    summary: 'What if the NBA adopted the ABA three-point arc in the 1976–77 merger season instead of waiting until 1979?',
    divergenceNote: 'Switches 1976–77 ruleset from ERA_1970S_PRE3PT (0 3PA) to ERA_1990S_PHYSICAL.',
    mutations: [
      {
        type: 'CHANGE_RULESET',
        description: 'Three-point line introduced 3 years early for 1976–77 merger season.',
        rulesetId: 'ERA_1990S_PHYSICAL',
      },
    ],
  },
];

const POS_SEQ: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

export function buildHistoricalEraSnapshot(eraId: HistoricalEraId): {
  era: HistoricalEraDefinition;
  teams: Record<string, HistoricalTeamSnapshot>;
  players: Record<string, UniversePlayer>;
} {
  const era = HISTORICAL_ERAS.find((e) => e.id === eraId) ?? HISTORICAL_ERAS[2];
  const seeds = ERA_TEAMS[era.id];
  const teams: Record<string, HistoricalTeamSnapshot> = {};
  const players: Record<string, UniversePlayer> = {};

  seeds.forEach((seed, tIdx) => {
    const rosterIds: string[] = [];
    seed.stars.forEach((st, sIdx) => {
      const pid = `${seed.id}_s_${sIdx + 1}`;
      players[pid] = createUniversePlayer({
        id: pid,
        firstName: st.firstName,
        lastName: st.lastName,
        position: st.pos,
        age: st.age,
        heightInches: st.ht,
        weightLbs: st.ht * 2 + 54,
        jerseyNumber: 3 + sIdx * 7,
        teamId: seed.id,
        league: 'NBA',
        targetOvr: st.ovr,
        archetype: `${era.seasonLabel} Historical Star`,
        gender: 'M',
        provenanceClass: 'historical_verified',
        universeRatingContext: 'HISTORICAL_SIM_OVR',
        nationalityCode: 'US',
        eraTag: era.seasonLabel,
        emphasis: {
          three: st.three,
          defense: st.defense,
          playmaking: st.playmaking,
          rebounding: st.rebounding,
        },
      });
      rosterIds.push(pid);
    });

    const needed = 10 - seed.stars.length;
    for (let i = 0; i < needed; i++) {
      const pid = `${seed.id}_r_${i + 1}`;
      const pos = POS_SEQ[(seed.stars.length + i) % 5];
      const ht = pos === 'C' ? 83 : pos === 'PF' ? 81 : pos === 'SF' ? 79 : pos === 'SG' ? 76 : 74;
      const baseOvr = Math.round(74 + (seed.w - 40) * 0.14 - i * 0.7);
      players[pid] = createUniversePlayer({
        id: pid,
        firstName: `${seed.abbr}`,
        lastName: `Role Player #${i + 1}`,
        position: pos,
        age: 24 + ((tIdx + i) % 8),
        heightInches: ht,
        weightLbs: ht * 2 + 50,
        jerseyNumber: 21 + i * 3,
        teamId: seed.id,
        league: 'NBA',
        targetOvr: Math.max(70, Math.min(82, baseOvr)),
        archetype: `${era.seasonLabel} Era Rotation`,
        gender: 'M',
        provenanceClass: 'estimated_reconstructed',
        universeRatingContext: 'HISTORICAL_SIM_OVR',
        nationalityCode: 'US',
        eraTag: era.seasonLabel,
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
      eraId: era.id,
      seasonLabel: era.seasonLabel,
      city: seed.city,
      name: seed.name,
      fullName: `${seed.city} ${seed.name}`,
      abbr: seed.abbr,
      conference: seed.conference,
      primaryColor: seed.primaryColor,
      secondaryColor: seed.secondaryColor,
      headCoach: seed.coach,
      coachingStyle: seed.style,
      pace: seed.pace,
      historicalWins: seed.w,
      historicalLosses: seed.l,
      historicalResult: seed.result,
      teamOverall: avgOvr,
      provenanceClass: 'historical_verified',
      rosterIds,
      simRecord: {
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
    };
  });

  return { era, teams, players };
}
