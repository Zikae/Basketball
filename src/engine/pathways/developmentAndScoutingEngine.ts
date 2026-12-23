import { AttributeKey, Player, Position } from '../../types/basketball';
import {
  DevelopmentProfileArchetype,
  DevelopmentReport,
  IndividualDevelopmentPlan,
  OpportunityOffer,
  PathwayEcosystemState,
  PlayerDevelopmentProfile,
  PlayerRoleTag,
  PlayerTendencyProfile,
  ScoutProfile,
  ScoutingRegionId,
  ScoutingReport,
  ShowcaseEventReport,
  SkillHistoryPoint,
  TrainingFocusTemplateId,
} from '../../types/pathways';
import { UniversePlayer } from '../../types/universe';
import { calculateOverallRating } from '../ratings/overall';
import { evaluateBadges } from '../../data/badges';
import { createSeededRng, hashStringToSeed } from '../simulation/matchEngine';
import { SHOWCASE_EVENTS_CATALOG } from '../../data/pathways/grassrootsAndShowcasesData';

export interface TrainingFocusTemplate {
  id: TrainingFocusTemplateId;
  label: string;
  targetGroup: 'Guard' | 'Wing' | 'Big' | 'Universal';
  description: string;
  primaryAttributes: AttributeKey[];
  secondaryAttributes: AttributeKey[];
  roleBoostTags: PlayerRoleTag[];
}

export const TRAINING_FOCUS_TEMPLATES: Record<TrainingFocusTemplateId, TrainingFocusTemplate> = {
  GUARD_CREATOR: {
    id: 'GUARD_CREATOR',
    label: 'Guard Shot Creation & PnR Reads',
    targetGroup: 'Guard',
    description: 'Develop handle, pull-up shooting, pick-and-roll passing reads, and rim finishing craft.',
    primaryAttributes: ['ballHandle', 'passVision', 'offDribbleShooting', 'drivingLayup'],
    secondaryAttributes: ['speedWithBall', 'passingIQ', 'freeThrow', 'ballSecurity'],
    roleBoostTags: ['Primary Creator', 'Lead Guard'],
  },
  GUARD_3D: {
    id: 'GUARD_3D',
    label: 'Guard 3-and-D & Point-of-Attack',
    targetGroup: 'Guard',
    description: 'Build reliable catch-and-shoot threes, lateral perimeter defense, screen navigation, and low-turnover decision making.',
    primaryAttributes: ['threePointShot', 'perimeterDefense', 'lateralQuickness', 'defensiveAwareness'],
    secondaryAttributes: ['steal', 'shotSelection', 'ballSecurity', 'defensiveConsistency'],
    roleBoostTags: ['Combo Guard', 'Defensive Specialist'],
  },
  WING_SCORER: {
    id: 'WING_SCORER',
    label: 'Wing Three-Level Scoring',
    targetGroup: 'Wing',
    description: 'Expand mid-range pull-ups, off-ball movement shooting, contact finishing, and foul drawing.',
    primaryAttributes: ['midRangeShot', 'threePointShot', 'contactFinishing', 'drivingLayup'],
    secondaryAttributes: ['drawFoul', 'contestedShooting', 'offDribbleShooting', 'closeShot'],
    roleBoostTags: ['Slashing Wing', 'Sixth-Player Scorer'],
  },
  WING_3D: {
    id: 'WING_3D',
    label: 'Wing 3-and-D & Switchability',
    targetGroup: 'Wing',
    description: 'Sharpen corner/wing catch-and-shoot spacing, multi-positional switch defense, and help rotations.',
    primaryAttributes: ['threePointShot', 'perimeterDefense', 'helpDefense', 'lateralQuickness'],
    secondaryAttributes: ['defensiveIQ', 'defensiveConsistency', 'steal', 'shotSelection'],
    roleBoostTags: ['3-and-D Wing', 'Switch Defender'],
  },
  BIG_INTERIOR: {
    id: 'BIG_INTERIOR',
    label: 'Interior Rim Protection & Glass',
    targetGroup: 'Big',
    description: 'Fortify verticality, rim deterrence, defensive rebounding, screening physicality, and paint touch.',
    primaryAttributes: ['interiorDefense', 'block', 'defensiveRebound', 'closeShot'],
    secondaryAttributes: ['boxout', 'strength', 'offensiveRebound', 'reboundingIQ'],
    roleBoostTags: ['Rim Protector', 'Roll Big', 'Rebounding Specialist'],
  },
  BIG_MODERN_STRETCH: {
    id: 'BIG_MODERN_STRETCH',
    label: 'Modern Stretch Big & Short-Roll Hub',
    targetGroup: 'Big',
    description: 'Add pick-and-pop three-point range, short-roll passing reads, and switchable mobility.',
    primaryAttributes: ['threePointShot', 'midRangeShot', 'passAccuracy', 'lateralQuickness'],
    secondaryAttributes: ['offensiveIQ', 'hands', 'freeThrow', 'helpDefense'],
    roleBoostTags: ['Stretch Big', 'Connector'],
  },
  IQ_PLAYMAKING: {
    id: 'IQ_PLAYMAKING',
    label: 'Film Room, Decision Making & Connector Play',
    targetGroup: 'Universal',
    description: 'Improve basketball IQ, shot selection, turnover avoidance, help timing, and quick swing passes.',
    primaryAttributes: ['basketballIQ', 'offensiveIQ', 'defensiveIQ', 'shotSelection'],
    secondaryAttributes: ['passAccuracy', 'ballSecurity', 'consistency', 'discipline'],
    roleBoostTags: ['Connector', 'Secondary Creator', 'Point Forward'],
  },
  ATHLETIC_CONDITIONING: {
    id: 'ATHLETIC_CONDITIONING',
    label: 'Strength, Burst & Durability Conditioning',
    targetGroup: 'Universal',
    description: 'Build functional strength, acceleration, agility, stamina, and injury durability across long seasons.',
    primaryAttributes: ['strength', 'acceleration', 'stamina', 'durability'],
    secondaryAttributes: ['speed', 'agility', 'vertical', 'workEthic'],
    roleBoostTags: ['Switch Defender', 'Slashing Wing'],
  },
};

