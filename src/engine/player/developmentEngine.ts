import {
  AttributeKey,
  CareerCreationMode,
  CareerState,
  DevelopmentStaffMember,
  Player,
  PlayerDevelopmentProfile,
  PlayerTendencyProfile,
  RoleMasteryKey,
  TrainingCategory,
  TrainingIntensityPlan,
  TrainingSessionLog,
  YearlyDevelopmentReport,
} from '../../types/basketball';
import { calculateOverallRating } from '../ratings/overall';
import { applySeasonProgressionStep } from '../ratings/careerArcEngine';
import { evaluateBadges } from '../../data/badges';
import { classifyDynamicArchetype } from '../../data/archetypes';
import { getPlayerBuildCeilings } from './buildCapsEngine';
import { computePersonalityEffects, createDefaultPersonalityProfile } from './personalityEngine';
import { createDefaultTendencyProfile, TENDENCY_DEVELOPMENT_GOALS } from './tendenciesEngine';

export const TRAINING_SYSTEM_VERSION = '10.1.0';

export interface TrainingDrillDefinition {
  id: string;
  name: string;
  category: TrainingCategory;
  workloadCost: number; // 10..45
  fatigueCost: number; // negative for recovery
  targetAttributes: AttributeKey[];
  targetTendencies?: Partial<Record<keyof PlayerTendencyProfile, number>>;
  targetRoles?: RoleMasteryKey[];
  description: string;
  telemetryKind: 'shooting' | 'finishing' | 'playmaking' | 'defense' | 'rebounding' | 'athletic' | 'mental' | 'recovery';
}

