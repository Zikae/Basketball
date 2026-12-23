import { GLeagueTeam, OrganizationPhilosophy } from '../../types/pathways';
import { UniversePlayer } from '../../types/universe';
import { createUniversePlayer } from '../../engine/universe/playerFactory';
import { CoachingStyle, Position, TeamRecord } from '../../types/basketball';

function emptyRecord(): TeamRecord {
  return {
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
  };
}

/**
 * Transparent simplified CBA & G League ruleset configuration.
 * Explicitly labeled so users know exact modeled limits rather than claiming full legal CBA parsing.
 */
export const PRO_BRIDGE_RULES_CONFIG = {
  rulesetLabel: 'Simplified 2025–26 NBA / G League CBA Bridge Ruleset',
  maxTwoWaySlotsPerNbaTeam: 3,
  twoWayMaxActiveNbaGames: 50,
  twoWayMaxPriorNbaYears: 3, // Under-4 years of NBA service eligibility
  tenDayWindowStartMonth: 1, // January onward
  tenDayMaxPerTeamPerSeason: 2,
  summerLeagueFoulLimit: 10,
  summerLeagueQuarterMinutes: 10,
  wnbaActiveRosterMax: 12,
};

interface GLeagueSeed {
  id: string;
  name: string;
  abbr: string;
  city: string;
  arena: string;
  conference: 'Eastern' | 'Western';
  nbaAffiliateId: string | null;
  nbaAffiliateName: string;
  primaryColor: string;
  secondaryColor: string;
  headCoach: string;
  coachingStyle: CoachingStyle;
  philosophy: OrganizationPhilosophy;
  baseOvr: number;
}

/**
 * All 31 active 2025–26 NBA G League franchises:
 * 30 NBA-affiliated G League teams (incl. Valley Suns & San Diego Clippers) + Mexico City Capitanes (independent).
 */
