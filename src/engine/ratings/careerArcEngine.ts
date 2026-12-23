import {
  AttributeKey,
  PersonalPriorityId,
  Player,
  PlayerAttributes,
  RoleMasteryKey,
} from '../../types/basketball';
import { calculateOverallRating } from './overall';
import { computePlayerRoleMastery, derivePlayerIdentity } from '../simulation/playerIdentity';

export type CareerArcPhase =
  | 'Developing Prospect'
  | 'Ascending'
  | 'Prime Peak'
  | 'Crafty Veteran'
  | 'Twilight';

export interface CareerArcYearProjection {
  seasonOffset: number;
  age: number;
  phase: CareerArcPhase;
  projectedOverall: number;
  upsideOverall: number;
  floorOverall: number;
  athleticismDelta: number;
  skillCraftDelta: number;
  iqLeadershipDelta: number;
}

export interface CareerArcProjection {
  currentPhase: CareerArcPhase;
  peakWindowAges: string;
  athleticismTrend: 'Rising' | 'Peak' | 'Gradual Decline' | 'Steep Decline';
  craftTrend: 'Rapid Growth' | 'Sharpening' | 'Sustained Peak' | 'Veteran Savvy';
  uncertaintyBandPts: number;
  reinventionSuggestion: string;
  projections: CareerArcYearProjection[];
}

const PHYSICAL_KEYS: AttributeKey[] = [
  'speed',
  'acceleration',
  'vertical',
  'agility',
  'lateralQuickness',
  'stamina',
  'speedWithBall',
];

const CRAFT_SHOOTING_KEYS: AttributeKey[] = [
  'threePointShot',
  'midRangeShot',
  'freeThrow',
  'closeShot',
  'postControl',
  'shotSelection',
  'contestedShooting',
  'offDribbleShooting',
  'passAccuracy',
  'passVision',
  'ballHandle',
  'ballSecurity',
  'boxout',
];

