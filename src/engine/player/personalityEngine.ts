import {
  CareerState,
  PersonalityArchetype,
  Player,
  PlayerPersonalityProfile,
  RoleConflictEvent,
} from '../../types/basketball';

export const PERSONALITY_MODEL_VERSION = '10.1.0';

export type PersonalityTraitKey = keyof PlayerPersonalityProfile;

export interface PersonalityTraitMeta {
  key: PersonalityTraitKey;
  label: string;
  lowLabel: string;
  highLabel: string;
  description: string;
}

export const PERSONALITY_TRAIT_META: PersonalityTraitMeta[] = [
  { key: 'competitiveDrive', label: 'Competitive Drive', lowLabel: 'Measured', highLabel: 'Relentless', description: 'Urgency to compete, win matchups, and push standards in games and practice.' },
  { key: 'workEthic', label: 'Work Ethic', lowLabel: 'Inconsistent', highLabel: 'Obsessive', description: 'Consistency following weekly training plans, film prep, and skill reps.' },
  { key: 'coachability', label: 'Coachability', lowLabel: 'Independent', highLabel: 'Receptive', description: 'Speed of absorbing feedback, tactical adjustments, and new team roles.' },
  { key: 'confidence', label: 'Confidence', lowLabel: 'Cautious', highLabel: 'Unshakeable', description: 'Willingness to keep shooting after misses and embrace high-leverage moments.' },
  { key: 'emotionalControl', label: 'Emotional Control', lowLabel: 'Fiery', highLabel: 'Ice-Calm', description: 'Composure during bad whistles, losing streaks, and physical frustration fouls.' },
  { key: 'leadership', label: 'Leadership', lowLabel: 'Individual Focus', highLabel: 'Locker-Room Anchor', description: 'Ability to organize teammates, elevate chemistry, and guide huddles.' },
  { key: 'sociability', label: 'Sociability', lowLabel: 'Reserved', highLabel: 'Connector', description: 'Ease of bonding with teammates, coaching staff, and community circles.' },
  { key: 'loyalty', label: 'Loyalty', lowLabel: 'Opportunity-First', highLabel: 'Franchise-Rooted', description: 'Commitment to staying with a school, club, or franchise through adversity.' },
  { key: 'ambition', label: 'Ambition', lowLabel: 'Content', highLabel: 'Spotlight-Driven', description: 'Desire for a larger offensive role, higher competition, and individual accolades.' },
  { key: 'roleAcceptance', label: 'Role Acceptance', lowLabel: 'Usage-Hungry', highLabel: 'Team-First Star', description: 'Willingness to sacrifice touches, come off the bench, or fill defensive gaps.' },
  { key: 'adaptability', label: 'Adaptability', lowLabel: 'System-Specific', highLabel: 'Plug-and-Play', description: 'Speed of adjusting to new coaches, schemes, countries, and roster changes.' },
  { key: 'discipline', label: 'Discipline & Professionalism', lowLabel: 'Free-Spirited', highLabel: 'Clockwork Pro', description: 'Reliability with schedules, recovery protocols, and low-mistake habits.' },
  { key: 'riskTolerance', label: 'Risk Tolerance', lowLabel: 'Conservative', highLabel: 'Playmaker Gambler', description: 'Appetite for difficult passes, aggressive steals, and high-variance plays.' },
  { key: 'mediaComfort', label: 'Media Comfort', lowLabel: 'Press-Shy', highLabel: 'Camera-Natural', description: 'Poise during Combine interviews, press conferences, and brand engagements.' },
  { key: 'resilience', label: 'Resilience', lowLabel: 'Sensitive to Setbacks', highLabel: 'Bounce-Back Grit', description: 'Ability to recover from going undrafted, reduced minutes, slumps, or injuries.' },
  { key: 'patience', label: 'Patience', lowLabel: 'Immediate-Impact', highLabel: 'Long-Game Builder', description: 'Willingness to develop behind veterans and wait for earned opportunities.' },
];

export interface PersonalityPreset {
  id: string;
  label: string;
  summary: string;
  archetype: PersonalityArchetype;
  profile: PlayerPersonalityProfile;
}