export const TRAINING_DRILLS_LIBRARY: TrainingDrillDefinition[] = [
  // Shooting
  { id: 'shoot_form_ft', name: 'Form Shooting & Free-Throw Routine', category: 'Shooting', workloadCost: 16, fatigueCost: 4, targetAttributes: ['freeThrow', 'shotSelection', 'consistency'], targetRoles: ['Off-Ball Shooter'], description: 'High-rep mechanics work stabilizing release point and free-throw touch.', telemetryKind: 'shooting' },
  { id: 'shoot_corner_spotup', name: 'Corner & Wing Spot-Up Threes', category: 'Shooting', workloadCost: 22, fatigueCost: 8, targetAttributes: ['threePointShot', 'shotSelection'], targetTendencies: { threePointTendency: 1, cornerThreePreference: 2, catchAndShootTendency: 1 }, targetRoles: ['Off-Ball Shooter', 'Pop Big'], description: 'Catch-and-shoot rhythm footwork across both corners and wing slots.', telemetryKind: 'shooting' },
  { id: 'shoot_movement_screens', name: 'Off-Screen Movement Shooting', category: 'Shooting', workloadCost: 26, fatigueCost: 12, targetAttributes: ['threePointShot', 'midRangeShot', 'stamina'], targetTendencies: { offScreenTendency: 2, relocationAfterPass: 2 }, targetRoles: ['Off-Ball Shooter'], description: 'Curling tight off pindowns and flares into balanced jumpers at game speed.', telemetryKind: 'shooting' },
  { id: 'shoot_pullup_creation', name: 'Pull-Up & Contested Shot Creation', category: 'Shooting', workloadCost: 28, fatigueCost: 13, targetAttributes: ['offDribbleShooting', 'contestedShooting', 'midRangeShot'], targetTendencies: { pullUpTendency: 2, midRangeTendency: 1 }, targetRoles: ['Primary Ball Handler', 'Secondary Creator'], description: 'One- and two-dribble pull-up separation against live hand contests.', telemetryKind: 'shooting' },

  // Finishing
  { id: 'fin_layup_craft', name: 'Layup Footwork, Floaters & Weak Hand', category: 'Finishing', workloadCost: 22, fatigueCost: 9, targetAttributes: ['drivingLayup', 'closeShot'], targetTendencies: { drivingLayupTendency: 1, floaterTendency: 2, euroStepTendency: 1 }, targetRoles: ['Slasher'], description: 'Glass angles, off-foot gathers, euro steps, and paint floaters ahead of shot blockers.', telemetryKind: 'finishing' },
  { id: 'fin_contact_vertical', name: 'Contact Finishing & Rim Timing', category: 'Finishing', workloadCost: 28, fatigueCost: 14, targetAttributes: ['contactFinishing', 'drivingDunk', 'drawFoul'], targetTendencies: { contactFinishWillingness: 2, drivingDunkTendency: 1, foulDrawingTendency: 1 }, targetRoles: ['Slasher', 'Roll Man'], description: 'Absorbing pad contact in mid-air while maintaining body control and vertical finish power.', telemetryKind: 'finishing' },
  { id: 'fin_post_footwork', name: 'Low-Post Footwork & Standing Power', category: 'Finishing', workloadCost: 26, fatigueCost: 12, targetAttributes: ['postControl', 'standingDunk', 'closeShot'], targetTendencies: { postUpTendency: 2, hookShotTendency: 1 }, targetRoles: ['Post Scorer', 'Roll Man'], description: 'Drop steps, seal leverage, hook counters, and two-foot finishes in crowded paint.', telemetryKind: 'finishing' },

  // Ball-Handling & Playmaking
  { id: 'play_handle_pressure', name: 'Ball Control & Pressure Handling', category: 'Ball-Handling & Playmaking', workloadCost: 22, fatigueCost: 9, targetAttributes: ['ballHandle', 'ballSecurity', 'speedWithBall'], targetTendencies: { driveFrequency: 1, crossoverMoveTendency: 2 }, targetRoles: ['Primary Ball Handler', 'Secondary Creator'], description: 'Tight pocket dribbles, change-of-pace counters, and live trap escapes.', telemetryKind: 'playmaking' },
  { id: 'play_pnr_reads', name: 'Pick-and-Roll Reads & Passing Windows', category: 'Ball-Handling & Playmaking', workloadCost: 26, fatigueCost: 10, targetAttributes: ['passVision', 'passingIQ', 'passAccuracy', 'courtVision'], targetTendencies: { passFirstTendency: 2, pnrBallHandlerTendency: 2, driveAndKickTendency: 1 }, targetRoles: ['Pick-and-Roll Handler', 'Primary Ball Handler', 'Secondary Creator'], description: 'Reading tag defenders, pocket passes to rollers, and weak-side skip reads.', telemetryKind: 'playmaking' },
  { id: 'play_decision_care', name: 'Turnover Reduction & Extra-Pass Clinic', category: 'Ball-Handling & Playmaking', workloadCost: 18, fatigueCost: 6, targetAttributes: ['ballSecurity', 'passingIQ', 'hands'], targetTendencies: { extraPassTendency: 2, riskyPassTendency: -2 }, targetRoles: ['Connector', 'Secondary Creator'], description: 'Making simple, crisp reads on time to eliminate live-ball turnovers.', telemetryKind: 'playmaking' },

  // Defense
  { id: 'def_footwork_closeout', name: 'Lateral Containment & Closeout Discipline', category: 'Defense', workloadCost: 26, fatigueCost: 13, targetAttributes: ['perimeterDefense', 'lateralQuickness', 'defensiveConsistency'], targetTendencies: { onBallPressure: 1, contestWithoutFouling: 2, defensiveGambleTendency: -1 }, targetRoles: ['Point-of-Attack Defender', 'Wing Stopper'], description: 'Hip-turn slides, choppy closeouts, and staying attached through ball screens.', telemetryKind: 'defense' },
  { id: 'def_help_rim', name: 'Help Rotations & Vertical Rim Protection', category: 'Defense', workloadCost: 26, fatigueCost: 12, targetAttributes: ['interiorDefense', 'block', 'helpDefense', 'defensiveAwareness'], targetTendencies: { helpDefenseTendency: 2, blockAttemptTendency: 1, contestWithoutFouling: 1 }, targetRoles: ['Rim Protector', 'Help Defender'], description: 'Early low-man rotations, verticality timing, and weak-side rim deterrence.', telemetryKind: 'defense' },
  { id: 'def_lanes_hands', name: 'Passing-Lane Anticipation & Deflections', category: 'Defense', workloadCost: 22, fatigueCost: 10, targetAttributes: ['steal', 'defensiveIQ', 'defensiveAwareness'], targetTendencies: { passingLanePressure: 2, stealAttemptTendency: 1 }, targetRoles: ['Wing Stopper', 'Help Defender'], description: 'Reading ball-handler eyes and timing deflections without surrendering backdoor cuts.', telemetryKind: 'defense' },

  // Rebounding & Physical
  { id: 'reb_boxout_glass', name: 'Boxout Technique & Rebound Timing', category: 'Rebounding & Physical', workloadCost: 24, fatigueCost: 11, targetAttributes: ['defensiveRebound', 'offensiveRebound', 'boxout', 'reboundingIQ'], targetTendencies: { boxoutCommitment: 2, offRebCrashTendency: 1, defRebCommitment: 2 }, targetRoles: ['Rebounder', 'Roll Man'], description: 'Securing interior leverage, tracking long rebounds, and winning contested boards.', telemetryKind: 'rebounding' },
  { id: 'phys_strength_core', name: 'Lower-Body Strength & Core Stability', category: 'Rebounding & Physical', workloadCost: 28, fatigueCost: 15, targetAttributes: ['strength', 'durability', 'contactFinishing'], targetRoles: ['Post Scorer', 'Rebounder'], description: 'Functional weight-room power to hold defensive ground and absorb rim collisions.', telemetryKind: 'athletic' },

  // Athletic
  { id: 'ath_speed_burst', name: 'Acceleration, Sprint & Change-of-Direction', category: 'Athletic', workloadCost: 28, fatigueCost: 16, targetAttributes: ['speed', 'acceleration', 'agility'], targetTendencies: { transitionShotTendency: 1, attackCloseoutTendency: 1 }, description: 'First-step burst, deceleration balance, and open-court speed conditioning.', telemetryKind: 'athletic' },
  { id: 'ath_vertical_plyo', name: 'Plyometrics & Vertical Power Block', category: 'Athletic', workloadCost: 28, fatigueCost: 16, targetAttributes: ['vertical', 'stamina', 'drivingDunk'], targetTendencies: { lobFinishTendency: 1 }, description: 'Explosive jump mechanics and landing absorption within safe physical limits.', telemetryKind: 'athletic' },

  // Mental & Tactical
  { id: 'ment_film_playbook', name: 'Film Study, Playbook & Shot Discipline', category: 'Mental & Tactical', workloadCost: 14, fatigueCost: 2, targetAttributes: ['basketballIQ', 'offensiveIQ', 'defensiveIQ', 'shotSelection'], targetTendencies: { openShotPreference: 2, contestedShotWillingness: -2 }, targetRoles: ['Connector', 'Primary Ball Handler'], description: 'Breaking down coverages, spacing reads, and eliminating low-value attempts.', telemetryKind: 'mental' },
  { id: 'ment_clutch_leadership', name: 'Late-Clock Execution & Vocal Leadership', category: 'Mental & Tactical', workloadCost: 16, fatigueCost: 3, targetAttributes: ['clutch', 'consistency', 'leadership', 'discipline'], targetTendencies: { clutchShotWillingness: 1, clutchPassPreference: 1 }, description: 'Situational clock management, composure under pressure, and huddle communication.', telemetryKind: 'mental' },

  // Recovery
  { id: 'rec_mobility_cold', name: 'Mobility, Ice Bath & Active Recovery', category: 'Recovery', workloadCost: 12, fatigueCost: -22, targetAttributes: ['durability', 'stamina'], description: 'Restores fresh legs, improves recovery quality, and lowers overtraining injury risk.', telemetryKind: 'recovery' },
  { id: 'rec_full_rest', name: 'Full Rest & Sleep Protocol', category: 'Recovery', workloadCost: 8, fatigueCost: -30, targetAttributes: ['durability'], description: 'Complete physical offload to reset fatigue ahead of heavy game stretches.', telemetryKind: 'recovery' },
];

