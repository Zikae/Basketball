import {
  CoachingStyle,
  Player,
  PlayerOffensiveRole,
  RoleMasteryKey,
  SimPlayerTendencies,
} from '../../types/basketball';
import { blendTendencyProfileIntoSim } from '../player/tendenciesEngine';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export interface PlayerIdentityProfile {
  role: PlayerOffensiveRole;
  secondaryRole: PlayerOffensiveRole;
  tendencies: SimPlayerTendencies;
  creationScore: number;
  playmakingScore: number;
  scoringScore: number;
  interiorScoringScore: number;
  reboundingScore: number;
  perimeterDefScore: number;
  rimProtectionScore: number;
}

export interface PlayerIdentityDNACard {
  primaryRole: PlayerOffensiveRole;
  secondaryRole: PlayerOffensiveRole;
  tendencyProvenance: 'verified_real_world' | 'estimated_baseline' | 'generated_fictional' | 'evolved_simulated';
  signatureStrengths: { label: string; detail: string; rating: number }[];
  exploitableWeaknesses: { label: string; detail: string; rating: number }[];
  preferredZones: { label: string; sharePct: number }[];
  paceProfile: 'Fast Push' | 'Balanced Tempo' | 'Half-Court Deliberate';
  pressureResponse: 'Clutch Closer' | 'Steady Under Pressure' | 'Developing Composure';
  consistencyProfile: 'Metronomic' | 'Reliable' | 'Streaky Scorer';
  leadershipStyle: 'Vocal Floor General' | 'Lead-by-Example Veteran' | 'Quiet Professional' | 'Emerging Voice';
  offBallBehavior: string;
  passingProfile: string;
  defensiveProfile: string;
  reboundingProfile: string;
  roleMastery: { role: RoleMasteryKey; level: number; tier: 'Novice' | 'Competent' | 'Proficient' | 'Master' }[];
  fitAnalysis: {
    individualOverall: number;
    currentFormDelta: number;
    roleFit: number;
    schemeFit: number;
    lineupFit: number;
    teamValueGrade: string;
  };
}

/**
 * Classifies a player's offensive initiator role and individualized basketball tendencies purely from
 * attributes, archetype, position, and physical dimensions — zero hardcoded player stat outputs.
 */
