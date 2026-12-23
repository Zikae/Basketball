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
    description:
      'Four 12-minute quarters (48 minutes total, 240 team player-minutes), 24-second shot clock, 6 fouls to disqualify, defensive 3-seconds, and 23\'9" three-point arc.',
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
