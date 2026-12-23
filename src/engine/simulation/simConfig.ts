import { CompetitionRulesetId, LeagueType, Position } from '../../types/basketball';

/**
 * Simulation Engine Version Registry.
 * Saves created before this overhaul are tagged `1.0.0-legacy` upon migration.
 */
export const SIM_ENGINE_VERSION = '2.1.0';
export const LEGACY_SIM_ENGINE_VERSION = '1.0.0-legacy';

export interface SimEngineConfig {
  id: string;
  label: string;
  version: string;
  mode: 'legacy_v1' | 'calibrated_v2';
  // Pace & Possessions
  paceScale: number;
  // Usage & Scoring Concentration
  usageExponent: number;
  alphaStarUsageBoost: number;
  // Shot Selection
  threePointRateScale: number;
  foulRateScale: number;
  // Shooting Efficiency & Contest
  rimBasePct: number;
  paintBasePct: number;
  shortMidBasePct: number;
  longMidBasePct: number;
  cornerThreeBasePct: number;
  aboveBreakThreeBasePct: number;
  attrEfficiencySlope: number;
  highAttrDiminishingStart: number;
  highAttrDiminishingFactor: number;
  contestStrength: number;
  pullUpThreePenalty: number;
  catchAndShootBonus: number;
  transitionBonus: number;
  lateClockPenalty: number;
  gameVarianceStdDev: number;
  // Rebounding
  teamDeadBallReboundRate: number;
  offReboundBaseRate: number;
  longReboundThreeShare: number;
  reboundAttrExponent: number;
  reboundHeightWeight: number;
  reboundWingspanWeight: number;
  reboundBoxoutSuppression: number;
  // Playmaking & Assists
  assistBaseRateScale: number;
  passerWeightExponent: number;
  playmakingCenterBoost: number;
  // Steals & Turnovers
  turnoverRateScale: number;
  stealOfTurnoverRate: number;
  stealAttrExponent: number;
  perimeterStealBias: number;
  // Blocks
  blockRateScale: number;
  // Minutes & Rotation
  starMinutesCapNBA: number;
  starterMinutesFloorNBA: number;
  stintLengthPossessions: number;
}

/**
 * Exact parameter snapshot of the original v1 engine preserved for audit & A/B testing in Simulation Lab.
 */
export const LEGACY_SIM_CONFIG_V1: SimEngineConfig = {
  id: 'legacy_v1',
  label: 'Legacy Engine v1.0 (Pre-Overhaul Baseline)',
  version: LEGACY_SIM_ENGINE_VERSION,
  mode: 'legacy_v1',
  paceScale: 1.0,
  usageExponent: 2.35,
  alphaStarUsageBoost: 1.0,
  threePointRateScale: 0.78,
  foulRateScale: 0.92,
  rimBasePct: 0.562,
  paintBasePct: 0.49,
  shortMidBasePct: 0.445,
  longMidBasePct: 0.42,
  cornerThreeBasePct: 0.37,
  aboveBreakThreeBasePct: 0.352,
  attrEfficiencySlope: 0.0044,
  highAttrDiminishingStart: 99,
  highAttrDiminishingFactor: 1.0,
  contestStrength: 0.0022,
  pullUpThreePenalty: 0.0,
  catchAndShootBonus: 0.01,
  transitionBonus: 0.03,
  lateClockPenalty: 0.02,
  gameVarianceStdDev: 0.015,
  teamDeadBallReboundRate: 0.0,
  offReboundBaseRate: 0.255,
  longReboundThreeShare: 0.12,
  reboundAttrExponent: 1.0,
  reboundHeightWeight: 0.01,
  reboundWingspanWeight: 0.0,
  reboundBoxoutSuppression: 0.0,
  assistBaseRateScale: 0.9,
  passerWeightExponent: 1.0,
  playmakingCenterBoost: 0.85,
  turnoverRateScale: 1.0,
  stealOfTurnoverRate: 0.56,
  stealAttrExponent: 1.0,
  perimeterStealBias: 1.0,
  blockRateScale: 1.0,
  starMinutesCapNBA: 40,
  starterMinutesFloorNBA: 32,
  stintLengthPossessions: 1,
};

