import {
  AthleticAnomalyId,
  AttributeCeilingEntry,
  AttributeKey,
  BodyFrame,
  CareerCreationMode,
  Player,
  PlayerAttributes,
  Position,
} from '../../types/basketball';

export const ATTRIBUTE_CAP_MODEL_VERSION = '10.1.0';

export interface AthleticAnomalyDefinition {
  id: AthleticAnomalyId;
  name: string;
  tagline: string;
  rarity: 'Uncommon' | 'Rare' | 'Generational Outlier';
  allowedPositions: Position[];
  heightRangeInches?: [number, number];
  ceilingBoosts: Partial<Record<AttributeKey, number>>;
  ceilingTradeoffs: Partial<Record<AttributeKey, number>>;
  explanation: string;
}

export const ATHLETIC_ANOMALY_PROFILES: Record<AthleticAnomalyId, AthleticAnomalyDefinition> = {
  explosive_undersized_leaper: {
    id: 'explosive_undersized_leaper',
    name: 'Explosive Undersized Leaper',
    tagline: 'Elite vertical burst & dunk reach despite shorter stature (Spud Webb / Nate Robinson / Ja-style bounce)',
    rarity: 'Rare',
    allowedPositions: ['PG', 'SG'],
    heightRangeInches: [69, 76],
    ceilingBoosts: {
      drivingDunk: 20,
      vertical: 12,
      contactFinishing: 10,
      acceleration: 6,
      drivingLayup: 5,
    },
    ceilingTradeoffs: {
      postControl: -6,
      interiorDefense: -5,
      durability: -4,
      boxout: -4,
    },
    explanation: 'Rare two-foot and one-foot vertical pop unlocks high-flying dunk ceilings for a smaller guard, with added landing wear and lower interior bulk.',
  },
  power_small_guard: {
    id: 'power_small_guard',
    name: 'Power-Frame Small Guard',
    tagline: 'Compact, unusually strong lower body capable of absorbing contact and guarding up',
    rarity: 'Uncommon',
    allowedPositions: ['PG', 'SG'],
    heightRangeInches: [70, 77],
    ceilingBoosts: {
      strength: 16,
      contactFinishing: 10,
      boxout: 10,
      interiorDefense: 9,
      postControl: 8,
    },
    ceilingTradeoffs: {
      speed: -3,
      agility: -3,
      vertical: -3,
    },
    explanation: 'Thick core and lower-body strength let a compact guard bump wings off drives and finish through contact at the cost of slight top-end speed.',
  },
  long_limbed_wing_stopper: {
    id: 'long_limbed_wing_stopper',
    name: 'Long-Limbed Wing Disruptor',
    tagline: 'Extreme wingspan and hand-length disrupting passing lanes and weak-side shots',
    rarity: 'Rare',
    allowedPositions: ['SG', 'SF', 'PF'],
    ceilingBoosts: {
      steal: 10,
      block: 12,
      perimeterDefense: 8,
      defensiveRebound: 8,
      helpDefense: 8,
    },
    ceilingTradeoffs: {
      freeThrow: -4,
      offDribbleShooting: -3,
      ballSecurity: -3,
    },
    explanation: 'Extraordinary wing reach expands passing-lane and shot-contest ceilings, while longer levers slightly complicate compact shooting mechanics.',
  },
  giant_coordination: {
    id: 'giant_coordination',
    name: 'Giant Coordination & Handle',
    tagline: 'Rare guard-like handle and body control in a 6\'9"+ frame',
    rarity: 'Generational Outlier',
    allowedPositions: ['SF', 'PF', 'C'],
    heightRangeInches: [80, 90],
    ceilingBoosts: {
      ballHandle: 16,
      speedWithBall: 12,
      passVision: 10,
      offDribbleShooting: 9,
      agility: 8,
    },
    ceilingTradeoffs: {
      strength: -5,
      boxout: -4,
      durability: -4,
    },
    explanation: 'Uncommon neuromuscular coordination lets a tall forward or center operate on the perimeter, typically paired with a leaner, less immovable frame.',
  },
  mobile_seven_footer: {
    id: 'mobile_seven_footer',
    name: 'Mobile Seven-Footer',
    tagline: 'Fluid hip turn and open-floor speed at true center size',
    rarity: 'Rare',
    allowedPositions: ['PF', 'C'],
    heightRangeInches: [82, 90],
    ceilingBoosts: {
      speed: 14,
      lateralQuickness: 14,
      perimeterDefense: 12,
      acceleration: 10,
      agility: 10,
    },
    ceilingTradeoffs: {
      strength: -6,
      postControl: -4,
      boxout: -4,
    },
    explanation: 'Elite switchability and transition stride for a true seven-footer, trading away traditional heavy-post anchor mass.',
  },
  elite_touch_craft: {
    id: 'elite_touch_craft',
    name: 'Extraordinary Touch & Spatial Craft',
    tagline: 'Rare hand-eye coordination, floater touch, and deep shooting range',
    rarity: 'Uncommon',
    allowedPositions: ['PG', 'SG', 'SF', 'PF', 'C'],
    ceilingBoosts: {
      closeShot: 9,
      threePointShot: 8,
      midRangeShot: 8,
      freeThrow: 8,
      contestedShooting: 8,
      hands: 8,
    },
    ceilingTradeoffs: {
      drivingDunk: -4,
      standingDunk: -4,
      strength: -3,
    },
    explanation: 'Pure shooting and finishing touch raise finesse ceilings without relying on overpowering physical tools.',
  },
};

