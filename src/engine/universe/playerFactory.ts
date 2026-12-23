import {
  BodyFrame,
  LeagueType,
  PlayerAttributes,
  Position,
} from '../../types/basketball';
import {
  DataProvenanceClass,
  UniversePlayer,
  WomensRatingContext,
} from '../../types/universe';
import { evaluateBadges } from '../../data/badges';
import { calculateOverallRating } from '../ratings/overall';

export interface UniversePlayerSeed {
  id: string;
  firstName: string;
  lastName: string;
  position: Position;
  secondaryPosition?: Position;
  age: number;
  heightInches: number;
  weightLbs: number;
  jerseyNumber: number;
  teamId: string;
  league: LeagueType;
  targetOvr: number;
  archetype: string;
  gender: 'M' | 'W';
  provenanceClass: DataProvenanceClass;
  universeRatingContext: WomensRatingContext;
  nationalityCode: string;
  secondaryNationalityCode?: string;
  naturalizedForCode?: string;
  eraTag?: string;
  accoladesSummary?: string[];
  /** Optional skill emphasis biases (-15..+18) */
  emphasis?: {
    three?: number;
    mid?: number;
    finishing?: number;
    playmaking?: number;
    defense?: number;
    rebounding?: number;
    athleticism?: number;
  };
  isUser?: boolean;
}

function clamp(v: number, lo = 35, hi = 99): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicJitter(key: string, spread = 4): number {
  const h = hashSeed(key);
  return ((h % (spread * 2 + 1)) - spread);
}

export function buildAttributesForTargetOvr(
  seed: UniversePlayerSeed,
): PlayerAttributes {
  const base = seed.targetOvr;
  const pos = seed.position;
  const e = seed.emphasis ?? {};
  const isGuard = pos === 'PG' || pos === 'SG';
  const isWing = pos === 'SG' || pos === 'SF';
  const isBig = pos === 'PF' || pos === 'C';
  const isCenter = pos === 'C';
  const j = (salt: string) => deterministicJitter(`${seed.id}_${salt}`, 3);

  const threeBias = (e.three ?? 0) + (isGuard ? 5 : isWing ? 3 : isCenter ? -16 : -6);
  const midBias = (e.mid ?? 0) + (isWing ? 4 : isGuard ? 2 : -2);
  const finBias = (e.finishing ?? 0) + (isBig ? 6 : 1);
  const playBias = (e.playmaking ?? 0) + (pos === 'PG' ? 11 : pos === 'SG' ? 2 : isBig ? -12 : -2);
  const defBias = (e.defense ?? 0);
  const rebBias = (e.rebounding ?? 0) + (isCenter ? 14 : pos === 'PF' ? 9 : isGuard ? -14 : -4);
  const athBias = (e.athleticism ?? 0);
  const dunkCap = seed.gender === 'W' ? 76 : 99;
  const dunkPenalty = seed.gender === 'W' ? -24 : 0;

  const attrs: PlayerAttributes = {
    closeShot: clamp(base + finBias + (isBig ? 5 : 0) + j('cs')),
    drivingLayup: clamp(base + finBias + (isGuard ? 4 : 0) + j('dl')),
    drivingDunk: clamp(base + finBias + athBias + dunkPenalty + (isBig ? 2 : -4) + j('dd'), 25, dunkCap),
    standingDunk: clamp(base + finBias + dunkPenalty + (isBig ? 8 : -14) + j('sd'), 25, dunkCap),
    postControl: clamp(base + (isBig ? 9 : -12) + finBias * 0.4 + j('pc')),
    drawFoul: clamp(base + finBias * 0.4 + j('df')),
    contactFinishing: clamp(base + finBias + (isBig ? 3 : 0) + j('cf')),

    midRangeShot: clamp(base + midBias + j('mr')),
    threePointShot: clamp(base + threeBias + j('3p')),
    freeThrow: clamp(base + (isGuard ? 6 : isCenter ? -8 : 2) + (e.three ?? 0) * 0.35 + j('ft')),
    shotSelection: clamp(base + 2 + j('ss')),
    contestedShooting: clamp(base + (threeBias + midBias) * 0.35 + j('ct')),
    offDribbleShooting: clamp(base + (isGuard ? 4 : isBig ? -10 : 1) + (e.mid ?? 0) * 0.4 + j('od')),

    ballHandle: clamp(base + playBias + (isGuard ? 6 : isBig ? -14 : 0) + j('bh')),
    speedWithBall: clamp(base + playBias * 0.7 + athBias * 0.5 + (isGuard ? 5 : isBig ? -14 : 0) + j('sb')),
    passAccuracy: clamp(base + playBias + j('pa')),
    passVision: clamp(base + playBias + (pos === 'PG' ? 4 : 0) + j('pv')),
    passingIQ: clamp(base + playBias + j('pi')),
    courtVision: clamp(base + playBias + j('cv')),
    hands: clamp(base + 2 + j('hn')),
    ballSecurity: clamp(base + playBias * 0.5 + j('bs')),

    interiorDefense: clamp(base + defBias + (isBig ? 10 : isGuard ? -12 : -2) + j('id')),
    perimeterDefense: clamp(base + defBias + (isGuard || isWing ? 6 : isCenter ? -10 : 0) + j('pd')),
    steal: clamp(base + defBias + (isGuard ? 5 : isCenter ? -8 : 2) + j('st')),
    block: clamp(base + defBias + (isCenter ? 12 : pos === 'PF' ? 7 : -14) + j('bk')),
    defensiveAwareness: clamp(base + defBias + 2 + j('da')),
    helpDefense: clamp(base + defBias + 1 + j('hd')),
    defensiveConsistency: clamp(base + defBias + 2 + j('dc')),
    lateralQuickness: clamp(base + defBias * 0.5 + athBias * 0.6 + (isGuard ? 5 : isCenter ? -10 : 0) + j('lq')),

    offensiveRebound: clamp(base + rebBias - 4 + j('or')),
    defensiveRebound: clamp(base + rebBias + 4 + j('dr')),
    boxout: clamp(base + rebBias + 2 + j('bo')),
    reboundingIQ: clamp(base + rebBias + 1 + j('ri')),

    speed: clamp(base + athBias + (isGuard ? 6 : isCenter ? -11 : 1) + j('sp')),
    acceleration: clamp(base + athBias + (isGuard ? 6 : isCenter ? -10 : 1) + j('ac')),
    strength: clamp(base + (isCenter ? 10 : pos === 'PF' ? 7 : isGuard ? -9 : 0) + j('str')),
    vertical: clamp(base + athBias + (seed.gender === 'W' ? -8 : 2) + j('vt')),
    stamina: clamp(base + 5 + j('stm')),
    agility: clamp(base + athBias + (isGuard ? 5 : isCenter ? -9 : 1) + j('ag')),
    durability: clamp(82 + j('dur'), 62, 97),

    offensiveIQ: clamp(base + 3 + j('oiq')),
    defensiveIQ: clamp(base + defBias * 0.6 + 2 + j('diq')),
    basketballIQ: clamp(base + 4 + j('biq')),
    clutch: clamp(base + (base >= 85 ? 5 : -1) + j('cl')),
    consistency: clamp(base + 3 + j('con')),
    discipline: clamp(base + 2 + j('dis')),
    leadership: clamp(base + (seed.age >= 26 ? 5 : -3) + j('ldr')),
    workEthic: clamp(base + 4 + j('we')),
  };

  // Calibrate uniformly toward targetOvr so ratings are internally consistent
  const currentOvr = calculateOverallRating(attrs, pos);
  const delta = seed.targetOvr - currentOvr;
  if (Math.abs(delta) >= 2) {
    const keys = Object.keys(attrs) as (keyof PlayerAttributes)[];
    for (const k of keys) {
      if (seed.gender === 'W' && (k === 'drivingDunk' || k === 'standingDunk')) continue;
      attrs[k] = clamp(attrs[k] + delta * 0.9, 32, 99);
    }
  }

  return attrs;
}