export function derivePlayerIdentity(player: Player): PlayerIdentityProfile {
  const a = player.attributes;
  const pos = player.position;
  const arch = (player.archetype || '').toLowerCase();

  // Balanced scoring score (measures perimeter AND interior/post scoring equally — no guard bias)
  const perimeterScoring =
    a.threePointShot * 0.3 +
    a.midRangeShot * 0.24 +
    a.offDribbleShooting * 0.22 +
    a.drivingLayup * 0.14 +
    a.drawFoul * 0.1;

  const interiorScoringScore =
    a.closeShot * 0.28 +
    a.postControl * 0.22 +
    a.drivingLayup * 0.18 +
    a.standingDunk * 0.12 +
    a.contactFinishing * 0.1 +
    a.drawFoul * 0.1;

  const scoringScore =
    Math.max(perimeterScoring, interiorScoringScore) * 0.56 +
    Math.min(perimeterScoring, interiorScoringScore) * 0.24 +
    a.offensiveIQ * 0.12 +
    a.shotSelection * 0.08;

  const creationScore =
    a.ballHandle * 0.26 +
    a.speedWithBall * 0.14 +
    a.offDribbleShooting * 0.22 +
    a.passVision * 0.16 +
    a.shotSelection * 0.1 +
    a.offensiveIQ * 0.12;

  const playmakingScore =
    a.passVision * 0.31 +
    a.passAccuracy * 0.25 +
    a.passingIQ * 0.18 +
    a.courtVision * 0.15 +
    a.ballHandle * 0.06 +
    a.offensiveIQ * 0.05;

  const reboundingScore =
    a.defensiveRebound * 0.36 +
    a.offensiveRebound * 0.2 +
    a.boxout * 0.18 +
    a.reboundingIQ * 0.14 +
    a.strength * 0.07 +
    a.vertical * 0.05;

  const perimeterDefScore =
    a.perimeterDefense * 0.32 +
    a.steal * 0.24 +
    a.lateralQuickness * 0.18 +
    a.defensiveAwareness * 0.14 +
    a.defensiveIQ * 0.06 +
    a.helpDefense * 0.06;

  const rimProtectionScore =
    a.block * 0.4 +
    a.interiorDefense * 0.35 +
    a.vertical * 0.12 +
    a.strength * 0.08 +
    a.helpDefense * 0.05;

  // Determine Explicit Initiator / Offensive Role organically from attributes & archetype
  let role: PlayerOffensiveRole = player.simRole ?? 'Low-Usage Role Player';

  if (!player.simRole) {
    const isBig = pos === 'C' || pos === 'PF';
    const isGuard = pos === 'PG' || pos === 'SG';
    const elitePlaymaker = playmakingScore >= 86 && a.passVision >= 86;
    const passOverScore = playmakingScore - scoringScore;

    if (isBig && (arch.includes('playmaking') || (playmakingScore >= 83 && a.passVision >= 83))) {
      role = a.postControl >= 84 && playmakingScore < 89 ? 'Post Hub' : 'Playmaking Center';
    } else if (
      (pos === 'SF' || pos === 'PF') &&
      (arch.includes('point_forward') || arch.includes('point forward') || (playmakingScore >= 82 && creationScore >= 81))
    ) {
      role = 'Point Forward';
    } else if (
      isGuard &&
      a.threePointShot >= 91 &&
      a.stamina >= 86 &&
      a.passVision < 89 &&
      scoringScore > playmakingScore + 2.5
    ) {
      // Off-ball movement gravity shooters (e.g. Curry-type) create via screens/relocations rather than 11 APG heliocentric passing
      role = 'Off-Ball Movement Shooter';
    } else if (
      !isBig &&
      elitePlaymaker &&
      creationScore >= 86 &&
      scoringScore >= 84 &&
      (arch.includes('engine') || arch.includes('two_way_playmaker') || a.passVision >= 89)
    ) {
      role = 'Heliocentric Engine';
    } else if (
      pos === 'PG' &&
      (arch.includes('floor_general') || arch.includes('pass_first') || (playmakingScore >= 83 && passOverScore >= -1.5))
    ) {
      role = 'Lead Point Guard';
    } else if (
      isGuard &&
      scoringScore >= 82 &&
      (pos === 'PG' || creationScore >= 81) &&
      scoringScore > playmakingScore + 1.5
    ) {
      role = a.offDribbleShooting >= 87 && a.midRangeShot >= 86 ? 'Isolation Scorer' : 'Scoring Point Guard';
    } else if (pos === 'PG' && playmakingScore >= 78) {
      role = creationScore >= 80 ? 'Pick-and-Roll Creator' : 'Primary Ball Handler';
    } else if (isBig && interiorScoringScore >= 84 && scoringScore >= 83) {
      role = a.postControl >= 80 || pos === 'C' ? 'Post Scorer' : 'Primary Scoring Option';
    } else if (scoringScore >= 84 && (creationScore >= 78 || interiorScoringScore >= 84)) {
      role =
        a.offDribbleShooting >= 86 || a.midRangeShot >= 87
          ? 'Isolation Scorer'
          : 'Primary Scoring Option';
    } else if (isBig && a.threePointShot >= 78 && a.standingDunk < 88) {
      role = 'Stretch Big';
    } else if (isBig && (arch.includes('post') || (a.postControl >= 80 && a.closeShot >= 82))) {
      role = 'Post Scorer';
    } else if (isBig && (a.standingDunk >= 80 || arch.includes('rim') || arch.includes('paint') || arch.includes('glass'))) {
      role = 'Rim Runner';
    } else if (a.drivingLayup >= 83 && a.drivingDunk >= 79 && a.threePointShot < 82) {
      role = 'Slasher';
    } else if (scoringScore >= 78 && creationScore >= 74) {
      role = 'Secondary Creator';
    } else if (a.threePointShot >= 79 && a.shotSelection >= 75 && creationScore < 76) {
      role = 'Catch-and-Shoot Specialist';
    } else if ((perimeterDefScore >= 81 || rimProtectionScore >= 83) && scoringScore < 76) {
      role = 'Defensive Specialist';
    } else if (playmakingScore >= 75 && a.basketballIQ >= 78) {
      role = 'Connector';
    } else if (isBig && a.closeShot >= 75) {
      role = 'Low-Usage Finisher';
    } else {
      role = 'Low-Usage Role Player';
    }
  }

  // Secondary role derivation for Identity DNA Card
  let secondaryRole: PlayerOffensiveRole = 'Connector';
  if (role !== 'Defensive Specialist' && (perimeterDefScore >= 83 || rimProtectionScore >= 84)) {
    secondaryRole = 'Defensive Specialist';
  } else if (role !== 'Catch-and-Shoot Specialist' && a.threePointShot >= 83) {
    secondaryRole = 'Catch-and-Shoot Specialist';
  } else if (role !== 'Slasher' && a.drivingLayup >= 83 && a.drivingDunk >= 78) {
    secondaryRole = 'Slasher';
  } else if (role !== 'Post Scorer' && (pos === 'C' || pos === 'PF') && a.postControl >= 78) {
    secondaryRole = 'Post Scorer';
  } else if (role !== 'Secondary Creator' && playmakingScore >= 78) {
    secondaryRole = 'Secondary Creator';
  } else if (role !== 'Rim Runner' && (pos === 'C' || pos === 'PF')) {
    secondaryRole = 'Rim Runner';
  }

  // Derive normalized shot zone tendencies from attributes & role
  const isBig = pos === 'C' || pos === 'PF';
  const threeSkill = a.threePointShot * 0.65 + a.shotSelection * 0.2 + a.offDribbleShooting * 0.15;
  const midSkill = a.midRangeShot * 0.65 + a.offDribbleShooting * 0.25 + a.shotSelection * 0.1;
  const rimSkill = a.drivingLayup * 0.4 + a.drivingDunk * 0.25 + a.standingDunk * 0.15 + a.closeShot * 0.2;

  let rimWeight = clamp(0.16 + (rimSkill - 65) * 0.0085 + (pos === 'C' ? 0.18 : pos === 'PF' ? 0.08 : 0), 0.08, 0.56);
  let paintWeight = clamp(0.08 + (a.closeShot - 68) * 0.004 + (isBig ? 0.07 : 0.01), 0.04, 0.28);
  let shortMidWeight = clamp(0.05 + (midSkill - 70) * 0.0045, 0.02, 0.22);
  let longMidWeight = clamp(0.04 + (midSkill - 72) * 0.0042, 0.01, 0.19);
  let cornerThreeWeight = clamp(0.08 + (a.threePointShot - 65) * 0.0042 + (pos === 'SF' || pos === 'SG' ? 0.04 : 0), 0.01, 0.26);
  let aboveBreakThreeWeight = clamp(
    0.14 + (threeSkill - 66) * 0.0085 + (pos === 'PG' || pos === 'SG' ? 0.07 : pos === 'C' ? -0.09 : 0),
    0.01,
    0.46,
  );

  // If player truly cannot shoot 3s (e.g., traditional rim runner), collapse 3PT share naturally
  if (a.threePointShot < 58) {
    cornerThreeWeight = 0.002;
    aboveBreakThreeWeight = 0.002;
    rimWeight += 0.26;
    paintWeight += 0.14;
  } else if (a.threePointShot < 66) {
    cornerThreeWeight *= 0.16;
    aboveBreakThreeWeight *= 0.12;
    rimWeight += 0.15;
    paintWeight += 0.08;
  } else if (a.threePointShot < 72) {
    cornerThreeWeight *= 0.52;
    aboveBreakThreeWeight *= 0.44;
    rimWeight += 0.07;
  }

  // Role-specific shot profile refinements
  if (role === 'Catch-and-Shoot Specialist') {
    cornerThreeWeight *= 1.55;
    aboveBreakThreeWeight *= 1.35;
    shortMidWeight *= 0.55;
    longMidWeight *= 0.55;
    rimWeight *= 0.72;
  } else if (role === 'Off-Ball Movement Shooter') {
    cornerThreeWeight *= 1.25;
    aboveBreakThreeWeight *= 1.55;
    rimWeight *= 0.85;
  } else if (role === 'Rim Runner' || role === 'Low-Usage Finisher') {
    rimWeight *= 1.65;
    paintWeight *= 1.3;
    cornerThreeWeight *= 0.2;
    aboveBreakThreeWeight *= 0.15;
    shortMidWeight *= 0.4;
    longMidWeight *= 0.25;
  } else if (role === 'Stretch Big') {
    cornerThreeWeight *= 1.3;
    aboveBreakThreeWeight *= 1.45;
    rimWeight *= 0.88;
  } else if (role === 'Slasher') {
    rimWeight *= 1.45;
    paintWeight *= 1.2;
    longMidWeight *= 0.6;
  } else if (role === 'Isolation Scorer') {
    shortMidWeight *= 1.35;
    longMidWeight *= 1.3;
    aboveBreakThreeWeight *= 1.15;
  } else if (role === 'Post Scorer' || role === 'Post Hub' || role === 'Playmaking Center') {
    paintWeight *= 1.45;
    shortMidWeight *= 1.25;
    rimWeight *= 1.15;
  }

  const zoneSum =
    rimWeight + paintWeight + shortMidWeight + longMidWeight + cornerThreeWeight + aboveBreakThreeWeight;

  const baseTendencies: SimPlayerTendencies = {
    rimRate: rimWeight / zoneSum,
    paintRate: paintWeight / zoneSum,
    shortMidRate: shortMidWeight / zoneSum,
    longMidRate: longMidWeight / zoneSum,
    cornerThreeRate: cornerThreeWeight / zoneSum,
    aboveBreakThreeRate: aboveBreakThreeWeight / zoneSum,
    catchAndShootBias: clamp(
      role === 'Catch-and-Shoot Specialist' || role === 'Stretch Big' || role === 'Low-Usage Role Player'
        ? 0.78
        : role === 'Off-Ball Movement Shooter'
        ? 0.64
        : role === 'Heliocentric Engine' || role === 'Isolation Scorer'
        ? 0.24
        : role === 'Lead Point Guard' || role === 'Scoring Point Guard' || role === 'Primary Ball Handler' || role === 'Pick-and-Roll Creator'
        ? 0.34
        : 0.54,
      0.15,
      0.9,
    ),
    pullUpBias: clamp(
      0.15 +
        (a.offDribbleShooting - 68) * 0.015 +
        (role === 'Heliocentric Engine' ||
        role === 'Isolation Scorer' ||
        role === 'Scoring Point Guard' ||
        role === 'Pick-and-Roll Creator'
          ? 0.24
          : role === 'Off-Ball Movement Shooter'
          ? 0.16
          : 0),
      0.04,
      0.78,
    ),
    passFirst: clamp(
      0.16 +
        (playmakingScore - 68) * 0.016 +
        (role === 'Lead Point Guard' || role === 'Playmaking Center'
          ? 0.24
          : role === 'Heliocentric Engine' || role === 'Point Forward' || role === 'Post Hub'
          ? 0.16
          : role === 'Scoring Point Guard' || role === 'Off-Ball Movement Shooter'
          ? -0.06
          : 0),
      0.08,
      0.9,
    ),
    isoTendency: clamp(
      0.08 +
        (creationScore - 72) * 0.014 +
        (role === 'Isolation Scorer'
          ? 0.25
          : role === 'Heliocentric Engine' || role === 'Primary Scoring Option' || role === 'Scoring Point Guard'
          ? 0.16
          : 0),
      0.03,
      0.58,
    ),
    pnrTendency: clamp(
      0.12 +
        (a.ballHandle - 68) * 0.014 +
        (role === 'Pick-and-Roll Creator' ||
        role === 'Lead Point Guard' ||
        role === 'Primary Ball Handler' ||
        role === 'Heliocentric Engine'
          ? 0.26
          : role === 'Scoring Point Guard'
          ? 0.18
          : 0),
      0.04,
      0.66,
    ),
    postBias: clamp(
      (a.postControl - 66) * 0.016 +
        (role === 'Post Scorer' ? 0.36 : role === 'Playmaking Center' || role === 'Post Hub' ? 0.28 : 0),
      0.02,
      0.64,
    ),
    transitionBias: clamp(0.12 + (a.speed + a.acceleration - 140) * 0.004, 0.06, 0.34),
    reboundCrash: clamp(
      0.28 +
        (reboundingScore - 65) * 0.014 +
        (pos === 'C' ? 0.2 : pos === 'PF' ? 0.12 : pos === 'SF' ? 0.02 : -0.06),
      0.12,
      0.94,
    ),
    defensiveGamble: clamp(0.16 + (a.steal - 70) * 0.015 - (a.discipline - 75) * 0.005, 0.05, 0.72),
    usagePreference: clamp(
      0.24 +
        (scoringScore - 68) * 0.015 +
        (Math.max(creationScore, interiorScoringScore) - 70) * 0.007 +
        (role === 'Heliocentric Engine' ||
        role === 'Primary Scoring Option' ||
        role === 'Isolation Scorer' ||
        role === 'Post Scorer'
          ? 0.18
          : role === 'Scoring Point Guard' || role === 'Off-Ball Movement Shooter' || role === 'Point Forward'
          ? 0.14
          : role === 'Low-Usage Role Player' || role === 'Defensive Specialist' || role === 'Low-Usage Finisher'
          ? -0.14
          : 0),
      0.12,
      0.92,
    ),
    riskTolerance: clamp(0.25 + (100 - a.shotSelection) * 0.008 + (a.offDribbleShooting - 75) * 0.006, 0.1, 0.8),
    offBallMovement: clamp(
      0.25 + (a.threePointShot + a.stamina - 140) * 0.006 + (role === 'Off-Ball Movement Shooter' ? 0.24 : 0),
      0.12,
      0.92,
    ),
    helpDefenseTendency: clamp(0.25 + (a.helpDefense + a.defensiveIQ - 140) * 0.008, 0.12, 0.88),
    contestDiscipline: clamp(0.35 + (a.discipline + a.defensiveIQ - 140) * 0.008, 0.18, 0.92),
  };

  // Bridge Part 10 Tendencies 2.0 + Personality into simulation tendencies when present
  const blendedBase = player.tendencyProfile
    ? blendTendencyProfileIntoSim(
        baseTendencies,
        player.tendencyProfile,
        player.attributes,
        player.personalityProfile,
      )
    : baseTendencies;

  // Merge any explicit player-specific tendency overrides (re-normalizing shot zones if customized)
  const merged: SimPlayerTendencies = {
    ...blendedBase,
    ...(player.simTendencies ?? {}),
  };

  const zSum =
    merged.rimRate +
    merged.paintRate +
    merged.shortMidRate +
    merged.longMidRate +
    merged.cornerThreeRate +
    merged.aboveBreakThreeRate;
  if (zSum > 0 && Math.abs(zSum - 1) > 0.001) {
    merged.rimRate /= zSum;
    merged.paintRate /= zSum;
    merged.shortMidRate /= zSum;
    merged.longMidRate /= zSum;
    merged.cornerThreeRate /= zSum;
    merged.aboveBreakThreeRate /= zSum;
  }

  return {
    role,
    secondaryRole,
    tendencies: merged,
    creationScore,
    playmakingScore,
    scoringScore,
    interiorScoringScore,
    reboundingScore,
    perimeterDefScore,
    rimProtectionScore,
  };
}