export const PERSONALITY_PRESETS: PersonalityPreset[] = [
  {
    id: 'gym_rat_underdog',
    label: 'Relentless Gym Rat',
    summary: 'Elite work ethic, resilience, and coachability; thrives through long-term development.',
    archetype: 'Competitive Leader',
    profile: {
      competitiveDrive: 88, workEthic: 92, coachability: 84, confidence: 74,
      emotionalControl: 76, leadership: 72, sociability: 68, loyalty: 78,
      ambition: 82, roleAcceptance: 82, adaptability: 80, discipline: 90,
      riskTolerance: 52, mediaComfort: 58, resilience: 92, patience: 84,
    },
  },
  {
    id: 'alpha_creator',
    label: 'Unshakeable Alpha',
    summary: 'High confidence, ambition, and drive; shines in big moments but resists low-usage roles.',
    archetype: 'Confident & Outspoken',
    profile: {
      competitiveDrive: 94, workEthic: 78, coachability: 58, confidence: 93,
      emotionalControl: 60, leadership: 82, sociability: 74, loyalty: 54,
      ambition: 94, roleAcceptance: 42, adaptability: 64, discipline: 70,
      riskTolerance: 82, mediaComfort: 88, resilience: 78, patience: 44,
    },
  },
  {
    id: 'quiet_technician',
    label: 'Quiet Technician',
    summary: 'Ice-calm composure, precision discipline, and low-ego professionalism; media-reserved.',
    archetype: 'Quiet Professional',
    profile: {
      competitiveDrive: 80, workEthic: 86, coachability: 86, confidence: 78,
      emotionalControl: 92, leadership: 64, sociability: 52, loyalty: 74,
      ambition: 72, roleAcceptance: 84, adaptability: 84, discipline: 92,
      riskTolerance: 44, mediaComfort: 40, resilience: 84, patience: 86,
    },
  },
  {
    id: 'vocal_floor_general',
    label: 'Vocal Floor General',
    summary: 'Natural locker-room leader and communicator who elevates chemistry and coaching alignment.',
    archetype: 'Media-Friendly',
    profile: {
      competitiveDrive: 86, workEthic: 84, coachability: 82, confidence: 84,
      emotionalControl: 80, leadership: 93, sociability: 88, loyalty: 80,
      ambition: 80, roleAcceptance: 76, adaptability: 82, discipline: 84,
      riskTolerance: 64, mediaComfort: 84, resilience: 82, patience: 72,
    },
  },
  {
    id: 'glue_connector',
    label: 'Team-First Connector',
    summary: 'Selfless role acceptance, high loyalty, and seamless scheme adaptability.',
    archetype: 'Humble & Team-First',
    profile: {
      competitiveDrive: 76, workEthic: 82, coachability: 90, confidence: 68,
      emotionalControl: 84, leadership: 74, sociability: 86, loyalty: 88,
      ambition: 60, roleAcceptance: 94, adaptability: 90, discipline: 86,
      riskTolerance: 46, mediaComfort: 66, resilience: 80, patience: 88,
    },
  },
  {
    id: 'volatile_talent',
    label: 'Gifted Wildcard',
    summary: 'Fearless risk-taker with immense talent appetite; thrives under player-freedom coaches but clashes with rigid structures.',
    archetype: 'Confident & Outspoken',
    profile: {
      competitiveDrive: 86, workEthic: 56, coachability: 46, confidence: 90,
      emotionalControl: 48, leadership: 62, sociability: 70, loyalty: 45,
      ambition: 92, roleAcceptance: 38, adaptability: 52, discipline: 50,
      riskTolerance: 90, mediaComfort: 82, resilience: 62, patience: 38,
    },
  },
];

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

/**
 * Deterministically derives a plausible 16-dimension personality profile for existing or AI players.
 */