const IQ_LEADERSHIP_KEYS: AttributeKey[] = [
  'basketballIQ',
  'offensiveIQ',
  'defensiveIQ',
  'passingIQ',
  'courtVision',
  'reboundingIQ',
  'defensiveAwareness',
  'helpDefense',
  'discipline',
  'consistency',
  'leadership',
  'clutch',
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function classifyCareerPhase(age: number): CareerArcPhase {
  if (age <= 21) return 'Developing Prospect';
  if (age <= 25) return 'Ascending';
  if (age <= 30) return 'Prime Peak';
  if (age <= 34) return 'Crafty Veteran';
  return 'Twilight';
}

function getArchetypeReinvention(player: Player): string {
  const id = derivePlayerIdentity(player);
  const a = player.attributes;
  if (player.age <= 23) {
    if (a.threePointShot < 76 && player.position !== 'C') {
      return 'Prioritize catch-and-shoot perimeter consistency to unlock multi-role playoff lineups.';
    }
    if (a.defensiveAwareness < 76) {
      return 'Sharpen help-defense reads and ball security to convert raw athleticism into winning minutes.';
    }
    return `Expand secondary playmaking while cementing mastery as a ${id.role}.`;
  }
  if (player.age <= 30) {
    return `Maximize prime-window impact as a ${id.role}; develop ${id.secondaryRole} versatility for postseason matchups.`;
  }
  if (id.role === 'Slasher' || id.role === 'Rim Runner') {
    return 'Veteran Reinvention: transition from explosive rim attacks toward corner spacing, short-roll passing, and positional boxouts.';
  }
  if (id.role === 'Heliocentric Engine' || id.role === 'Scoring Point Guard' || id.role === 'Isolation Scorer') {
    return 'Veteran Reinvention: shift toward off-ball movement shooting, pace control, and low-turnover floor-general reads.';
  }
  if (player.position === 'C' || player.position === 'PF') {
    return 'Veteran Reinvention: anchor drop coverage through anticipation, high-post elbow passing, and pick-and-pop spacing.';
  }
  return 'Veteran Reinvention: lean on shooting touch, shot selection, and defensive positioning to extend championship value.';
}

/**
 * Projects a player's next 3 seasons with role-aware aging:
 * - Physical athleticism peaks ~23-28 and begins declining at 31+
 * - Shooting, post craft, and IQ peak ~26-33 and hold into 35-38
 * - Development uncertainty narrows as a player ages into established veteran years
 */
export function projectCareerArc(player: Player): CareerArcProjection {
  const currentPhase = classifyCareerPhase(player.age);
  const potentialGap = Math.max(0, player.potential - player.overall);
  const workEthicFactor = (player.attributes.workEthic - 72) * 0.04;
  const durabilityFactor = (player.attributes.durability - 75) * 0.03;
  const isBig = player.position === 'C' || player.position === 'PF';

  const peakWindowAges = isBig ? '25–31' : '24–30';
  const athleticismTrend: CareerArcProjection['athleticismTrend'] =
    player.age <= 23
      ? 'Rising'
      : player.age <= 29
      ? 'Peak'
      : player.age <= 33
      ? 'Gradual Decline'
      : 'Steep Decline';

  const craftTrend: CareerArcProjection['craftTrend'] =
    player.age <= 23
      ? 'Rapid Growth'
      : player.age <= 28
      ? 'Sharpening'
      : player.age <= 34
      ? 'Sustained Peak'
      : 'Veteran Savvy';

  const uncertaintyBandPts =
    player.age <= 21 ? 5 : player.age <= 24 ? 4 : player.age <= 28 ? 2 : player.age <= 33 ? 2 : 3;

  const projections: CareerArcYearProjection[] = [];
  let runningOvr = player.overall;

  for (let offset = 1; offset <= 3; offset++) {
    const nextAge = player.age + offset;
    const phase = classifyCareerPhase(nextAge);

    let athDelta = 0;
    let craftDelta = 0;
    let iqDelta = 0;

    if (nextAge <= 22) {
      athDelta = 1.6 + workEthicFactor * 0.4;
      craftDelta = 2.2 + Math.min(2.4, potentialGap * 0.14) + workEthicFactor;
      iqDelta = 2.0 + workEthicFactor * 0.6;
    } else if (nextAge <= 26) {
      athDelta = 0.6 + workEthicFactor * 0.2;
      craftDelta = 1.4 + Math.min(1.8, potentialGap * 0.1) + workEthicFactor * 0.7;
      iqDelta = 1.5 + workEthicFactor * 0.5;
    } else if (nextAge <= 30) {
      athDelta = nextAge >= 29 ? -0.6 + durabilityFactor * 0.4 : 0.1;
      craftDelta = 0.5 + workEthicFactor * 0.4;
      iqDelta = 1.0 + workEthicFactor * 0.3;
    } else if (nextAge <= 34) {
      athDelta = -2.2 - (nextAge - 31) * 0.45 + durabilityFactor * 0.7;
      craftDelta = nextAge <= 32 ? 0.2 : -0.35;
      iqDelta = 0.7;
    } else {
      athDelta = -3.4 - (nextAge - 35) * 0.55 + durabilityFactor * 0.6;
      craftDelta = -1.1;
      iqDelta = 0.2;
    }

    const netOvrDelta = athDelta * 0.36 + craftDelta * 0.44 + iqDelta * 0.2;
    runningOvr = clamp(Math.round((runningOvr + netOvrDelta) * 10) / 10, 58, 99);
    const band = Math.max(1, Math.round(uncertaintyBandPts * (0.7 + offset * 0.25)));

    projections.push({
      seasonOffset: offset,
      age: nextAge,
      phase,
      projectedOverall: Math.round(runningOvr),
      upsideOverall: clamp(Math.round(runningOvr + band), 58, 99),
      floorOverall: clamp(Math.round(runningOvr - band), 55, 99),
      athleticismDelta: Math.round(athDelta * 10) / 10,
      skillCraftDelta: Math.round(craftDelta * 10) / 10,
      iqLeadershipDelta: Math.round(iqDelta * 10) / 10,
    });
  }

  return {
    currentPhase,
    peakWindowAges,
    athleticismTrend,
    craftTrend,
    uncertaintyBandPts,
    reinventionSuggestion: getArchetypeReinvention(player),
    projections,
  };
}

/**
 * Pure, deterministic single-season progression & aging step for multi-season simulations.
 * Separates physical athleticism curves from skill/shooting/IQ curves and evolves Role Mastery.
 */
export function applySeasonProgressionStep(
  player: Player,
  personalPriority: PersonalPriorityId = 'Basketball Development',
  rng: () => number = () => 0.5,
): {
  updatedPlayer: Player;
  athleticismDeltaAvg: number;
  skillCraftDeltaAvg: number;
  iqDeltaAvg: number;
  overallDelta: number;
} {
  const nextAge = player.age + 1;
  const attrs: PlayerAttributes = { ...player.attributes };
  const potentialGap = Math.max(0, player.potential - player.overall);
  const workEthicBonus = (attrs.workEthic - 74) * 0.04;
  const durabilityBonus = (attrs.durability - 75) * 0.04;

  const prioritySkillBoost =
    personalPriority === 'Basketball Development' ? 0.9 : personalPriority === 'Education' ? 0.45 : 0.15;
  const priorityPhysicalBoost =
    personalPriority === 'Recovery & Wellbeing' ? 0.85 : personalPriority === 'Basketball Development' ? 0.25 : 0;
  const priorityIqBoost =
    personalPriority === 'Education' || personalPriority === 'Community Involvement' ? 0.75 : 0.25;

  // Deterministic variance centered around 0 (-0.8 .. +0.8)
  const variance = (rng() - 0.5) * 1.6;

  let athBase = 0;
  let craftBase = 0;
  let iqBase = 0;

  if (nextAge <= 22) {
    athBase = 1.6 + workEthicBonus + priorityPhysicalBoost + variance * 0.6;
    craftBase = 2.1 + Math.min(2.5, potentialGap * 0.15) + workEthicBonus + prioritySkillBoost + variance;
    iqBase = 1.9 + priorityIqBoost + variance * 0.4;
  } else if (nextAge <= 26) {
    athBase = 0.5 + priorityPhysicalBoost * 0.5 + variance * 0.4;
    craftBase = 1.3 + Math.min(1.6, potentialGap * 0.1) + workEthicBonus * 0.7 + prioritySkillBoost + variance * 0.7;
    iqBase = 1.5 + priorityIqBoost + variance * 0.4;
  } else if (nextAge <= 30) {
    athBase = (nextAge >= 29 ? -0.7 : 0.1) + durabilityBonus * 0.4 + priorityPhysicalBoost * 0.5;
    craftBase = 0.45 + prioritySkillBoost * 0.6 + variance * 0.4;
    iqBase = 1.0 + priorityIqBoost * 0.6;
  } else if (nextAge <= 34) {
    athBase = -2.4 - (nextAge - 31) * 0.45 + durabilityBonus * 0.7 + priorityPhysicalBoost;
    craftBase = (nextAge <= 32 ? 0.25 : -0.3) + prioritySkillBoost * 0.4;
    iqBase = 0.8 + priorityIqBoost * 0.5;
  } else {
    athBase = -3.6 - (nextAge - 35) * 0.6 + durabilityBonus * 0.6 + priorityPhysicalBoost;
    craftBase = -1.0 + prioritySkillBoost * 0.4;
    iqBase = 0.25 + priorityIqBoost * 0.4;
  }

  let athSum = 0;
  for (const key of PHYSICAL_KEYS) {
    const before = attrs[key];
    const delta = Math.round(athBase);
    attrs[key] = clamp(before + delta, 35, 99);
    athSum += attrs[key] - before;
  }

  let craftSum = 0;
  for (const key of CRAFT_SHOOTING_KEYS) {
    const before = attrs[key];
    const delta = Math.round(craftBase);
    attrs[key] = clamp(before + delta, 35, 99);
    craftSum += attrs[key] - before;
  }

  let iqSum = 0;
  for (const key of IQ_LEADERSHIP_KEYS) {
    const before = attrs[key];
    const delta = Math.round(iqBase);
    attrs[key] = clamp(before + delta, 35, 99);
    iqSum += attrs[key] - before;
  }

  // Evolve Role Mastery gradually with experience & IQ
  const currentMastery = computePlayerRoleMastery(player);
  const nextRoleMastery: Partial<Record<RoleMasteryKey, number>> = { ...(player.roleMastery ?? {}) };
  currentMastery.forEach((m, idx) => {
    const growth = idx < 3 ? Math.round(clamp(1.2 + iqBase * 0.4, 0, 3)) : Math.round(clamp(iqBase * 0.25, 0, 2));
    nextRoleMastery[m.role] = clamp(m.level + growth, 35, 99);
  });

  const nextOverall = calculateOverallRating(attrs, player.position);
  const updatedPlayer: Player = {
    ...player,
    age: nextAge,
    nbaExperience: player.league === 'NBA' ? player.nbaExperience + 1 : player.nbaExperience,
    attributes: attrs,
    overall: nextOverall,
    roleMastery: nextRoleMastery,
    tendencyProvenance: 'evolved_simulated',
  };

  return {
    updatedPlayer,
    athleticismDeltaAvg: Math.round((athSum / PHYSICAL_KEYS.length) * 10) / 10,
    skillCraftDeltaAvg: Math.round((craftSum / CRAFT_SHOOTING_KEYS.length) * 10) / 10,
    iqDeltaAvg: Math.round((iqSum / IQ_LEADERSHIP_KEYS.length) * 10) / 10,
    overallDelta: nextOverall - player.overall,
  };
}
