import {
  CompetitionRuleset,
  CompetitionRulesetId,
  LeagueType,
  RatingContext,
} from '../../types/basketball';

export const COMPETITION_RULESETS: Record<CompetitionRulesetId, CompetitionRuleset> = {
  HS_NFHS: {
    id: 'HS_NFHS',
    name: 'U.S. High School (NFHS Varsity)',
    leagueType: 'HS',
    periods: 4,
    periodMinutes: 8,
    overtimeMinutes: 4,
    shotClockSeconds: 35,
    foulLimit: 5,
    threePointDistanceFeet: "19'9\"",
    teamMinutesRegulation: 160,
    avgPossessionsPerTeam: 64,
    paceBaseline: 64,
    scoringMultiplier: 0.92,
    description:
      'Four 8-minute quarters (32 minutes total, 160 team player-minutes), 5 personal fouls to disqualify, NFHS 19\'9" three-point arc, and state-dependent shot clock (35s default in adopted states).',
  },
  HS_PREP: {
    id: 'HS_PREP',
    name: 'National Prep / EYBL Scholastic',
    leagueType: 'HS',
    periods: 4,
    periodMinutes: 8,
    overtimeMinutes: 4,
    shotClockSeconds: 35,
    foulLimit: 5,
    threePointDistanceFeet: "19'9\" / 20'9\"",
    teamMinutesRegulation: 160,
    avgPossessionsPerTeam: 68,
    paceBaseline: 68,
    scoringMultiplier: 0.96,
    description:
      'Four 8-minute quarters with mandatory 35-second shot clock, higher transition pace, and national showcase officiating standards.',
  },
  NCAA_D1: {
    id: 'NCAA_D1',
    name: 'NCAA Division I Men\'s Basketball',
    leagueType: 'NCAA',
    periods: 2,
    periodMinutes: 20,
    overtimeMinutes: 5,
    shotClockSeconds: 30,
    foulLimit: 5,
    threePointDistanceFeet: "22'1.75\"",
    teamMinutesRegulation: 200,
    avgPossessionsPerTeam: 69,
    paceBaseline: 69,
    scoringMultiplier: 0.98,
    description:
      'Two 20-minute halves (40 minutes total, 200 team player-minutes), 30-second shot clock, 5 fouls to foul out, and FIBA-aligned 22\'1.75" three-point line.',
  },
  FIBA_PRO: {
    id: 'FIBA_PRO',
    name: 'FIBA International Pro (EuroLeague / NBL / Domestic)',
    leagueType: 'INTL',
    periods: 4,
    periodMinutes: 10,
    overtimeMinutes: 5,
    shotClockSeconds: 24,
    foulLimit: 5,
    threePointDistanceFeet: "22'1.75\" (6.75m)",
    teamMinutesRegulation: 200,
    avgPossessionsPerTeam: 73,
    paceBaseline: 73,
    scoringMultiplier: 1.0,
    description:
      'Four 10-minute quarters (40 minutes total, 200 team player-minutes), 24-second shot clock (14s offensive rebound reset), 5 personal fouls, tactical half-court spacing, and FIBA goaltending rules.',
  },
  NBA_PRO: {
    id: 'NBA_PRO',
    name: 'NBA Professional Ruleset',
    leagueType: 'NBA',
    periods: 4,
    periodMinutes: 12,
    overtimeMinutes: 5,
    shotClockSeconds: 24,
    foulLimit: 6,
    threePointDistanceFeet: "23'9\" (22' corners)",
    teamMinutesRegulation: 240,
    avgPossessionsPerTeam: 99,
    paceBaseline: 99,
    scoringMultiplier: 1.04,
    threePointEnabled: true,
    threePointVolumeMultiplier: 1.0,
    foulRateMultiplier: 1.0,
    description:
      'Four 12-minute quarters (48 minutes total, 240 team player-minutes), 24-second shot clock, 6 fouls to disqualify, defensive 3-seconds, and 23\'9" three-point arc.',
  },
  NCAA_W_D1: {
    id: 'NCAA_W_D1',
    name: "NCAA Division I Women's Basketball",
    leagueType: 'NCAA',
    periods: 4,
    periodMinutes: 10,
    overtimeMinutes: 5,
    shotClockSeconds: 30,
    foulLimit: 5,
    threePointDistanceFeet: "22'1.75\"",
    teamMinutesRegulation: 200,
    avgPossessionsPerTeam: 70,
    paceBaseline: 70,
    scoringMultiplier: 0.96,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.92,
    foulRateMultiplier: 0.96,
    description:
      'Four 10-minute quarters (40 minutes total, 200 team player-minutes), 30-second shot clock, 5 personal fouls, quarterly team foul bonus, and 22\'1.75" three-point arc.',
  },
  WNBA_PRO: {
    id: 'WNBA_PRO',
    name: 'WNBA Professional Ruleset',
    leagueType: 'INTL',
    periods: 4,
    periodMinutes: 10,
    overtimeMinutes: 5,
    shotClockSeconds: 24,
    foulLimit: 6,
    threePointDistanceFeet: "22'1.75\" (6.75m)",
    teamMinutesRegulation: 200,
    avgPossessionsPerTeam: 79,
    paceBaseline: 79,
    scoringMultiplier: 1.0,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.96,
    foulRateMultiplier: 1.0,
    description:
      'Four 10-minute quarters (40 minutes total, 200 team player-minutes), 24-second shot clock (14s offensive rebound reset), 6 fouls to disqualify, and 22\'1.75" arc.',
  },
  FIBA_WOMEN_PRO: {
    id: 'FIBA_WOMEN_PRO',
    name: "FIBA Women's Pro (EuroLeague Women / WNBL)",
    leagueType: 'INTL',
    periods: 4,
    periodMinutes: 10,
    overtimeMinutes: 5,
    shotClockSeconds: 24,
    foulLimit: 5,
    threePointDistanceFeet: "22'1.75\" (6.75m)",
    teamMinutesRegulation: 200,
    avgPossessionsPerTeam: 74,
    paceBaseline: 74,
    scoringMultiplier: 0.97,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.9,
    foulRateMultiplier: 0.98,
    description:
      'Four 10-minute quarters (40 minutes total), 24-second shot clock, 5 personal fouls, and FIBA ball-off-the-rim rules.',
  },
  FIBA_NATIONAL_TEAM: {
    id: 'FIBA_NATIONAL_TEAM',
    name: 'FIBA National Team (Olympics & World Cup)',
    leagueType: 'INTL',
    periods: 4,
    periodMinutes: 10,
    overtimeMinutes: 5,
    shotClockSeconds: 24,
    foulLimit: 5,
    threePointDistanceFeet: "22'1.75\" (6.75m)",
    teamMinutesRegulation: 200,
    avgPossessionsPerTeam: 75,
    paceBaseline: 75,
    scoringMultiplier: 1.01,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.98,
    foulRateMultiplier: 1.02,
    description:
      'Official FIBA Senior National Team rules: four 10-minute quarters, 24s shot clock, 5 fouls, no defensive 3 seconds, single naturalized roster slot limit.',
  },
  ERA_1970S_PRE3PT: {
    id: 'ERA_1970S_PRE3PT',
    name: '1970s Pre-3PT Era (1976–77 NBA)',
    leagueType: 'NBA',
    periods: 4,
    periodMinutes: 12,
    overtimeMinutes: 5,
    shotClockSeconds: 24,
    foulLimit: 6,
    threePointDistanceFeet: 'No 3-Point Line',
    teamMinutesRegulation: 240,
    avgPossessionsPerTeam: 105,
    paceBaseline: 105,
    scoringMultiplier: 0.99,
    threePointEnabled: false,
    threePointVolumeMultiplier: 0,
    foulRateMultiplier: 1.14,
    description:
      'Authentic pre-1979 NBA rules: no three-point line (all field goals worth 2 points), fast transition pace, heavy post & mid-range volume, and physical interior officiating.',
  },
  ERA_1980S_NBA: {
    id: 'ERA_1980S_NBA',
    name: '1980s Golden Era (1985–86 NBA)',
    leagueType: 'NBA',
    periods: 4,
    periodMinutes: 12,
    overtimeMinutes: 5,
    shotClockSeconds: 24,
    foulLimit: 6,
    threePointDistanceFeet: "23'9\"",
    teamMinutesRegulation: 240,
    avgPossessionsPerTeam: 102,
    paceBaseline: 102,
    scoringMultiplier: 1.02,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.18,
    foulRateMultiplier: 1.12,
    description:
      'High-pace Showtime & Celtics basketball: three-point line active but rarely used (~4–6 3PA/g), elite post play, fast breaks, and physical hand-checking.',
  },
  ERA_1990S_PHYSICAL: {
    id: 'ERA_1990S_PHYSICAL',
    name: '1990s Physical Era (1995–96 NBA)',
    leagueType: 'NBA',
    periods: 4,
    periodMinutes: 12,
    overtimeMinutes: 5,
    shotClockSeconds: 24,
    foulLimit: 6,
    threePointDistanceFeet: "22'0\" (Shortened Arc)",
    teamMinutesRegulation: 240,
    avgPossessionsPerTeam: 92,
    paceBaseline: 92,
    scoringMultiplier: 0.97,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.44,
    foulRateMultiplier: 1.1,
    description:
      'Physical half-court 1990s basketball with hand-checking, post isolations, mid-range pull-ups, and moderate three-point adoption.',
  },
  ERA_2000S_DEADBALL: {
    id: 'ERA_2000S_DEADBALL',
    name: '2000s Defensive Deadball Era (2003–04 NBA)',
    leagueType: 'NBA',
    periods: 4,
    periodMinutes: 12,
    overtimeMinutes: 5,
    shotClockSeconds: 24,
    foulLimit: 6,
    threePointDistanceFeet: "23'9\"",
    teamMinutesRegulation: 240,
    avgPossessionsPerTeam: 89,
    paceBaseline: 89,
    scoringMultiplier: 0.91,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.5,
    foulRateMultiplier: 1.06,
    description:
      'Lowest-scoring modern NBA era: slow half-court pace (~89 poss), tough zone/help defenses, mid-range isolations, and rugged interior battles.',
  },
  ERA_2010S_PACE_SPACE: {
    id: 'ERA_2010S_PACE_SPACE',
    name: '2010s Pace-and-Space Revolution (2015–16 NBA)',
    leagueType: 'NBA',
    periods: 4,
    periodMinutes: 12,
    overtimeMinutes: 5,
    shotClockSeconds: 24,
    foulLimit: 6,
    threePointDistanceFeet: "23'9\"",
    teamMinutesRegulation: 240,
    avgPossessionsPerTeam: 96,
    paceBaseline: 96,
    scoringMultiplier: 1.01,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.85,
    foulRateMultiplier: 1.0,
    description:
      'Rise of small-ball switching, pull-up threes, motion spacing, and rising tempo spearheaded by the 73-win Warriors & Cavaliers.',
  },
  ERA_2020S_MODERN: {
    id: 'ERA_2020S_MODERN',
    name: '2020s Modern Five-Out Era (2025–26 NBA)',
    leagueType: 'NBA',
    periods: 4,
    periodMinutes: 12,
    overtimeMinutes: 5,
    shotClockSeconds: 24,
    foulLimit: 6,
    threePointDistanceFeet: "23'9\"",
    teamMinutesRegulation: 240,
    avgPossessionsPerTeam: 100,
    paceBaseline: 100,
    scoringMultiplier: 1.05,
    threePointEnabled: true,
    threePointVolumeMultiplier: 1.18,
    foulRateMultiplier: 0.98,
    description:
      'Modern analytics-driven spacing: five-out offenses, heavy 3-point volume (~36–42 3PA/g), switchable wings, and high offensive efficiency.',
  },
  GRASSROOTS_CLUB: {
    id: 'GRASSROOTS_CLUB',
    name: 'Grassroots & Elite Club Circuit (EYBL / 3SSB / UAA)',
    leagueType: 'HS',
    periods: 4,
    periodMinutes: 8,
    overtimeMinutes: 3,
    shotClockSeconds: 30,
    foulLimit: 5,
    threePointDistanceFeet: "20'9\"",
    teamMinutesRegulation: 160,
    avgPossessionsPerTeam: 71,
    paceBaseline: 71,
    scoringMultiplier: 0.96,
    threePointEnabled: true,
    threePointVolumeMultiplier: 1.02,
    foulRateMultiplier: 0.94,
    description:
      'National grassroots travel circuit rules: four 8-minute quarters (or two 16-minute halves), 30-second shot clock, fast transition tempo, and scout-attended weekend showcases.',
  },
  JUCO_NJCAA: {
    id: 'JUCO_NJCAA',
    name: 'Junior College (NJCAA / CCCAA)',
    leagueType: 'NCAA',
    periods: 2,
    periodMinutes: 20,
    overtimeMinutes: 5,
    shotClockSeconds: 30,
    foulLimit: 5,
    threePointDistanceFeet: "22'1.75\"",
    teamMinutesRegulation: 200,
    avgPossessionsPerTeam: 72,
    paceBaseline: 72,
    scoringMultiplier: 0.97,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.94,
    foulRateMultiplier: 1.04,
    description:
      'Two 20-minute halves, 30-second shot clock, physical up-tempo junior college basketball serving as a 1–2 year bridge to four-year programs.',
  },
  NCAA_D2: {
    id: 'NCAA_D2',
    name: 'NCAA Division II Basketball',
    leagueType: 'NCAA',
    periods: 2,
    periodMinutes: 20,
    overtimeMinutes: 5,
    shotClockSeconds: 30,
    foulLimit: 5,
    threePointDistanceFeet: "22'1.75\"",
    teamMinutesRegulation: 200,
    avgPossessionsPerTeam: 70,
    paceBaseline: 70,
    scoringMultiplier: 0.96,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.96,
    foulRateMultiplier: 0.99,
    description:
      'Two 20-minute halves, 30-second shot clock, partial-equivalency athletic scholarships, regional seeding, and 64-team NCAA Division II National Championship.',
  },
  NCAA_D3: {
    id: 'NCAA_D3',
    name: 'NCAA Division III Basketball',
    leagueType: 'NCAA',
    periods: 2,
    periodMinutes: 20,
    overtimeMinutes: 5,
    shotClockSeconds: 30,
    foulLimit: 5,
    threePointDistanceFeet: "22'1.75\"",
    teamMinutesRegulation: 200,
    avgPossessionsPerTeam: 69,
    paceBaseline: 69,
    scoringMultiplier: 0.94,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.98,
    foulRateMultiplier: 0.95,
    description:
      'Two 20-minute halves, 30-second shot clock, zero athletic scholarships permitted (academics/need-based aid only), disciplined half-court execution, and 64-team D3 tournament.',
  },
  NAIA_COLLEGE: {
    id: 'NAIA_COLLEGE',
    name: 'NAIA Collegiate Basketball',
    leagueType: 'NCAA',
    periods: 2,
    periodMinutes: 20,
    overtimeMinutes: 5,
    shotClockSeconds: 30,
    foulLimit: 5,
    threePointDistanceFeet: "22'1.75\"",
    teamMinutesRegulation: 200,
    avgPossessionsPerTeam: 71,
    paceBaseline: 71,
    scoringMultiplier: 0.95,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.96,
    foulRateMultiplier: 1.0,
    description:
      'Two 20-minute halves, 30-second shot clock, flexible NAIA transfer/eligibility rules, and 64-team NAIA National Championship final site.',
  },
  INTL_ACADEMY: {
    id: 'INTL_ACADEMY',
    name: 'International Youth Academy / Next Gen (FIBA U18/Reserve)',
    leagueType: 'INTL',
    periods: 4,
    periodMinutes: 10,
    overtimeMinutes: 5,
    shotClockSeconds: 24,
    foulLimit: 5,
    threePointDistanceFeet: "22'1.75\" (6.75m)",
    teamMinutesRegulation: 200,
    avgPossessionsPerTeam: 74,
    paceBaseline: 74,
    scoringMultiplier: 0.95,
    threePointEnabled: true,
    threePointVolumeMultiplier: 0.92,
    foulRateMultiplier: 1.0,
    description:
      'Four 10-minute quarters under FIBA rules for EuroLeague Next Generation, European club reserve teams, and national youth academies.',
  },
  G_LEAGUE_PRO: {
    id: 'G_LEAGUE_PRO',
    name: 'NBA G League Professional Ruleset',
    leagueType: 'NBA',
    periods: 4,
    periodMinutes: 12,
    overtimeMinutes: 2,
    shotClockSeconds: 24,
    foulLimit: 6,
    threePointDistanceFeet: "23'9\" (22' corners)",
    teamMinutesRegulation: 240,
    avgPossessionsPerTeam: 103,
    paceBaseline: 103,
    scoringMultiplier: 1.03,
    threePointEnabled: true,
    threePointVolumeMultiplier: 1.16,
    foulRateMultiplier: 1.02,
    description:
      'Four 12-minute quarters, 24-second shot clock, fast developmental tempo (~103 possessions), Tip-Off Tournament + Regular Season + Single-Elimination Playoffs, and NBA affiliate assignment/recall bridge.',
  },
  NBA_SUMMER_LEAGUE: {
    id: 'NBA_SUMMER_LEAGUE',
    name: 'NBA Summer League (Las Vegas 4×10m)',
    leagueType: 'NBA',
    periods: 4,
    periodMinutes: 10,
    overtimeMinutes: 2,
    shotClockSeconds: 24,
    foulLimit: 10,
    threePointDistanceFeet: "23'9\" (22' corners)",
    teamMinutesRegulation: 200,
    avgPossessionsPerTeam: 86,
    paceBaseline: 86,
    scoringMultiplier: 0.99,
    threePointEnabled: true,
    threePointVolumeMultiplier: 1.12,
    foulRateMultiplier: 1.08,
    description:
      'Authentic NBA Summer League rules: four 10-minute quarters (200 team player-minutes), 10 personal fouls to disqualify, 2-minute overtime, and separate statistics strictly isolated from NBA regular-season totals.',
  },
};