export function createDefaultPersonalityProfile(
  player?: Partial<Pick<Player, 'id' | 'attributes' | 'archetype' | 'age'>>,
  archetypeHint?: PersonalityArchetype,
): PlayerPersonalityProfile {
  const basePreset =
    archetypeHint === 'Confident & Outspoken'
      ? PERSONALITY_PRESETS[1]
      : archetypeHint === 'Quiet Professional'
      ? PERSONALITY_PRESETS[2]
      : archetypeHint === 'Media-Friendly'
      ? PERSONALITY_PRESETS[3]
      : archetypeHint === 'Humble & Team-First'
      ? PERSONALITY_PRESETS[4]
      : PERSONALITY_PRESETS[0];

  if (!player?.id) {
    return { ...basePreset.profile };
  }

  const seed = hashSeed(player.id);
  const a = player.attributes;
  const jitter = (offset: number) => (((seed >> (offset % 16)) % 17) - 8);

  return {
    competitiveDrive: clamp((a?.clutch ?? 72) * 0.5 + 36 + jitter(1), 35, 97),
    workEthic: clamp(a?.workEthic ?? 74, 35, 98),
    coachability: clamp((a?.discipline ?? 74) * 0.6 + 28 + jitter(2), 35, 96),
    confidence: clamp((a?.clutch ?? 72) * 0.45 + (a?.shotSelection ?? 72) * 0.25 + 22 + jitter(3), 35, 97),
    emotionalControl: clamp((a?.discipline ?? 74) * 0.55 + (a?.consistency ?? 72) * 0.3 + 12 + jitter(4), 35, 96),
    leadership: clamp(a?.leadership ?? 70, 30, 97),
    sociability: clamp(66 + jitter(5), 35, 95),
    loyalty: clamp(68 + jitter(6), 30, 95),
    ambition: clamp(72 + jitter(7), 38, 97),
    roleAcceptance: clamp(70 - Math.max(0, (a?.offensiveIQ ?? 72) - 84) * 0.8 + jitter(8), 32, 96),
    adaptability: clamp((a?.basketballIQ ?? 74) * 0.55 + 30 + jitter(9), 38, 96),
    discipline: clamp(a?.discipline ?? 74, 35, 97),
    riskTolerance: clamp(58 + ((a?.offDribbleShooting ?? 70) - 70) * 0.4 + jitter(10), 28, 95),
    mediaComfort: clamp(64 + jitter(11), 30, 96),
    resilience: clamp((a?.durability ?? 74) * 0.35 + (a?.workEthic ?? 74) * 0.45 + 16 + jitter(12), 38, 97),
    patience: clamp(62 + Math.min(12, Math.max(0, (player.age ?? 20) - 19) * 1.4) + jitter(13), 30, 95),
  };
}

export function mapPersonalityProfileToArchetype(p: PlayerPersonalityProfile): PersonalityArchetype {
  if (p.mediaComfort >= 82 && p.sociability >= 78) return 'Media-Friendly';
  if (p.confidence >= 84 && p.ambition >= 82 && p.roleAcceptance < 65) return 'Confident & Outspoken';
  if (p.roleAcceptance >= 82 && p.loyalty >= 75) return 'Humble & Team-First';
  if (p.emotionalControl >= 82 && p.discipline >= 82 && p.mediaComfort <= 62) return 'Quiet Professional';
  return 'Competitive Leader';
}

export interface PersonalityPreviewReport {
  lockerRoomStyle: string;
  preferredCoachingEnvironment: string;
  trainingStrengths: string;
  potentialChallenges: string;
  mediaComfortSummary: string;
  roleExpectations: string;
  leadershipStyle: string;
}

/**
 * Non-deterministic contextual preview shown in Character Creation 2.0 & Personality page.
 */