/**
 * Computes bounded role mastery (0..100) across the 14 tactical basketball roles, blending
 * baseline attribute competency + saved career experience + Basketball IQ.
 */
export function computePlayerRoleMastery(
  player: Player,
): { role: RoleMasteryKey; level: number; tier: 'Novice' | 'Competent' | 'Proficient' | 'Master' }[] {
  const a = player.attributes;
  const expBoost = clamp(player.nbaExperience * 1.1 + (player.seasonStats?.gamesPlayed ?? 0) * 0.04, 0, 12);
  const saved = player.roleMastery ?? {};

  const raw: [RoleMasteryKey, number][] = [
    ['Primary Ball Handler', a.ballHandle * 0.4 + a.passVision * 0.3 + a.ballSecurity * 0.2 + a.basketballIQ * 0.1],
    ['Secondary Creator', a.offDribbleShooting * 0.3 + a.passAccuracy * 0.3 + a.ballHandle * 0.25 + a.offensiveIQ * 0.15],
    ['Off-Ball Shooter', a.threePointShot * 0.45 + a.shotSelection * 0.25 + a.stamina * 0.15 + a.offensiveIQ * 0.15],
    ['Slasher', a.drivingLayup * 0.35 + a.drivingDunk * 0.25 + a.speed * 0.2 + a.contactFinishing * 0.2],
    ['Pick-and-Roll Handler', a.ballHandle * 0.3 + a.passingIQ * 0.3 + a.midRangeShot * 0.2 + a.courtVision * 0.2],
    ['Roll Man', a.standingDunk * 0.3 + a.closeShot * 0.3 + a.hands * 0.2 + a.vertical * 0.2],
    ['Pop Big', a.threePointShot * 0.4 + a.midRangeShot * 0.25 + a.shotSelection * 0.2 + a.offensiveIQ * 0.15],
    ['Post Scorer', a.postControl * 0.4 + a.closeShot * 0.3 + a.strength * 0.2 + a.offensiveIQ * 0.1],
    ['Wing Stopper', a.perimeterDefense * 0.4 + a.lateralQuickness * 0.25 + a.defensiveAwareness * 0.2 + a.strength * 0.15],
    ['Point-of-Attack Defender', a.perimeterDefense * 0.35 + a.lateralQuickness * 0.3 + a.steal * 0.2 + a.stamina * 0.15],
    ['Help Defender', a.helpDefense * 0.4 + a.defensiveIQ * 0.3 + a.defensiveAwareness * 0.2 + a.agility * 0.1],
    ['Rim Protector', a.block * 0.4 + a.interiorDefense * 0.35 + a.vertical * 0.15 + a.discipline * 0.1],
    ['Rebounder', a.defensiveRebound * 0.35 + a.offensiveRebound * 0.25 + a.boxout * 0.25 + a.reboundingIQ * 0.15],
    ['Connector', a.basketballIQ * 0.35 + a.passingIQ * 0.3 + a.shotSelection * 0.2 + a.discipline * 0.15],
  ];

  return raw
    .map(([role, base]) => {
      const level = Math.round(clamp(saved[role] ?? base * 0.92 + expBoost * 0.55, 35, 99));
      const tier: 'Novice' | 'Competent' | 'Proficient' | 'Master' =
        level >= 88 ? 'Master' : level >= 76 ? 'Proficient' : level >= 64 ? 'Competent' : 'Novice';
      return { role, level, tier };
    })
    .sort((x, y) => y.level - x.level);
}