export function getDefaultRulesetForLeague(league: LeagueType): CompetitionRuleset {
  switch (league) {
    case 'HS':
      return COMPETITION_RULESETS.HS_NFHS;
    case 'NCAA':
      return COMPETITION_RULESETS.NCAA_D1;
    case 'INTL':
      return COMPETITION_RULESETS.FIBA_PRO;
    case 'NBA':
      return COMPETITION_RULESETS.NBA_PRO;
  }
}

export function getRatingContextForLeague(
  league: LeagueType,
  isOfficial2K = false,
): RatingContext {
  if (league === 'NBA' && isOfficial2K) return 'OFFICIAL_NBA_2K26';
  switch (league) {
    case 'HS':
      return 'HS_SIM_OVR';
    case 'NCAA':
      return 'COLLEGE_SIM_OVR';
    case 'INTL':
      return 'INTL_SIM_OVR';
    case 'NBA':
      return 'NBA_SIM_OVR';
  }
}

export function getRatingContextLabel(context: RatingContext): string {
  switch (context) {
    case 'HS_SIM_OVR':
      return 'HS Sim OVR';
    case 'COLLEGE_SIM_OVR':
      return 'College Sim OVR';
    case 'INTL_SIM_OVR':
      return 'International Sim OVR';
    case 'NBA_SIM_OVR':
      return 'NBA Sim OVR';
    case 'OFFICIAL_NBA_2K26':
      return 'Official NBA 2K26 OVR';
  }
}

/**
 * Translates an overall rating from one competition tier into an honest projected range
 * for another competition tier so users never equate raw High School OVR directly to NBA OVR.
 */
export function estimateCrossLeagueTranslation(
  overall: number,
  fromLeague: LeagueType,
  toLeague: LeagueType,
): { min: number; max: number; note: string } {
  const tierOffset: Record<LeagueType, number> = {
    HS: -18,
    NCAA: -11,
    INTL: -5,
    NBA: 0,
  };
  if (fromLeague === toLeague) {
    return {
      min: overall,
      max: overall,
      note: 'Same competition tier — direct context comparison.',
    };
  }
  const delta = tierOffset[fromLeague] - tierOffset[toLeague];
  const center = Math.max(40, Math.min(99, Math.round(overall + delta)));
  const spread = Math.abs(delta) >= 12 ? 4 : 3;
  const min = Math.max(38, center - spread);
  const max = Math.min(99, center + spread);
  return {
    min,
    max,
    note: `Estimated ${fromLeague} → ${toLeague} contextual translation (${min}–${max} projected ${getRatingContextLabel(
      getRatingContextForLeague(toLeague),
    )}).`,
  };
}