export function buildPersonalityPreview(p: PlayerPersonalityProfile): PersonalityPreviewReport {
  const lockerRoomStyle =
    p.leadership >= 80 && p.sociability >= 75
      ? 'May naturally emerge as a vocal connector who steadies huddles and builds team trust.'
      : p.discipline >= 82 && p.sociability < 62
      ? 'May lead quietly through preparation, routine, and calm professionalism.'
      : p.ambition >= 84 && p.roleAcceptance < 55
      ? 'May bring intense competitive edge that pushes teammates, though usage expectations could surface friction.'
      : 'May fit smoothly into most locker rooms as a balanced, adaptable teammate.';

  const preferredCoachingEnvironment =
    p.coachability >= 80 && p.discipline >= 78
      ? 'May respond especially well to structured, detail-heavy schemes and direct film feedback.'
      : p.coachability < 60 && p.confidence >= 80
      ? 'May thrive most under player-empowering coaches who grant creative freedom and read-and-react spacing.'
      : 'May adapt effectively across both motion-based and pick-and-roll coaching philosophies.';

  const trainingStrengths =
    p.workEthic >= 82 && p.discipline >= 78
      ? 'Strong training adherence and recovery discipline may produce steady multi-year skill growth.'
      : p.workEthic < 62
      ? 'Raw talent may flash quickly, though inconsistent practice habits could slow long-term skill refinement.'
      : 'Reliable training cadence with solid responsiveness to targeted coaching blocks.';

  const potentialChallenges =
    p.roleAcceptance < 52
      ? 'Extended bench roles or low-touch systems may test patience and spark role discussions.'
      : p.emotionalControl < 56
      ? 'Cold shooting stretches or physical officiating may occasionally trigger frustration fouls or risky plays.'
      : p.loyalty >= 84 && p.ambition < 65
      ? 'Strong loyalty may encourage staying in familiar situations even when bigger opportunities open elsewhere.'
      : p.mediaComfort < 52
      ? 'High-scrutiny Combine interviews and big-market press rooms may feel less comfortable early on.'
      : 'Few glaring friction points, though balancing team fit with individual ambition will still matter.';

  const mediaComfortSummary =
    p.mediaComfort >= 78
      ? 'May handle Combine interviews, postgame microphones, and endorsements with ease.'
      : p.mediaComfort <= 52
      ? 'May prefer letting on-court play speak over heavy media sessions and public branding.'
      : 'Comfortable in standard interviews while keeping focus primarily on basketball.';

  const roleExpectations =
    p.ambition >= 82 && p.patience < 55
      ? 'Likely to push early for primary touches, starting minutes, and high-leverage reps.'
      : p.roleAcceptance >= 78
      ? 'May willingly embrace complementary roles, defensive assignments, and gradual minute climbs.'
      : 'Expects earned progression tied to on-court production and coaching trust.';

  const leadershipStyle =
    p.leadership >= 80
      ? p.sociability >= 72
        ? 'Vocal Floor Organizer'
        : 'Lead-by-Example Standard Setter'
      : p.roleAcceptance >= 78
      ? 'Supportive Culture Builder'
      : 'Individual Tone-Setter';

  return {
    lockerRoomStyle,
    preferredCoachingEnvironment,
    trainingStrengths,
    potentialChallenges,
    mediaComfortSummary,
    roleExpectations,
    leadershipStyle,
  };
}

export interface PersonalityGameplayEffects {
  trainingAdherenceMultiplier: number; // 0.72..1.25
  roleLearningSpeedMultiplier: number; // 0.75..1.25
  chemistryDeltaBonus: number; // -2.5..+2.5 per event
  mediaInterviewBonus: number; // -8..+10 on Combine/press interviews
  coldStreakShotWillingnessMod: number; // -0.15..+0.15
  riskyPlayFrequencyMod: number; // -0.15..+0.18
  frustrationFoulMod: number; // -0.12..+0.16 (lower = cleaner composure)
  setbackRecoveryBonus: number; // 0.75..1.28 (resilience after undrafted/slump)
  roleConflictRisk: number; // 0..1
  transferLoyaltyResistance: number; // 0..1
}

/**
 * Translates the 16 personality dimensions into concrete, bounded simulation and career multipliers.
 * Never directly overrides basketball skill ratings (a confident poor shooter still misses poor shots).
 */
