export interface DataSourceEntry {
  id: string;
  category:
    | 'Verified Real-World Data'
    | 'Estimated Simulation Attributes'
    | 'Generated Fictional Players'
    | 'Simulated Game Statistics'
    | 'Historical Data';
  datasetName: string;
  season: string;
  sourceName: string;
  sourceUrl: string;
  retrievalDate: string;
  coverageNotes: string;
}

export const DATA_SOURCES_REGISTRY: DataSourceEntry[] = [
  {
    id: 'nba_franchises',
    category: 'Verified Real-World Data',
    datasetName: 'All 30 NBA Franchises, Conferences, Divisions, Arenas & Head Coaches',
    season: '2025–26 NBA Season',
    sourceName: 'NBA.com & Official Franchise Media Guides',
    sourceUrl: 'https://www.nba.com/teams',
    retrievalDate: '2025-10-20',
    coverageNotes: 'All 30 active NBA franchises, exact 2025–26 divisional alignment, NBA Cup group structure, and official team colors.',
  },
  {
    id: 'nba_2k26_ratings',
    category: 'Verified Real-World Data',
    datasetName: 'NBA 2K26 Official Player Overall Ratings (Launch Snapshot)',
    season: '2025–26 NBA Season (NBA 2K26)',
    sourceName: '2K Sports / 2KRatings Public Launch Ratings Rollout',
    sourceUrl: 'https://www.2k.com',
    retrievalDate: '2025-09-05',
    coverageNotes: 'Verified NBA 2K26 launch overall ratings for flagship NBA stars (e.g., Jokić 98, Gilgeous-Alexander 98, Antetokounmpo 97, Dončić 95, Edwards 95, Curry 94, LeBron 94, Tatum 94, Wembanyama 94, Durant 93, Mitchell 93, Davis 93, Brunson 93, Haliburton 93, Embiid 92, Towns 92, Cunningham 92, Leonard 92, Booker 91, Morant 91, Brown 90, Young 90, Banchero 89, Mobley 89, Sabonis 87). Players outside the officially confirmed Top-40 snapshot are explicitly marked as calibrated 2K26 estimates rather than invented official ratings.',
  },
  {
    id: 'nba_rosters',
    category: 'Verified Real-World Data',
    datasetName: '2025–26 NBA Franchise Rosters (300 Real Players)',
    season: '2025–26 NBA Season',
    sourceName: 'NBA.com Rosters & Basketball-Reference',
    sourceUrl: 'https://www.basketball-reference.com',
    retrievalDate: '2025-10-20',
    coverageNotes: '10 real rotation and core players per franchise reflecting 2025–26 offseason moves (Durant to Rockets, Bane to Magic, Flagg to Mavericks, Dončić on Lakers, Butler on Warriors, Fox on Spurs, Porziņģis on Hawks, etc.).',
  },
  {
    id: 'ncaa_d1_programs',
    category: 'Verified Real-World Data',
    datasetName: 'NCAA Men\'s Division I Programs & 31 Active Conferences',
    season: '2025–26 NCAA Division I Season',
    sourceName: 'NCAA.com & Conference Athletics Directories',
    sourceUrl: 'https://www.ncaa.com/sports/basketball-men/d1',
    retrievalDate: '2025-10-15',
    coverageNotes: 'All 362 active NCAA Division I men\'s basketball schools organized into all 31 active D1 conferences with verified cities, states, abbreviations, official colors, arenas, and ESPN logo asset IDs.',
  },
  {
    id: 'team_logos',
    category: 'Verified Real-World Data',
    datasetName: 'Official NBA & NCAA Team Logos',
    season: '2025–26',
    sourceName: 'ESPN Public Sports CDN / Official Athletics Marks',
    sourceUrl: 'https://a.espncdn.com/i/teamlogos/',
    retrievalDate: '2025-10-20',
    coverageNotes: 'Rendered with object-fit: contain and automatic SVG school/franchise monogram fallbacks using official team colors if offline or if an external image fails to load.',
  },
  {
    id: 'derived_player_attrs',
    category: 'Estimated Simulation Attributes',
    datasetName: '49-Attribute Simulation Breakdowns & NBA Contracts',
    season: '2025–26',
    sourceName: 'Court Legacy Internal Calibration Model',
    sourceUrl: 'Local Simulation Dataset',
    retrievalDate: '2025-10-20',
    coverageNotes: 'Individual 49-attribute sub-ratings (finishing, shooting, playmaking, defense, rebounding, physical, mental) and simplified salary cap contract figures are derived estimates anchored to each player\'s NBA 2K26 overall, position, archetype, and height/weight profile. Never presented as official 2K sub-attributes.',
  },
  {
    id: 'generated_college_rosters',
    category: 'Generated Fictional Players',
    datasetName: 'NCAA Supporting Simulation Rosters & Future Draft Classes',
    season: '2025–26 & Future Seasons',
    sourceName: 'Procedural College Roster Generator',
    sourceUrl: 'Local Simulation Dataset',
    retrievalDate: 'Runtime',
    coverageNotes: 'Flagship verified 2025–26 college stars are explicitly marked "Verified Real". Because complete 12-man verified rosters for all 362 Division I schools cannot be bundled offline, supporting college teammates and future incoming recruiting classes are deterministically generated and visibly badged "Generated Fictional" so fictional athletes are never misrepresented as real people.',
  },
  {
    id: 'simulated_stats',
    category: 'Simulated Game Statistics',
    datasetName: 'Possession-Based Box Scores, Standings, Tournaments & Awards',
    season: 'Dynamic Career Seasons',
    sourceName: 'Court Legacy Possession Simulation Engine',
    sourceUrl: 'Local Simulation Engine',
    retrievalDate: 'Runtime',
    coverageNotes: 'All in-career games, schedules (generated using real conference alignments), March Madness brackets, NBA Cup, Play-In, Playoffs, and season awards are produced dynamically from the possession-based basketball engine.',
  },
  {
    id: 'historical_baselines',
    category: 'Historical Data',
    datasetName: 'All-Time NCAA & NBA Franchise Championships & Baseline Records',
    season: 'Through 2024–25 Season',
    sourceName: 'NBA Record Book & NCAA Division I Record Book',
    sourceUrl: 'https://www.nba.com/stats / https://www.ncaa.org',
    retrievalDate: '2025-10-01',
    coverageNotes: 'Historical franchise championship totals (e.g., Celtics 18, Lakers 17, UCLA 11, Kentucky 8, UConn 6, UNC 6, Duke 5) and official single-game/season record baselines tracked alongside live career records.',
  },
];