/**
 * Calibrated modern basketball simulation configuration (Engine v2.1 — Calibration Part 2).
 * Tuned for authentic NBA (2025–26), NCAA, High School, International, WNBA, and G League distributions:
 * - Event-level assist rule (1–3 players >= 9.0 APG, realistic secondary playmaking)
 * - Balanced guard & frontcourt scoring usage (eliminating 41% USG guard inflation)
 * - Role-and-reach calibrated rim protection (~4.8–5.1 team BPG, preserving Wembanyama outlier)
 * - Deflection/steal separation (~7.7–8.1 team SPG, realistic guard steal rates)
 */
export const CALIBRATED_SIM_CONFIG_V2: SimEngineConfig = {
  id: 'calibrated_v2',
  label: 'Calibrated Engine v2.1 (Modern Realism)',
  version: SIM_ENGINE_VERSION,
  mode: 'calibrated_v2',
  paceScale: 1.022,
  usageExponent: 1.26,
  alphaStarUsageBoost: 1.13,
  threePointRateScale: 1.28,
  foulRateScale: 0.91,
  rimBasePct: 0.672,
  paintBasePct: 0.476,
  shortMidBasePct: 0.432,
  longMidBasePct: 0.398,
  cornerThreeBasePct: 0.358,
  aboveBreakThreeBasePct: 0.322,
  attrEfficiencySlope: 0.003,
  highAttrDiminishingStart: 86,
  highAttrDiminishingFactor: 0.45,
  contestStrength: 0.0035,
  pullUpThreePenalty: 0.034,
  catchAndShootBonus: 0.025,
  transitionBonus: 0.062,
  lateClockPenalty: 0.064,
  gameVarianceStdDev: 0.052,
  teamDeadBallReboundRate: 0.1,
  offReboundBaseRate: 0.246,
  longReboundThreeShare: 0.44,
  reboundAttrExponent: 1.16,
  reboundHeightWeight: 0.14,
  reboundWingspanWeight: 0.09,
  reboundBoxoutSuppression: 0.22,
  assistBaseRateScale: 0.92,
  passerWeightExponent: 1.75,
  playmakingCenterBoost: 1.48,
  turnoverRateScale: 1.1,
  stealOfTurnoverRate: 0.65,
  stealAttrExponent: 1.72,
  perimeterStealBias: 1.16,
  blockRateScale: 1.14,
  starMinutesCapNBA: 36.2,
  starterMinutesFloorNBA: 26.5,
  stintLengthPossessions: 5,
};

export interface LeagueCalibrationProfile {
  rulesetId: CompetitionRulesetId;
  leagueLabel: string;
  expectedTeamPPG: [number, number];
  expectedTeamRPG: [number, number];
  expectedTeamAPG: [number, number];
  expectedFgPct: [number, number];
  expectedThreePct: [number, number];
  paceMultiplier: number;
  threePointRateMultiplier: number;
  efficiencyOffset: number;
  assistRateMultiplier: number;
  turnoverRateMultiplier: number;
  foulRateMultiplier: number;
  reboundCompetitionSpread: number;
  starUsageConcentration: number;
  starMinutesCap: number;
}