export function computePersonalityEffects(p: PlayerPersonalityProfile): PersonalityGameplayEffects {
  const norm = (v: number) => (v - 65) / 35; // approx -1..+1

  return {
    trainingAdherenceMultiplier: Number(
      Math.max(0.72, Math.min(1.26, 1 + norm(p.workEthic) * 0.16 + norm(p.discipline) * 0.08 + norm(p.coachability) * 0.04)).toFixed(3),
    ),
    roleLearningSpeedMultiplier: Number(
      Math.max(0.74, Math.min(1.28, 1 + norm(p.coachability) * 0.14 + norm(p.adaptability) * 0.12)).toFixed(3),
    ),
    chemistryDeltaBonus: Number(
      (norm(p.leadership) * 1.1 + norm(p.sociability) * 0.8 + norm(p.roleAcceptance) * 0.9).toFixed(2),
    ),
    mediaInterviewBonus: Math.round(norm(p.mediaComfort) * 6 + norm(p.confidence) * 3 + norm(p.emotionalControl) * 2),
    coldStreakShotWillingnessMod: Number((norm(p.confidence) * 0.12 + norm(p.competitiveDrive) * 0.04).toFixed(3)),
    riskyPlayFrequencyMod: Number((norm(p.riskTolerance) * 0.14 - norm(p.discipline) * 0.05).toFixed(3)),
    frustrationFoulMod: Number((-norm(p.emotionalControl) * 0.12 - norm(p.discipline) * 0.05).toFixed(3)),
    setbackRecoveryBonus: Number(
      Math.max(0.75, Math.min(1.3, 1 + norm(p.resilience) * 0.18 + norm(p.patience) * 0.08)).toFixed(3),
    ),
    roleConflictRisk: Number(
      Math.max(0.05, Math.min(0.95, 0.45 + norm(p.ambition) * 0.22 - norm(p.roleAcceptance) * 0.28 - norm(p.patience) * 0.12)).toFixed(3),
    ),
    transferLoyaltyResistance: Number(
      Math.max(0.1, Math.min(0.95, 0.5 + norm(p.loyalty) * 0.35 + norm(p.patience) * 0.12 - norm(p.ambition) * 0.1)).toFixed(3),
    ),
  };
}

export type PersonalityLifeEvent =
  | 'went_undrafted'
  | 'won_championship'
  | 'benched_reduced_role'
  | 'consistent_training_block'
  | 'coach_conflict_resolved'
  | 'media_spotlight_success'
  | 'traded_or_transferred'
  | 'veteran_season_completed';

/**
 * Gradual, explainable personality evolution from career milestones. Never randomly rewrites traits.
 */
export function evolvePersonalityFromEvent(
  profile: PlayerPersonalityProfile,
  event: PersonalityLifeEvent,
): { updated: PlayerPersonalityProfile; changes: { trait: PersonalityTraitKey; delta: number }[] } {
  const next = { ...profile };
  const changes: { trait: PersonalityTraitKey; delta: number }[] = [];
  const bump = (trait: PersonalityTraitKey, delta: number) => {
    const before = next[trait];
    next[trait] = clamp(before + delta, 25, 99);
    if (next[trait] !== before) changes.push({ trait, delta: next[trait] - before });
  };

  switch (event) {
    case 'went_undrafted':
      bump('resilience', profile.resilience >= 60 ? 3 : 1);
      bump('competitiveDrive', 2);
      bump('confidence', profile.resilience >= 70 ? 0 : -2);
      bump('patience', 2);
      break;
    case 'won_championship':
      bump('confidence', 2);
      bump('leadership', 2);
      bump('emotionalControl', 1);
      break;
    case 'benched_reduced_role':
      bump('patience', profile.roleAcceptance >= 65 ? 2 : -1);
      bump('roleAcceptance', profile.coachability >= 70 ? 2 : -2);
      bump('resilience', 1);
      break;
    case 'consistent_training_block':
      bump('workEthic', 1);
      bump('discipline', 1);
      break;
    case 'coach_conflict_resolved':
      bump('coachability', 2);
      bump('emotionalControl', 2);
      bump('adaptability', 1);
      break;
    case 'media_spotlight_success':
      bump('mediaComfort', 2);
      bump('confidence', 1);
      break;
    case 'traded_or_transferred':
      bump('adaptability', 2);
      bump('loyalty', -1);
      break;
    case 'veteran_season_completed':
      bump('emotionalControl', 1);
      bump('leadership', 1);
      bump('patience', 1);
      break;
  }

  return { updated: next, changes };
}

/**
 * Evaluates whether current role, minutes, and personality create an authentic coach/role conflict.
 */