function clamp(v: number, lo = 25, hi = 99): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function avgAttrs(player: Player, keys: AttributeKey[]): number {
  const sum = keys.reduce((acc, k) => acc + player.attributes[k], 0);
  return Math.round(sum / Math.max(1, keys.length));
}

export function derivePlayerRoles(player: Player): {
  primaryRole: PlayerRoleTag;
  secondaryRole: PlayerRoleTag;
  defensiveMatchupRole: string;
} {
  const a = player.attributes;
  const pos = player.position;
  if (pos === 'PG') {
    const primaryRole: PlayerRoleTag =
      a.passVision >= a.threePointShot + 4 ? 'Lead Guard' : a.ballHandle >= 78 ? 'Primary Creator' : 'Combo Guard';
    const secondaryRole: PlayerRoleTag =
      a.perimeterDefense >= 78 ? 'Defensive Specialist' : a.threePointShot >= 78 ? 'Movement Shooter' : 'Secondary Creator';
    return {
      primaryRole,
      secondaryRole,
      defensiveMatchupRole: a.perimeterDefense >= 76 ? 'Point-of-Attack Chaser' : 'Off-Ball Guard Helper',
    };
  }
  if (pos === 'SG') {
    const primaryRole: PlayerRoleTag =
      a.threePointShot >= 80 && a.perimeterDefense >= 76
        ? '3-and-D Wing'
        : a.ballHandle >= 76
        ? 'Combo Guard'
        : a.threePointShot >= 78
        ? 'Movement Shooter'
        : 'Sixth-Player Scorer';
    const secondaryRole: PlayerRoleTag =
      a.drivingLayup >= 78 ? 'Slashing Wing' : 'Spot-Up Shooter';
    return {
      primaryRole,
      secondaryRole,
      defensiveMatchupRole: a.lateralQuickness >= 78 ? 'Wing Perimeter Stopper' : 'Screen Navigator',
    };
  }
  if (pos === 'SF') {
    const primaryRole: PlayerRoleTag =
      a.threePointShot >= 76 && a.perimeterDefense >= 76
        ? '3-and-D Wing'
        : a.passVision >= 74
        ? 'Point Forward'
        : 'Slashing Wing';
    const secondaryRole: PlayerRoleTag =
      a.helpDefense >= 76 ? 'Switch Defender' : 'Connector';
    return {
      primaryRole,
      secondaryRole,
      defensiveMatchupRole: a.interiorDefense >= 72 && a.perimeterDefense >= 75 ? 'Switchable 2-through-4' : 'Wing Help Defender',
    };
  }
  if (pos === 'PF') {
    const primaryRole: PlayerRoleTag =
      a.threePointShot >= 75
        ? 'Stretch Big'
        : a.block >= 76
        ? 'Rim Protector'
        : a.defensiveRebound >= 78
        ? 'Rebounding Specialist'
        : 'Connector';
    const secondaryRole: PlayerRoleTag =
      a.lateralQuickness >= 72 ? 'Switch Defender' : 'Roll Big';
    return {
      primaryRole,
      secondaryRole,
      defensiveMatchupRole: a.lateralQuickness >= 73 ? 'Switchable Forward / Weakside Helper' : 'Interior Help & Glass',
    };
  }
  // Center
  const primaryRole: PlayerRoleTag =
    a.threePointShot >= 74
      ? 'Stretch Big'
      : a.block >= 76
      ? 'Rim Protector'
      : a.postControl >= 78
      ? 'Post Scorer'
      : 'Roll Big';
  const secondaryRole: PlayerRoleTag = a.defensiveRebound >= 78 ? 'Rebounding Specialist' : 'Connector';
  return {
    primaryRole,
    secondaryRole,
    defensiveMatchupRole: a.block >= 75 ? 'Drop Anchor & Rim Protector' : 'Physical Post Defender',
  };
}

export function deriveSignaturePackages(player: Player): string[] {
  const a = player.attributes;
  const pkgs: string[] = [];
  if (a.threePointShot >= 78 && a.offDribbleShooting < 76) pkgs.push('Corner & Relocation Catch-and-Shoot');
  if (a.threePointShot >= 80 && a.offDribbleShooting >= 78) pkgs.push('Pull-Up Three-Point Gravity');
  if (a.ballHandle >= 78 && a.passVision >= 78) pkgs.push('Pick-and-Roll Manipulation & Skip Reads');
  if (a.drivingLayup >= 80 && a.contactFinishing >= 76) pkgs.push('Deceleration & Contact Rim Craft');
  if (a.perimeterDefense >= 79 && a.lateralQuickness >= 78) pkgs.push('Point-of-Attack Screen Navigation');
  if (a.block >= 78 && a.interiorDefense >= 78) pkgs.push('Verticality Rim Deterrence');
  if (a.defensiveRebound >= 80 && a.boxout >= 77) pkgs.push('Defensive Glass & Outlet Trigger');
  if (a.basketballIQ >= 80 && a.passAccuracy >= 77) pkgs.push('0.5-Second Swing Connector');
  if (pkgs.length === 0) pkgs.push('Developing Fundamental Two-Way Base');
  return pkgs.slice(0, 4);
}