export const INTENSITY_PLAN_MODIFIERS: Record<
  TrainingIntensityPlan,
  { xpMult: number; fatigueMult: number; workloadBudget: number; summary: string }
> = {
  'Light Maintenance': { xpMult: 0.72, fatigueMult: 0.58, workloadBudget: 70, summary: 'Preserves fresh legs and sharpens veteran craft with minimal fatigue.' },
  'Balanced Development': { xpMult: 1.0, fatigueMult: 1.0, workloadBudget: 100, summary: 'Sustainable blend of skill progression, conditioning, and recovery.' },
  'Skill-Focused': { xpMult: 1.12, fatigueMult: 0.92, workloadBudget: 100, summary: 'Extra focus on shooting, handle, and decision-making reps.' },
  'Athletic Development': { xpMult: 1.14, fatigueMult: 1.24, workloadBudget: 105, summary: 'Pushes speed, vertical, and conditioning with higher recovery demand.' },
  'Strength-Focused': { xpMult: 1.1, fatigueMult: 1.18, workloadBudget: 100, summary: 'Prioritizes body strength, balance, and physical durability.' },
  'Recovery-Focused': { xpMult: 0.65, fatigueMult: 0.45, workloadBudget: 65, summary: 'Maximizes readiness and minimizes fatigue during heavy schedules.' },
  'High-Intensity Camp': { xpMult: 1.32, fatigueMult: 1.48, workloadBudget: 120, summary: 'Maximum short-term training volume; heavy fatigue penalty if recovery is neglected.' },
  Custom: { xpMult: 1.0, fatigueMult: 1.0, workloadBudget: 100, summary: 'Custom weekly mix controlled drill by drill.' },
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function createDeterministicRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const COACH_FIRST = ['Marcus', 'Elena', 'Devon', 'Carlos', 'Ray', 'Hannah', 'Andre', 'Kevin', 'Tanya', 'Phil', 'Derrick', 'Mike'];
const COACH_LAST = ['Brooks', 'Vargas', 'Sullivan', 'Kowalski', 'Grant', 'Pena', 'Mercer', 'Holloway', 'Chen', 'Okafor', 'Dixon', 'Alvarez'];

/**
 * Generates realistic specialist development staff and facility quality tied to the player's actual team environment.
 */
export function buildTeamDevelopmentEnvironment(state: CareerState, player: Player): {
  facilityQuality: number;
  staff: DevelopmentStaffMember[];
} {
  let prestige = 68;
  let teamKey = player.teamId || 'default';

  if (player.league === 'NBA') {
    const t = state.nbaTeams[player.teamId];
    prestige = t ? 82 + Math.min(15, Math.round((t.teamOverall - 72) * 0.6)) : 84;
  } else if (player.league === 'NCAA') {
    const t = state.collegeTeams[player.teamId];
    prestige = t ? clamp(52 + Math.round(t.prestige * 0.44), 52, 95) : 68;
  } else if (player.league === 'HS') {
    const t = state.highSchoolTeams?.[player.teamId];
    prestige = t
      ? t.programType === 'National Prep Academy' || t.programType === 'Independent Circuit'
        ? 82
        : t.programType === 'Regional Private League'
        ? 74
        : 62
      : 60;
  } else if (player.league === 'INTL') {
    const c = state.intlClubs?.[player.teamId];
    prestige = c ? clamp(60 + Math.round(c.prestige * 0.36), 60, 93) : 74;
  }

  const seed = hashSeed(`${teamKey}_${player.league}`);
  const roles: { role: DevelopmentStaffMember['role']; specialty: TrainingCategory; style: string }[] = [
    { role: 'Shooting Coach', specialty: 'Shooting', style: 'Biomechanics & release rhythm' },
    { role: 'Skill-Development Coach', specialty: 'Finishing', style: 'Footwork, angles & counters' },
    { role: 'Guard-Development Coach', specialty: 'Ball-Handling & Playmaking', style: 'PnR reads & pace control' },
    { role: 'Defensive Specialist', specialty: 'Defense', style: 'Film tags, closeouts & verticality' },
    { role: 'Big-Man Coach', specialty: 'Rebounding & Physical', style: 'Leverage, seals & boxouts' },
    { role: 'Strength & Conditioning Coach', specialty: 'Athletic', style: 'Explosive power & load management' },
    { role: 'Player-Development Director', specialty: 'Mental & Tactical', style: 'Long-term role roadmap & film' },
    { role: 'Recovery Specialist', specialty: 'Recovery', style: 'Mobility, sleep & fatigue mitigation' },
  ];

  const staff: DevelopmentStaffMember[] = roles.map((item, idx) => {
    const rSeed = hashSeed(`${seed}_${idx}`);
    const variance = (rSeed % 17) - 8; // each coach has genuine strengths & weaknesses!
    return {
      role: item.role,
      name: `${COACH_FIRST[rSeed % COACH_FIRST.length]} ${COACH_LAST[(rSeed >> 4) % COACH_LAST.length]}`,
      rating: clamp(prestige + variance, 50, 97),
      specialty: item.specialty,
      coachingStyle: item.style,
    };
  });

  return { facilityQuality: clamp(prestige, 48, 97), staff };
}

export function createInitialDevelopmentProfile(
  player: Player,
  state?: CareerState,
): PlayerDevelopmentProfile {
  const env = state
    ? buildTeamDevelopmentEnvironment(state, player)
    : { facilityQuality: 70, staff: [] as DevelopmentStaffMember[] };
  const seed = hashSeed(player.id);
  const archetypes: PlayerDevelopmentProfile['developmentArchetype'][] = [
    'Early Peak Phenom',
    'One-and-Done Upside',
    'Steady Climber',
    'Late-Blooming Grinder',
    'Developmental Big',
    'Defensive Specialist',
    'Craft Shooter',
    'International Technician',
    'Veteran Reinventor',
  ];

  let devArchetype: PlayerDevelopmentProfile['developmentArchetype'] = archetypes[seed % archetypes.length];
  if (player.age >= 30) devArchetype = 'Veteran Reinventor';
  else if (player.league === 'INTL') devArchetype = 'International Technician';
  else if (player.position === 'C' && player.age <= 21) devArchetype = 'Developmental Big';
  else if (player.potential >= 92 && player.age <= 19) devArchetype = 'One-and-Done Upside';

  const caps = getPlayerBuildCeilings(player, 'STANDARD');
  const attributePotentials: Partial<Record<AttributeKey, number>> = {};
  for (const [k, entry] of Object.entries(caps)) {
    attributePotentials[k as AttributeKey] = entry.potential;
  }

  return {
    intensityPlan: 'Balanced Development',
    weeklyWorkloadBudget: 100,
    weeklyWorkloadUsed: 0,
    recoveryQuality: clamp(68 + Math.round((player.attributes.durability - 70) * 0.4), 50, 96),
    trainingResponse: Number((0.88 + ((seed % 32) / 100)).toFixed(2)),
    facilityQuality: env.facilityQuality,
    developmentArchetype: devArchetype,
    attributeProgressXp: {},
    attributePotentials,
    tendencyGoals: [
      {
        id: TENDENCY_DEVELOPMENT_GOALS[0].id,
        label: TENDENCY_DEVELOPMENT_GOALS[0].label,
        targetKey: TENDENCY_DEVELOPMENT_GOALS[0].targetKey,
        direction: TENDENCY_DEVELOPMENT_GOALS[0].direction,
        progressPct: 0,
      },
    ],
    sessionHistory: [],
    yearlyReports: [],
    seasonStartOverall: player.overall,
    seasonStartAttributes: { ...player.attributes },
    staff: env.staff,
  };
}

export function ensureDevelopmentProfile(player: Player, state?: CareerState): PlayerDevelopmentProfile {
  if (!player.developmentProfile) {
    player.developmentProfile = createInitialDevelopmentProfile(player, state);
  } else if (state && (!player.developmentProfile.staff || player.developmentProfile.staff.length === 0)) {
    const env = buildTeamDevelopmentEnvironment(state, player);
    player.developmentProfile.facilityQuality = env.facilityQuality;
    player.developmentProfile.staff = env.staff;
  }
  return player.developmentProfile;
}

/**
 * Executes one individual training drill with workload limits, fatigue/recovery, personality adherence,
 * coach specialization, build ceilings, diminishing returns near plateaus, and realistic drill telemetry.
 */
export function runTrainingDrill(
  player: Player,
  drillId: string,
  options: {
    date: string;
    seasonLabel: string;
    careerMode: CareerCreationMode;
    state?: CareerState;
    seed?: number;
  },
): { ok: boolean; reason?: string; log?: TrainingSessionLog } {
  const drill = TRAINING_DRILLS_LIBRARY.find((d) => d.id === drillId);
  if (!drill) return { ok: false, reason: 'Unknown training drill.' };

  const dev = ensureDevelopmentProfile(player, options.state);
  const planMod = INTENSITY_PLAN_MODIFIERS[dev.intensityPlan] ?? INTENSITY_PLAN_MODIFIERS['Balanced Development'];
  dev.weeklyWorkloadBudget = planMod.workloadBudget;

  if (dev.weeklyWorkloadUsed + drill.workloadCost > dev.weeklyWorkloadBudget) {
    return {
      ok: false,
      reason: `Weekly workload budget exceeded (${dev.weeklyWorkloadUsed}/${dev.weeklyWorkloadBudget} used; drill requires ${drill.workloadCost}). Advance days or run a light recovery session.`,
    };
  }

  const personality = player.personalityProfile ?? createDefaultPersonalityProfile(player);
  const pEffects = computePersonalityEffects(personality);
  const staffMatch = (dev.staff ?? []).find((s) => s.specialty === drill.category);
  const coachFactor = staffMatch ? 0.8 + (staffMatch.rating / 100) * 0.42 : 0.95;
  const facilityFactor = 0.85 + (dev.facilityQuality / 100) * 0.28;

  const rng = createDeterministicRng(
    options.seed ?? hashSeed(`${player.id}_${drill.id}_${options.date}_${dev.sessionHistory.length}`),
  );

  // Fatigue penalty when overtraining (>65 fatigue hurts drill execution & growth)
  const fatiguePenalty = player.fatigue >= 75 ? 0.55 : player.fatigue >= 55 ? 0.78 : 1.0;
  // Age curve multiplier for physical vs skill drills
  const isPhysicalDrill = drill.category === 'Athletic' || drill.category === 'Rebounding & Physical';
  const ageMult =
    player.age <= 21
      ? 1.18
      : player.age <= 25
      ? 1.02
      : player.age <= 29
      ? isPhysicalDrill
        ? 0.72
        : 0.92
      : isPhysicalDrill
      ? 0.35
      : 0.65;

  // Apply workload & fatigue delta
  dev.weeklyWorkloadUsed += drill.workloadCost;
  const rawFatigueDelta =
    drill.fatigueCost < 0
      ? Math.round(drill.fatigueCost * (0.9 + dev.recoveryQuality / 250))
      : Math.round(drill.fatigueCost * planMod.fatigueMult * (1.15 - dev.recoveryQuality / 320));
  player.fatigue = clamp(player.fatigue + rawFatigueDelta, 0, 100);
  if (drill.category === 'Recovery') {
    dev.recoveryQuality = clamp(dev.recoveryQuality + 3, 45, 98);
  } else if (player.fatigue >= 80) {
    dev.recoveryQuality = clamp(dev.recoveryQuality - 2, 40, 98);
  }

  const qualityRoll =
    (0.75 + rng() * 0.45) *
    pEffects.trainingAdherenceMultiplier *
    coachFactor *
    facilityFactor *
    fatiguePenalty *
    dev.trainingResponse *
    planMod.xpMult;

  const grade: TrainingSessionLog['grade'] =
    qualityRoll >= 1.38
      ? 'A+'
      : qualityRoll >= 1.2
      ? 'A'
      : qualityRoll >= 1.05
      ? 'B+'
      : qualityRoll >= 0.9
      ? 'B'
      : qualityRoll >= 0.74
      ? 'C+'
      : qualityRoll >= 0.58
      ? 'C'
      : 'D';

  const ceilings = getPlayerBuildCeilings(player, options.careerMode);
  const attributeGains: Partial<Record<AttributeKey, number>> = {};

  if (drill.category !== 'Recovery') {
    for (const key of drill.targetAttributes) {
      const current = player.attributes[key];
      const capEntry = ceilings[key];
      const maxAllowed = options.careerMode === 'CHEAT_SANDBOX' ? 99 : capEntry.buildCeiling;
      const skillPotential = options.careerMode === 'CHEAT_SANDBOX' ? 99 : Math.min(maxAllowed, dev.attributePotentials[key] ?? capEntry.potential);

      if (current >= maxAllowed) continue;

      // Diminishing returns & plateaus near high ratings or above skill potential
      let diminishing = 1.0;
      if (current >= 90) diminishing *= 0.28;
      else if (current >= 84) diminishing *= 0.48;
      else if (current >= 78) diminishing *= 0.72;
      if (current >= skillPotential) diminishing *= 0.32; // Breakthroughs possible via sustained work, never free!

      const xpGain = Math.round(28 * qualityRoll * ageMult * diminishing);
      const prevXp = dev.attributeProgressXp[key] ?? 0;
      const totalXp = prevXp + xpGain;

      if (totalXp >= 100 && current < maxAllowed) {
        player.attributes[key] = Math.min(maxAllowed, current + 1);
        attributeGains[key] = 1;
        dev.attributeProgressXp[key] = totalXp - 100;
      } else {
        dev.attributeProgressXp[key] = totalXp;
      }
    }
  }

  // Gradual tendency shifts from drill focus & active development goals
  const tendencyShifts: Partial<Record<keyof PlayerTendencyProfile, number>> = {};
  if (!player.tendencyProfile) {
    player.tendencyProfile = createDefaultTendencyProfile(player.position, player.attributes, player.archetype);
  }
  if (drill.targetTendencies) {
    for (const [tk, delta] of Object.entries(drill.targetTendencies)) {
      const key = tk as keyof PlayerTendencyProfile;
      if (typeof delta === 'number' && rng() < 0.72 * pEffects.roleLearningSpeedMultiplier) {
        const before = player.tendencyProfile[key];
        const nextVal = clamp(before + delta, 5, 96);
        if (nextVal !== before) {
          player.tendencyProfile[key] = nextVal;
          tendencyShifts[key] = nextVal - before;
        }
      }
    }
  }
  // Progress user tendency goals if matching
  for (const goal of dev.tendencyGoals) {
    if (drill.targetTendencies && goal.targetKey in drill.targetTendencies) {
      goal.progressPct = Math.min(100, goal.progressPct + Math.round(22 * pEffects.roleLearningSpeedMultiplier));
      if (goal.progressPct >= 100) {
        const before = player.tendencyProfile[goal.targetKey];
        player.tendencyProfile[goal.targetKey] = clamp(before + goal.direction * 3, 5, 96);
        tendencyShifts[goal.targetKey] = (tendencyShifts[goal.targetKey] ?? 0) + (player.tendencyProfile[goal.targetKey] - before);
        goal.progressPct = 0;
      }
    }
  }

  // Role mastery progress
  const roleMasteryGains: Partial<Record<RoleMasteryKey, number>> = {};
  if (drill.targetRoles && drill.targetRoles.length > 0) {
    player.roleMastery = player.roleMastery ?? {};
    for (const role of drill.targetRoles) {
      const before = player.roleMastery[role] ?? 60;
      const delta = qualityRoll >= 1.05 ? Math.round(1 + pEffects.roleLearningSpeedMultiplier * 0.8) : 1;
      const nextLvl = clamp(before + delta, 35, 99);
      if (nextLvl > before) {
        player.roleMastery[role] = nextLvl;
        roleMasteryGains[role] = nextLvl - before;
      }
    }
  }

  // Recalculate derived overall, badges, archetype cleanly
  const overdrive = options.careerMode === 'CHEAT_SANDBOX' && (options.state?.myPlayer.overdriveEnabled ?? false);
  player.overall = calculateOverallRating(player.attributes, player.position, overdrive);
  player.badges = evaluateBadges(player.attributes, player.position);
  player.archetype = classifyDynamicArchetype(player.attributes, player.position);
  player.tendencyProvenance = 'evolved_simulated';

  // Generate concrete drill telemetry summary
  const telemetrySummary = buildDrillTelemetry(drill, player, qualityRoll, rng);
  const coachName = staffMatch ? `${staffMatch.name} (${staffMatch.role})` : 'Development Staff';
  const gainedList = Object.keys(attributeGains);
  const coachComment =
    drill.category === 'Recovery'
      ? `${coachName}: Freshness restored (${player.fatigue}% fatigue). Body responds well when load is managed.`
      : gainedList.length > 0
      ? `${coachName}: Breakthrough reps today — visible growth in ${gainedList.join(', ')}. Keep stacking consistent weeks.`
      : player.fatigue >= 72
      ? `${coachName}: Heavy legs showed late in the session. Schedule recovery before another high-load block.`
      : `${coachName}: Solid foundation reps (${grade}). Progress is banking toward your next skill threshold.`;

  const recommendedNextDrillId =
    player.fatigue >= 65
      ? 'rec_mobility_cold'
      : drill.category === 'Shooting'
      ? 'ment_film_playbook'
      : drill.category === 'Athletic'
      ? 'rec_mobility_cold'
      : 'shoot_corner_spotup';

  const log: TrainingSessionLog = {
    id: `train_${Date.now()}_${dev.sessionHistory.length}`,
    date: options.date,
    seasonLabel: options.seasonLabel,
    drillId: drill.id,
    drillName: drill.name,
    category: drill.category,
    intensity: dev.intensityPlan,
    workloadCost: drill.workloadCost,
    fatigueDelta: rawFatigueDelta,
    grade,
    attributeGains,
    tendencyShifts,
    roleMasteryGains,
    telemetrySummary,
    coachComment,
    recommendedNextDrillId,
  };

  dev.sessionHistory = [log, ...dev.sessionHistory].slice(0, 60);
  return { ok: true, log };
}

function buildDrillTelemetry(
  drill: TrainingDrillDefinition,
  player: Player,
  quality: number,
  rng: () => number,
): string {
  const q = Math.max(0.5, Math.min(1.45, quality));
  switch (drill.telemetryKind) {
    case 'shooting': {
      const att = 50;
      const basePct = 0.44 + (player.attributes.threePointShot - 65) * 0.0085 + (q - 1) * 0.14;
      const makes = clamp(Math.round(att * Math.max(0.28, Math.min(0.92, basePct + (rng() - 0.5) * 0.08))), 12, 48);
      const releaseCons = clamp(Math.round(68 + q * 18), 52, 98);
      return `Shot chart: ${makes}/${att} (${Math.round((makes / att) * 100)}%) · Release consistency ${releaseCons}% · Fatigue ${player.fatigue}%`;
    }
    case 'playmaking': {
      const reads = 20;
      const correct = clamp(Math.round(11 + (player.attributes.passVision - 65) * 0.16 + (q - 1) * 4), 7, 20);
      const tovs = Math.max(0, Math.round((reads - correct) * 0.45));
      return `PnR reads: ${correct}/${reads} correct decisions · ${tovs} turnovers · Pass timing ${gradeWord(q)}`;
    }
    case 'defense': {
      const reps = 24;
      const stops = clamp(Math.round(12 + (player.attributes.perimeterDefense - 65) * 0.18 + (q - 1) * 4), 8, 23);
      return `Containment: ${stops}/${reps} clean stops · Closeout discipline ${clamp(Math.round(70 + q * 16), 55, 97)}%`;
    }
    case 'rebounding': {
      const reps = 20;
      const wins = clamp(Math.round(10 + (player.attributes.boxout - 65) * 0.18 + (q - 1) * 4), 6, 19);
      return `Glass battle: ${wins}/${reps} boxouts sealed · Rebound timing ${gradeWord(q)}`;
    }
    case 'finishing': {
      const att = 30;
      const makes = clamp(Math.round(16 + (player.attributes.drivingLayup - 65) * 0.2 + (q - 1) * 5), 11, 29);
      return `Rim finishes: ${makes}/${att} (${Math.round((makes / att) * 100)}%) · Contact balance ${gradeWord(q)}`;
    }
    case 'athletic':
      return `Explosiveness block completed · Peak output ${clamp(Math.round(72 + q * 17), 55, 99)}% · Post-session fatigue ${player.fatigue}%`;
    case 'mental':
      return `Film breakdown: ${clamp(Math.round(14 + q * 4), 10, 20)}/20 coverage calls identified · Tactical clarity +${clamp(Math.round(q * 4), 2, 6)}`;
    case 'recovery':
      return `Recovery protocol completed · Fatigue lowered to ${player.fatigue}% · Readiness restored`;
  }
}

function gradeWord(q: number): string {
  return q >= 1.2 ? 'Elite' : q >= 1.0 ? 'Sharp' : q >= 0.85 ? 'Steady' : 'Fatigued';
}

/**
 * Offseason development block: meaningful multi-week training camp between seasons with trade-offs.
 */
export function runOffseasonTrainingBlock(
  player: Player,
  focusCategory: TrainingCategory,
  careerMode: CareerCreationMode,
  seasonLabel: string,
  state?: CareerState,
): { summary: string; gained: Partial<Record<AttributeKey, number>> } {
  const dev = ensureDevelopmentProfile(player, state);
  const matchingDrills = TRAINING_DRILLS_LIBRARY.filter((d) => d.category === focusCategory);
  const chosen = matchingDrills.length > 0 ? matchingDrills : [TRAINING_DRILLS_LIBRARY[1]];

  const totalGained: Partial<Record<AttributeKey, number>> = {};
  const savedBudget = dev.weeklyWorkloadBudget;
  dev.weeklyWorkloadBudget = 300;
  dev.weeklyWorkloadUsed = 0;
  player.fatigue = Math.max(0, player.fatigue - 25);

  for (let i = 0; i < 4; i++) {
    const drill = chosen[i % chosen.length];
    const res = runTrainingDrill(player, drill.id, {
      date: `${seasonLabel}-Offseason-W${i + 1}`,
      seasonLabel,
      careerMode,
      state,
      seed: hashSeed(`${player.id}_offseason_${seasonLabel}_${i}_${focusCategory}`),
    });
    if (res.log) {
      for (const [k, v] of Object.entries(res.log.attributeGains)) {
        const ak = k as AttributeKey;
        totalGained[ak] = (totalGained[ak] ?? 0) + (v ?? 0);
      }
    }
  }

  dev.weeklyWorkloadBudget = savedBudget;
  dev.weeklyWorkloadUsed = 0;
  player.fatigue = 10;
  dev.offseasonBlockCompletedSeason = seasonLabel;
  dev.offseasonFocus = focusCategory;

  const entries = Object.entries(totalGained).map(([k, v]) => `${k} +${v}`);
  const summary =
    entries.length > 0
      ? `Completed ${focusCategory} summer development camp: ${entries.join(', ')}.`
      : `Completed ${focusCategory} summer maintenance block, building foundation XP toward next season's breakthroughs.`;

  return { summary, gained: totalGained };
}

/**
 * Builds the end-of-season Player Development Report before starting the next season.
 */
export function buildYearlyDevelopmentReport(player: Player, seasonLabel: string): YearlyDevelopmentReport {
  const dev = ensureDevelopmentProfile(player);
  const startOvr = dev.seasonStartOverall ?? player.overall;
  const startAttrs = dev.seasonStartAttributes ?? player.attributes;

  const deltas: { key: AttributeKey; delta: number }[] = [];
  for (const key of Object.keys(player.attributes) as AttributeKey[]) {
    const d = player.attributes[key] - (startAttrs[key] ?? player.attributes[key]);
    if (d !== 0) deltas.push({ key, delta: d });
  }

  const biggestImprovements = deltas.filter((d) => d.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 5);
  const biggestDeclines = deltas.filter((d) => d.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, 4);
  const seasonSessions = dev.sessionHistory.filter((s) => s.seasonLabel === seasonLabel);

  const report: YearlyDevelopmentReport = {
    seasonLabel,
    startingOverall: startOvr,
    endingOverall: player.overall,
    biggestImprovements,
    biggestDeclines,
    tendenciesChanged: [],
    badgesGained: player.badges.slice(0, 4).map((b) => `${b.badgeId} (${b.tier})`),
    sessionsCompleted: seasonSessions.length,
    avgFatigue: player.fatigue,
    coachEvaluation:
      player.overall - startOvr >= 3
        ? `Strong breakout year (+${player.overall - startOvr} OVR) backed by disciplined reps and expanding role readiness.`
        : player.overall >= startOvr
        ? `Steady year-over-year development; targeted offseason skill work can push toward the next ceiling tier.`
        : `Age and workload slowed raw metrics; prioritize shooting efficiency, IQ, and recovery maintenance.`,
    nextSeasonPlan:
      player.age <= 22
        ? 'Prioritize primary skill ceiling growth and role mastery.'
        : player.age <= 29
        ? 'Refine secondary counters, perimeter spacing, and postseason stamina.'
        : 'Shift toward veteran reinvention: catch-and-shoot consistency, film IQ, and recovery.',
  };

  dev.yearlyReports = [report, ...dev.yearlyReports].slice(0, 15);
  dev.seasonStartOverall = player.overall;
  dev.seasonStartAttributes = { ...player.attributes };
  return report;
}

/**
 * Efficient, deterministic batch AI Player Development cycle run every season so the entire world
 * evolves realistically (late bloomers, plateaus, tendency evolution, age decline) without hurting FPS.
 */
export function runBatchAIDevelopmentCycle(
  players: Record<string, Player>,
  seasonYear: number,
): { improvedCount: number; declinedCount: number; lateBloomerIds: string[] } {
  let improvedCount = 0;
  let declinedCount = 0;
  const lateBloomerIds: string[] = [];

  for (const player of Object.values(players)) {
    if (player.isUser) continue;

    const rng = createDeterministicRng(hashSeed(`${player.id}_ai_dev_${seasonYear}`));
    const personality = player.personalityProfile ?? createDefaultPersonalityProfile(player);
    player.personalityProfile = personality;

    const beforeOvr = player.overall;
    const priority =
      personality.workEthic >= 80
        ? 'Basketball Development'
        : player.age >= 30
        ? 'Recovery & Wellbeing'
        : 'Education';

    // Apply existing role-aware progression/aging step
    const step = applySeasonProgressionStep(player, priority, rng);
    player.attributes = step.updatedPlayer.attributes;
    player.roleMastery = step.updatedPlayer.roleMastery;

    // Enforce physical build caps for AI players too (preserving existing higher legacy ratings)
    const caps = getPlayerBuildCeilings(player, 'STANDARD');
    for (const k of Object.keys(player.attributes) as AttributeKey[]) {
      const cap = Math.max(caps[k].buildCeiling, beforeOvr); // don't strip real NBA stars below their verified anchor
      if (player.attributes[k] > 99) player.attributes[k] = 99;
      if (player.dataProvenance !== 'verified_real' && player.attributes[k] > cap) {
        player.attributes[k] = cap;
      }
    }

    // Occasional genuine late-bloomer leap (ages 21-25, high work ethic & resilience)
    if (
      player.age >= 21 &&
      player.age <= 25 &&
      personality.workEthic >= 78 &&
      player.overall < 83 &&
      rng() < 0.08
    ) {
      player.attributes.threePointShot = Math.min(92, player.attributes.threePointShot + 3);
      player.attributes.basketballIQ = Math.min(92, player.attributes.basketballIQ + 3);
      player.attributes.perimeterDefense = Math.min(90, player.attributes.perimeterDefense + 2);
      lateBloomerIds.push(player.id);
    }

    // Evolve AI tendencies gently as shooting/age changes
    if (!player.tendencyProfile) {
      player.tendencyProfile = createDefaultTendencyProfile(player.position, player.attributes, player.archetype);
    } else if (player.age >= 29) {
      player.tendencyProfile.threePointTendency = Math.min(92, player.tendencyProfile.threePointTendency + 2);
      player.tendencyProfile.drivingDunkTendency = Math.max(8, player.tendencyProfile.drivingDunkTendency - 3);
    }

    player.overall = calculateOverallRating(player.attributes, player.position, false);
    player.badges = evaluateBadges(player.attributes, player.position);
    player.archetype = classifyDynamicArchetype(player.attributes, player.position);

    if (player.overall > beforeOvr) improvedCount++;
    else if (player.overall < beforeOvr) declinedCount++;
  }

  return { improvedCount, declinedCount, lateBloomerIds };
}
