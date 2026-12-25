import {
  Player,
  PlayerAttributes,
  PlayerPersonalityProfile,
  PlayerTendencyProfile,
  Position,
  SimPlayerTendencies,
} from '../../types/basketball';

export const TENDENCIES_MODEL_VERSION = '10.1.0';

export type TendencyKey = keyof PlayerTendencyProfile;

export interface TendencySliderSpec {
  key: TendencyKey;
  label: string;
  description: string;
}

export interface TendencyCategoryGroup {
  id: string;
  label: string;
  sliders: TendencySliderSpec[];
}

export const TENDENCY_CATEGORIES: TendencyCategoryGroup[] = [
  {
    id: 'shooting',
    label: 'Shot Selection & 3PT Profile',
    sliders: [
      { key: 'overallShotTendency', label: 'Overall Shot Volume', description: 'Frequency of looking for your own shot when touching the ball.' },
      { key: 'threePointTendency', label: 'Three-Point Volume', description: 'Willingness to hunt perimeter threes over interior drives or mid-range.' },
      { key: 'midRangeTendency', label: 'Mid-Range Volume', description: 'Preference for pull-ups, elbows, and baseline mid-range jumpers.' },
      { key: 'rimAttemptTendency', label: 'Rim Attack Volume', description: 'Preference for finishing directly at the rim.' },
      { key: 'catchAndShootTendency', label: 'Catch & Shoot', description: 'Firing immediately off the catch rather than putting the ball on the floor.' },
      { key: 'pullUpTendency', label: 'Off-Dribble Pull-Up', description: 'Creating jumpers directly off screens or dribble breakdowns.' },
      { key: 'cornerThreePreference', label: 'Corner Three Spot', description: 'Spacing to corner threes vs above-the-break looks.' },
      { key: 'aboveBreakThreePreference', label: 'Above-the-Break Three', description: 'Launching wing and top-of-the-key threes.' },
      { key: 'contestedShotWillingness', label: 'Contested Shot Willingness', description: 'Willingness to shoot through tight closeouts (can hurt efficiency if skill is low).' },
      { key: 'openShotPreference', label: 'Open-Look Discipline', description: 'Patience to wait or swing the ball for clean uncontested attempts.' },
    ],
  },
  {
    id: 'finishing',
    label: 'Finishing & Drives',
    sliders: [
      { key: 'driveFrequency', label: 'Drive Frequency', description: 'Putting the ball on the deck to collapse the paint.' },
      { key: 'drivingLayupTendency', label: 'Driving Layups', description: 'Using craft, glass angles, and extension layups at the rim.' },
      { key: 'drivingDunkTendency', label: 'Driving Dunks', description: 'Attempting to dunk over/around help defenders in motion.' },
      { key: 'standingDunkTendency', label: 'Standing Dunks', description: 'Exploding straight up off two feet under the rim.' },
      { key: 'contactFinishWillingness', label: 'Contact Finishing', description: 'Seeking body contact at the rim to finish or draw fouls.' },
      { key: 'floaterTendency', label: 'Floaters & Runners', description: 'Launching soft paint floaters ahead of shot blockers.' },
      { key: 'euroStepTendency', label: 'Euro-Step & Craft', description: 'Using deceleration and lateral gather steps around defenders.' },
      { key: 'attackCloseoutTendency', label: 'Attack Closeouts', description: 'Ripping and driving immediately when defenders run you off the line.' },
      { key: 'driveIntoTrafficWillingness', label: 'Drive Into Traffic', description: 'Challenging crowded paint lanes (high foul draw, higher turnover risk).' },
    ],
  },
  {
    id: 'playmaking',
    label: 'Playmaking & Post Play',
    sliders: [
      { key: 'passFirstTendency', label: 'Pass-First Instinct', description: 'Prioritizing setting up teammates before hunting your own shot.' },
      { key: 'scoreFirstTendency', label: 'Score-First Instinct', description: 'Looking to score aggressively before kicking out.' },
      { key: 'pnrBallHandlerTendency', label: 'PnR Ball-Handler', description: 'Initiating offense through ball screens.' },
      { key: 'pnrRollManTendency', label: 'PnR Roll to Rim', description: 'Diving hard to the basket after setting a screen.' },
      { key: 'pnrPopTendency', label: 'Pick-and-Pop', description: 'Popping behind the arc or mid-range after setting a screen.' },
      { key: 'driveAndKickTendency', label: 'Drive & Kick', description: 'Penetrating specifically to collapse help and spray to shooters.' },
      { key: 'riskyPassTendency', label: 'High-Risk Home-Run Pass', description: 'Threading tight windows and hit-ahead lobs (higher AST upside and TOV risk).' },
      { key: 'extraPassTendency', label: 'Extra Pass / Swing', description: 'Turning good shots into great shots via quick ball reversals.' },
      { key: 'postUpTendency', label: 'Post-Up Frequency', description: 'Sealing mismatches on the block or mid-post.' },
      { key: 'postPassOutTendency', label: 'Post Hub Passing', description: 'Finding cutters and shooters out of post double-teams.' },
    ],
  },
  {
    id: 'offball',
    label: 'Off-Ball & Transition',
    sliders: [
      { key: 'cuttingTendency', label: 'Off-Ball Cutting', description: 'Slashing through open lanes when defenders turn their heads.' },
      { key: 'relocationAfterPass', label: 'Relocate After Pass', description: 'Moving to open space immediately after giving up the ball.' },
      { key: 'offScreenTendency', label: 'Curl / Off-Screen Movement', description: 'Using pindowns and flare screens for movement jumpers.' },
      { key: 'screenSettingTendency', label: 'Screen Setting', description: 'Setting solid on-ball and off-ball screens for teammates.' },
      { key: 'floorSpacingTendency', label: 'Floor Spacing', description: 'Holding perimeter spacing to keep driving lanes clear.' },
      { key: 'offRebCrashTendency', label: 'Offensive Glass Crash', description: 'Pursuing offensive rebounds vs getting back in transition defense.' },
      { key: 'transitionShotTendency', label: 'Transition Attack', description: 'Pushing pace for early fast-break finishes and trail threes.' },
    ],
  },
  {
    id: 'defense',
    label: 'Defensive Tendencies',
    sliders: [
      { key: 'onBallPressure', label: 'On-Ball Pressure', description: 'Picking up ball handlers tightly on the perimeter.' },
      { key: 'passingLanePressure', label: 'Passing-Lane Pressure', description: 'Jumping passing lanes to generate deflections and steals.' },
      { key: 'stealAttemptTendency', label: 'Steal Attempt Frequency', description: 'Reaching and poking for live-ball steals (can cause fouls if steal skill is low).' },
      { key: 'defensiveGambleTendency', label: 'Defensive Gamble', description: 'Leaving assignments early for steals/blocks (high-variance plays).' },
      { key: 'contestWithoutFouling', label: 'Verticality & Discipline', description: 'Walling up cleanly rather than swatting recklessly.' },
      { key: 'blockAttemptTendency', label: 'Shot-Block Hunting', description: 'Aggressively challenging shots at the rim.' },
      { key: 'helpDefenseTendency', label: 'Help-Side Rotations', description: 'Rotating early from the weak side to protect the paint.' },
      { key: 'switchTendency', label: 'Switch Readiness', description: 'Switching cleanly across screens onto different positions.' },
      { key: 'defRebCommitment', label: 'Defensive Rebounding', description: 'Crashing the defensive glass to end possessions.' },
      { key: 'boxoutCommitment', label: 'Boxout Discipline', description: 'Prioritizing physical boxouts over chasing uncontested boards.' },
    ],
  },
  {
    id: 'situational',
    label: 'Situational & Clutch',
    sliders: [
      { key: 'clutchShotWillingness', label: 'Clutch Shot Willingness', description: 'Demanding the ball for decisive shots in the final minutes.' },
      { key: 'clutchPassPreference', label: 'Clutch Playmaking', description: 'Trusting the open teammate read against late-game double teams.' },
      { key: 'lateGameIsoPreference', label: 'Late-Game Isolation', description: 'Clearing a side to attack 1-on-1 in crunch time.' },
      { key: 'foulDrawingTendency', label: 'Foul-Drawing Craft', description: 'Initiating contact and pump-faking defenders into whistles.' },
      { key: 'foulTroubleCaution', label: 'Foul-Trouble Caution', description: 'Dialing back reach-ins when sitting on 3–5 fouls.' },
      { key: 'aggressionAfterMiss', label: 'Aggression After Misses', description: 'Staying assertive rather than deferring during a cold stretch.' },
    ],
  },
];