export function deriveTendenciesFromPlayer(player: Player, sampleGames = 10): PlayerTendencyProfile {
  const a = player.attributes;
  const isGuard = player.position === 'PG' || player.position === 'SG';
  const isBig = player.position === 'PF' || player.position === 'C';

  return {
    rimAttackFreq: clamp((a.drivingLayup + a.contactFinishing) * 0.45 + (isBig ? 14 : 4), 15, 92),
    midRangeFreq: clamp(a.midRangeShot * 0.65 - 8, 12, 82),
    threePointRate: clamp(a.threePointShot * 0.85 - (isBig ? 18 : 4), 8, 92),
    catchAndShootFreq: clamp(a.threePointShot * 0.72 + (isGuard ? 2 : 10), 15, 90),
    pullUpFreq: clamp(a.offDribbleShooting * 0.78 - (isBig ? 22 : 6), 8, 86),
    transitionFreq: clamp((a.speed + a.acceleration) * 0.46, 18, 90),
    isolationFreq: clamp((a.ballHandle + a.offDribbleShooting) * 0.36 - (isBig ? 16 : 2), 6, 82),
    pnrBallHandlerFreq: clamp((a.ballHandle + a.passVision) * 0.48 - (isBig ? 34 : 0), 5, 92),
    pnrScreenerFreq: clamp((a.strength + a.closeShot) * 0.44 + (isBig ? 24 : -22), 6, 92),
    postUpFreq: clamp(a.postControl * 0.78 + (isBig ? 12 : -24), 5, 86),
    cutFreq: clamp((a.offensiveIQ + a.agility) * 0.42, 18, 86),
    offReboundPursuit: clamp(a.offensiveRebound * 0.82 + (isBig ? 10 : -14), 10, 90),
    passingRisk: clamp(a.passVision * 0.55 - a.ballSecurity * 0.12 + 18, 15, 85),
    defensiveGamble: clamp(a.steal * 0.68 - a.discipline * 0.18 + 16, 14, 84),
    switchWillingness: clamp((a.lateralQuickness + a.defensiveIQ) * 0.45, 20, 90),
    helpDefenseAggression: clamp((a.helpDefense + a.block * 0.4) * 0.62, 20, 90),
    contestVsCharge: clamp(a.vertical * 0.45 + a.defensiveIQ * 0.32, 22, 88),
    sampleGames,
    confidencePct: clamp(32 + sampleGames * 2.4, 30, 95),
  };
}

function defaultTemplateForPosition(pos: Position): { primary: TrainingFocusTemplateId; secondary: TrainingFocusTemplateId } {
  if (pos === 'PG') return { primary: 'GUARD_CREATOR', secondary: 'GUARD_3D' };
  if (pos === 'SG') return { primary: 'WING_3D', secondary: 'GUARD_CREATOR' };
  if (pos === 'SF') return { primary: 'WING_3D', secondary: 'WING_SCORER' };
  if (pos === 'PF') return { primary: 'BIG_MODERN_STRETCH', secondary: 'BIG_INTERIOR' };
  return { primary: 'BIG_INTERIOR', secondary: 'BIG_MODERN_STRETCH' };
}

export function createSkillSnapshot(
  player: Player,
  date: string,
  seasonLabel: string,
  note: string,
): SkillHistoryPoint {
  return {
    date,
    seasonLabel,
    overall: player.overall,
    shooting: avgAttrs(player, ['threePointShot', 'midRangeShot', 'freeThrow', 'shotSelection']),
    playmaking: avgAttrs(player, ['ballHandle', 'passAccuracy', 'passVision', 'ballSecurity']),
    defense: avgAttrs(player, ['perimeterDefense', 'interiorDefense', 'helpDefense', 'lateralQuickness']),
    athleticism: avgAttrs(player, ['speed', 'acceleration', 'strength', 'vertical', 'agility']),
    iq: avgAttrs(player, ['basketballIQ', 'offensiveIQ', 'defensiveIQ', 'consistency']),
    note,
  };
}

export function createInitialDevelopmentProfile(
  player: UniversePlayer,
  archetype: DevelopmentProfileArchetype,
  unlimitedSandboxUpgrades: boolean,
  currentDate: string,
  seasonLabel: string,
): PlayerDevelopmentProfile {
  const rng = createSeededRng(hashStringToSeed(`dev_init_${player.id}_${archetype}`));
  const ceilingBonus =
    archetype === 'HIGH_FLOOR_HIGH_CEILING'
      ? 14 + Math.round(rng() * 6)
      : archetype === 'LOW_FLOOR_HIGH_CEILING' || archetype === 'LATE_DEVELOPER' || archetype === 'RAW_ATHLETE'
      ? 13 + Math.round(rng() * 8)
      : archetype === 'HIGH_FLOOR_LIMITED_CEILING' || archetype === 'READY_NOW_ROLE'
      ? 4 + Math.round(rng() * 5)
      : 8 + Math.round(rng() * 6);

  const hiddenCeilingEstimate = clamp(player.overall + ceilingBonus, Math.max(70, player.overall), 96);
  const roles = derivePlayerRoles(player);
  const templates = defaultTemplateForPosition(player.position);
  const a = player.attributes;

  const strengths: string[] = [];
  const developmentNeeds: string[] = [];
  if (a.threePointShot >= 75) strengths.push('Reliable perimeter spacing');
  else developmentNeeds.push('Catch-and-shoot three-point consistency');
  if (a.perimeterDefense >= 75 || a.interiorDefense >= 75) strengths.push('Playable defensive baseline');
  else developmentNeeds.push('Defensive footwork and off-ball rotations');
  if (a.basketballIQ >= 76) strengths.push('Composed game processing');
  else developmentNeeds.push('Decision making against pressure');
  if (a.ballHandle >= 75) strengths.push('Functional ball-handling craft');
  else if (player.position === 'PG' || player.position === 'SG') developmentNeeds.push('Tighter handle under ball pressure');

  const plan: IndividualDevelopmentPlan = {
    primaryFocus: templates.primary,
    secondaryFocus: templates.secondary,
    strengths: strengths.slice(0, 3),
    developmentNeeds: developmentNeeds.slice(0, 3),
    shortTermObjective: `Sharpen ${TRAINING_FOCUS_TEMPLATES[templates.primary].label} over the next 20 games.`,
    longTermObjective: `Establish scalable ${roles.primaryRole} value at the next competition tier.`,
    progressPct: 18,
    staffAssessment: `Staff views ${player.firstName} as a ${roles.primaryRole} with clear runway if training focus translates to live game reps.`,
    nextReviewDate: currentDate,
  };

  return {
    playerId: player.id,
    archetype,
    hiddenCeilingEstimate,
    developmentVolatility: archetype === 'LOW_FLOOR_HIGH_CEILING' || archetype === 'RAW_ATHLETE' ? 0.72 : 0.38,
    lateBloomerFactor: archetype === 'LATE_DEVELOPER' ? 0.85 : 0.25,
    primaryRole: roles.primaryRole,
    secondaryRole: roles.secondaryRole,
    listedPosition: player.position,
    defensiveMatchupRole: roles.defensiveMatchupRole,
    signaturePackages: deriveSignaturePackages(player),
    tendencies: deriveTendenciesFromPlayer(player, 8),
    plan,
    skillHistory: [createSkillSnapshot(player, currentDate, seasonLabel, 'Baseline Pathway Evaluation')],
    reports: [
      {
        id: `devrep_init_${player.id}`,
        date: currentDate,
        seasonLabel,
        improvedAreas: strengths.slice(0, 2),
        plateauOrRegressed: [],
        roleEffectiveness: 'On Track',
        practiceGrade: 'B',
        outlook: `Initial Individual Development Plan established around ${TRAINING_FOCUS_TEMPLATES[templates.primary].label}.`,
      },
    ],
    roleFitScore: clamp(66 + Math.round((a.basketballIQ - 68) * 0.5), 50, 92),
    unlimitedSandboxUpgrades,
  };
}