export const ACTIVE_G_LEAGUE_SEEDS: GLeagueSeed[] = [
  // EASTERN CONFERENCE (16)
  { id: 'gl_maine', name: 'Maine Celtics', abbr: 'MNE', city: 'Portland, ME', arena: 'Portland Expo Building', conference: 'Eastern', nbaAffiliateId: 'nba_bos', nbaAffiliateName: 'Boston Celtics', primaryColor: '#007a33', secondaryColor: '#ba9653', headCoach: 'Tyler Lashbrook', coachingStyle: 'Perimeter Oriented', philosophy: 'PRIORITIZE_SHOOTING', baseOvr: 77 },
  { id: 'gl_long_island', name: 'Long Island Nets', abbr: 'LIN', city: 'Uniondale, NY', arena: 'Nassau Coliseum', conference: 'Eastern', nbaAffiliateId: 'nba_bkn', nbaAffiliateName: 'Brooklyn Nets', primaryColor: '#111827', secondaryColor: '#e2e8f0', headCoach: 'Mfon Udofia', coachingStyle: 'Motion Offense', philosophy: 'DEVELOP_YOUTH', baseOvr: 75 },
  { id: 'gl_westchester', name: 'Westchester Knicks', abbr: 'WES', city: 'White Plains, NY', arena: 'Westchester County Center', conference: 'Eastern', nbaAffiliateId: 'nba_nyk', nbaAffiliateName: 'New York Knicks', primaryColor: '#006bb6', secondaryColor: '#f58426', headCoach: 'DeSagana Diop', coachingStyle: 'Defensive Pressure', philosophy: 'PRIORITIZE_DEFENSE', baseOvr: 76 },
  { id: 'gl_delaware', name: 'Delaware Blue Coats', abbr: 'DEL', city: 'Wilmington, DE', arena: 'Chase Fieldhouse', conference: 'Eastern', nbaAffiliateId: 'nba_phi', nbaAffiliateName: 'Philadelphia 76ers', primaryColor: '#006bb6', secondaryColor: '#ed174c', headCoach: 'Mike Longabardi', coachingStyle: 'Fast Pace', philosophy: 'DEVELOP_YOUTH', baseOvr: 76 },
  { id: 'gl_raptors_905', name: 'Raptors 905', abbr: 'R905', city: 'Mississauga, ON', arena: 'Paramount Fine Foods Centre', conference: 'Eastern', nbaAffiliateId: 'nba_tor', nbaAffiliateName: 'Toronto Raptors', primaryColor: '#ce1141', secondaryColor: '#111827', headCoach: 'Drew Jones', coachingStyle: 'Switch-Heavy Defense', philosophy: 'RECRUIT_HIGH_UPSIDE', baseOvr: 76 },
  { id: 'gl_windy_city', name: 'Windy City Bulls', abbr: 'WCB', city: 'Hoffman Estates, IL', arena: 'NOW Arena', conference: 'Eastern', nbaAffiliateId: 'nba_chi', nbaAffiliateName: 'Chicago Bulls', primaryColor: '#ce1141', secondaryColor: '#111827', headCoach: 'Billy Donovan III', coachingStyle: 'Fast Pace', philosophy: 'DEVELOP_YOUTH', baseOvr: 74 },
  { id: 'gl_cleveland_charge', name: 'Cleveland Charge', abbr: 'CLC', city: 'Cleveland, OH', arena: 'Public Hall', conference: 'Eastern', nbaAffiliateId: 'nba_cle', nbaAffiliateName: 'Cleveland Cavaliers', primaryColor: '#860038', secondaryColor: '#fdbb30', headCoach: 'Chris Darnell', coachingStyle: 'Motion Offense', philosophy: 'RESERVE_PROMOTION', baseOvr: 76 },
  { id: 'gl_motor_city', name: 'Motor City Cruise', abbr: 'MCC', city: 'Detroit, MI', arena: 'Wayne State Fieldhouse', conference: 'Eastern', nbaAffiliateId: 'nba_det', nbaAffiliateName: 'Detroit Pistons', primaryColor: '#c8102e', secondaryColor: '#1d42ba', headCoach: 'Jamelle McMillan', coachingStyle: 'Defensive Pressure', philosophy: 'REBUILD_PROSPECTS', baseOvr: 75 },
  { id: 'gl_indiana_mad_ants', name: 'Indiana Mad Ants', abbr: 'IMA', city: 'Noblesville, IN', arena: 'Noblesville Event Center', conference: 'Eastern', nbaAffiliateId: 'nba_ind', nbaAffiliateName: 'Indiana Pacers', primaryColor: '#002d62', secondaryColor: '#fdbb30', headCoach: 'Tom Hankins', coachingStyle: 'Fast Pace', philosophy: 'PRIORITIZE_SHOOTING', baseOvr: 77 },
  { id: 'gl_wisconsin_herd', name: 'Wisconsin Herd', abbr: 'WIS', city: 'Oshkosh, WI', arena: 'Oshkosh Arena', conference: 'Eastern', nbaAffiliateId: 'nba_mil', nbaAffiliateName: 'Milwaukee Bucks', primaryColor: '#00471b', secondaryColor: '#eee1c6', headCoach: 'Beno Udrih', coachingStyle: 'Perimeter Oriented', philosophy: 'DEVELOP_YOUTH', baseOvr: 75 },
  { id: 'gl_college_park', name: 'College Park Skyhawks', abbr: 'CPS', city: 'College Park, GA', arena: 'Gateway Center Arena', conference: 'Eastern', nbaAffiliateId: 'nba_atl', nbaAffiliateName: 'Atlanta Hawks', primaryColor: '#e03a3e', secondaryColor: '#c1d32f', headCoach: 'Ryan Schmidt', coachingStyle: 'Fast Pace', philosophy: 'DEVELOP_YOUTH', baseOvr: 76 },
  { id: 'gl_greensboro', name: 'Greensboro Swarm', abbr: 'GBO', city: 'Greensboro, NC', arena: 'Novant Health Fieldhouse', conference: 'Eastern', nbaAffiliateId: 'nba_cha', nbaAffiliateName: 'Charlotte Hornets', primaryColor: '#00788c', secondaryColor: '#1d1160', headCoach: 'D.J. Bakker', coachingStyle: 'Balanced', philosophy: 'REBUILD_PROSPECTS', baseOvr: 74 },
  { id: 'gl_osceola', name: 'Osceola Magic', abbr: 'OSC', city: 'Kissimmee, FL', arena: 'Silver Spurs Arena', conference: 'Eastern', nbaAffiliateId: 'nba_orl', nbaAffiliateName: 'Orlando Magic', primaryColor: '#0077c0', secondaryColor: '#c4ced4', headCoach: 'Dylan Murphy', coachingStyle: 'Switch-Heavy Defense', philosophy: 'PRIORITIZE_DEFENSE', baseOvr: 77 },
  { id: 'gl_capital_city', name: 'Capital City Go-Go', abbr: 'CCG', city: 'Washington, DC', arena: 'CareFirst Arena', conference: 'Eastern', nbaAffiliateId: 'nba_was', nbaAffiliateName: 'Washington Wizards', primaryColor: '#e31837', secondaryColor: '#002b5c', headCoach: 'Cody Toppert', coachingStyle: 'Fast Pace', philosophy: 'DEVELOP_YOUTH', baseOvr: 75 },
  { id: 'gl_grand_rapids', name: 'Grand Rapids Gold', abbr: 'GRG', city: 'Grand Rapids, MI', arena: 'Van Andel Arena', conference: 'Eastern', nbaAffiliateId: 'nba_den', nbaAffiliateName: 'Denver Nuggets', primaryColor: '#0e2240', secondaryColor: '#fec524', headCoach: 'Andre Miller', coachingStyle: 'Motion Offense', philosophy: 'PREFER_EXPERIENCE', baseOvr: 75 },
  { id: 'gl_sioux_falls', name: 'Sioux Falls Skyforce', abbr: 'SFS', city: 'Sioux Falls, SD', arena: 'Sanford Pentagon', conference: 'Eastern', nbaAffiliateId: 'nba_mia', nbaAffiliateName: 'Miami Heat', primaryColor: '#98002e', secondaryColor: '#f9a01b', headCoach: 'Dan Bisaccio', coachingStyle: 'Defensive Pressure', philosophy: 'PRIORITIZE_DEFENSE', baseOvr: 78 },

  // WESTERN CONFERENCE (15)
  { id: 'gl_south_bay', name: 'South Bay Lakers', abbr: 'SBL', city: 'El Segundo, CA', arena: 'UCLA Health Training Center', conference: 'Western', nbaAffiliateId: 'nba_lal', nbaAffiliateName: 'Los Angeles Lakers', primaryColor: '#552583', secondaryColor: '#fdb927', headCoach: 'Zach Guthrie', coachingStyle: 'Balanced', philosophy: 'DEVELOP_YOUTH', baseOvr: 76 },
  { id: 'gl_santa_cruz', name: 'Santa Cruz Warriors', abbr: 'SCW', city: 'Santa Cruz, CA', arena: 'Kaiser Permanente Arena', conference: 'Western', nbaAffiliateId: 'nba_gsw', nbaAffiliateName: 'Golden State Warriors', primaryColor: '#1d428a', secondaryColor: '#ffc72c', headCoach: 'Nicholas Kerr', coachingStyle: 'Motion Offense', philosophy: 'PRIORITIZE_SHOOTING', baseOvr: 77 },
  { id: 'gl_san_diego', name: 'San Diego Clippers', abbr: 'SDC', city: 'Oceanside, CA', arena: 'Frontwave Arena', conference: 'Western', nbaAffiliateId: 'nba_lac', nbaAffiliateName: 'LA Clippers', primaryColor: '#1d428a', secondaryColor: '#c8102e', headCoach: 'Paul Hewitt', coachingStyle: 'Balanced', philosophy: 'PREFER_EXPERIENCE', baseOvr: 76 },
  { id: 'gl_stockton', name: 'Stockton Kings', abbr: 'STK', city: 'Stockton, CA', arena: 'Adventist Health Arena', conference: 'Western', nbaAffiliateId: 'nba_sac', nbaAffiliateName: 'Sacramento Kings', primaryColor: '#5a2d81', secondaryColor: '#63727a', headCoach: 'Quinton Crawford', coachingStyle: 'Fast Pace', philosophy: 'PRIORITIZE_SHOOTING', baseOvr: 77 },
  { id: 'gl_valley_suns', name: 'Valley Suns', abbr: 'VLY', city: 'Tempe, AZ', arena: 'Mullett Arena', conference: 'Western', nbaAffiliateId: 'nba_phx', nbaAffiliateName: 'Phoenix Suns', primaryColor: '#1d1160', secondaryColor: '#e56020', headCoach: 'John Little', coachingStyle: 'Perimeter Oriented', philosophy: 'DEVELOP_YOUTH', baseOvr: 75 },
  { id: 'gl_okc_blue', name: 'Oklahoma City Blue', abbr: 'OKB', city: 'Oklahoma City, OK', arena: 'Paycom Center', conference: 'Western', nbaAffiliateId: 'nba_okc', nbaAffiliateName: 'Oklahoma City Thunder', primaryColor: '#007ac1', secondaryColor: '#ef3b24', headCoach: 'Kameron Woods', coachingStyle: 'Switch-Heavy Defense', philosophy: 'DEVELOP_YOUTH', baseOvr: 78 },
  { id: 'gl_iowa_wolves', name: 'Iowa Wolves', abbr: 'IOW', city: 'Des Moines, IA', arena: 'Wells Fargo Arena', conference: 'Western', nbaAffiliateId: 'nba_min', nbaAffiliateName: 'Minnesota Timberwolves', primaryColor: '#0c2340', secondaryColor: '#78be20', headCoach: 'Ernest Scott', coachingStyle: 'Balanced', philosophy: 'RECRUIT_HIGH_UPSIDE', baseOvr: 75 },
  { id: 'gl_rip_city', name: 'Rip City Remix', abbr: 'RCR', city: 'Portland, OR', arena: 'Chiles Center', conference: 'Western', nbaAffiliateId: 'nba_por', nbaAffiliateName: 'Portland Trail Blazers', primaryColor: '#e03a3e', secondaryColor: '#111827', headCoach: 'Sergi Oliva', coachingStyle: 'Fast Pace', philosophy: 'REBUILD_PROSPECTS', baseOvr: 75 },
  { id: 'gl_salt_lake_stars', name: 'Salt Lake City Stars', abbr: 'SLC', city: 'West Valley City, UT', arena: 'Maverik Center', conference: 'Western', nbaAffiliateId: 'nba_uta', nbaAffiliateName: 'Utah Jazz', primaryColor: '#002b5c', secondaryColor: '#f9a01b', headCoach: 'Steve Wojciechowski', coachingStyle: 'Motion Offense', philosophy: 'DEVELOP_YOUTH', baseOvr: 76 },
  { id: 'gl_rgv_vipers', name: 'Rio Grande Valley Vipers', abbr: 'RGV', city: 'Edinburg, TX', arena: 'Bert Ogden Arena', conference: 'Western', nbaAffiliateId: 'nba_hou', nbaAffiliateName: 'Houston Rockets', primaryColor: '#ce1141', secondaryColor: '#111827', headCoach: 'Joseph Blair', coachingStyle: 'Fast Pace', philosophy: 'PRIORITIZE_SHOOTING', baseOvr: 77 },
  { id: 'gl_texas_legends', name: 'Texas Legends', abbr: 'TEX', city: 'Frisco, TX', arena: 'Comerica Center', conference: 'Western', nbaAffiliateId: 'nba_dal', nbaAffiliateName: 'Dallas Mavericks', primaryColor: '#00538c', secondaryColor: '#b8c4ca', headCoach: 'Jordan Sears', coachingStyle: 'Pick-and-Roll Heavy', philosophy: 'PREFER_EXPERIENCE', baseOvr: 75 },
  { id: 'gl_austin_spurs', name: 'Austin Spurs', abbr: 'AUS', city: 'Cedar Park, TX', arena: 'H-E-B Center', conference: 'Western', nbaAffiliateId: 'nba_sas', nbaAffiliateName: 'San Antonio Spurs', primaryColor: '#111827', secondaryColor: '#c4ced4', headCoach: 'Scott King', coachingStyle: 'Motion Offense', philosophy: 'ACADEMY_PIPELINE', baseOvr: 77 },
  { id: 'gl_memphis_hustle', name: 'Memphis Hustle', abbr: 'MEMH', city: 'Southaven, MS', arena: 'Landers Center', conference: 'Western', nbaAffiliateId: 'nba_mem', nbaAffiliateName: 'Memphis Grizzlies', primaryColor: '#5d76a9', secondaryColor: '#f5b112', headCoach: 'T.C. Swirsky', coachingStyle: 'Defensive Pressure', philosophy: 'DEVELOP_YOUTH', baseOvr: 76 },
  { id: 'gl_birmingham', name: 'Birmingham Squadron', abbr: 'BHM', city: 'Birmingham, AL', arena: 'Legacy Arena', conference: 'Western', nbaAffiliateId: 'nba_nop', nbaAffiliateName: 'New Orleans Pelicans', primaryColor: '#0c2340', secondaryColor: '#c8102e', headCoach: 'T.J. Saint', coachingStyle: 'Balanced', philosophy: 'DEVELOP_YOUTH', baseOvr: 75 },
  { id: 'gl_capitanes', name: 'Mexico City Capitanes', abbr: 'CAP', city: 'Mexico City, MX', arena: 'Arena CDMX', conference: 'Western', nbaAffiliateId: null, nbaAffiliateName: 'Independent (No Single NBA Affiliate)', primaryColor: '#1d4ed8', secondaryColor: '#facc15', headCoach: 'Ramon Diaz', coachingStyle: 'Fast Pace', philosophy: 'SIGN_INTERNATIONAL', baseOvr: 76 },
];