export function evaluateRoleConflict(state: CareerState): RoleConflictEvent | null {
  const user = state.players[state.myPlayer.playerId];
  if (!user || !user.personalityProfile) return null;
  const p = user.personalityProfile;
  const effects = computePersonalityEffects(p);
  const existingOpen = (state.myPlayer.activeRoleConflicts ?? []).find((c) => !c.resolved);
  if (existingOpen) return existingOpen;

  const isBenchRole =
    state.myPlayer.collegeRole === 'Bench Player' ||
    state.myPlayer.collegeRole === 'Deep Rotation' ||
    state.myPlayer.nbaRole === 'End of Bench' ||
    state.myPlayer.nbaRole === 'Developmental Prospect';

  if (isBenchRole && user.overall >= 74 && effects.roleConflictRisk >= 0.55) {
    return {
      id: `conflict_${state.seasonYear}_minutes`,
      seasonLabel: state.seasonLabel,
      title: 'Minutes & Role Friction',
      description: `With ${p.ambition} Ambition and ${p.roleAcceptance} Role Acceptance, sitting in a limited rotation spot behind established veterans is creating locker-room tension.`,
      cause: 'Minutes',
      severity: p.roleAcceptance < 45 ? 'High' : 'Medium',
      resolved: false,
    };
  }

  if (
    user.tendencyProfile &&
    user.tendencyProfile.scoreFirstTendency >= 78 &&
    p.coachability <= 62 &&
    state.myPlayer.coachTrust < 55
  ) {
    return {
      id: `conflict_${state.seasonYear}_shots`,
      seasonLabel: state.seasonLabel,
      title: 'Shot-Selection & System Alignment',
      description: `Coaching staff wants cleaner ball movement and higher-percentage looks rather than contested early-clock isolations.`,
      cause: 'ShotSelection',
      severity: 'Medium',
      resolved: false,
    };
  }

  return null;
}

export type RoleConflictResolutionChoice = 'coach_meeting' | 'film_alignment' | 'accept_role' | 'push_usage';

export function resolveRoleConflictChoice(
  state: CareerState,
  conflictId: string,
  choice: RoleConflictResolutionChoice,
): { summary: string; coachTrustDelta: number; chemistryDelta: number } {
  const conflicts = state.myPlayer.activeRoleConflicts ?? [];
  const target = conflicts.find((c) => c.id === conflictId);
  const user = state.players[state.myPlayer.playerId];
  if (!target || !user) {
    return { summary: 'No active conflict found.', coachTrustDelta: 0, chemistryDelta: 0 };
  }

  const p = user.personalityProfile ?? createDefaultPersonalityProfile(user);
  let coachTrustDelta = 0;
  let chemistryDelta = 0;
  let summary = '';

  if (choice === 'coach_meeting') {
    coachTrustDelta = p.coachability >= 65 ? 7 : 4;
    chemistryDelta = 3;
    summary = 'Held a candid role meeting with the head coach and agreed on clear performance benchmarks for expanded minutes.';
  } else if (choice === 'film_alignment') {
    coachTrustDelta = 6;
    chemistryDelta = 4;
    if (user.tendencyProfile) {
      user.tendencyProfile.contestedShotWillingness = Math.max(15, user.tendencyProfile.contestedShotWillingness - 4);
      user.tendencyProfile.extraPassTendency = Math.min(95, user.tendencyProfile.extraPassTendency + 4);
    }
    summary = 'Completed film alignment with the staff, tightening shot discipline and weak-side passing reads.';
  } else if (choice === 'accept_role') {
    coachTrustDelta = 8;
    chemistryDelta = 6;
    summary = 'Committed publicly to the team-first role, boosting locker-room morale and earning coaching respect.';
  } else {
    coachTrustDelta = p.confidence >= 80 && user.overall >= 80 ? 2 : -5;
    chemistryDelta = p.leadership >= 78 ? 0 : -4;
    summary = 'Made the case for greater offensive freedom; staff will judge your next stretch closely on efficiency.';
  }

  target.resolved = true;
  target.resolutionNote = summary;
  state.myPlayer.coachTrust = Math.max(10, Math.min(100, state.myPlayer.coachTrust + coachTrustDelta));
  if (state.careerLife) {
    state.careerLife.teamChemistry = Math.max(10, Math.min(100, state.careerLife.teamChemistry + chemistryDelta));
  }
  const evolved = evolvePersonalityFromEvent(p, 'coach_conflict_resolved');
  user.personalityProfile = evolved.updated;

  return { summary, coachTrustDelta, chemistryDelta };
}