/**
 * Applies a realistic, skill-specific development tick with diminishing returns at high ratings,
 * coaching/environment impact, late-bloomer curves, and age-based regression risk.
 * Never artificially boosts every attribute uniformly.
 */
export function applyDevelopmentTick(
  player: UniversePlayer,
  profile: PlayerDevelopmentProfile,
  envQuality: number, // 50..98 (coaching + facilities + competition)
  seasonLabel: string,
  date: string,
  seed: number,
  gamesPlayedContext = 18,
): {
  updatedPlayer: UniversePlayer;
  updatedProfile: PlayerDevelopmentProfile;
  report: DevelopmentReport;
} {
  const rng = createSeededRng(seed);
  const nextAttrs = { ...player.attributes };
  const primaryTemplate = TRAINING_FOCUS_TEMPLATES[profile.plan.primaryFocus];
  const secondaryTemplate = TRAINING_FOCUS_TEMPLATES[profile.plan.secondaryFocus];

  const headroom = Math.max(0, profile.hiddenCeilingEstimate - player.overall);
  const envMult = 0.65 + (envQuality / 100) * 0.75;
  const workMult = 0.72 + (player.attributes.workEthic / 100) * 0.52;
  const lateBoost =
    profile.archetype === 'LATE_DEVELOPER' && player.age >= 18 && player.age <= 24 ? 1.38 : 1.0;
  const ageDecline = player.age >= 32 ? -1.4 : player.age >= 29 ? -0.35 : 0;

  const improvedAreas: string[] = [];
  const plateauOrRegressed: string[] = [];

  const applySkillDelta = (attr: AttributeKey, weight: number) => {
    const cur = nextAttrs[attr];
    // Diminishing returns above 83
    const dimFactor = cur >= 90 ? 0.28 : cur >= 84 ? 0.52 : cur >= 76 ? 0.82 : 1.05;
    const headroomFactor = headroom <= 1 ? 0.22 : Math.min(1.2, 0.35 + headroom / 14);
    const rawGain =
      weight * envMult * workMult * lateBoost * dimFactor * headroomFactor * (0.7 + rng() * 0.75) +
      ageDecline;
    const delta = Math.max(-2, Math.min(4, Math.round(rawGain)));
    if (delta !== 0) {
      nextAttrs[attr] = clamp(cur + delta, 30, 99);
      if (delta >= 2 && improvedAreas.length < 4) {
        improvedAreas.push(`${attr.replace(/([A-Z])/g, ' $1').trim()} (+${delta})`);
      } else if (delta < 0 && plateauOrRegressed.length < 3) {
        plateauOrRegressed.push(`${attr.replace(/([A-Z])/g, ' $1').trim()} (${delta})`);
      }
    }
  };

  for (const attr of primaryTemplate.primaryAttributes) applySkillDelta(attr, 2.35);
  for (const attr of primaryTemplate.secondaryAttributes.slice(0, 2)) applySkillDelta(attr, 1.35);
  for (const attr of secondaryTemplate.primaryAttributes.slice(0, 2)) applySkillDelta(attr, 1.25);

  // Subtle natural IQ & consistency gain from live games
  if (gamesPlayedContext >= 10) {
    applySkillDelta('basketballIQ', 1.15);
    applySkillDelta('consistency', 1.0);
  }

  // Realistic athletic aging after 30
  if (player.age >= 31) {
    for (const phys of ['speed', 'acceleration', 'vertical'] as AttributeKey[]) {
      const drop = rng() < 0.55 ? -1 : 0;
      if (drop < 0) {
        nextAttrs[phys] = clamp(nextAttrs[phys] + drop, 35, 99);
        if (plateauOrRegressed.length < 3) plateauOrRegressed.push(`${phys} (${drop})`);
      }
    }
  }

  const nextOverall = calculateOverallRating(nextAttrs, player.position);
  const nextBadges = evaluateBadges(nextAttrs, player.position);

  const updatedPlayer: UniversePlayer = {
    ...player,
    attributes: nextAttrs,
    overall: nextOverall,
    badges: nextBadges,
  };

  const roles = derivePlayerRoles(updatedPlayer);
  const nextSample = Math.min(82, profile.tendencies.sampleGames + gamesPlayedContext);
  const nextTendencies = deriveTendenciesFromPlayer(updatedPlayer, nextSample);
  const ovrDelta = nextOverall - player.overall;

  const roleEffectiveness: DevelopmentReport['roleEffectiveness'] =
    ovrDelta >= 2
      ? 'Exceeding'
      : ovrDelta >= 1 || improvedAreas.length >= 2
      ? 'On Track'
      : plateauOrRegressed.length > 0
      ? 'Stagnating'
      : 'Needs Adjustment';

  const practiceGrade: DevelopmentReport['practiceGrade'] =
    roleEffectiveness === 'Exceeding' ? 'A' : roleEffectiveness === 'On Track' ? 'B' : 'C';

  const report: DevelopmentReport = {
    id: `devrep_${player.id}_${date}_${Math.round(rng() * 9999)}`,
    date,
    seasonLabel,
    improvedAreas: improvedAreas.length > 0 ? improvedAreas : ['Maintained baseline execution & conditioning'],
    plateauOrRegressed,
    roleEffectiveness,
    practiceGrade,
    outlook:
      ovrDelta >= 2
        ? `Measurable jump in ${primaryTemplate.label}; scouts are tightening projection bands upward.`
        : ovrDelta >= 1
        ? `Steady technical progress under ${primaryTemplate.label}; translation to higher pace looks sustainable.`
        : `Growth slowed near current tier plateau; consider adjusting training focus or seeking higher competition reps.`,
  };

  const nextProgress = clamp(profile.plan.progressPct + (ovrDelta >= 1 ? 22 : 10), 0, 100);
  const updatedProfile: PlayerDevelopmentProfile = {
    ...profile,
    primaryRole: roles.primaryRole,
    secondaryRole: roles.secondaryRole,
    defensiveMatchupRole: roles.defensiveMatchupRole,
    signaturePackages: deriveSignaturePackages(updatedPlayer),
    tendencies: nextTendencies,
    roleFitScore: clamp(profile.roleFitScore + (ovrDelta >= 1 ? 4 : -1), 45, 98),
    plan: {
      ...profile.plan,
      progressPct: nextProgress >= 100 ? 35 : nextProgress,
      staffAssessment: report.outlook,
      nextReviewDate: date,
    },
    skillHistory: [
      ...profile.skillHistory,
      createSkillSnapshot(updatedPlayer, date, seasonLabel, `${primaryTemplate.label} review`),
    ].slice(-12),
    reports: [report, ...profile.reports].slice(0, 10),
  };

  return { updatedPlayer, updatedProfile, report };
}