export const LEAGUE_CALIBRATION_PROFILES: Record<CompetitionRulesetId, LeagueCalibrationProfile> = {
  NBA_PRO: {
    rulesetId: 'NBA_PRO',
    leagueLabel: 'NBA Regular Season (48 min)',
    expectedTeamPPG: [108, 120],
    expectedTeamRPG: [41, 47],
    expectedTeamAPG: [24, 29],
    expectedFgPct: [45.0, 48.5],
    expectedThreePct: [34.5, 37.8],
    paceMultiplier: 1.0,
    threePointRateMultiplier: 1.0,
    efficiencyOffset: 0.0,
    assistRateMultiplier: 1.0,
    turnoverRateMultiplier: 1.0,
    foulRateMultiplier: 1.0,
    reboundCompetitionSpread: 1.0,
    starUsageConcentration: 1.0,
    starMinutesCap: 36.5,
  },
  G_LEAGUE_PRO: {
    rulesetId: 'G_LEAGUE_PRO',
    leagueLabel: 'NBA G League (48 min)',
    expectedTeamPPG: [108, 122],
    expectedTeamRPG: [42, 48],
    expectedTeamAPG: [22, 27],
    expectedFgPct: [44.0, 47.5],
    expectedThreePct: [33.5, 36.8],
    paceMultiplier: 1.03,
    threePointRateMultiplier: 1.04,
    efficiencyOffset: -0.012,
    assistRateMultiplier: 0.94,
    turnoverRateMultiplier: 1.12,
    foulRateMultiplier: 1.06,
    reboundCompetitionSpread: 0.96,
    starUsageConcentration: 0.96,
    starMinutesCap: 35,
  },
  NBA_SUMMER_LEAGUE: {
    rulesetId: 'NBA_SUMMER_LEAGUE',
    leagueLabel: 'NBA Summer League (40 min)',
    expectedTeamPPG: [82, 95],
    expectedTeamRPG: [36, 43],
    expectedTeamAPG: [17, 22],
    expectedFgPct: [41.5, 46.0],
    expectedThreePct: [31.5, 35.5],
    paceMultiplier: 0.98,
    threePointRateMultiplier: 0.96,
    efficiencyOffset: -0.024,
    assistRateMultiplier: 0.88,
    turnoverRateMultiplier: 1.18,
    foulRateMultiplier: 1.12,
    reboundCompetitionSpread: 0.95,
    starUsageConcentration: 1.02,
    starMinutesCap: 31,
  },
  WNBA_PRO: {
    rulesetId: 'WNBA_PRO',
    leagueLabel: 'WNBA (40 min)',
    expectedTeamPPG: [76, 88],
    expectedTeamRPG: [33, 39],
    expectedTeamAPG: [18, 23],
    expectedFgPct: [42.5, 46.5],
    expectedThreePct: [32.5, 36.5],
    paceMultiplier: 0.96,
    threePointRateMultiplier: 0.88,
    efficiencyOffset: -0.015,
    assistRateMultiplier: 1.04,
    turnoverRateMultiplier: 1.03,
    foulRateMultiplier: 1.02,
    reboundCompetitionSpread: 0.96,
    starUsageConcentration: 0.98,
    starMinutesCap: 33.5,
  },
  NCAA_D1: {
    rulesetId: 'NCAA_D1',
    leagueLabel: 'NCAA Division I (40 min)',
    expectedTeamPPG: [68, 79],
    expectedTeamRPG: [33, 39],
    expectedTeamAPG: [12.5, 16.5],
    expectedFgPct: [42.5, 46.5],
    expectedThreePct: [32.5, 36.0],
    paceMultiplier: 0.98,
    threePointRateMultiplier: 0.86,
    efficiencyOffset: -0.016,
    assistRateMultiplier: 0.92,
    turnoverRateMultiplier: 1.06,
    foulRateMultiplier: 1.08,
    reboundCompetitionSpread: 0.94,
    starUsageConcentration: 0.94,
    starMinutesCap: 33.5,
  },
  NCAA_W_D1: {
    rulesetId: 'NCAA_W_D1',
    leagueLabel: 'NCAA Women’s D1 (40 min)',
    expectedTeamPPG: [64, 76],
    expectedTeamRPG: [34, 40],
    expectedTeamAPG: [13, 17],
    expectedFgPct: [40.5, 45.0],
    expectedThreePct: [30.5, 34.5],
    paceMultiplier: 0.95,
    threePointRateMultiplier: 0.82,
    efficiencyOffset: -0.024,
    assistRateMultiplier: 0.96,
    turnoverRateMultiplier: 1.12,
    foulRateMultiplier: 1.04,
    reboundCompetitionSpread: 0.92,
    starUsageConcentration: 0.95,
    starMinutesCap: 33,
  },
  NCAA_D2: {
    rulesetId: 'NCAA_D2',
    leagueLabel: 'NCAA Division II (40 min)',
    expectedTeamPPG: [69, 81],
    expectedTeamRPG: [33, 39],
    expectedTeamAPG: [12, 16],
    expectedFgPct: [42.0, 46.0],
    expectedThreePct: [32.0, 35.5],
    paceMultiplier: 0.99,
    threePointRateMultiplier: 0.85,
    efficiencyOffset: -0.02,
    assistRateMultiplier: 0.91,
    turnoverRateMultiplier: 1.1,
    foulRateMultiplier: 1.08,
    reboundCompetitionSpread: 0.92,
    starUsageConcentration: 0.95,
    starMinutesCap: 33,
  },
  NCAA_D3: {
    rulesetId: 'NCAA_D3',
    leagueLabel: 'NCAA Division III (40 min)',
    expectedTeamPPG: [66, 78],
    expectedTeamRPG: [34, 40],
    expectedTeamAPG: [12, 16],
    expectedFgPct: [41.0, 45.0],
    expectedThreePct: [31.0, 34.8],
    paceMultiplier: 0.97,
    threePointRateMultiplier: 0.84,
    efficiencyOffset: -0.026,
    assistRateMultiplier: 0.9,
    turnoverRateMultiplier: 1.14,
    foulRateMultiplier: 1.06,
    reboundCompetitionSpread: 0.9,
    starUsageConcentration: 0.94,
    starMinutesCap: 32,
  },
  NAIA_COLLEGE: {
    rulesetId: 'NAIA_COLLEGE',
    leagueLabel: 'NAIA College (40 min)',
    expectedTeamPPG: [68, 80],
    expectedTeamRPG: [33, 39],
    expectedTeamAPG: [12, 16],
    expectedFgPct: [41.5, 45.5],
    expectedThreePct: [31.5, 35.0],
    paceMultiplier: 0.98,
    threePointRateMultiplier: 0.85,
    efficiencyOffset: -0.022,
    assistRateMultiplier: 0.91,
    turnoverRateMultiplier: 1.12,
    foulRateMultiplier: 1.08,
    reboundCompetitionSpread: 0.92,
    starUsageConcentration: 0.95,
    starMinutesCap: 33,
  },
  JUCO_NJCAA: {
    rulesetId: 'JUCO_NJCAA',
    leagueLabel: 'NJCAA / JUCO (40 min)',
    expectedTeamPPG: [70, 82],
    expectedTeamRPG: [34, 40],
    expectedTeamAPG: [12, 16],
    expectedFgPct: [41.5, 45.5],
    expectedThreePct: [31.0, 34.8],
    paceMultiplier: 1.01,
    threePointRateMultiplier: 0.82,
    efficiencyOffset: -0.022,
    assistRateMultiplier: 0.88,
    turnoverRateMultiplier: 1.16,
    foulRateMultiplier: 1.1,
    reboundCompetitionSpread: 0.92,
    starUsageConcentration: 0.98,
    starMinutesCap: 32,
  },
  HS_NFHS: {
    rulesetId: 'HS_NFHS',
    leagueLabel: 'U.S. High School NFHS (32 min)',
    expectedTeamPPG: [54, 68],
    expectedTeamRPG: [28, 35],
    expectedTeamAPG: [10, 15],
    expectedFgPct: [40.0, 45.5],
    expectedThreePct: [29.5, 34.0],
    paceMultiplier: 0.96,
    threePointRateMultiplier: 0.74,
    efficiencyOffset: -0.028,
    assistRateMultiplier: 0.86,
    turnoverRateMultiplier: 1.18,
    foulRateMultiplier: 1.05,
    reboundCompetitionSpread: 0.9,
    starUsageConcentration: 1.04,
    starMinutesCap: 27.5,
  },
  HS_PREP: {
    rulesetId: 'HS_PREP',
    leagueLabel: 'National Prep / EYBL Scholastic (32 min)',
    expectedTeamPPG: [60, 74],
    expectedTeamRPG: [29, 36],
    expectedTeamAPG: [11, 16],
    expectedFgPct: [42.0, 46.8],
    expectedThreePct: [31.0, 35.2],
    paceMultiplier: 0.99,
    threePointRateMultiplier: 0.8,
    efficiencyOffset: -0.018,
    assistRateMultiplier: 0.9,
    turnoverRateMultiplier: 1.12,
    foulRateMultiplier: 1.06,
    reboundCompetitionSpread: 0.92,
    starUsageConcentration: 1.02,
    starMinutesCap: 27.5,
  },
  GRASSROOTS_CLUB: {
    rulesetId: 'GRASSROOTS_CLUB',
    leagueLabel: 'AAU / Grassroots Showcase (32 min)',
    expectedTeamPPG: [58, 72],
    expectedTeamRPG: [28, 35],
    expectedTeamAPG: [10, 14.5],
    expectedFgPct: [40.5, 45.5],
    expectedThreePct: [30.0, 34.5],
    paceMultiplier: 1.02,
    threePointRateMultiplier: 0.82,
    efficiencyOffset: -0.024,
    assistRateMultiplier: 0.84,
    turnoverRateMultiplier: 1.2,
    foulRateMultiplier: 1.06,
    reboundCompetitionSpread: 0.9,
    starUsageConcentration: 1.05,
    starMinutesCap: 27,
  },
  FIBA_PRO: {
    rulesetId: 'FIBA_PRO',
    leagueLabel: 'International / EuroLeague FIBA (40 min)',
    expectedTeamPPG: [76, 86],
    expectedTeamRPG: [32, 37],
    expectedTeamAPG: [16.5, 20.5],
    expectedFgPct: [45.0, 49.0],
    expectedThreePct: [34.5, 38.2],
    paceMultiplier: 0.96,
    threePointRateMultiplier: 0.92,
    efficiencyOffset: -0.004,
    assistRateMultiplier: 1.08,
    turnoverRateMultiplier: 0.98,
    foulRateMultiplier: 1.04,
    reboundCompetitionSpread: 0.96,
    starUsageConcentration: 0.88,
    starMinutesCap: 30.5,
  },
  INTL_ACADEMY: {
    rulesetId: 'INTL_ACADEMY',
    leagueLabel: 'International Youth Academy (40 min)',
    expectedTeamPPG: [70, 82],
    expectedTeamRPG: [33, 38],
    expectedTeamAPG: [14.5, 18.5],
    expectedFgPct: [42.0, 46.5],
    expectedThreePct: [31.5, 35.5],
    paceMultiplier: 0.97,
    threePointRateMultiplier: 0.86,
    efficiencyOffset: -0.022,
    assistRateMultiplier: 1.02,
    turnoverRateMultiplier: 1.12,
    foulRateMultiplier: 1.05,
    reboundCompetitionSpread: 0.93,
    starUsageConcentration: 0.92,
    starMinutesCap: 31,
  },
  FIBA_WOMEN_PRO: {
    rulesetId: 'FIBA_WOMEN_PRO',
    leagueLabel: 'FIBA Women’s Pro (40 min)',
    expectedTeamPPG: [68, 79],
    expectedTeamRPG: [32, 38],
    expectedTeamAPG: [16, 20],
    expectedFgPct: [42.0, 46.2],
    expectedThreePct: [32.0, 36.0],
    paceMultiplier: 0.94,
    threePointRateMultiplier: 0.86,
    efficiencyOffset: -0.018,
    assistRateMultiplier: 1.06,
    turnoverRateMultiplier: 1.04,
    foulRateMultiplier: 1.03,
    reboundCompetitionSpread: 0.94,
    starUsageConcentration: 0.9,
    starMinutesCap: 31.5,
  },
  FIBA_NATIONAL_TEAM: {
    rulesetId: 'FIBA_NATIONAL_TEAM',
    leagueLabel: 'FIBA National Team / Olympics (40 min)',
    expectedTeamPPG: [78, 90],
    expectedTeamRPG: [33, 39],
    expectedTeamAPG: [18, 22.5],
    expectedFgPct: [45.5, 49.5],
    expectedThreePct: [34.5, 38.5],
    paceMultiplier: 0.98,
    threePointRateMultiplier: 0.94,
    efficiencyOffset: 0.002,
    assistRateMultiplier: 1.1,
    turnoverRateMultiplier: 0.96,
    foulRateMultiplier: 1.05,
    reboundCompetitionSpread: 0.96,
    starUsageConcentration: 0.88,
    starMinutesCap: 30,
  },
  ERA_1970S_PRE3PT: {
    rulesetId: 'ERA_1970S_PRE3PT',
    leagueLabel: '1970s Pre-3PT NBA',
    expectedTeamPPG: [100, 114],
    expectedTeamRPG: [44, 51],
    expectedTeamAPG: [22, 26],
    expectedFgPct: [44.5, 48.0],
    expectedThreePct: [0, 0],
    paceMultiplier: 1.04,
    threePointRateMultiplier: 0.0,
    efficiencyOffset: -0.012,
    assistRateMultiplier: 0.96,
    turnoverRateMultiplier: 1.16,
    foulRateMultiplier: 1.14,
    reboundCompetitionSpread: 1.04,
    starUsageConcentration: 0.98,
    starMinutesCap: 39,
  },
  ERA_1980S_NBA: {
    rulesetId: 'ERA_1980S_NBA',
    leagueLabel: '1980s Showtime NBA',
    expectedTeamPPG: [104, 116],
    expectedTeamRPG: [42, 48],
    expectedTeamAPG: [24, 28],
    expectedFgPct: [46.5, 49.8],
    expectedThreePct: [27.0, 33.0],
    paceMultiplier: 1.02,
    threePointRateMultiplier: 0.22,
    efficiencyOffset: 0.004,
    assistRateMultiplier: 1.02,
    turnoverRateMultiplier: 1.1,
    foulRateMultiplier: 1.12,
    reboundCompetitionSpread: 1.02,
    starUsageConcentration: 0.98,
    starMinutesCap: 38.5,
  },
  ERA_1990S_PHYSICAL: {
    rulesetId: 'ERA_1990S_PHYSICAL',
    leagueLabel: '1990s Physical NBA',
    expectedTeamPPG: [94, 105],
    expectedTeamRPG: [41, 46],
    expectedTeamAPG: [21, 25],
    expectedFgPct: [44.5, 47.8],
    expectedThreePct: [32.5, 36.0],
    paceMultiplier: 0.94,
    threePointRateMultiplier: 0.44,
    efficiencyOffset: -0.01,
    assistRateMultiplier: 0.96,
    turnoverRateMultiplier: 1.06,
    foulRateMultiplier: 1.12,
    reboundCompetitionSpread: 1.02,
    starUsageConcentration: 1.0,
    starMinutesCap: 38.5,
  },
  ERA_2000S_DEADBALL: {
    rulesetId: 'ERA_2000S_DEADBALL',
    leagueLabel: '2000s Deadball NBA',
    expectedTeamPPG: [91, 102],
    expectedTeamRPG: [40, 45],
    expectedTeamAPG: [20, 23.5],
    expectedFgPct: [43.5, 46.5],
    expectedThreePct: [34.0, 36.8],
    paceMultiplier: 0.92,
    threePointRateMultiplier: 0.52,
    efficiencyOffset: -0.018,
    assistRateMultiplier: 0.92,
    turnoverRateMultiplier: 1.04,
    foulRateMultiplier: 1.1,
    reboundCompetitionSpread: 1.0,
    starUsageConcentration: 1.04,
    starMinutesCap: 39,
  },
  ERA_2010S_PACE_SPACE: {
    rulesetId: 'ERA_2010S_PACE_SPACE',
    leagueLabel: '2010s Pace-and-Space NBA',
    expectedTeamPPG: [101, 112],
    expectedTeamRPG: [42, 46],
    expectedTeamAPG: [22, 25.5],
    expectedFgPct: [44.8, 47.5],
    expectedThreePct: [34.8, 36.8],
    paceMultiplier: 0.97,
    threePointRateMultiplier: 0.78,
    efficiencyOffset: -0.004,
    assistRateMultiplier: 0.96,
    turnoverRateMultiplier: 1.02,
    foulRateMultiplier: 1.03,
    reboundCompetitionSpread: 1.0,
    starUsageConcentration: 1.0,
    starMinutesCap: 37,
  },
  ERA_2020S_MODERN: {
    rulesetId: 'ERA_2020S_MODERN',
    leagueLabel: '2020s Modern NBA',
    expectedTeamPPG: [108, 120],
    expectedTeamRPG: [41, 47],
    expectedTeamAPG: [24, 29],
    expectedFgPct: [45.0, 48.5],
    expectedThreePct: [34.5, 37.8],
    paceMultiplier: 1.0,
    threePointRateMultiplier: 1.0,
    efficiencyOffset: 0.0,
    assistRateMultiplier: 1.0,
    turnoverRateMultiplier: 1.0,
    foulRateMultiplier: 1.0,
    reboundCompetitionSpread: 1.0,
    starUsageConcentration: 1.0,
    starMinutesCap: 36.5,
  },
};

