import {
  AttributeKey,
  CollegeTeam,
  NBATeam,
  Player,
  PlayerAttributes,
  Position,
} from '../../types/basketball';

/**
 * Position-specific attribute weight tables.
 * A Point Guard's overall weights playmaking/shooting/perimeter defense heavily,
 * whereas a Center's overall weights interior defense/rebounding/rim finishing/strength.
 */
const POSITION_WEIGHTS: Record<Position, Partial<Record<AttributeKey, number>>> = {
  PG: {
    ballHandle: 9,
    speedWithBall: 8,
    passAccuracy: 9,
    passVision: 9,
    passingIQ: 7,
    courtVision: 8,
    ballSecurity: 6,
    threePointShot: 9,
    midRangeShot: 6,
    offDribbleShooting: 6,
    drivingLayup: 7,
    freeThrow: 4,
    perimeterDefense: 8,
    steal: 6,
    lateralQuickness: 6,
    speed: 7,
    acceleration: 6,
    offensiveIQ: 7,
    basketballIQ: 6,
    stamina: 4,
    clutch: 4,
    shotSelection: 5,
    consistency: 4,
  },
  SG: {
    threePointShot: 10,
    midRangeShot: 9,
    offDribbleShooting: 7,
    contestedShooting: 6,
    shotSelection: 6,
    freeThrow: 5,
    drivingLayup: 8,
    drivingDunk: 7,
    closeShot: 5,
    contactFinishing: 5,
    ballHandle: 7,
    speedWithBall: 6,
    passAccuracy: 4,
    perimeterDefense: 9,
    steal: 6,
    lateralQuickness: 6,
    defensiveAwareness: 5,
    speed: 6,
    acceleration: 5,
    vertical: 5,
    offensiveIQ: 6,
    clutch: 5,
    consistency: 5,
  },
  SF: {
    threePointShot: 8,
    midRangeShot: 7,
    drivingLayup: 8,
    drivingDunk: 8,
    closeShot: 6,
    contactFinishing: 6,
    drawFoul: 5,
    ballHandle: 5,
    passAccuracy: 5,
    perimeterDefense: 9,
    interiorDefense: 6,
    defensiveAwareness: 7,
    helpDefense: 6,
    steal: 5,
    block: 4,
    defensiveRebound: 7,
    offensiveRebound: 4,
    speed: 6,
    strength: 6,
    vertical: 6,
    stamina: 5,
    basketballIQ: 6,
    consistency: 5,
  },
  PF: {
    closeShot: 9,
    drivingDunk: 7,
    standingDunk: 8,
    postControl: 7,
    contactFinishing: 7,
    drawFoul: 5,
    midRangeShot: 6,
    threePointShot: 6,
    interiorDefense: 10,
    perimeterDefense: 5,
    block: 9,
    helpDefense: 7,
    defensiveAwareness: 7,
    defensiveRebound: 10,
    offensiveRebound: 8,
    boxout: 8,
    reboundingIQ: 7,
    strength: 8,
    vertical: 6,
    stamina: 4,
    basketballIQ: 5,
    defensiveIQ: 6,
  },
  C: {
    closeShot: 10,
    standingDunk: 10,
    postControl: 8,
    contactFinishing: 7,
    drawFoul: 5,
    midRangeShot: 4,
    threePointShot: 3,
    passVision: 4,
    interiorDefense: 12,
    block: 11,
    helpDefense: 8,
    defensiveAwareness: 8,
    defensiveConsistency: 6,
    defensiveRebound: 11,
    offensiveRebound: 10,
    boxout: 10,
    reboundingIQ: 8,
    strength: 10,
    vertical: 5,
    stamina: 5,
    defensiveIQ: 7,
    basketballIQ: 5,
  },
};

export function calculateOverallRating(
  attrs: PlayerAttributes,
  position: Position,
  overdriveEnabled = false,
): number {
  const weights = POSITION_WEIGHTS[position];
  let weightedSum = 0;
  let totalWeight = 0;

  for (const [k, w] of Object.entries(weights)) {
    const key = k as AttributeKey;
    weightedSum += attrs[key] * (w ?? 0);
    totalWeight += w ?? 0;
  }

  // Add minor contribution from remaining general attributes so every upgrade matters
  let otherSum = 0;
  let otherCount = 0;
  for (const key of Object.keys(attrs) as AttributeKey[]) {
    if (!(key in weights)) {
      otherSum += attrs[key];
      otherCount++;
    }
  }

  const coreAvg = totalWeight > 0 ? weightedSum / totalWeight : 65;
  const generalAvg = otherCount > 0 ? otherSum / otherCount : coreAvg;
  const blended = coreAvg * 0.88 + generalAvg * 0.12;

  // Basketball curve: 82+ core translates smoothly up toward 99 OVR
  const curved = blended + Math.max(0, (blended - 70) * 0.24);
  const maxCap = overdriveEnabled ? 120 : 99;
  return Math.max(40, Math.min(maxCap, Math.round(curved)));
}