export function createDefaultScouts(): ScoutProfile[] {
  return [
    {
      id: 'scout_us_ne',
      name: 'Marcus Delgado',
      organization: 'Northeast Scholastic & Prep Bureau',
      regionSpecialty: 'US_NORTHEAST',
      secondaryRegion: 'CANADA',
      experienceYears: 14,
      evaluationSkill: 87,
      statAnalysisSkill: 81,
      eyeTestSkill: 90,
      potentialProjectionSkill: 84,
      networkReach: 88,
      reliability: 89,
      biasStyle: 'Defensive Instincts',
    },
    {
      id: 'scout_us_south',
      name: 'Denise Holloway',
      organization: 'Southern Circuit & JUCO Eval Group',
      regionSpecialty: 'US_SOUTH',
      secondaryRegion: 'US_MIDWEST',
      experienceYears: 11,
      evaluationSkill: 85,
      statAnalysisSkill: 79,
      eyeTestSkill: 88,
      potentialProjectionSkill: 86,
      networkReach: 91,
      reliability: 86,
      biasStyle: 'Physical Tools',
    },
    {
      id: 'scout_us_midwest',
      name: 'Trevor Lindholm',
      organization: 'Heartland Analytics & Lower-Div Scouting',
      regionSpecialty: 'US_MIDWEST',
      secondaryRegion: 'US_WEST',
      experienceYears: 9,
      evaluationSkill: 84,
      statAnalysisSkill: 93,
      eyeTestSkill: 78,
      potentialProjectionSkill: 82,
      networkReach: 82,
      reliability: 90,
      biasStyle: 'Shooting Upside',
    },
    {
      id: 'scout_us_west',
      name: 'Elena Morales',
      organization: 'Pacific Pro & Women’s Pathway Watch',
      regionSpecialty: 'US_WEST',
      secondaryRegion: 'LATIN_AMERICA',
      experienceYears: 12,
      evaluationSkill: 88,
      statAnalysisSkill: 86,
      eyeTestSkill: 87,
      potentialProjectionSkill: 85,
      networkReach: 87,
      reliability: 91,
      biasStyle: 'High-IQ Connectors',
    },
    {
      id: 'scout_eu_west',
      name: 'Sébastien Laurent',
      organization: 'Western Europe Academy & EuroLeague Desk',
      regionSpecialty: 'EUROPE_WEST',
      secondaryRegion: 'AFRICA',
      experienceYears: 16,
      evaluationSkill: 91,
      statAnalysisSkill: 85,
      eyeTestSkill: 92,
      potentialProjectionSkill: 89,
      networkReach: 92,
      reliability: 92,
      biasStyle: 'High-IQ Connectors',
    },
    {
      id: 'scout_eu_east',
      name: 'Milan Kovačević',
      organization: 'Adriatic & Eastern Pro Scouting Network',
      regionSpecialty: 'EUROPE_EAST',
      secondaryRegion: 'EUROPE_WEST',
      experienceYears: 15,
      evaluationSkill: 89,
      statAnalysisSkill: 82,
      eyeTestSkill: 91,
      potentialProjectionSkill: 88,
      networkReach: 89,
      reliability: 88,
      biasStyle: 'Balanced',
    },
    {
      id: 'scout_africa',
      name: 'Chidi Okafor',
      organization: 'Pan-African & Global Combine Evaluators',
      regionSpecialty: 'AFRICA',
      secondaryRegion: 'EUROPE_WEST',
      experienceYears: 8,
      evaluationSkill: 81,
      statAnalysisSkill: 76,
      eyeTestSkill: 86,
      potentialProjectionSkill: 89,
      networkReach: 85,
      reliability: 82,
      biasStyle: 'Physical Tools',
    },
    {
      id: 'scout_asia_oceania',
      name: 'Kenji Takahashi',
      organization: 'Asia-Pacific & NBL Next Stars Desk',
      regionSpecialty: 'ASIA',
      secondaryRegion: 'OCEANIA',
      experienceYears: 10,
      evaluationSkill: 83,
      statAnalysisSkill: 87,
      eyeTestSkill: 82,
      potentialProjectionSkill: 83,
      networkReach: 84,
      reliability: 87,
      biasStyle: 'Shooting Upside',
    },
  ];
}

/**
 * Produces an authentic scouting report with uncertainty bands that narrow with
 * scout skill and sample games observed, while preserving scout-specific biases
 * so two scouts can legitimately disagree on the same player.
 */