export function getCalibrationProfile(
  rulesetId?: CompetitionRulesetId,
  league?: LeagueType,
): LeagueCalibrationProfile {
  if (rulesetId && LEAGUE_CALIBRATION_PROFILES[rulesetId]) {
    return LEAGUE_CALIBRATION_PROFILES[rulesetId];
  }
  if (league === 'NCAA') return LEAGUE_CALIBRATION_PROFILES.NCAA_D1;
  if (league === 'HS') return LEAGUE_CALIBRATION_PROFILES.HS_NFHS;
  if (league === 'INTL') return LEAGUE_CALIBRATION_PROFILES.FIBA_PRO;
  return LEAGUE_CALIBRATION_PROFILES.NBA_PRO;
}

/**
 * Verified Real Modern NBA Reference Season Dataset (2024–25 Full Completed Regular Season).
 * Used strictly as an evaluation benchmark in the Basketball Simulation Lab — NEVER hardcoded into game outcomes.
 */
export interface RealReferenceBenchmark {
  seasonLabel: string;
  sourceNote: string;
  teamAverages: {
    ppg: number;
    rpg: number;
    oreb: number;
    dreb: number;
    apg: number;
    spg: number;
    bpg: number;
    tpg: number;
    fga: number;
    tpa: number;
    fta: number;
    fgPct: number;
    tpPct: number;
    ftPct: number;
    tsPct: number;
  };
  leaderBenchmarks: {
    topScorerPPG: number;
    top5ScorersAvgPPG: number;
    top20ScorersAvgPPG: number;
    topRebounderRPG: number;
    top5ReboundersAvgRPG: number;
    topAssisterAPG: number;
    top5AssistersAvgAPG: number;
    topStealerSPG: number;
    topBlockerBPG: number;
    maxGamesPlayed: number;
    avgQualifiedGP: number;
  };
  positionalAverages: Record<
    Position,
    { ppg: number; rpg: number; apg: number; spg: number; bpg: number; fgPct: number; tsPct: number }
  >;
}