export function getTopWeightedAttributesForPosition(
  position: Position,
  limit = 6,
): { key: AttributeKey; weight: number }[] {
  const weights = POSITION_WEIGHTS[position];
  return (Object.entries(weights) as [AttributeKey, number][])
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([key, weight]) => ({ key, weight }));
}

export function formatHeight(inches: number): string {
  const ft = Math.floor(inches / 12);
  const rem = Math.round(inches % 12);
  return `${ft}'${rem}"`;
}

/**
 * Physical basketball consequences (height, wingspan, weight):
 * Height & wingspan aid rim protection, rebounding, and finishing reach,
 * while excess mass slightly taxes perimeter agility & quickness.
 */
export function getPhysicalModifiers(player: Pick<Player, 'heightInches' | 'wingspanInches' | 'weightLbs' | 'position'>) {
  const idealHeight: Record<Position, number> = { PG: 75, SG: 77, SF: 80, PF: 82, C: 84 };
  const hDelta = player.heightInches - idealHeight[player.position];
  const wingBonus = (player.wingspanInches - player.heightInches - 3) * 0.6;
  const massFactor = (player.weightLbs - 215) / 35;

  return {
    rimDefenseMod: hDelta * 0.9 + wingBonus * 1.1,
    reboundMod: hDelta * 1.1 + wingBonus * 0.9 + massFactor * 0.7,
    finishingMod: hDelta * 0.5 + wingBonus * 0.5,
    perimeterAgilityMod: -Math.max(0, hDelta) * 0.5 - Math.max(0, massFactor) * 0.6,
  };
}

/**
 * Recalculates a team's overall, offensive, and defensive ratings directly from its actual roster.
 */
export function calculateTeamRatingsFromRoster(roster: Player[]): {
  teamOverall: number;
  offStrength: number;
  defStrength: number;
} {
  if (roster.length === 0) {
    return { teamOverall: 65, offStrength: 65, defStrength: 65 };
  }
  const available = roster.filter((p) => !p.injury);
  const pool = available.length >= 5 ? available : roster;
  const sorted = [...pool].sort((a, b) => b.overall - a.overall);
  const starters = sorted.slice(0, 5);
  const bench = sorted.slice(5, 10);

  const avg = (arr: number[]) => (arr.length ? arr.reduce((s, n) => s + n, 0) / arr.length : 65);

  const starterOvr = avg(starters.map((p) => p.overall));
  const benchOvr = bench.length ? avg(bench.map((p) => p.overall)) : starterOvr - 6;

  const offPlayerScore = (p: Player) =>
    p.attributes.threePointShot * 0.22 +
    p.attributes.midRangeShot * 0.14 +
    p.attributes.drivingLayup * 0.16 +
    p.attributes.closeShot * 0.14 +
    p.attributes.passAccuracy * 0.12 +
    p.attributes.ballHandle * 0.1 +
    p.attributes.offensiveIQ * 0.12;

  const defPlayerScore = (p: Player) =>
    p.attributes.perimeterDefense * 0.22 +
    p.attributes.interiorDefense * 0.22 +
    p.attributes.defensiveAwareness * 0.18 +
    p.attributes.helpDefense * 0.12 +
    p.attributes.steal * 0.08 +
    p.attributes.block * 0.08 +
    p.attributes.defensiveRebound * 0.1;

  const offRaw =
    avg(starters.map(offPlayerScore)) * 0.78 +
    (bench.length ? avg(bench.map(offPlayerScore)) : avg(starters.map(offPlayerScore)) - 5) * 0.22;
  const defRaw =
    avg(starters.map(defPlayerScore)) * 0.78 +
    (bench.length ? avg(bench.map(defPlayerScore)) : avg(starters.map(defPlayerScore)) - 5) * 0.22;

  const teamOverall = Math.round(starterOvr * 0.78 + benchOvr * 0.22);
  const offStrength = Math.max(55, Math.min(99, Math.round(offRaw + 5)));
  const defStrength = Math.max(55, Math.min(99, Math.round(defRaw + 5)));

  return { teamOverall, offStrength, defStrength };
}

export function refreshAllTeamRatings(
  players: Record<string, Player>,
  collegeTeams: Record<string, CollegeTeam>,
  nbaTeams: Record<string, NBATeam>,
): void {
  const byTeam: Record<string, Player[]> = {};
  for (const p of Object.values(players)) {
    if (!byTeam[p.teamId]) byTeam[p.teamId] = [];
    byTeam[p.teamId].push(p);
  }
  for (const t of Object.values(collegeTeams)) {
    const r = calculateTeamRatingsFromRoster(byTeam[t.id] ?? []);
    t.teamOverall = r.teamOverall;
    t.offStrength = r.offStrength;
    t.defStrength = r.defStrength;
  }
  for (const t of Object.values(nbaTeams)) {
    const r = calculateTeamRatingsFromRoster(byTeam[t.id] ?? []);
    t.teamOverall = r.teamOverall;
    t.offStrength = r.offStrength;
    t.defStrength = r.defStrength;
  }
}