/**
 * Builds the complete Part 7 Player Identity DNA Card (signature strengths, exploitable weaknesses,
 * shot profile, role mastery, and individual vs role/scheme/lineup fit).
 */
export function buildPlayerIdentityDNACard(
  player: Player,
  teamCoachingStyle: CoachingStyle = 'Balanced',
  teammates: Player[] = [],
): PlayerIdentityDNACard {
  const id = derivePlayerIdentity(player);
  const a = player.attributes;
  const t = id.tendencies;

  // Signature Strengths (grounded strictly in attributes)
  const strengthPool: { label: string; detail: string; rating: number }[] = [
    {
      label: 'Three-Point Gravity',
      detail: 'Stretches defenses beyond the arc and punishes closeouts.',
      rating: Math.round(a.threePointShot * 0.7 + a.contestedShooting * 0.3),
    },
    {
      label: 'Rim Finishing & Contact',
      detail: 'Converts through traffic at the basket and draws shooting fouls.',
      rating: Math.round(a.drivingLayup * 0.4 + a.contactFinishing * 0.3 + a.closeShot * 0.3),
    },
    {
      label: 'Pick-and-Roll & Court Vision',
      detail: 'Reads help rotations early and delivers accurate advantage passes.',
      rating: Math.round(id.playmakingScore),
    },
    {
      label: 'Mid-Range Pull-Up Craft',
      detail: 'Creates reliable intermediate looks when defenses drop coverage.',
      rating: Math.round(a.midRangeShot * 0.6 + a.offDribbleShooting * 0.4),
    },
    {
      label: 'Interior Rim Deterrence',
      detail: 'Protects the restricted area with verticality, timing, and length.',
      rating: Math.round(id.rimProtectionScore),
    },
    {
      label: 'Perimeter Disruption',
      detail: 'Navigates screens, walls off drives, and pressures ball handlers.',
      rating: Math.round(id.perimeterDefScore),
    },
    {
      label: 'Glass Control & Boxouts',
      detail: 'Secures defensive possessions and generates second-chance tips.',
      rating: Math.round(id.reboundingScore),
    },
    {
      label: 'Post Footwork & Touch',
      detail: 'Punishes mismatches on the block with hooks, fades, and kickouts.',
      rating: Math.round(a.postControl * 0.55 + a.closeShot * 0.45),
    },
  ];
  const signatureStrengths = [...strengthPool].sort((x, y) => y.rating - x.rating).slice(0, 3);

  // Exploitable Weaknesses (lowest real attribute areas)
  const weaknessPool: { label: string; detail: string; rating: number }[] = [
    {
      label: 'Above-the-Break Spacing',
      detail: 'Defenses can sag off the perimeter and pack the paint.',
      rating: Math.round(a.threePointShot),
    },
    {
      label: 'Ball Security Under Traps',
      detail: 'Susceptible to aggressive blitzes and live-ball strips.',
      rating: Math.round(a.ballSecurity * 0.6 + a.ballHandle * 0.4),
    },
    {
      label: 'Lateral Perimeter Containment',
      detail: 'Quick guards can hunt switches on the perimeter.',
      rating: Math.round(a.perimeterDefense * 0.55 + a.lateralQuickness * 0.45),
    },
    {
      label: 'Interior Rim Protection',
      detail: 'Offers limited vertical contest resistance against paint attacks.',
      rating: Math.round(a.interiorDefense * 0.55 + a.block * 0.45),
    },
    {
      label: 'Free-Throw Conversion',
      detail: 'Opponents can afford physical fouls in late-clock situations.',
      rating: Math.round(a.freeThrow),
    },
    {
      label: 'Defensive Rebounding Boxout',
      detail: 'Can surrender offensive boards to physical crashers.',
      rating: Math.round(a.defensiveRebound * 0.6 + a.boxout * 0.4),
    },
  ];
  const exploitableWeaknesses = [...weaknessPool]
    .filter((w) => w.rating < 82)
    .sort((x, y) => x.rating - y.rating)
    .slice(0, 2);

  const preferredZones = [
    { label: 'Restricted Area', sharePct: Math.round(t.rimRate * 100) },
    { label: 'Non-RA Paint', sharePct: Math.round(t.paintRate * 100) },
    { label: 'Mid-Range', sharePct: Math.round((t.shortMidRate + t.longMidRate) * 100) },
    { label: 'Corner 3', sharePct: Math.round(t.cornerThreeRate * 100) },
    { label: 'Above-Break 3', sharePct: Math.round(t.aboveBreakThreeRate * 100) },
  ].sort((x, y) => y.sharePct - x.sharePct);

  const paceProfile =
    t.transitionBias >= 0.22 ? 'Fast Push' : t.transitionBias <= 0.12 ? 'Half-Court Deliberate' : 'Balanced Tempo';
  const pressureResponse =
    a.clutch >= 86 ? 'Clutch Closer' : a.clutch >= 74 ? 'Steady Under Pressure' : 'Developing Composure';
  const consistencyProfile =
    a.consistency >= 85 ? 'Metronomic' : a.consistency >= 74 ? 'Reliable' : 'Streaky Scorer';
  const leadershipStyle =
    a.leadership >= 86 && id.playmakingScore >= 78
      ? 'Vocal Floor General'
      : a.leadership >= 82
      ? 'Lead-by-Example Veteran'
      : a.discipline >= 80
      ? 'Quiet Professional'
      : 'Emerging Voice';

  // Compute Role Fit, Scheme Fit, and Lineup Fit cleanly separated from Individual OVR
  const roleMastery = computePlayerRoleMastery(player);
  const topMastery = roleMastery[0]?.level ?? 72;
  const roleFit = Math.round(clamp(topMastery * 0.65 + a.basketballIQ * 0.35, 50, 99));

  let schemeBonus = 0;
  if (teamCoachingStyle === 'Fast Pace') schemeBonus = (a.speed + a.stamina - 150) * 0.3;
  else if (teamCoachingStyle === 'Perimeter Oriented') schemeBonus = (a.threePointShot - 75) * 0.55;
  else if (teamCoachingStyle === 'Inside Oriented') schemeBonus = (id.interiorScoringScore - 75) * 0.55;
  else if (teamCoachingStyle === 'Motion Offense') schemeBonus = (a.passingIQ + a.basketballIQ - 150) * 0.35;
  else if (teamCoachingStyle === 'Pick-and-Roll Heavy') schemeBonus = (a.ballHandle + a.passingIQ - 148) * 0.28;
  else if (teamCoachingStyle === 'Switch-Heavy Defense' || teamCoachingStyle === 'Defensive Pressure') {
    schemeBonus = (id.perimeterDefScore - 75) * 0.45;
  }
  const schemeFit = Math.round(clamp(76 + schemeBonus, 52, 99));

  // Lineup fit: spacing & role complementarity with teammates
  const otherBallHandlers = teammates.filter(
    (tm) => tm.id !== player.id && (tm.position === 'PG' || tm.attributes.ballHandle >= 85),
  ).length;
  const overlapPenalty =
    (id.role === 'Heliocentric Engine' || id.role === 'Lead Point Guard') && otherBallHandlers >= 2 ? -6 : 0;
  const spacingBonus = a.threePointShot >= 80 ? 5 : a.threePointShot < 65 && player.position !== 'C' ? -5 : 0;
  const lineupFit = Math.round(clamp(78 + spacingBonus + overlapPenalty + (a.basketballIQ - 75) * 0.25, 54, 99));

  const avgFit = (roleFit + schemeFit + lineupFit) / 3;
  const teamValueGrade =
    avgFit >= 90 ? 'A+' : avgFit >= 84 ? 'A' : avgFit >= 78 ? 'B+' : avgFit >= 72 ? 'B' : avgFit >= 66 ? 'C+' : 'C';

  const tendencyProvenance =
    player.tendencyProvenance ??
    (player.dataProvenance === 'generated_fictional'
      ? 'generated_fictional'
      : (player.seasonStats?.gamesPlayed ?? 0) >= 15
      ? 'evolved_simulated'
      : 'estimated_baseline');

  return {
    primaryRole: id.role,
    secondaryRole: id.secondaryRole,
    tendencyProvenance,
    signatureStrengths,
    exploitableWeaknesses,
    preferredZones,
    paceProfile,
    pressureResponse,
    consistencyProfile,
    leadershipStyle,
    offBallBehavior:
      t.offBallMovement >= 0.62
        ? 'Relentless off-ball relocator and screen navigator'
        : t.catchAndShootBias >= 0.62
        ? 'Disciplined floor spacer ready on the catch'
        : 'Ball-dominant initiator who operates from live dribbles',
    passingProfile:
      t.passFirst >= 0.62
        ? 'High-volume playmaker who creates advantages for teammates'
        : t.passFirst >= 0.42
        ? 'Willing secondary connector who makes the extra swing pass'
        : 'Play-finisher who looks to score first inside the offense',
    defensiveProfile:
      id.rimProtectionScore >= 82
        ? 'Drop / help rim anchor who deters paint attacks'
        : id.perimeterDefScore >= 82
        ? 'Point-of-attack & passing-lane disruptor'
        : 'Positional team defender focused on schematic discipline',
    reboundingProfile:
      t.reboundCrash >= 0.68
        ? 'Aggressive glass cleaner on both ends of the floor'
        : t.reboundCrash >= 0.45
        ? 'Solid positional rebounder who secures long bounces'
        : 'Leaks out early in transition after teammates box out',
    roleMastery,
    fitAnalysis: {
      individualOverall: player.overall,
      currentFormDelta: Math.round(player.recentForm * 10) / 10,
      roleFit,
      schemeFit,
      lineupFit,
      teamValueGrade,
    },
  };
}