export interface PhysicalBuildInput {
  position: Position;
  heightInches: number;
  weightLbs: number;
  wingspanInches: number;
  standingReachInches: number;
  bodyFrame: BodyFrame;
  age: number;
  potential: number;
  athleticAnomaly?: AthleticAnomalyId | null;
  attributes: PlayerAttributes;
}

const ALL_ATTRIBUTE_KEYS: AttributeKey[] = [
  'closeShot', 'drivingLayup', 'drivingDunk', 'standingDunk', 'postControl', 'drawFoul', 'contactFinishing',
  'midRangeShot', 'threePointShot', 'freeThrow', 'shotSelection', 'contestedShooting', 'offDribbleShooting',
  'ballHandle', 'speedWithBall', 'passAccuracy', 'passVision', 'passingIQ', 'courtVision', 'hands', 'ballSecurity',
  'interiorDefense', 'perimeterDefense', 'steal', 'block', 'defensiveAwareness', 'helpDefense', 'defensiveConsistency', 'lateralQuickness',
  'offensiveRebound', 'defensiveRebound', 'boxout', 'reboundingIQ',
  'speed', 'acceleration', 'strength', 'vertical', 'stamina', 'agility', 'durability',
  'offensiveIQ', 'defensiveIQ', 'basketballIQ', 'clutch', 'consistency', 'discipline', 'leadership', 'workEthic',
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

const ceilingCache = new Map<string, Record<AttributeKey, AttributeCeilingEntry>>();

function buildCacheKey(input: PhysicalBuildInput, careerMode: CareerCreationMode): string {
  return [
    careerMode,
    input.position,
    input.heightInches,
    input.weightLbs,
    input.wingspanInches,
    input.standingReachInches,
    input.bodyFrame,
    input.potential,
    input.athleticAnomaly ?? 'none',
    Math.round(input.attributes.vertical / 5),
    Math.round(input.attributes.strength / 5),
    Math.round(input.attributes.speed / 5),
    Math.round(input.attributes.agility / 5),
  ].join('|');
}

export function clearBuildCeilingCache(): void {
  ceilingCache.clear();
}

/**
 * Centralized, explainable physical build ceiling calculator.
 * Uses standing reach, wingspan, height, weight/mass, body frame, athletic traits,
 * position, and rare anomalies — never crude height-only cutoffs.
 */
export function calculateAttributeCeilings(
  input: PhysicalBuildInput,
  careerMode: CareerCreationMode = 'STANDARD',
): Record<AttributeKey, AttributeCeilingEntry> {
  const cacheKey = buildCacheKey(input, careerMode);
  const cached = ceilingCache.get(cacheKey);
  if (cached) {
    // Refresh live current values while keeping cached ceilings
    const hydrated = {} as Record<AttributeKey, AttributeCeilingEntry>;
    for (const k of ALL_ATTRIBUTE_KEYS) {
      hydrated[k] = { ...cached[k], current: input.attributes[k] };
    }
    return hydrated;
  }

  const isCheat = careerMode === 'CHEAT_SANDBOX';
  const h = input.heightInches; // typical 69..89
  const w = input.weightLbs; // typical 160..295
  const wing = input.wingspanInches;
  const reach = input.standingReachInches || Math.round(h * 1.31 + (wing - h) * 0.25);
  const wingDelta = wing - h; // +0..+9 inches
  const frameStrengthBonus =
    input.bodyFrame === 'Burly' ? 6 : input.bodyFrame === 'Broad' ? 4 : input.bodyFrame === 'Solid' ? 2 : input.bodyFrame === 'Athletic' ? 0 : -4;
  const frameAgilityBonus =
    input.bodyFrame === 'Lean' ? 4 : input.bodyFrame === 'Athletic' ? 3 : input.bodyFrame === 'Solid' ? 0 : input.bodyFrame === 'Broad' ? -3 : -6;
  const anomaly = input.athleticAnomaly ? ATHLETIC_ANOMALY_PROFILES[input.athleticAnomaly] : null;

  // Approximate combined dunk reach: standing reach + vertical jump contribution
  const estVerticalInches = 24 + (input.attributes.vertical - 55) * 0.42; // ~24" to ~42"
  const maxTouchInches = reach + estVerticalInches; // 120" = 10'0" rim; 128"+ = effortless dunking

  const result = {} as Record<AttributeKey, AttributeCeilingEntry>;

  for (const key of ALL_ATTRIBUTE_KEYS) {
    let cap = 96;
    const limitingFactors: string[] = [];
    const developmentOpportunities: string[] = [];

    switch (key) {
      case 'drivingDunk': {
        // Driven by max touch height (reach + vertical), wingspan, and strength — NOT crude height cutoff alone
        const reachAboveRim = maxTouchInches - 120; // inches above 10-foot rim
        cap = 62 + reachAboveRim * 2.1 + wingDelta * 0.9 + (input.attributes.strength - 65) * 0.14;
        if (h <= 72 && input.attributes.vertical < 86 && input.athleticAnomaly !== 'explosive_undersized_leaper') {
          cap = Math.min(cap, 76);
          limitingFactors.push(`Standing reach (${Math.floor(reach / 12)}'${reach % 12}") & ordinary vertical limit above-rim dunk leverage`);
          developmentOpportunities.push('Elite vertical training or an Explosive Undersized Leaper anomaly can raise dunk ceiling');
        } else if (reachAboveRim < 8) {
          limitingFactors.push('Rim clearance relies heavily on momentum and vertical timing');
        } else {
          developmentOpportunities.push('Strong combined reach and vertical create reliable above-the-rim finishing');
        }
        break;
      }
      case 'standingDunk': {
        cap = 44 + (reach - 92) * 3.1 + wingDelta * 1.1 + frameStrengthBonus * 1.2 + (input.attributes.vertical - 65) * 0.25;
        if (reach < 100) {
          limitingFactors.push(`Standing reach (${reach}") restricts two-foot stationary dunks in traffic`);
        }
        break;
      }
      case 'drivingLayup':
      case 'closeShot': {
        cap = 93 + Math.min(5, wingDelta * 0.5) + (h >= 78 ? 2 : 0);
        developmentOpportunities.push('Touch, footwork, and angle creation scale cleanly regardless of size');
        break;
      }
      case 'contactFinishing': {
        cap = 82 + (w - 195) * 0.16 + frameStrengthBonus * 1.4 + (input.attributes.strength - 65) * 0.18;
        if (w < 185) limitingFactors.push(`Light frame (${w} lbs) absorbs heavy paint contact less effectively`);
        break;
      }
      case 'postControl': {
        cap = 76 + (h - 74) * 1.6 + (w - 195) * 0.14 + frameStrengthBonus * 1.5;
        if (h < 75 && w < 195) limitingFactors.push('Smaller frame limits deep low-post seal leverage against bigger defenders');
        break;
      }
      case 'speed':
      case 'acceleration': {
        cap = 98 - Math.max(0, h - 77) * 1.45 - Math.max(0, w - 210) * 0.16 + frameAgilityBonus * 1.1;
        if (h >= 83 || w >= 250) {
          limitingFactors.push(`Heavy/tall frame (${Math.floor(h / 12)}'${h % 12}", ${w} lbs) caps top-end burst vs smaller guards`);
        }
        break;
      }
      case 'agility':
      case 'lateralQuickness': {
        cap = 97 - Math.max(0, h - 76) * 1.55 - Math.max(0, w - 208) * 0.15 + frameAgilityBonus * 1.2;
        if (h >= 82) {
          limitingFactors.push('Higher center of gravity limits tight perimeter hip-turn quickness');
        }
        break;
      }
      case 'speedWithBall': {
        cap = 97 - Math.max(0, h - 76) * 1.75 - Math.max(0, w - 208) * 0.14 + frameAgilityBonus;
        if (h >= 82) limitingFactors.push('Higher dribble plane slows full-court live-ball burst');
        break;
      }
      case 'ballHandle': {
        cap = 98 - Math.max(0, h - 78) * 1.7 - Math.max(0, w - 225) * 0.08;
        if (h >= 83 && input.athleticAnomaly !== 'giant_coordination') {
          limitingFactors.push('Longer dribble distance creates natural handle vulnerability under ball pressure');
          developmentOpportunities.push('Giant Coordination anomaly or elite guard-skill focus unlocks higher handle');
        }
        break;
      }
      case 'strength': {
        cap = 78 + (w - 180) * 0.22 + frameStrengthBonus * 2.0 + (h - 74) * 0.45;
        if (w < 180 && input.bodyFrame === 'Lean') {
          limitingFactors.push(`Lean ${w} lb frame caps maximum raw functional strength without adding mass`);
        }
        break;
      }
      case 'vertical': {
        cap = 94 - Math.max(0, w - 235) * 0.22 - Math.max(0, h - 83) * 1.2 + (input.bodyFrame === 'Athletic' ? 3 : 0);
        if (w >= 255) limitingFactors.push(`High body mass (${w} lbs) places physical limits on max vertical leap`);
        break;
      }
      case 'interiorDefense': {
        cap = 68 + (h - 73) * 2.1 + wingDelta * 1.2 + (w - 190) * 0.14 + frameStrengthBonus * 1.2;
        if (h < 75) limitingFactors.push('Shorter standing reach limits contest height at the rim against bigs');
        break;
      }
      case 'block': {
        cap = 62 + (reach - 96) * 2.35 + wingDelta * 1.45 + (input.attributes.vertical - 70) * 0.22;
        if (reach < 101) limitingFactors.push(`Standing reach (${reach}") restricts rim-protection ceiling`);
        else developmentOpportunities.push('Length and reach support strong weak-side and rim shot-blocking');
        break;
      }
      case 'perimeterDefense': {
        cap = 96 - Math.max(0, h - 81) * 1.8 - Math.max(0, w - 235) * 0.14 + Math.min(4, wingDelta * 0.65);
        if (wingDelta >= 5) developmentOpportunities.push('Plus wingspan boosts perimeter contest & closeout coverage');
        break;
      }
      case 'steal': {
        cap = 92 + Math.min(6, wingDelta * 0.9) - Math.max(0, h - 82) * 1.4;
        if (wingDelta >= 5) developmentOpportunities.push('Long arms expand passing-lane deflection radius');
        break;
      }
      case 'offensiveRebound':
      case 'defensiveRebound': {
        cap = 72 + (h - 73) * 1.9 + wingDelta * 1.15 + (w - 190) * 0.11 + (input.attributes.vertical - 70) * 0.15;
        if (h < 75) limitingFactors.push('Smaller stature makes contested interior rebounding harder against frontcourts');
        break;
      }
      case 'boxout': {
        cap = 75 + (w - 185) * 0.19 + frameStrengthBonus * 1.8 + (h - 74) * 0.9;
        break;
      }
      case 'threePointShot':
      case 'midRangeShot':
      case 'freeThrow':
      case 'contestedShooting':
      case 'offDribbleShooting': {
        // Skill-driven: minimal physical ceiling penalty, slight mechanical tax only on extreme 7'1"+ / giant wingspan
        cap = 98 - Math.max(0, h - 85) * 1.1 - Math.max(0, wingDelta - 8) * 1.2;
        developmentOpportunities.push('Shooting is primarily skill- and repetition-driven rather than height-locked');
        break;
      }
      default: {
        // IQ, passing, awareness, stamina, durability, mental traits are broadly trainable across builds
        cap = 98;
        if (key === 'durability' && (h >= 86 || w >= 275)) {
          cap = 91;
          limitingFactors.push('Extreme size increases lower-body joint load over long seasons');
        }
        break;
      }
    }

    // Apply rare anomaly adjustments
    if (anomaly) {
      const boost = anomaly.ceilingBoosts[key] ?? 0;
      const tradeoff = anomaly.ceilingTradeoffs[key] ?? 0;
      cap += boost + tradeoff;
      if (boost > 0) {
        developmentOpportunities.push(`${anomaly.name} anomaly raises ceiling (+${boost})`);
      }
      if (tradeoff < 0) {
        limitingFactors.push(`${anomaly.name} physical trade-off (${tradeoff})`);
      }
    }

    const buildCeiling = isCheat ? 120 : clamp(cap, 45, 99);
    // Skill potential is distinct from physical build ceiling: bounded by player's overall potential band + attribute affinity
    const rawAttrPotential = clamp(
      Math.max(input.attributes[key], Math.min(buildCeiling, input.potential + (input.attributes[key] - 70) * 0.25 + 4)),
      45,
      buildCeiling,
    );

    result[key] = {
      key,
      current: input.attributes[key],
      potential: isCheat ? 120 : rawAttrPotential,
      buildCeiling,
      limitingFactors,
      developmentOpportunities,
      overriddenByCheat: isCheat,
    };
  }

  ceilingCache.set(cacheKey, result);
  return result;
}

export function getAttributeCeiling(
  input: PhysicalBuildInput,
  key: AttributeKey,
  careerMode: CareerCreationMode = 'STANDARD',
): AttributeCeilingEntry {
  return calculateAttributeCeilings(input, careerMode)[key];
}

/**
 * Enforces physical build ceilings on attributes in Standard Mode while leaving Cheat Mode unrestricted.
 * Never lowers legacy ratings if preserveExistingAboveCap is true.
 */
export function enforceStandardBuildCaps(
  input: PhysicalBuildInput,
  careerMode: CareerCreationMode,
  preserveExistingAboveCap = false,
): { attributes: PlayerAttributes; cappedKeys: AttributeKey[] } {
  const ceilings = calculateAttributeCeilings(input, careerMode);
  const next: PlayerAttributes = { ...input.attributes };
  const cappedKeys: AttributeKey[] = [];

  if (careerMode === 'CHEAT_SANDBOX') {
    return { attributes: next, cappedKeys };
  }

  for (const key of ALL_ATTRIBUTE_KEYS) {
    const cap = ceilings[key].buildCeiling;
    if (next[key] > cap && !preserveExistingAboveCap) {
      next[key] = cap;
      cappedKeys.push(key);
    }
  }
  return { attributes: next, cappedKeys };
}

/**
 * Summarizes the top physical build trade-offs for Character Creation 2.0 preview.
 */
export function summarizeBuildTradeoffs(input: PhysicalBuildInput, careerMode: CareerCreationMode = 'STANDARD'): string[] {
  const caps = calculateAttributeCeilings(input, careerMode);
  const notes: string[] = [];

  if (careerMode === 'CHEAT_SANDBOX') {
    notes.push('Cheat / Sandbox Mode active: physical build ceilings are unlocked and can be overridden freely.');
    return notes;
  }

  if (caps.drivingDunk.buildCeiling <= 78 && caps.speed.buildCeiling >= 90) {
    notes.push(
      `Your build offers high speed (${caps.speed.buildCeiling} cap) and ball handling (${caps.ballHandle.buildCeiling} cap), while standard-mode driving dunk (${caps.drivingDunk.buildCeiling} cap) is constrained by standing reach & vertical unless paired with an Explosive Undersized Leaper anomaly.`,
    );
  }
  if (caps.block.buildCeiling >= 90 && caps.lateralQuickness.buildCeiling <= 82) {
    notes.push(
      `Your length unlocks elite interior defense (${caps.interiorDefense.buildCeiling} cap) and shot-blocking (${caps.block.buildCeiling} cap), while lateral quickness (${caps.lateralQuickness.buildCeiling} cap) requires scheme protection on switches.`,
    );
  }
  if (caps.strength.buildCeiling <= 80 && caps.agility.buildCeiling >= 90) {
    notes.push(
      `A lighter, agile frame boosts perimeter burst (${caps.agility.buildCeiling} cap) with a modest raw strength ceiling (${caps.strength.buildCeiling} cap).`,
    );
  }
  if (input.athleticAnomaly) {
    const def = ATHLETIC_ANOMALY_PROFILES[input.athleticAnomaly];
    notes.push(`Athletic Anomaly (${def.name}): ${def.explanation}`);
  }
  if (notes.length === 0) {
    notes.push(
      `Balanced physical profile: ${caps.threePointShot.buildCeiling} shooting cap, ${caps.drivingDunk.buildCeiling} dunk cap, ${caps.perimeterDefense.buildCeiling} perimeter D cap, ${caps.interiorDefense.buildCeiling} interior D cap.`,
    );
  }
  return notes;
}

export function getPlayerBuildCeilings(player: Player, careerMode: CareerCreationMode = 'STANDARD') {
  return calculateAttributeCeilings(
    {
      position: player.position,
      heightInches: player.heightInches,
      weightLbs: player.weightLbs,
      wingspanInches: player.wingspanInches,
      standingReachInches: player.standingReachInches,
      bodyFrame: player.bodyFrame,
      age: player.age,
      potential: player.potential,
      athleticAnomaly: player.athleticAnomaly ?? null,
      attributes: player.attributes,
    },
    careerMode,
  );
}