export const NBA_REFERENCE_BENCHMARK_2024_25: RealReferenceBenchmark = {
  seasonLabel: '2024–25 NBA Regular Season (Verified Reference)',
  sourceNote: 'Completed 82-game NBA regular season league averages, leader tiers, and positional baselines.',
  teamAverages: {
    ppg: 113.8,
    rpg: 44.1,
    oreb: 11.1,
    dreb: 33.0,
    apg: 26.5,
    spg: 8.2,
    bpg: 4.9,
    tpg: 14.3,
    fga: 89.2,
    tpa: 37.6,
    fta: 21.7,
    fgPct: 46.7,
    tpPct: 36.0,
    ftPct: 78.0,
    tsPct: 57.6,
  },
  leaderBenchmarks: {
    topScorerPPG: 32.7,
    top5ScorersAvgPPG: 29.6,
    top20ScorersAvgPPG: 25.4,
    topRebounderRPG: 13.9,
    top5ReboundersAvgRPG: 12.6,
    topAssisterAPG: 11.6,
    top5AssistersAvgAPG: 9.7,
    topStealerSPG: 3.0,
    topBlockerBPG: 3.8,
    maxGamesPlayed: 82,
    avgQualifiedGP: 71.5,
  },
  positionalAverages: {
    PG: { ppg: 14.6, rpg: 3.8, apg: 5.7, spg: 1.1, bpg: 0.3, fgPct: 44.6, tsPct: 56.8 },
    SG: { ppg: 13.8, rpg: 3.7, apg: 3.2, spg: 1.0, bpg: 0.4, fgPct: 44.8, tsPct: 57.1 },
    SF: { ppg: 13.1, rpg: 4.8, apg: 2.6, spg: 1.0, bpg: 0.5, fgPct: 45.8, tsPct: 57.5 },
    PF: { ppg: 13.4, rpg: 6.4, apg: 2.5, spg: 0.9, bpg: 0.7, fgPct: 48.2, tsPct: 58.2 },
    C: { ppg: 12.8, rpg: 8.6, apg: 2.3, spg: 0.7, bpg: 1.3, fgPct: 56.4, tsPct: 61.2 },
  },
};