const FIRST_GL = ['Darius', 'Marcus', 'Trevor', 'Jordan', 'Jalen', 'Trey', 'Xavier', 'Kendall', 'Devin', 'Matas'];
const LAST_GL = ['Harper', 'Cole', 'Sutton', 'Bates', 'Thornton', 'Ramirez', 'Fletcher', 'Payne', 'Vaughn', 'Nolan'];
const POS_GL: Position[] = ['PG', 'SG', 'SF', 'PF', 'C', 'PG', 'SG', 'SF'];

export function buildGLeagueEcosystem(): {
  teams: Record<string, GLeagueTeam>;
  players: Record<string, UniversePlayer>;
} {
  const teams: Record<string, GLeagueTeam> = {};
  const players: Record<string, UniversePlayer> = {};

  ACTIVE_G_LEAGUE_SEEDS.forEach((seed, idx) => {
    const rosterIds: string[] = [];
    const twoWayPlayerIds: string[] = [];

    for (let i = 0; i < 8; i++) {
      const pid = `${seed.id}_p${i + 1}`;
      const pos = POS_GL[i % POS_GL.length];
      const p = createUniversePlayer({
        id: pid,
        firstName: FIRST_GL[(idx * 3 + i) % FIRST_GL.length],
        lastName: LAST_GL[(idx * 2 + i * 3) % LAST_GL.length],
        position: pos,
        age: 21 + (i % 6),
        heightInches: pos === 'PG' ? 74 : pos === 'SG' ? 77 : pos === 'SF' ? 79 : pos === 'PF' ? 81 : 84,
        weightLbs: 190 + i * 7,
        jerseyNumber: 1 + ((i * 6 + idx) % 48),
        nationalityCode: seed.id === 'gl_capitanes' && i < 3 ? 'MX' : 'US',
        league: 'NBA',
        teamId: seed.id,
        targetOvr: Math.max(68, Math.min(82, seed.baseOvr + (i < 2 ? 3 : i < 5 ? 0 : -3))),
        archetype: i === 0 ? 'Two-Way Wing' : i === 1 ? 'Pick-and-Roll Guard' : 'Developmental Specialist',
        gender: 'M',
        provenanceClass: 'generated_simulation',
        universeRatingContext: 'CUSTOM_SIM_OVR',
      });
      players[pid] = p;
      rosterIds.push(pid);
      if (seed.nbaAffiliateId && i < 2) {
        twoWayPlayerIds.push(pid);
      }
    }

    teams[seed.id] = {
      id: seed.id,
      name: seed.name,
      abbr: seed.abbr,
      city: seed.city,
      arena: seed.arena,
      conference: seed.conference,
      nbaAffiliateId: seed.nbaAffiliateId,
      nbaAffiliateName: seed.nbaAffiliateName,
      primaryColor: seed.primaryColor,
      secondaryColor: seed.secondaryColor,
      headCoach: seed.headCoach,
      coachingStyle: seed.coachingStyle,
      philosophy: seed.philosophy,
      pace: 103,
      teamOverall: seed.baseOvr,
      provenanceClass: 'verified_real_world',
      sourceNote: 'gleague.nba.com active 2025–26 franchise & NBA affiliation (simulated roster)',
      record: emptyRecord(),
      rosterIds,
      assignedNbaPlayerIds: [],
      twoWayPlayerIds,
    };
  });

  return { teams, players };
}