export function generateScoutReport(
  scout: ScoutProfile,
  player: UniversePlayer,
  devProfile: PlayerDevelopmentProfile | undefined,
  competitionContext: string,
  sampleGamesObserved: number,
  date: string,
  seed: number,
  playerRegion?: ScoutingRegionId,
): ScoutingReport {
  const rng = createSeededRng(seed);
  const a = player.attributes;
  const trueOvr = player.overall;
  const hiddenCeil = devProfile?.hiddenCeilingEstimate ?? Math.min(94, player.overall + 8);

  // Bias-driven evaluation offset (-4 to +5) so scouts visibly disagree
  let biasShift = 0;
  if (scout.biasStyle === 'Defensive Instincts') {
    biasShift = Math.round(((a.perimeterDefense + a.interiorDefense + a.helpDefense) / 3 - trueOvr) * 0.35);
  } else if (scout.biasStyle === 'Shooting Upside') {
    biasShift = Math.round(((a.threePointShot + a.freeThrow) / 2 - trueOvr) * 0.38);
  } else if (scout.biasStyle === 'Physical Tools') {
    biasShift = Math.round(((a.speed + a.vertical + a.strength) / 3 - trueOvr) * 0.38);
  } else if (scout.biasStyle === 'High-IQ Connectors') {
    biasShift = Math.round(((a.basketballIQ + a.passAccuracy + a.shotSelection) / 3 - trueOvr) * 0.36);
  }
  biasShift = Math.max(-5, Math.min(5, biasShift));

  const regionalBonus =
    playerRegion && (scout.regionSpecialty === playerRegion || scout.secondaryRegion === playerRegion) ? 8 : 0;

  const confidencePct = clamp(
    30 + sampleGamesObserved * 2.1 + (scout.evaluationSkill - 70) * 0.8 + regionalBonus,
    28,
    95,
  );

  // Uncertainty half-width shrinks as confidence increases (from ±7 down to ±2)
  const halfWidthAbility = Math.max(2, Math.round((100 - confidencePct) / 11));
  const halfWidthPotential = Math.max(3, Math.round((100 - confidencePct) / 8) + 1);

  const noiseAbility = Math.round((rng() - 0.5) * 3);
  const noisePotential = Math.round((rng() - 0.5) * 4);

  const centerAbility = clamp(trueOvr + biasShift + noiseAbility, 48, 95);
  const centerPotential = clamp(hiddenCeil + biasShift + noisePotential, centerAbility + 1, 97);

  const abilityRange: [number, number] = [
    clamp(centerAbility - halfWidthAbility, 45, 94),
    clamp(centerAbility + halfWidthAbility, 50, 99),
  ];
  const potentialRange: [number, number] = [
    clamp(Math.max(abilityRange[0] + 1, centerPotential - halfWidthPotential), 50, 96),
    clamp(centerPotential + halfWidthPotential, 55, 99),
  ];

  const roles = devProfile
    ? { primaryRole: devProfile.primaryRole, defensiveMatchupRole: devProfile.defensiveMatchupRole }
    : derivePlayerRoles(player);

  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (a.threePointShot >= 77) strengths.push(`Floor-spacing threat (${a.threePointShot >= 84 ? 'high-volume' : 'credible'} catch-and-shoot)`);
  else if (a.threePointShot <= 66) weaknesses.push('Outside shot still needs rep volume to bend defenses');

  if (a.perimeterDefense >= 77 || a.interiorDefense >= 77) strengths.push(`Competes defensively (${roles.defensiveMatchupRole})`);
  else weaknesses.push('Can be targeted on switches or late closeouts');

  if (a.basketballIQ >= 78) strengths.push('Processes rotations quickly without forcing bad possessions');
  else if (a.basketballIQ <= 68) weaknesses.push('Decision making lags behind physical tools under pressure');

  if (a.ballHandle >= 78 && a.passVision >= 76) strengths.push('Creates advantage off live dribbles');
  if (a.defensiveRebound >= 78) strengths.push('Finishes possessions cleanly on the glass');

  if (strengths.length === 0) strengths.push('Steady effort and projectable developmental frame');
  if (weaknesses.length === 0) weaknesses.push('Needs larger sample against upper-tier physicality');

  const isHiddenGemFlag =
    (competitionContext.includes('JUCO') ||
      competitionContext.includes('D2') ||
      competitionContext.includes('D3') ||
      competitionContext.includes('NAIA') ||
      competitionContext.includes('Regional') ||
      competitionContext.includes('G League') ||
      competitionContext.includes('Academy')) &&
    centerPotential >= 79;

  return {
    id: `sr_${scout.id}_${player.id}_${date}_${Math.round(rng() * 9999)}`,
    playerId: player.id,
    playerName: `${player.firstName} ${player.lastName}`,
    scoutId: scout.id,
    scoutName: scout.name,
    scoutBias: scout.biasStyle,
    organizationName: scout.organization,
    date,
    competitionContext,
    sampleGamesObserved,
    confidencePct,
    abilityRange,
    potentialRange,
    projectedRole: roles.primaryRole,
    positionalFit: `${player.position} · ${roles.defensiveMatchupRole}`,
    strengths: strengths.slice(0, 3),
    weaknesses: weaknesses.slice(0, 2),
    notes: `${scout.name} (${scout.biasStyle} lens) evaluated ${sampleGamesObserved} game(s) in ${competitionContext}. Projects as ${roles.primaryRole}; band reflects current sample confidence (${confidencePct}%).`,
    isHiddenGemFlag,
  };
}

/**
 * Scans low-visibility levels (JUCO, D2, D3, NAIA, regional travel clubs, academies, G League)
 * to surface overlooked sleepers whose real production/tools outpace public exposure.
 */
export function discoverHiddenProspects(
  state: PathwayEcosystemState,
  seed = 7711,
): {
  nextState: PathwayEcosystemState;
  discoveredIds: string[];
} {
  const discoveredIds: string[] = [];
  const nextLifecycles = { ...state.aiLifecycles };
  const newReports: ScoutingReport[] = [];

  for (const lc of Object.values(state.aiLifecycles)) {
    if (lc.retired || lc.discoveredByUser) continue;
    if (lc.visibilityScore < 45 && lc.overall >= 71) {
      nextLifecycles[lc.playerId] = {
        ...lc,
        discoveredByUser: true,
        visibilityScore: Math.min(68, lc.visibilityScore + 18),
        careerMoves: [...lc.careerMoves, `${state.currentDate}: Flagged as hidden sleeper by Scouting Network`],
      };
      discoveredIds.push(lc.playerId);

      const player = state.players[lc.playerId];
      if (player) {
        const scout =
          state.scouts.find((s) => s.regionSpecialty === lc.region) ?? state.scouts[0];
        const report = generateScoutReport(
          scout,
          player,
          state.development[lc.playerId],
          `${lc.currentOrgName} (${lc.currentLevel})`,
          6,
          state.currentDate,
          seed + hashStringToSeed(lc.playerId),
          lc.region,
        );
        newReports.push({ ...report, isHiddenGemFlag: true });
      }
    }
  }

  return {
    discoveredIds,
    nextState: {
      ...state,
      aiLifecycles: nextLifecycles,
      scoutingReports: [...newReports, ...state.scoutingReports].slice(0, 60),
    },
  };
}