export const TENDENCY_DEVELOPMENT_GOALS: {
  id: string;
  label: string;
  targetKey: TendencyKey;
  direction: 1 | -1;
  summary: string;
}[] = [
  { id: 'shoot_open_threes', label: 'Shoot more open threes', targetKey: 'threePointTendency', direction: 1, summary: 'Build confidence stepping into rhythm perimeter shots.' },
  { id: 'cut_contested_shots', label: 'Reduce unnecessary contested shots', targetKey: 'contestedShotWillingness', direction: -1, summary: 'Pass up forced looks in favor of cleaner team offense.' },
  { id: 'patient_pnr_creator', label: 'Become a more patient PnR creator', targetKey: 'passFirstTendency', direction: 1, summary: 'Read help defenders and hit rollers or weak-side shooters.' },
  { id: 'off_ball_cutter', label: 'Cut more frequently off the ball', targetKey: 'cuttingTendency', direction: 1, summary: 'Punish ball-watching defenders with backdoor and baseline cuts.' },
  { id: 'weak_side_defense', label: 'Improve weak-side defensive commitment', targetKey: 'helpDefenseTendency', direction: 1, summary: 'Rotate earlier to protect the rim and recover to shooters.' },
  { id: 'crash_off_boards', label: 'Crash the offensive glass more often', targetKey: 'offRebCrashTendency', direction: 1, summary: 'Generate second-chance possessions through timely crashes.' },
  { id: 'disciplined_defense', label: 'Cut reckless defensive gambles', targetKey: 'defensiveGambleTendency', direction: -1, summary: 'Stay solid in stance and avoid cheap reach-in fouls.' },
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

/**
 * Generates a realistic, position- and archetype-aware 73-slider Tendencies 2.0 profile.
 */
export function createDefaultTendencyProfile(
  position: Position,
  attributes: PlayerAttributes,
  archetype = '',
): PlayerTendencyProfile {
  const arch = archetype.toLowerCase();
  const isGuard = position === 'PG' || position === 'SG';
  const isWing = position === 'SG' || position === 'SF';
  const isBig = position === 'PF' || position === 'C';

  const passBias = arch.includes('pass') || arch.includes('floor') || arch.includes('playmak') ? 16 : arch.includes('scorer') || arch.includes('iso') ? -10 : 0;
  const threeBias = arch.includes('sharp') || arch.includes('stretch') || arch.includes('3&d') || arch.includes('shoot') ? 18 : arch.includes('rim') || arch.includes('glass') || arch.includes('paint') ? -22 : 0;
  const rimBias = arch.includes('slash') || arch.includes('rim') || arch.includes('interior') || arch.includes('athlet') ? 16 : 0;
  const postBias = arch.includes('post') || arch.includes('interior') ? 22 : 0;
  const defBias = arch.includes('lock') || arch.includes('two-way') || arch.includes('two_way') || arch.includes('defens') ? 14 : 0;

  const threeSkill = attributes.threePointShot;
  const dunkSkill = attributes.drivingDunk;

  return {
    overallShotTendency: clamp(54 + (attributes.offensiveIQ - 70) * 0.45 - passBias * 0.35, 22, 92),
    threePointTendency: clamp(threeSkill < 62 ? 12 : 34 + (threeSkill - 66) * 1.45 + threeBias, 5, 95),
    midRangeTendency: clamp(28 + (attributes.midRangeShot - 66) * 1.2 + (arch.includes('three_level') || arch.includes('shot') ? 12 : 0), 8, 88),
    rimAttemptTendency: clamp(46 + (attributes.drivingLayup - 68) * 0.8 + (isBig ? 16 : 0) + rimBias, 15, 95),
    closeShotTendency: clamp(40 + (attributes.closeShot - 68) * 0.9 + (isBig ? 18 : 0), 15, 94),
    pullUpTendency: clamp(24 + (attributes.offDribbleShooting - 65) * 1.25 + (isGuard ? 14 : isBig ? -14 : 4), 8, 92),
    catchAndShootTendency: clamp(threeSkill < 62 ? 18 : 48 + (threeSkill - 68) * 0.9 + (isWing || arch.includes('stretch') ? 14 : 0), 10, 95),
    offScreenTendency: clamp(threeSkill < 65 ? 12 : 30 + (threeSkill - 68) * 0.85 + (isWing ? 12 : 0), 8, 92),
    transitionShotTendency: clamp(44 + (attributes.speed - 70) * 0.85, 18, 92),
    lateClockShotTendency: clamp(38 + (attributes.offDribbleShooting - 68) * 0.9 + (attributes.clutch - 70) * 0.4, 15, 92),
    contestedShotWillingness: clamp(34 + (attributes.contestedShooting - 68) * 0.85 - (attributes.shotSelection - 72) * 0.45, 12, 88),
    openShotPreference: clamp(58 + (attributes.shotSelection - 70) * 0.9, 25, 95),
    earlyOffenseTendency: clamp(42 + (attributes.speed - 70) * 0.7, 18, 88),

    cornerThreePreference: clamp(threeSkill < 62 ? 15 : 46 + (isWing || position === 'PF' ? 16 : -4), 10, 92),
    aboveBreakThreePreference: clamp(threeSkill < 62 ? 10 : 42 + (isGuard ? 18 : isBig ? -10 : 4) + threeBias * 0.5, 5, 95),
    deepThreeWillingness: clamp(threeSkill < 78 ? 10 : 25 + (threeSkill - 78) * 2.5, 5, 90),
    stepBackThreeTendency: clamp(threeSkill < 72 ? 8 : 20 + (attributes.offDribbleShooting - 70) * 1.3 + (isGuard ? 10 : -8), 5, 90),
    relocationAfterPass: clamp(44 + (attributes.offensiveIQ - 70) * 0.7 + (threeSkill >= 78 ? 14 : 0), 18, 92),

    elbowJumperTendency: clamp(34 + (attributes.midRangeShot - 68) * 0.9 + (position === 'PF' ? 10 : 0), 10, 88),
    baselineJumperTendency: clamp(30 + (attributes.midRangeShot - 68) * 0.8, 10, 86),
    fadeawayTendency: clamp(24 + (attributes.midRangeShot - 70) * 0.9 + (attributes.postControl - 70) * 0.5, 8, 88),
    isolationJumperTendency: clamp(26 + (attributes.offDribbleShooting - 68) * 1.15 - passBias * 0.4, 8, 90),

    drivingLayupTendency: clamp(56 + (attributes.drivingLayup - 68) * 0.85 + (isGuard ? 10 : -4), 20, 95),
    drivingDunkTendency: clamp(dunkSkill < 62 ? 10 : 24 + (dunkSkill - 64) * 1.6 + rimBias * 0.6, 5, 95),
    standingDunkTendency: clamp(attributes.standingDunk < 60 ? 8 : 22 + (attributes.standingDunk - 62) * 1.7 + (isBig ? 16 : -10), 4, 95),
    contactFinishWillingness: clamp(42 + (attributes.contactFinishing - 68) * 0.9 + (attributes.strength - 70) * 0.4, 15, 92),
    floaterTendency: clamp(34 + (attributes.closeShot - 68) * 0.8 + (isGuard ? 14 : -10), 10, 88),
    euroStepTendency: clamp(32 + (attributes.drivingLayup - 68) * 0.9 + (isGuard || position === 'SF' ? 8 : -10), 10, 88),
    putbackTendency: clamp(26 + (attributes.offensiveRebound - 66) * 1.1 + (isBig ? 18 : -8), 8, 92),
    lobFinishTendency: clamp(24 + (attributes.vertical - 68) * 1.1 + (isBig ? 16 : 0), 8, 92),

    driveFrequency: clamp(46 + (attributes.ballHandle - 68) * 0.85 + (attributes.speedWithBall - 68) * 0.5 + rimBias * 0.5 - (position === 'C' ? 22 : 0), 10, 95),
    attackCloseoutTendency: clamp(44 + (attributes.acceleration - 70) * 0.75 + (isWing ? 10 : 0), 15, 90),
    driveIntoTrafficWillingness: clamp(36 + (attributes.contactFinishing - 68) * 0.7 - (attributes.shotSelection - 70) * 0.35, 12, 88),
    crossoverMoveTendency: clamp(36 + (attributes.ballHandle - 68) * 1.1 + (isGuard ? 12 : -14), 8, 92),

    postUpTendency: clamp(18 + (attributes.postControl - 65) * 1.45 + (isBig ? 22 : -8) + postBias, 5, 94),
    faceUpTendency: clamp(28 + (attributes.midRangeShot - 68) * 0.8 + (position === 'PF' || position === 'SF' ? 12 : 0), 10, 88),
    backdownTendency: clamp(22 + (attributes.strength - 68) * 1.0 + (isBig ? 18 : -12) + postBias * 0.6, 5, 92),
    hookShotTendency: clamp(18 + (attributes.closeShot - 68) * 0.9 + (position === 'C' ? 24 : position === 'PF' ? 10 : -10), 5, 90),
    postPassOutTendency: clamp(36 + (attributes.passVision - 66) * 0.9 + (isBig ? 10 : 0), 15, 92),

    passFirstTendency: clamp(42 + (attributes.passVision - 68) * 1.1 + (position === 'PG' ? 18 : 0) + passBias, 12, 96),
    scoreFirstTendency: clamp(54 - passBias * 0.9 + (attributes.offensiveIQ - 70) * 0.35, 16, 94),
    driveAndKickTendency: clamp(40 + (attributes.passVision - 68) * 0.95 + (isGuard ? 14 : -8), 12, 92),
    pnrBallHandlerTendency: clamp(28 + (attributes.ballHandle - 66) * 1.1 + (position === 'PG' ? 28 : position === 'SG' ? 12 : -14), 6, 95),
    pnrRollManTendency: clamp(16 + (isBig ? 42 : -6) + (attributes.standingDunk - 68) * 0.7, 5, 94),
    pnrPopTendency: clamp(threeSkill < 66 ? 12 : 24 + (isBig ? 28 : 4) + (threeSkill - 68) * 0.9, 5, 92),
    lobPassTendency: clamp(28 + (attributes.passVision - 68) * 1.0 + (position === 'PG' ? 14 : 0), 8, 90),
    skipPassTendency: clamp(32 + (attributes.courtVision - 68) * 0.95 + (isGuard ? 10 : 0), 10, 90),
    riskyPassTendency: clamp(32 + (attributes.passVision - 70) * 0.5 - (attributes.ballSecurity - 70) * 0.55, 10, 88),
    extraPassTendency: clamp(52 + (attributes.passingIQ - 70) * 0.8 + passBias * 0.4, 20, 95),

    cuttingTendency: clamp(46 + (attributes.offensiveIQ - 70) * 0.75 + (isWing ? 10 : 0), 18, 92),
    backdoorCutTendency: clamp(40 + (attributes.basketballIQ - 70) * 0.75, 15, 90),
    screenSettingTendency: clamp(32 + (isBig ? 34 : 0) + (attributes.strength - 70) * 0.5, 12, 94),
    offRebCrashTendency: clamp(30 + (attributes.offensiveRebound - 66) * 1.15 + (isBig ? 22 : -8), 8, 94),
    floorSpacingTendency: clamp(threeSkill < 62 ? 22 : 52 + (threeSkill - 68) * 0.9, 15, 95),
    transitionLaneRunTendency: clamp(48 + (attributes.speed - 70) * 0.8, 18, 92),

    onBallPressure: clamp(46 + (attributes.perimeterDefense - 68) * 0.95 + defBias, 18, 95),
    offBallDenial: clamp(44 + (attributes.defensiveAwareness - 68) * 0.8 + defBias * 0.7, 18, 92),
    passingLanePressure: clamp(42 + (attributes.steal - 68) * 1.0 + defBias * 0.6, 15, 94),
    stealAttemptTendency: clamp(36 + (attributes.steal - 68) * 1.05 + (isGuard ? 8 : -6), 12, 92),
    reachInWillingness: clamp(34 + (attributes.steal - 68) * 0.65 - (attributes.discipline - 70) * 0.6, 10, 88),
    contestShotTendency: clamp(62 + (attributes.defensiveConsistency - 70) * 0.75 + defBias * 0.5, 30, 96),
    contestWithoutFouling: clamp(56 + (attributes.discipline - 70) * 0.9 + (attributes.defensiveIQ - 70) * 0.4, 20, 96),
    blockAttemptTendency: clamp(24 + (attributes.block - 65) * 1.3 + (isBig ? 22 : -6), 8, 95),
    chaseDownBlockWillingness: clamp(26 + (attributes.block - 68) * 0.7 + (attributes.speed - 70) * 0.6, 10, 90),
    helpDefenseTendency: clamp(48 + (attributes.helpDefense - 68) * 0.95 + defBias * 0.6, 18, 95),
    switchTendency: clamp(44 + (attributes.lateralQuickness - 68) * 0.7 + (position === 'SF' || position === 'PF' ? 12 : 0), 15, 92),
    closeoutAggression: clamp(50 + (attributes.perimeterDefense - 68) * 0.75, 20, 92),
    defRebCommitment: clamp(48 + (attributes.defensiveRebound - 68) * 1.05 + (isBig ? 18 : -4), 20, 96),
    boxoutCommitment: clamp(48 + (attributes.boxout - 68) * 1.0 + (isBig ? 16 : 0), 20, 96),
    transitionDefUrgency: clamp(54 + (attributes.discipline - 70) * 0.75 + (attributes.stamina - 70) * 0.4, 22, 95),
    defensiveGambleTendency: clamp(34 + (attributes.steal - 68) * 0.75 - (attributes.discipline - 70) * 0.65, 10, 90),

    clutchShotWillingness: clamp(46 + (attributes.clutch - 70) * 1.15 - passBias * 0.3, 18, 96),
    clutchPassPreference: clamp(46 + (attributes.passVision - 70) * 0.8 + passBias * 0.5, 18, 94),
    lateGameIsoPreference: clamp(34 + (attributes.offDribbleShooting - 68) * 1.1, 10, 92),
    foulDrawingTendency: clamp(42 + (attributes.drawFoul - 68) * 1.1, 15, 94),
    takeChargeWillingness: clamp(34 + (attributes.defensiveIQ - 70) * 0.65 + (attributes.discipline - 70) * 0.4, 10, 88),
    foulTroubleCaution: clamp(58 + (attributes.discipline - 70) * 0.85, 20, 95),
    aggressionAfterMiss: clamp(48 + (attributes.clutch - 70) * 0.6 + (attributes.consistency - 70) * 0.3, 18, 92),
  };
}

/**
 * Bridges Tendencies 2.0 + Personality into the SimPlayerTendencies consumed by matchEngine.ts.
 * Uses bounded influence + skill/role context guardrails to prevent tendency chaos while ensuring
 * identical-attribute players with different tendencies produce measurably different box scores.
 */
export function blendTendencyProfileIntoSim(
  baseSim: SimPlayerTendencies,
  tp: PlayerTendencyProfile,
  attrs: PlayerAttributes,
  personality?: PlayerPersonalityProfile,
): SimPlayerTendencies {
  const n = (v: number) => Math.max(0, Math.min(1, v / 100));

  // Guardrail: a player with very poor 3PT skill (<56) can nudge 3PT attempts slightly upward if tendency is high,
  // but cannot override basketball physics into launching 14 threes per game.
  const threeSkillGate = attrs.threePointShot < 56 ? 0.35 : attrs.threePointShot < 66 ? 0.65 : 1.0;

  const rawRim = baseSim.rimRate * (0.45 + n(tp.rimAttemptTendency) * 1.15);
  const rawPaint = baseSim.paintRate * (0.55 + n(tp.closeShotTendency) * 0.9);
  const rawShortMid = baseSim.shortMidRate * (0.45 + n(tp.midRangeTendency) * 1.15);
  const rawLongMid = baseSim.longMidRate * (0.45 + n((tp.midRangeTendency + tp.isolationJumperTendency) / 2) * 1.15);
  const rawCorner3 =
    Math.max(0.015, baseSim.cornerThreeRate) *
    (0.35 + n(tp.threePointTendency) * 1.35 * (0.65 + n(tp.cornerThreePreference) * 0.7)) *
    threeSkillGate;
  const rawAb3 =
    Math.max(0.02, baseSim.aboveBreakThreeRate) *
    (0.35 + n(tp.threePointTendency) * 1.35 * (0.65 + n(tp.aboveBreakThreePreference) * 0.7)) *
    threeSkillGate;

  const zoneSum = rawRim + rawPaint + rawShortMid + rawLongMid + rawCorner3 + rawAb3;

  const confMod = personality ? ((personality.confidence - 65) / 35) * 0.08 : 0;
  const riskMod = personality ? ((personality.riskTolerance - 65) / 35) * 0.1 : 0;
  const discMod = personality ? ((personality.discipline - 65) / 35) * 0.08 : 0;

  // Pass-first vs score-first balance shifts passer & usage weights cleanly
  const passFirstBlend = Math.max(
    0.08,
    Math.min(0.95, baseSim.passFirst * 0.42 + n(tp.passFirstTendency) * 0.58 + (n(tp.extraPassTendency) - 0.5) * 0.14 - (n(tp.scoreFirstTendency) - 0.5) * 0.16),
  );

  const usageBlend = Math.max(
    0.15,
    Math.min(
      0.98,
      baseSim.usagePreference * 0.52 +
        n(tp.overallShotTendency) * 0.34 +
        n(tp.scoreFirstTendency) * 0.14 -
        (n(tp.passFirstTendency) - 0.5) * 0.14 +
        confMod,
    ),
  );

  const gambleBlend = Math.max(
    0.08,
    Math.min(
      0.95,
      baseSim.defensiveGamble * 0.35 +
        n((tp.stealAttemptTendency * 0.55 + tp.defensiveGambleTendency * 0.45)) * 0.65 +
        riskMod * 0.6 -
        discMod * 0.4,
    ),
  );

  return {
    rimRate: rawRim / zoneSum,
    paintRate: rawPaint / zoneSum,
    shortMidRate: rawShortMid / zoneSum,
    longMidRate: rawLongMid / zoneSum,
    cornerThreeRate: rawCorner3 / zoneSum,
    aboveBreakThreeRate: rawAb3 / zoneSum,
    catchAndShootBias: Math.max(0.1, Math.min(0.94, baseSim.catchAndShootBias * 0.4 + n(tp.catchAndShootTendency) * 0.6)),
    pullUpBias: Math.max(0.06, Math.min(0.9, baseSim.pullUpBias * 0.4 + n(tp.pullUpTendency) * 0.6)),
    passFirst: passFirstBlend,
    isoTendency: Math.max(0.05, Math.min(0.92, baseSim.isoTendency * 0.45 + n((tp.isolationJumperTendency + tp.lateGameIsoPreference) / 2) * 0.55)),
    pnrTendency: Math.max(0.05, Math.min(0.95, baseSim.pnrTendency * 0.4 + n(tp.pnrBallHandlerTendency) * 0.6)),
    postBias: Math.max(0.04, Math.min(0.92, baseSim.postBias * 0.4 + n(tp.postUpTendency) * 0.6)),
    transitionBias: Math.max(0.1, Math.min(0.95, baseSim.transitionBias * 0.45 + n(tp.transitionShotTendency) * 0.55)),
    reboundCrash: Math.max(0.1, Math.min(0.95, baseSim.reboundCrash * 0.4 + n((tp.offRebCrashTendency * 0.55 + tp.defRebCommitment * 0.45)) * 0.6)),
    defensiveGamble: gambleBlend,
    usagePreference: usageBlend,
    riskTolerance: Math.max(0.08, Math.min(0.95, baseSim.riskTolerance * 0.35 + n((tp.riskyPassTendency * 0.55 + tp.contestedShotWillingness * 0.45)) * 0.65 + riskMod)),
    offBallMovement: Math.max(0.1, Math.min(0.95, baseSim.offBallMovement * 0.4 + n((tp.cuttingTendency + tp.relocationAfterPass + tp.offScreenTendency) / 3) * 0.6)),
    helpDefenseTendency: Math.max(0.1, Math.min(0.95, baseSim.helpDefenseTendency * 0.4 + n(tp.helpDefenseTendency) * 0.6)),
    contestDiscipline: Math.max(0.12, Math.min(0.96, baseSim.contestDiscipline * 0.4 + n(tp.contestWithoutFouling) * 0.6 + discMod)),
  };
}

export interface SignaturePlaystyleProfile {
  primaryScoringZone: string;
  preferredFinishingMethod: string;
  preferredShotType: string;
  passingStyle: string;
  defensiveIdentity: string;
  reboundingHabit: string;
  clutchProfile: string;
}

export function buildSignaturePlaystyleProfile(player: Player): SignaturePlaystyleProfile {
  const tp =
    player.tendencyProfile ??
    createDefaultTendencyProfile(player.position, player.attributes, player.archetype);

  const primaryScoringZone =
    tp.threePointTendency >= tp.rimAttemptTendency && tp.threePointTendency >= tp.midRangeTendency
      ? tp.cornerThreePreference > tp.aboveBreakThreePreference + 8
        ? 'Corner & Spot-Up Three'
        : 'Above-the-Break Perimeter'
      : tp.midRangeTendency > tp.rimAttemptTendency
      ? 'Mid-Range & Elbow Creation'
      : tp.postUpTendency >= 68
      ? 'Low-Post & Short-Paint'
      : 'Rim & Paint Attacks';

  const preferredFinishingMethod =
    tp.drivingDunkTendency >= 72
      ? 'Explosive Above-Rim Finisher'
      : tp.standingDunkTendency >= 72
      ? 'Two-Foot Power Paint Finisher'
      : tp.floaterTendency >= 62
      ? 'Touch Floater & Craft Angles'
      : tp.contactFinishWillingness >= 68
      ? 'Physical Contact & Foul-Drawer'
      : 'Finesse Layups & Extension Angles';

  const preferredShotType =
    tp.catchAndShootTendency > tp.pullUpTendency + 12
      ? 'Rhythm Catch-and-Shoot'
      : tp.pullUpTendency >= 65
      ? 'Off-the-Dribble Pull-Up Creator'
      : tp.postUpTendency >= 65
      ? 'Post Turnaround & Hook Touch'
      : 'Balanced Catch & Attack';

  const passingStyle =
    tp.passFirstTendency >= 70
      ? tp.riskyPassTendency >= 65
        ? 'High-Wire Creative Playmaker'
        : 'Patient Floor-General Facilitator'
      : tp.extraPassTendency >= 70
      ? 'Quick-Decision Ball Mover'
      : tp.postPassOutTendency >= 68 && (player.position === 'C' || player.position === 'PF')
      ? 'High/Low Post Hub'
      : 'Score-First Secondary Passer';

  const defensiveIdentity =
    tp.defensiveGambleTendency >= 70
      ? 'Aggressive Passing-Lane Gambler'
      : tp.blockAttemptTendency >= 72
      ? 'Vertical Rim Deterrent'
      : tp.onBallPressure >= 72
      ? 'High-Pressure Point-of-Attack Hound'
      : tp.helpDefenseTendency >= 70
      ? 'Disciplined Help-Side Rotator'
      : 'Positional Containment Defender';

  const reboundingHabit =
    tp.offRebCrashTendency >= 68
      ? 'Relentless Offensive Glass Crasher'
      : tp.boxoutCommitment >= 72
      ? 'Fundamental Boxout Anchor'
      : 'Leak-Out / Transition Spacing';

  const clutchProfile =
    tp.clutchShotWillingness >= 75 && tp.lateGameIsoPreference >= 65
      ? 'Late-Clock Isolation Closer'
      : tp.clutchPassPreference >= 72
      ? 'Crunch-Time Playmaker'
      : 'Poised Situational Contributor';

  return {
    primaryScoringZone,
    preferredFinishingMethod,
    preferredShotType,
    passingStyle,
    defensiveIdentity,
    reboundingHabit,
    clutchProfile,
  };
}