export function createUniversePlayer(seed: UniversePlayerSeed): UniversePlayer {
  const attributes = buildAttributesForTargetOvr(seed);
  const overall = calculateOverallRating(attributes, seed.position);
  const badges = evaluateBadges(attributes, seed.position);
  const bodyFrame: BodyFrame =
    seed.position === 'C'
      ? 'Broad'
      : seed.position === 'PF'
      ? 'Solid'
      : seed.position === 'PG'
      ? 'Lean'
      : 'Athletic';

  const potential = clamp(
    seed.age <= 22 ? Math.max(overall + 5, overall + 8) : seed.age <= 26 ? Math.max(overall + 2, overall) : overall,
    55,
    99,
  );

  const emptyStats = {
    gamesPlayed: 0,
    gamesStarted: 0,
    minutes: 0,
    points: 0,
    rebounds: 0,
    offensiveRebounds: 0,
    defensiveRebounds: 0,
    assists: 0,
    steals: 0,
    blocks: 0,
    turnovers: 0,
    fouls: 0,
    fgm: 0,
    fga: 0,
    tpm: 0,
    tpa: 0,
    ftm: 0,
    fta: 0,
    plusMinus: 0,
    doubleDoubles: 0,
    tripleDoubles: 0,
  };

  const dataProvenance: 'verified_real' | 'derived_estimate' | 'generated_fictional' =
    seed.provenanceClass === 'verified_real_world' || seed.provenanceClass === 'historical_verified'
      ? 'verified_real'
      : seed.provenanceClass === 'estimated_reconstructed'
      ? 'derived_estimate'
      : 'generated_fictional';

  return {
    id: seed.id,
    firstName: seed.firstName,
    lastName: seed.lastName,
    age: seed.age,
    heightInches: seed.heightInches,
    weightLbs: seed.weightLbs,
    wingspanInches: seed.heightInches + 3,
    standingReachInches: Math.round(seed.heightInches * 1.33),
    position: seed.position,
    secondaryPosition: seed.secondaryPosition ?? null,
    bodyFrame,
    preferredHand: 'Right',
    jerseyNumber: seed.jerseyNumber,
    nationality: seed.nationalityCode,
    nbaExperience: Math.max(0, seed.age - 19),
    archetype: seed.archetype,
    league: seed.league,
    teamId: seed.teamId,
    overall,
    potential,
    attributes,
    badges,
    fatigue: 0,
    recentForm: 0,
    injury: null,
    seasonStats: { ...emptyStats },
    careerStats: { ...emptyStats },
    dataProvenance,
    attributesProvenance: 'derived_estimate',
    isUser: seed.isUser,
    gender: seed.gender,
    provenanceClass: seed.provenanceClass,
    universeRatingContext: seed.universeRatingContext,
    nationalityCode: seed.nationalityCode,
    secondaryNationalityCode: seed.secondaryNationalityCode,
    naturalizedForCode: seed.naturalizedForCode,
    eraTag: seed.eraTag,
    accoladesSummary: seed.accoladesSummary,
    overseasClubId: null,
  };
}