/**
 * Runs a Showcase, Camp, or Draft Combine event with strict separation between
 * athletic testing metrics and live 5-on-5 scrimmage basketball decision making.
 */
export function runShowcaseOrCombineEvent(
  state: PathwayEcosystemState,
  eventId: string,
  seed: number,
): {
  nextState: PathwayEcosystemState;
  report: ShowcaseEventReport | null;
  error?: string;
} {
  const event = SHOWCASE_EVENTS_CATALOG.find((e) => e.id === eventId);
  if (!event) {
    return { nextState: state, report: null, error: 'Showcase event not found.' };
  }

  const user = state.players[state.userPlayerId];
  const elig = state.eligibility[state.userPlayerId];
  const activeAffs = (state.affiliations[state.userPlayerId] ?? []).filter((a) => a.status === 'Active');
  const activeLevels = activeAffs.map((a) => a.level);

  if (event.gender !== elig.gender) {
    return {
      nextState: state,
      report: null,
      error: `${event.name} is restricted to ${event.gender === 'W' ? "Women's" : "Men's"} pathway athletes.`,
    };
  }

  const levelAllowed =
    activeLevels.some((l) => event.allowedLevels.includes(l)) ||
    event.category === 'G League Open Tryout' ||
    event.category === 'Position Camp';

  if (!levelAllowed) {
    return {
      nextState: state,
      report: null,
      error: `Current competition level (${activeLevels.join(', ') || 'None'}) is outside eligible tiers for ${event.name}.`,
    };
  }

  const rng = createSeededRng(seed);
  const a = user.attributes;

  // 1. Athletic Testing (derived strictly from physical tools + shooting drill)
  const laneAgilitySec = Number((12.35 - (a.agility + a.lateralQuickness) * 0.011 + (rng() - 0.5) * 0.25).toFixed(2));
  const maxVerticalIn = Number(
    ((elig.gender === 'W' ? 20.5 : 26.0) + (a.vertical - 55) * 0.34 + (rng() - 0.5) * 1.4).toFixed(1),
  );
  const threeQuarterSprintSec = Number((3.62 - (a.speed + a.acceleration) * 0.0031 + (rng() - 0.5) * 0.08).toFixed(2));
  const shootingDrillPct = clamp(a.threePointShot * 0.78 + a.freeThrow * 0.14 + (rng() - 0.5) * 10, 42, 91);

  // 2. Live 5-on-5 Scrimmage (separate from athletic testing — IQ & defense matter!)
  const decisionScore = a.basketballIQ * 0.45 + a.shotSelection * 0.3 + a.passVision * 0.25 + (rng() - 0.5) * 10;
  const defMoveScore = a.perimeterDefense * 0.4 + a.helpDefense * 0.35 + a.defensiveIQ * 0.25 + (rng() - 0.5) * 10;
  const toGrade = (score: number): 'A' | 'B' | 'C' | 'D' =>
    score >= 81 ? 'A' : score >= 72 ? 'B' : score >= 63 ? 'C' : 'D';

  const decisionMakingGrade = toGrade(decisionScore);
  const defensiveMovementGrade = toGrade(defMoveScore);

  const points = Math.max(4, Math.round((user.overall - 55) * 0.55 + (a.threePointShot - 68) * 0.14 + rng() * 9));
  const rebounds = Math.max(1, Math.round((a.defensiveRebound - 50) * 0.16 + rng() * 4));
  const assists = Math.max(0, Math.round((a.passVision - 55) * 0.16 + rng() * 3.5));
  const steals = Math.max(0, Math.round((a.steal - 60) * 0.07 + rng() * 1.8));
  const blocks = Math.max(0, Math.round((a.block - 58) * 0.06 + rng() * 1.4));
  const fgPct = Number(Math.max(0.32, Math.min(0.68, 0.38 + (a.shotSelection + a.drivingLayup - 130) * 0.0028 + (rng() - 0.5) * 0.09)).toFixed(3));

  const bestSkills: string[] = [];
  const weaknessesExposed: string[] = [];
  if (shootingDrillPct >= 70) bestSkills.push(`Stationary & movement shooting (${shootingDrillPct}% drill)`);
  if (maxVerticalIn >= (elig.gender === 'W' ? 27 : 36)) bestSkills.push(`Athletic vertical pop (${maxVerticalIn}")`);
  if (decisionMakingGrade === 'A') bestSkills.push('Calm 5-on-5 live-game processing');
  if (defensiveMovementGrade === 'A') bestSkills.push('Communicative, disciplined defensive slides');
  if (bestSkills.length === 0) bestSkills.push('Competitive motor in live scrimmage reps');

  if (decisionMakingGrade === 'C' || decisionMakingGrade === 'D') {
    weaknessesExposed.push('Forced reads against live help rotations despite testing tools');
  }
  if (defensiveMovementGrade === 'C' || defensiveMovementGrade === 'D') {
    weaknessesExposed.push('Late off-ball closeouts and screen navigation lapses');
  }
  if (shootingDrillPct < 60) weaknessesExposed.push('Inconsistent perimeter release under fatigue');
  if (weaknessesExposed.length === 0) weaknessesExposed.push('Minor physical strength adjustments against older peers');

  const peerPercentile = clamp(
    Math.round(35 + (user.overall - 65) * 2.1 + (decisionMakingGrade === 'A' ? 12 : decisionMakingGrade === 'B' ? 5 : -6)),
    18,
    98,
  );
  const scoutInterestDelta = Math.max(2, Math.round((peerPercentile - 38) * 0.25));

  const report: ShowcaseEventReport = {
    id: `showrep_${event.id}_${state.currentDate}_${Math.round(rng() * 9999)}`,
    eventId: event.id,
    eventName: event.name,
    playerId: user.id,
    playerName: `${user.firstName} ${user.lastName}`,
    date: state.currentDate,
    athleticTesting: {
      laneAgilitySec,
      maxVerticalIn,
      threeQuarterSprintSec,
      shootingDrillPct,
    },
    scrimmageStats: {
      points,
      rebounds,
      assists,
      steals,
      blocks,
      fgPct,
      decisionMakingGrade,
      defensiveMovementGrade,
      coachabilityNote:
        a.discipline >= 75
          ? 'Took coaching adjustments immediately between scrimmage blocks.'
          : 'Showed flashes of energy; staff asked for tighter defensive focus.',
    },
    bestSkills,
    weaknessesExposed,
    peerPercentile,
    scoutInterestDelta,
    summary: `Finished in the ${peerPercentile}th peer percentile at ${event.name}. Athletic testing (${maxVerticalIn}" vert, ${laneAgilitySec}s lane agility) was logged separately from live 5-on-5 scrimmage impact (${points} PTS, ${rebounds} REB, ${assists} AST, ${decisionMakingGrade} decision making).`,
  };

  // Generate 2 fresh scouting reports from attending scouts (showing disagreement!)
  const attendingScouts = [state.scouts[0], state.scouts[2]];
  const newScoutReports = attendingScouts.map((sc, idx) =>
    generateScoutReport(
      sc,
      user,
      state.development[user.id],
      event.name,
      4,
      state.currentDate,
      seed + 101 + idx * 37,
    ),
  );

  // Add a legitimate showcase-earned opportunity offer if peerPercentile >= 58
  const newOffers: OpportunityOffer[] = [];
  if (peerPercentile >= 58) {
    const isProTier =
      event.category === 'G League Open Tryout' ||
      event.category === 'Draft Combine' ||
      event.category === 'Pro Team Workout';
    const expiresDate = addDaysISO(state.currentDate, 45);
    if (isProTier && elig.gender === 'M') {
      newOffers.push({
        id: `offer_show_${event.id}_${Date.now().toString(36)}`,
        playerId: user.id,
        category: 'G_LEAGUE_OFFER',
        organizationId: 'gl_sioux_falls',
        organizationName: 'Sioux Falls Skyforce',
        level: 'G_LEAGUE',
        competitionId: 'comp_gleague_2025',
        competitionName: 'NBA G League',
        rulesetId: 'G_LEAGUE_PRO',
        contractStatus: 'GLeague',
        issuedDate: state.currentDate,
        expiresDate,
        status: 'New',
        expectedRole: derivePlayerRoles(user).primaryRole,
        projectedMinutes: 24,
        compensationLabel: '$45K G League Contract + NBA Scout Exposure',
        lengthLabel: '1 Season',
        coachingQuality: 87,
        developmentQuality: 89,
        competitionQuality: 83,
        rosterCompetitionRisk: 'Moderate',
        promotionProbabilityPct: clamp(28 + (peerPercentile - 55), 20, 74),
        locationLabel: 'Sioux Falls, SD (Miami Heat Affiliate)',
        advantages: ['Direct NBA affiliate scouting pipeline', 'High-rep developmental minutes'],
        risks: ['Non-guaranteed NBA call-up', 'Physical veteran competition'],
        eligibilityConsequence: 'Transitions player to professional G League status.',
      });
    } else if (!isProTier) {
      const targetProg =
        elig.gender === 'W'
          ? state.collegePrograms['d2_ashland_w']
          : peerPercentile >= 78
          ? state.collegePrograms['juco_nw_florida']
          : state.collegePrograms['d2_nw_missouri'];
      if (targetProg) {
        newOffers.push({
          id: `offer_show_${event.id}_${targetProg.id}`,
          playerId: user.id,
          category: targetProg.level === 'JUCO' ? 'JUCO_OFFER' : 'COLLEGE_OFFER',
          organizationId: targetProg.id,
          organizationName: targetProg.name,
          level: targetProg.level,
          competitionId: `comp_${targetProg.level.toLowerCase()}`,
          competitionName: targetProg.conference,
          rulesetId: targetProg.level === 'JUCO' ? 'JUCO_NJCAA' : 'NCAA_D2',
          contractStatus: targetProg.athleticScholarshipsAllowed ? 'Scholarship' : 'WalkOn',
          issuedDate: state.currentDate,
          expiresDate,
          status: 'New',
          expectedRole: derivePlayerRoles(user).primaryRole,
          projectedMinutes: 26,
          compensationLabel: targetProg.athleticScholarshipsAllowed
            ? 'Athletic Scholarship Aid'
            : 'Non-Athletic Aid / Walk-On',
          lengthLabel: targetProg.level === 'JUCO' ? '2-Year JUCO' : '4-Year College',
          coachingQuality: targetProg.coachingRating,
          developmentQuality: targetProg.facilitiesRating,
          competitionQuality: targetProg.teamOverall,
          rosterCompetitionRisk: 'Moderate',
          promotionProbabilityPct: clamp(32 + Math.round((peerPercentile - 50) * 0.7), 22, 82),
          locationLabel: `${targetProg.city}, ${targetProg.stateOrCountry}`,
          advantages: ['Earned directly from live showcase scrimmage evaluation', targetProg.postseasonFormat],
          risks: ['Must sustain shooting & defensive habits in conference play'],
          eligibilityConsequence: `Starts ${targetProg.level} eligibility clock.`,
        });
      }
    }
  }

  return {
    report,
    nextState: {
      ...state,
      showcaseReports: [report, ...state.showcaseReports].slice(0, 20),
      scoutingReports: [...newScoutReports, ...state.scoutingReports].slice(0, 60),
      offers: [...newOffers, ...state.offers],
      timeline: [
        {
          id: `tl_show_${event.id}_${Date.now().toString(36)}`,
          date: state.currentDate,
          seasonLabel: state.seasonLabel,
          playerId: user.id,
          type: 'SHOWCASE',
          title: `Competed at ${event.name}`,
          detail: report.summary,
          organizationName: event.name,
          level: activeLevels[0] ?? 'GRASSROOTS_CLUB',
        },
        ...state.timeline,
      ],
    },
  };
}

export function addDaysISO(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