/**
 * Completed 2025–26 NBA Regular Season Reference Benchmark.
 * Matches the active 2025–26 roster snapshot; used strictly for Simulation Lab calibration evaluation.
 */
export const NBA_REFERENCE_BENCHMARK_2025_26: RealReferenceBenchmark = {
  seasonLabel: '2025–26 NBA Regular Season (Verified Reference)',
  sourceNote:
    'Completed 2025–26 NBA regular season leaders & league distribution reference (Dončić 33.5 PPG, Jokić 12.9 RPG / 10.7 APG, Ausar Thompson 2.0 SPG, Wembanyama 3.1 BPG; 58+ GP qualification).',
  teamAverages: {
    ppg: 113.6,
    rpg: 44.0,
    oreb: 10.9,
    dreb: 33.1,
    apg: 26.4,
    spg: 8.0,
    bpg: 4.9,
    tpg: 14.1,
    fga: 88.8,
    tpa: 37.4,
    fta: 21.8,
    fgPct: 46.7,
    tpPct: 36.1,
    ftPct: 78.2,
    tsPct: 57.7,
  },
  leaderBenchmarks: {
    topScorerPPG: 33.5,
    top5ScorersAvgPPG: 29.8,
    top20ScorersAvgPPG: 25.3,
    topRebounderRPG: 12.9,
    top5ReboundersAvgRPG: 11.9,
    topAssisterAPG: 10.7,
    top5AssistersAvgAPG: 9.0,
    topStealerSPG: 2.0,
    topBlockerBPG: 3.1,
    maxGamesPlayed: 82,
    avgQualifiedGP: 71.0,
  },
  positionalAverages: {
    PG: { ppg: 14.5, rpg: 3.8, apg: 5.5, spg: 1.05, bpg: 0.28, fgPct: 44.7, tsPct: 56.9 },
    SG: { ppg: 13.8, rpg: 3.7, apg: 3.2, spg: 1.0, bpg: 0.38, fgPct: 44.9, tsPct: 57.2 },
    SF: { ppg: 13.3, rpg: 4.9, apg: 2.7, spg: 0.98, bpg: 0.52, fgPct: 46.0, tsPct: 57.6 },
    PF: { ppg: 13.7, rpg: 6.5, apg: 2.6, spg: 0.88, bpg: 0.72, fgPct: 48.4, tsPct: 58.3 },
    C: { ppg: 13.2, rpg: 8.6, apg: 2.4, spg: 0.68, bpg: 1.25, fgPct: 56.3, tsPct: 61.3 },
  },
};
