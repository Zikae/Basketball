import {
  CoachingStyle,
  CompetitionRulesetId,
  DefensiveScheme,
  GameBoxScore,
  GameHighlight,
  LeagueType,
  OffensiveActionType,
  PlayByPlayEvent,
  Player,
  PlayerBoxScore,
  PlayerOffensiveRole,
  PlayerShotBreakdown,
  PlayerTendencies,
  Position,
  PregamePlan,
  ShotEvent,
  ShotZone,
  TeamBoxScore,
  TeamLineupOverride,
  TimelineMode,
} from '../../types/basketball';
import { TeamTacticalProfile } from '../../types/franchise';
import { BADGE_TIER_WEIGHT } from '../../data/badges';
import { getPhysicalModifiers } from '../ratings/overall';
import { COMPETITION_RULESETS, getDefaultRulesetForLeague } from '../rulesets/competitionRulesets';
import {
  CALIBRATED_SIM_CONFIG_V2,
  getCalibrationProfile,
  LeagueCalibrationProfile,
  SimEngineConfig,
} from './simConfig';
import { derivePlayerIdentity, PlayerIdentityProfile } from './playerIdentity';

export interface SimTeamInput {
  id: string;
  name: string;
  abbr: string;
  pace: number;
  coachingStyle: CoachingStyle;
  roster: Player[];
  userRoleOverride?: string | null;
  coachTrust?: number;
  pregamePlan?: PregamePlan;
  lineupOverride?: TeamLineupOverride;
  tacticalProfile?: TeamTacticalProfile;
  confidence?: number;
  readiness?: number;
  teamChemistry?: number;
}

export interface SimGameOptions {
  gameId: string;
  date: string;
  seasonLabel: string;
  league: LeagueType;
  competitionType: GameBoxScore['competitionType'];
  rulesetId?: CompetitionRulesetId;
  competitionId?: string;
  home: SimTeamInput;
  away: SimTeamInput;
  neutralSite?: boolean;
  importance?: number; // 1.0 regular, 1.15 tournament/playoff
  seed?: number;
  detailed?: boolean;
  rng?: () => number;
  simConfig?: Partial<SimEngineConfig>;
  timelineMode?: TimelineMode;
}

interface RotationSlot {
  player: Player;
  started: boolean;
  targetMinutes: number;
  targetPossShare: number;
  possessionsPlayed: number;
  usageWeight: number;
  tendencies: PlayerTendencies;
  identity: PlayerIdentityProfile;
  badgeBonus: Record<string, number>;
  gameForm: number; // Controlled game-to-game performance variance
  stats: PlayerBoxScore;
  fouledOutAnnounced: boolean;
}

const POS_ORDER: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

export function createEmptyShotBreakdown(): PlayerShotBreakdown {
  return {
    restrictedArea: { fgm: 0, fga: 0 },
    otherPaint: { fgm: 0, fga: 0 },
    shortMid: { fgm: 0, fga: 0 },
    longMid: { fgm: 0, fga: 0 },
    cornerThree: { fgm: 0, fga: 0 },
    aboveBreakThree: { fgm: 0, fga: 0 },
    catchAndShoot: { fgm: 0, fga: 0 },
    pullUp: { fgm: 0, fga: 0 },
    contested: { fgm: 0, fga: 0 },
    transition: { fgm: 0, fga: 0 },
    post: { fgm: 0, fga: 0 },
    putback: { fgm: 0, fga: 0 },
  };
}

export function hashStringToSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1337;
}

export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function gaussianRandom(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Separates player behavior (tendencies) from ability (attributes).
 * Retained for backward compatibility with scoutingEngine and player profile pages.
 */
export function computePlayerTendencies(player: Player): PlayerTendencies {
  const id = derivePlayerIdentity(player);
  const t = id.tendencies;
  const a = player.attributes;
  const threeRate = Math.round(clamp((t.cornerThreeRate + t.aboveBreakThreeRate) * 100, 3, 68));
  const midRate = Math.round(clamp((t.shortMidRate + t.longMidRate) * 100, 4, 48));
  const rimRate = Math.max(12, 100 - threeRate - midRate);

  return {
    rimRate,
    midRate,
    threeRate,
    catchAndShootBias: Math.round(clamp(t.catchAndShootBias * 100, 15, 95)),
    passFirst: Math.round(clamp(t.passFirst * 100, 15, 95)),
    dunkBias: Math.min(95, Math.max(5, Math.round(a.drivingDunk * 0.65 + a.standingDunk * 0.35 - 18))),
    postBias: Math.round(clamp(t.postBias * 100, 5, 95)),
    defensiveGamble: Math.round(clamp(t.defensiveGamble * 100, 12, 92)),
    reboundCrash: Math.round(clamp(t.reboundCrash * 100, 15, 95)),
    clutchWillingness: Math.min(99, Math.max(25, Math.round((a.clutch + a.offensiveIQ) / 2))),
    isEstimated: true,
  };
}

export function pickDefensiveScheme(
  style: CoachingStyle,
  override?: DefensiveScheme,
): DefensiveScheme {
  if (override) return override;
  switch (style) {
    case 'Switch-Heavy Defense':
      return 'Switch-Heavy';
    case 'Zone Defense':
      return 'Zone 2-3';
    case 'Defensive Pressure':
      return 'Full-Court Press';
    case 'Perimeter Oriented':
      return 'Perimeter Denial';
    case 'Inside Oriented':
      return 'Pack the Paint';
    case 'Slow Pace':
      return 'Drop Coverage';
    default:
      return 'Man-to-Man';
  }
}

function schemeModifiers(scheme: DefensiveScheme) {
  switch (scheme) {
    case 'Switch-Heavy':
      return { rimMod: -0.008, midMod: 0.006, threeMod: -0.015, tovMod: 0.004, orebMod: 0.015, foulMod: 0.005 };
    case 'Drop Coverage':
      return { rimMod: -0.022, midMod: 0.018, threeMod: 0.012, tovMod: -0.004, orebMod: -0.015, foulMod: -0.006 };
    case 'Blitz Ball Handler':
      return { rimMod: 0.014, midMod: -0.008, threeMod: 0.01, tovMod: 0.024, orebMod: 0.008, foulMod: 0.014 };
    case 'Zone 2-3':
      return { rimMod: -0.024, midMod: -0.008, threeMod: 0.022, tovMod: 0.004, orebMod: 0.012, foulMod: -0.012 };
    case 'Pack the Paint':
      return { rimMod: -0.028, midMod: 0.004, threeMod: 0.02, tovMod: -0.004, orebMod: -0.018, foulMod: -0.006 };
    case 'Perimeter Denial':
      return { rimMod: 0.016, midMod: 0.004, threeMod: -0.022, tovMod: 0.009, orebMod: 0.004, foulMod: 0.008 };
    case 'Full-Court Press':
      return { rimMod: 0.012, midMod: 0.006, threeMod: 0.006, tovMod: 0.028, orebMod: 0.008, foulMod: 0.02 };
    default:
      return { rimMod: 0, midMod: 0, threeMod: 0, tovMod: 0, orebMod: 0, foulMod: 0 };
  }
}

function getBadgeMap(player: Player): Record<string, number> {
  const map: Record<string, number> = {};
  for (const b of player.badges) {
    map[b.badgeId] = BADGE_TIER_WEIGHT[b.tier] ?? 0;
  }
  return map;
}

function emptyBox(player: Player, started: boolean): PlayerBoxScore {
  return {
    playerId: player.id,
    playerName: `${player.firstName} ${player.lastName}`,
    position: player.position,
    started,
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
    usagePct: 0,
    gameScore: 0,
    reboundChances: 0,
    contestedRebounds: 0,
    boxouts: 0,
    potentialAssists: 0,
    secondaryAssists: 0,
    passesLeadingToFoul: 0,
    onBallSteals: 0,
    passingLaneSteals: 0,
    looseBallSteals: 0,
    badPassTurnovers: 0,
    lostBallTurnovers: 0,
    offensiveFoulTurnovers: 0,
    violationTurnovers: 0,
    opponentFgm: 0,
    opponentFga: 0,
    opponentTpm: 0,
    opponentTpa: 0,
    contests: 0,
    turnoversForced: 0,
    possessionsOnCourt: 0,
    teamPointsWhileOn: 0,
    oppPointsWhileOn: 0,
    teamReboundsWhileOn: 0,
    oppReboundsWhileOn: 0,
    teamFgmWhileOn: 0,
    assistOpportunities: 0,
    passesLeadingToShots: 0,
    touches: 0,
    timeOfPossessionSec: 0,
    deflections: 0,
    alteredShots: 0,
    rimContests: 0,
    shotBreakdown: createEmptyShotBreakdown(),
  };
}

function roleUsageFactor(role: PlayerOffensiveRole): number {
  switch (role) {
    case 'Heliocentric Engine':
      return 1.26;
    case 'Primary Scoring Option':
      return 1.28;
    case 'Isolation Scorer':
      return 1.24;
    case 'Post Scorer':
      return 1.24;
    case 'Off-Ball Movement Shooter':
      return 1.22;
    case 'Scoring Point Guard':
      return 1.2;
    case 'Point Forward':
      return 1.18;
    case 'Playmaking Center':
      return 1.18;
    case 'Post Hub':
      return 1.14;
    case 'Pick-and-Roll Creator':
      return 1.16;
    case 'Slasher':
      return 1.16;
    case 'Lead Point Guard':
      return 1.04;
    case 'Primary Ball Handler':
      return 1.04;
    case 'Secondary Creator':
      return 1.04;
    case 'Stretch Big':
      return 0.96;
    case 'Catch-and-Shoot Specialist':
      return 0.82;
    case 'Connector':
      return 0.78;
    case 'Rim Runner':
      return 0.74;
    case 'Low-Usage Finisher':
      return 0.7;
    case 'Defensive Specialist':
      return 0.64;
    default:
      return 0.66;
  }
}

function rolePasserFactor(role: PlayerOffensiveRole, config: SimEngineConfig): number {
  switch (role) {
    case 'Heliocentric Engine':
      return 1.36;
    case 'Lead Point Guard':
      return 1.24;
    case 'Playmaking Center':
      return config.playmakingCenterBoost * 1.12;
    case 'Post Hub':
      return config.playmakingCenterBoost * 0.9;
    case 'Primary Ball Handler':
      return 1.12;
    case 'Point Forward':
      return 1.22;
    case 'Pick-and-Roll Creator':
      return 1.06;
    case 'Scoring Point Guard':
      return 0.88;
    case 'Off-Ball Movement Shooter':
      return 0.82;
    case 'Primary Scoring Option':
      return 0.94;
    case 'Secondary Creator':
      return 1.04;
    case 'Isolation Scorer':
      return 0.86;
    case 'Connector':
      return 1.04;
    case 'Slasher':
      return 0.88;
    case 'Post Scorer':
      return 0.78;
    case 'Stretch Big':
      return 0.72;
    case 'Catch-and-Shoot Specialist':
      return 0.64;
    case 'Defensive Specialist':
      return 0.68;
    case 'Rim Runner':
      return 0.46;
    case 'Low-Usage Finisher':
      return 0.5;
    default:
      return 0.62;
  }
}

/**
 * Diminishing attribute efficiency transform:
 * Keeps 70->86 linear, then bends 86->99 so elite 95+ OVR perimeter players don't shoot 56% FG / 70% TS.
 */
function effectiveShootingAttr(raw: number, config: SimEngineConfig): number {
  if (raw <= config.highAttrDiminishingStart) return raw;
  return (
    config.highAttrDiminishingStart +
    (raw - config.highAttrDiminishingStart) * config.highAttrDiminishingFactor
  );
}

/**
 * Selects a balanced starting 5 (one per position when possible) + bench rotation,
 * assigning realistic target minutes summing strictly to regulationMinutes * 5.
 */
function buildRotation(
  team: SimTeamInput,
  regulationMinutes: number,
  config: SimEngineConfig,
  profile: LeagueCalibrationProfile,
  rng: () => number,
  timelineMode: TimelineMode = 'ALTERNATE_UNIVERSE',
): RotationSlot[] {
  const isAvailableForGame = (p: Player): boolean => {
    if (p.injury) return false;
    if (
      timelineMode === 'HISTORICAL_ACCURACY' &&
      p.historicalAvailability &&
      (p.historicalAvailability.historicalInjuryStatus === 'OUT_FOR_SEASON' ||
        p.historicalAvailability.historicalInjuryStatus === 'WAIVED_REHAB')
    ) {
      return false;
    }
    return true;
  };
  const healthy = team.roster.filter(isAvailableForGame);
  const pool = healthy.length >= 5 ? healthy : team.roster;

  const starters: Player[] = [];
  const usedIds = new Set<string>();

  // 1. Respect explicit custom lineup overrides
  if (team.lineupOverride?.starterIds?.length) {
    for (const id of team.lineupOverride.starterIds) {
      const found = pool.find((p) => p.id === id);
      if (found && !usedIds.has(found.id) && starters.length < 5) {
        starters.push(found);
        usedIds.add(found.id);
      }
    }
  }

  // 2. Respect user manual role override
  const userPlayer = pool.find((p) => p.isUser);
  const forceUserStart =
    userPlayer &&
    !usedIds.has(userPlayer.id) &&
    (team.userRoleOverride === 'Star / Go-To Option' ||
      team.userRoleOverride === 'Franchise Cornerstone' ||
      team.userRoleOverride === 'Starter');
  const forceUserBench =
    userPlayer &&
    (team.userRoleOverride === 'Bench / Walk-On' ||
      team.userRoleOverride === 'Bench Depth' ||
      team.userRoleOverride === 'Sixth Man' ||
      team.userRoleOverride === 'Rotation Player');

  if (forceUserStart && userPlayer && starters.length < 5) {
    starters.push(userPlayer);
    usedIds.add(userPlayer.id);
  }

  // 3. Fill remaining starting spots by position (PG..C)
  const remainingPositions = POS_ORDER.filter((pos) => !starters.some((s) => s.position === pos));
  for (const pos of remainingPositions) {
    if (starters.length >= 5) break;
    const candidates = pool
      .filter((p) => p.position === pos && !usedIds.has(p.id) && !(forceUserBench && p.isUser))
      .sort((a, b) => b.overall - a.overall);
    if (candidates[0]) {
      starters.push(candidates[0]);
      usedIds.add(candidates[0].id);
    }
  }

  const remaining = pool
    .filter((p) => !usedIds.has(p.id))
    .sort((a, b) => b.overall - a.overall);

  while (starters.length < 5 && remaining.length > 0) {
    const pickIdx = forceUserBench ? remaining.findIndex((p) => !p.isUser) : 0;
    const p = remaining.splice(pickIdx >= 0 ? pickIdx : 0, 1)[0];
    starters.push(p);
    usedIds.add(p.id);
  }

  // Sort starters in PG..C order
  starters.sort((a, b) => POS_ORDER.indexOf(a.position) - POS_ORDER.indexOf(b.position));

  const benchCount = Math.min(regulationMinutes >= 48 ? 5 : 4, remaining.length);
  const bench = remaining.slice(0, benchCount);
  if (userPlayer && !usedIds.has(userPlayer.id) && !bench.some((p) => p.id === userPlayer.id)) {
    if (bench.length > 0) bench[bench.length - 1] = userPlayer;
    else bench.push(userPlayer);
  }

  const totalTeamMinutes = regulationMinutes * 5;
  const active = [...starters, ...bench];

  // Realistic minutes allocation (NBA: stars ~34-36.5, starters ~28-33, 6th man ~22-26, bench ~10-18)
  const starCap = config.mode === 'legacy_v1' ? config.starMinutesCapNBA : profile.starMinutesCap;
  const rawMinWeights = active.map((p, idx) => {
    const overrideMin = team.lineupOverride?.minutesTargets?.[p.id];
    if (typeof overrideMin === 'number' && overrideMin > 0) return overrideMin;

    const isStarter = idx < 5;
    if (config.mode === 'legacy_v1') {
      const base = isStarter
        ? regulationMinutes * 0.67 + (p.overall - 75) * 0.25
        : regulationMinutes * 0.34 - (idx - 5) * 2.2;
      return Math.max(4, Math.min(regulationMinutes - 4, base));
    }

    // Calibrated v2 target minutes
    const staminaFactor = (p.attributes.stamina - 78) * 0.08;
    const fatiguePenalty = Math.max(0, (p.fatigue - 55) * 0.06);
    if (isStarter) {
      const starTier =
        p.overall >= 93
          ? 0.695
          : p.overall >= 88
          ? 0.665
          : p.overall >= 83
          ? 0.625
          : p.overall >= 78
          ? 0.585
          : 0.545;
      let mins = regulationMinutes * starTier + staminaFactor - fatiguePenalty;
      if (p.isUser && team.userRoleOverride) {
        if (team.userRoleOverride === 'Star / Go-To Option' || team.userRoleOverride === 'Franchise Cornerstone') {
          mins = Math.max(mins, regulationMinutes * 0.71);
        } else if (team.userRoleOverride === 'Starter') {
          mins = Math.max(mins, regulationMinutes * 0.62);
        }
      }
      return clamp(mins, regulationMinutes * 0.5, starCap);
    } else {
      const benchRank = idx - 5; // 0 = 6th man, 1 = 7th, etc.
      const benchShare =
        benchRank === 0
          ? 0.48
          : benchRank === 1
          ? 0.39
          : benchRank === 2
          ? 0.3
          : benchRank === 3
          ? 0.21
          : 0.13;
      let mins = regulationMinutes * benchShare + (p.overall - 75) * 0.14 - fatiguePenalty;
      if (p.isUser && team.userRoleOverride) {
        if (team.userRoleOverride === 'Sixth Man') mins = regulationMinutes * 0.52;
        else if (team.userRoleOverride === 'Rotation Player') mins = regulationMinutes * 0.36;
        else if (team.userRoleOverride === 'Bench / Walk-On' || team.userRoleOverride === 'Bench Depth') {
          mins = regulationMinutes * 0.15;
        }
      }
      return clamp(mins, 5, regulationMinutes * 0.54);
    }
  });

  // Normalize strictly to totalTeamMinutes
  const sumRaw = rawMinWeights.reduce((a, b) => a + b, 0);
  const targetMinutesArr = rawMinWeights.map((w) => (w / sumRaw) * totalTeamMinutes);

  // Build rotation slots with identity & usage weights
  const teamIdentities = active.map((p) => derivePlayerIdentity(p));
  const maxScoringOnTeam = Math.max(...teamIdentities.map((id) => id.scoringScore * roleUsageFactor(id.role)));

  return active.map((player, idx) => {
    const isStarter = idx < 5;
    const identity = teamIdentities[idx];
    const badges = getBadgeMap(player);
    const a = player.attributes;

    let usageWeight: number;
    if (config.mode === 'legacy_v1') {
      const usageBase =
        a.threePointShot * 0.25 +
        a.midRangeShot * 0.18 +
        a.drivingLayup * 0.2 +
        a.closeShot * 0.18 +
        a.ballHandle * 0.1 +
        a.offensiveIQ * 0.09;
      usageWeight = Math.pow(Math.max(45, usageBase) / 50, config.usageExponent);
    } else {
      // Calibrated v2.1 usage weight: balances perimeter creators & frontcourt scorers equally without double-counting usagePreference
      const offEngineScore = Math.max(identity.creationScore, identity.interiorScoringScore);
      const composite =
        identity.scoringScore * 0.62 +
        offEngineScore * 0.24 +
        player.overall * 0.14;
      const rFactor = 0.82 + (roleUsageFactor(identity.role) - 0.82) * 0.55;
      // Alpha star boost when this player is clearly the #1 offensive option on the roster
      const relativeStrength = (identity.scoringScore * roleUsageFactor(identity.role)) / Math.max(1, maxScoringOnTeam);
      const alphaMult =
        relativeStrength >= 0.96 && player.overall >= 88
          ? config.alphaStarUsageBoost * profile.starUsageConcentration
          : relativeStrength >= 0.88 && player.overall >= 83
          ? 1.0 + (config.alphaStarUsageBoost - 1) * 0.45
          : 1.0;

      usageWeight =
        Math.pow(Math.max(46, composite) / 60, config.usageExponent) *
        rFactor *
        alphaMult *
        (0.88 + identity.tendencies.usagePreference * 0.24);

      if (team.tacticalProfile?.primaryCreatorId === player.id) usageWeight *= 1.12;
      else if (team.tacticalProfile?.secondaryCreatorId === player.id) usageWeight *= 1.05;
    }

    if (player.isUser && team.userRoleOverride) {
      if (team.userRoleOverride === 'Star / Go-To Option' || team.userRoleOverride === 'Franchise Cornerstone') {
        usageWeight *= 1.32;
      } else if (team.userRoleOverride === 'Starter') {
        usageWeight *= 1.08;
      } else if (team.userRoleOverride === 'Bench / Walk-On' || team.userRoleOverride === 'Bench Depth') {
        usageWeight *= 0.72;
      }
    }

    if (player.isUser && team.pregamePlan) {
      const plan = team.pregamePlan;
      if (plan.offensiveRole === 'Prioritize Scoring') usageWeight *= 1.24;
      else if (plan.offensiveRole === 'Create for Teammates') usageWeight *= 0.94;
      else if (plan.offensiveRole === 'Space the Floor') usageWeight *= 0.96;
      else if (plan.offensiveRole === 'Run the Offense') usageWeight *= 1.06;

      if (plan.gameApproach === 'Aggressive') usageWeight *= 1.12;
      else if (plan.gameApproach === 'Patient' || plan.gameApproach === 'Protect Possessions') usageWeight *= 0.9;
    }

    // Controlled game-to-game performance variance (modulated by consistency attribute)
    const consistencyScale = clamp(1.3 - (a.consistency - 65) * 0.012, 0.75, 1.35);
    const recentFormShift = clamp(player.recentForm * 0.0045, -0.025, 0.025);
    const gameForm = clamp(
      gaussianRandom(rng) * config.gameVarianceStdDev * consistencyScale + recentFormShift,
      -0.13,
      0.13,
    );

    const targetMinutes = targetMinutesArr[idx];
    return {
      player,
      started: isStarter,
      targetMinutes,
      targetPossShare: targetMinutes / regulationMinutes,
      possessionsPlayed: 0,
      usageWeight: Math.max(0.35, usageWeight),
      tendencies: computePlayerTendencies(player),
      identity,
      badgeBonus: badges,
      gameForm,
      stats: emptyBox(player, isStarter),
      fouledOutAnnounced: false,
    };
  });
}

function weightedPick<T>(items: T[], weights: number[], rng: () => number): T {
  let total = 0;
  for (let i = 0; i < weights.length; i++) {
    total += Math.max(0.0001, weights[i]);
  }
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= Math.max(0.0001, weights[i]);
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/**
 * Legacy v1 lineup selector — preserved strictly so Simulation Lab A/B comparison can reproduce
 * exact pre-overhaul behavior side-by-side.
 */
function selectLegacyLineup(
  rotation: RotationSlot[],
  isClutch: boolean,
  foulOutLimit: number,
  rng: () => number,
): RotationSlot[] {
  const available = rotation.filter((s) => s.stats.fouls < foulOutLimit);
  const pool = available.length >= 5 ? available : rotation;
  if (isClutch || rng() < 0.64) {
    return pool.slice(0, 5);
  }
  const lineup: RotationSlot[] = [];
  const benchStart = Math.min(pool.length - 5, 1 + Math.floor(rng() * Math.max(1, pool.length - 5)));
  for (let i = 0; i < 5 && i < pool.length; i++) {
    lineup.push(pool[(benchStart + i) % pool.length]);
  }
  return lineup;
}

/**
 * Calibrated v2 minute-budget stint lineup selector.
 * Ensures every position (PG, SG, SF, PF, C) actually receives its intended possession share,
 * honors foul trouble, maintains positional balance, and deploys closers in clutch time.
 */
function selectBalancedLineup(
  rotation: RotationSlot[],
  possIndex: number,
  totalEstPoss: number,
  period: number,
  totalRegPeriods: number,
  isClutch: boolean,
  foulOutLimit: number,
  rng: () => number,
): RotationSlot[] {
  const available = rotation.filter((s) => s.stats.fouls < foulOutLimit);
  const pool = available.length >= 5 ? available : rotation;
  if (pool.length <= 5) return pool.slice(0, 5);

  // Closing lineup in clutch or OT: best 5 starters / top OVR available
  if (isClutch) {
    return [...pool]
      .sort((a, b) => {
        const aScore = (a.started ? 12 : 0) + a.player.overall;
        const bScore = (b.started ? 12 : 0) + b.player.overall;
        return bScore - aScore;
      })
      .slice(0, 5);
  }

  // Opening stint of Q1/H1 & Q3/H2: starters on court
  const possPerPeriod = Math.max(12, totalEstPoss / totalRegPeriods);
  const possInPeriod = possIndex % possPerPeriod;
  if ((period === 1 || period === Math.ceil(totalRegPeriods / 2) + 1) && possInPeriod < 6) {
    return pool.slice(0, 5);
  }

  // Score each candidate by remaining minute budget (targetPoss - actualPoss) minus foul trouble
  const foulTroubleLimit =
    period === 1 ? 2 : period === 2 ? 3 : period === 3 ? 4 : foulOutLimit - 1;

  // Each round has 2 possessions played (offense + defense), while possIndex counts offensive rounds
  const progress = Math.max(1, possIndex) * 2;
  const totalGamePoss = Math.max(1, totalEstPoss * 2);
  const scored = pool.map((slot) => {
    const expectedSoFar = slot.targetPossShare * progress;
    const deficit = expectedSoFar - slot.possessionsPlayed;
    const foulPenalty = slot.stats.fouls >= foulTroubleLimit ? -14 : 0;
    const fatiguePenalty = Math.max(0, (slot.possessionsPlayed / totalGamePoss - slot.targetPossShare - 0.05) * 38);
    // Tiny deterministic tie-breaker jitter so lineups vary naturally
    const jitter = (rng() - 0.5) * 1.1;
    return {
      slot,
      priority: deficit + foulPenalty - fatiguePenalty + jitter,
    };
  });

  scored.sort((a, b) => b.priority - a.priority);

  // Pick 5 while encouraging realistic positional coverage (at least 1 guard PG/SG and 1 big PF/C)
  const chosen: RotationSlot[] = [];
  const chosenIds = new Set<string>();

  const bestGuard = scored.find((x) => x.slot.player.position === 'PG' || x.slot.player.position === 'SG');
  if (bestGuard) {
    chosen.push(bestGuard.slot);
    chosenIds.add(bestGuard.slot.player.id);
  }
  const bestBig = scored.find(
    (x) => !chosenIds.has(x.slot.player.id) && (x.slot.player.position === 'C' || x.slot.player.position === 'PF'),
  );
  if (bestBig) {
    chosen.push(bestBig.slot);
    chosenIds.add(bestBig.slot.player.id);
  }

  // Fill remaining 3 spots prioritizing distinct positions first, then highest minute-budget deficit
  for (const item of scored) {
    if (chosen.length >= 5) break;
    if (chosenIds.has(item.slot.player.id)) continue;
    const posCount = chosen.filter((c) => c.player.position === item.slot.player.position).length;
    if (posCount >= 2 && scored.some((alt) => !chosenIds.has(alt.slot.player.id) && chosen.every((c) => c.player.position !== alt.slot.player.position))) {
      continue;
    }
    chosen.push(item.slot);
    chosenIds.add(item.slot.player.id);
  }

  for (const item of scored) {
    if (chosen.length >= 5) break;
    if (!chosenIds.has(item.slot.player.id)) {
      chosen.push(item.slot);
      chosenIds.add(item.slot.player.id);
    }
  }

  return chosen;
}

function formatClock(secondsRemaining: number): string {
  const s = Math.max(0, Math.round(secondsRemaining));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

type ShotCategoryKey =
  | 'restrictedArea'
  | 'otherPaint'
  | 'shortMid'
  | 'longMid'
  | 'cornerThree'
  | 'aboveBreakThree';

type ShotCreationType = 'catchAndShoot' | 'pullUp' | 'post' | 'transition' | 'putback' | 'drive';

function mapCategoryToZone(
  cat: ShotCategoryKey,
  rng: () => number,
): { zone: ShotZone; x: number; y: number } {
  switch (cat) {
    case 'restrictedArea':
      return { zone: 'Restricted Area', x: 50 + (rng() - 0.5) * 9, y: 7 + rng() * 6 };
    case 'otherPaint':
      return { zone: 'In The Paint', x: 50 + (rng() - 0.5) * 20, y: 14 + rng() * 11 };
    case 'shortMid':
      return { zone: 'Short Midrange', x: rng() < 0.5 ? 28 + rng() * 14 : 58 + rng() * 14, y: 18 + rng() * 14 };
    case 'longMid':
      return { zone: 'Long Midrange', x: 20 + rng() * 60, y: 31 + rng() * 10 };
    case 'cornerThree': {
      const left = rng() < 0.5;
      return {
        zone: left ? 'Left Corner 3' : 'Right Corner 3',
        x: left ? 4 + rng() * 5 : 91 + rng() * 5,
        y: 8 + rng() * 10,
      };
    }
    case 'aboveBreakThree': {
      const r = rng();
      if (r < 0.36) return { zone: 'Left Wing 3', x: 10 + rng() * 16, y: 40 + rng() * 12 };
      if (r < 0.72) return { zone: 'Right Wing 3', x: 74 + rng() * 16, y: 40 + rng() * 12 };
      if (r < 0.92) return { zone: 'Top of Key 3', x: 38 + rng() * 24, y: 48 + rng() * 9 };
      return { zone: 'Deep 3', x: 30 + rng() * 40, y: 58 + rng() * 8 };
    }
  }
}

function chooseOffensiveAction(
  shooter: RotationSlot,
  isTransition: boolean,
  isLateClock: boolean,
  isPutback: boolean,
  style: CoachingStyle,
  rng: () => number,
): OffensiveActionType {
  if (isPutback) return 'Offensive Putback';
  if (isTransition) return rng() < 0.65 ? 'Transition Attack' : 'Early Offense';
  if (isLateClock) return 'Late-Clock Bailout';

  const t = shooter.identity.tendencies;
  const role = shooter.identity.role;
  const weights: [OffensiveActionType, number][] = [
    ['High Pick-and-Roll', 12 + t.pnrTendency * 40 + (style === 'Pick-and-Roll Heavy' ? 14 : 0)],
    ['Side Pick-and-Roll', 7 + t.pnrTendency * 22 + (style === 'Pick-and-Roll Heavy' ? 8 : 0)],
    ['Pick-and-Pop', role === 'Stretch Big' ? 28 : 6 + (t.cornerThreeRate + t.aboveBreakThreeRate) * 14],
    ['Pick-and-Slip', role === 'Rim Runner' ? 30 : 6],
    ['Isolation', 6 + t.isoTendency * 46],
    ['Post-Up', 3 + t.postBias * 52 + (style === 'Inside Oriented' ? 12 : 0)],
    ['Dribble Handoff', 8 + t.offBallMovement * 18 + (style === 'Motion Offense' ? 12 : 0)],
    ['Off-Ball Screen', 7 + t.offBallMovement * 24 + (style === 'Motion Offense' ? 10 : 0)],
    ['Pin-Down', 6 + t.catchAndShootBias * 18],
    ['Backdoor Cut', 5 + (role === 'Rim Runner' || role === 'Slasher' ? 14 : 4)],
    ['Spot-Up', 8 + t.catchAndShootBias * 30 + (style === 'Perimeter Oriented' ? 10 : 0)],
    ['Drive-and-Kick', 10 + t.rimRate * 22],
    ['Swing-Swing Motion', 8 + (style === 'Motion Offense' ? 16 : 4)],
  ];
  return weightedPick(
    weights.map((w) => w[0]),
    weights.map((w) => w[1]),
    rng,
  );
}

function pickPrimaryDefender(
  shooter: RotationSlot,
  defLineup: RotationSlot[],
  defTeam: SimTeamInput,
  rng: () => number,
): RotationSlot {
  // Respect tactical stopper assignment on opposing primary scorer
  if (defTeam.tacticalProfile?.defensiveStopperId && shooter.usageWeight >= 3.2) {
    const stopper = defLineup.find((d) => d.player.id === defTeam.tacticalProfile?.defensiveStopperId);
    if (stopper && rng() < 0.72) return stopper;
  }
  const exactPos = defLineup.find((d) => d.player.position === shooter.player.position);
  if (exactPos && rng() < 0.78) return exactPos;

  // Match closest height/position
  const posIdx = POS_ORDER.indexOf(shooter.player.position);
  const sorted = [...defLineup].sort(
    (a, b) =>
      Math.abs(POS_ORDER.indexOf(a.player.position) - posIdx) -
      Math.abs(POS_ORDER.indexOf(b.player.position) - posIdx),
  );
  return sorted[0] ?? defLineup[0];
}

function generateFilmRoomNotes(
  box: GameBoxScore,
  userPlayerId?: string,
): string[] {
  const notes: string[] = [];
  const home = box.home;
  const away = box.away;

  const h3 = home.tpa > 0 ? Math.round((home.tpm / home.tpa) * 100) : 0;
  const a3 = away.tpa > 0 ? Math.round((away.tpm / away.tpa) * 100) : 0;
  if (Math.abs(home.tpm - away.tpm) >= 4) {
    const leader = home.tpm > away.tpm ? home : away;
    const pct = leader === home ? h3 : a3;
    notes.push(
      `Perimeter spacing swung the game: ${leader.teamAbbr} hit ${leader.tpm}/${leader.tpa} from three (${pct}%).`,
    );
  }

  if (Math.abs(home.pointsInPaint - away.pointsInPaint) >= 10) {
    const leader = home.pointsInPaint > away.pointsInPaint ? home : away;
    const other = leader === home ? away : home;
    notes.push(
      `Interior pressure: ${leader.teamAbbr} outscored ${other.teamAbbr} ${leader.pointsInPaint}–${other.pointsInPaint} in the paint.`,
    );
  }

  if (Math.abs(home.turnovers - away.turnovers) >= 4) {
    const sloppy = home.turnovers > away.turnovers ? home : away;
    notes.push(
      `Ball security proved costly: ${sloppy.teamAbbr} committed ${sloppy.turnovers} turnovers, fueling extra possessions.`,
    );
  }

  if (Math.abs(home.offensiveRebounds - away.offensiveRebounds) >= 4) {
    const crasher = home.offensiveRebounds > away.offensiveRebounds ? home : away;
    notes.push(
      `Second-chance battle: ${crasher.teamAbbr} pulled down ${crasher.offensiveRebounds} offensive boards for ${crasher.secondChancePoints} second-chance points.`,
    );
  }

  if (userPlayerId) {
    const uLine = [...home.players, ...away.players].find((p) => p.playerId === userPlayerId);
    if (uLine) {
      const fg = uLine.fga > 0 ? Math.round((uLine.fgm / uLine.fga) * 100) : 0;
      notes.push(
        `MyPLAYER Film Review: ${uLine.playerName} logged ${uLine.points} PTS, ${uLine.rebounds} REB, ${uLine.assists} AST (${uLine.fgm}/${uLine.fga} FG, ${fg}%, ${uLine.plusMinus >= 0 ? '+' : ''}${uLine.plusMinus} +/-).`,
      );
    }
  }

  if (notes.length < 2) {
    const winner = home.points >= away.points ? home : away;
    notes.push(
      `Balanced execution: ${winner.teamAbbr} assisted on ${winner.assists} of ${winner.fgm} field goals (${winner.fgm > 0 ? Math.round((winner.assists / winner.fgm) * 100) : 0}% AST rate).`,
    );
  }

  return notes.slice(0, 5);
}

/**
 * Possession-by-possession basketball simulation engine (v2.0).
 * Supports NBA (4x12m), NCAA (2x20m), FIBA/WNBA (4x10m), High School NFHS (4x8m),
 * and Historical Eras with strict mathematical reconciliation and deterministic seeding.
 */
export function simulateBasketballGame(options: SimGameOptions): GameBoxScore {
  const { home, away, league, neutralSite = false, importance = 1.0, detailed = false } = options;
  const resolvedSeed = options.seed ?? hashStringToSeed(`${options.gameId}_${options.date}_${home.id}_${away.id}`);
  const rng = options.rng ?? createSeededRng(resolvedSeed);

  const config: SimEngineConfig = {
    ...CALIBRATED_SIM_CONFIG_V2,
    ...(options.simConfig ?? {}),
  };

  const ruleset =
    (options.rulesetId ? COMPETITION_RULESETS[options.rulesetId] : undefined) ??
    getDefaultRulesetForLeague(league);
  const profile = getCalibrationProfile(ruleset.id, league);

  const isLegacy = config.mode === 'legacy_v1';
  const isHS = ruleset.leagueType === 'HS';
  const isNCAA = ruleset.leagueType === 'NCAA';
  const isFIBA = ruleset.leagueType === 'INTL' || ruleset.id === 'FIBA_NATIONAL_TEAM';
  const regulationPeriods = ruleset.periods;
  const periodMinutes = ruleset.periodMinutes;
  const otMinutes = ruleset.overtimeMinutes;
  const regulationMinutes = regulationPeriods * periodMinutes;
  const foulOutLimit = ruleset.foulLimit ?? (isHS || isNCAA || isFIBA ? 5 : 6);
  const threePtAllowed = ruleset.threePointEnabled !== false;

  const mapIdentityToScheme = (id?: string): DefensiveScheme | undefined => {
    if (!id) return undefined;
    if (id.includes('Switch')) return 'Switch-Heavy';
    if (id.includes('Drop')) return 'Drop Coverage';
    if (id.includes('Zone') || id.includes('2-3')) return 'Zone 2-3';
    if (id.includes('Blitz') || id.includes('Trap')) return 'Blitz Ball Handler';
    if (id.includes('Press')) return 'Full-Court Press';
    if (id.includes('Pack')) return 'Pack the Paint';
    return 'Man-to-Man';
  };
  const homeScheme = pickDefensiveScheme(
    home.coachingStyle,
    mapIdentityToScheme(home.tacticalProfile?.defensiveIdentity) ??
      home.pregamePlan?.defensiveScheme ??
      home.lineupOverride?.defensiveScheme,
  );
  const awayScheme = pickDefensiveScheme(
    away.coachingStyle,
    mapIdentityToScheme(away.tacticalProfile?.defensiveIdentity) ??
      away.pregamePlan?.defensiveScheme ??
      away.lineupOverride?.defensiveScheme,
  );
  const homeSchemeMod = schemeModifiers(homeScheme);
  const awaySchemeMod = schemeModifiers(awayScheme);

  const is202526 = options.seasonLabel === '2025-26' || options.seasonLabel === '2025–26';
  const timelineMode: TimelineMode = options.timelineMode ?? (is202526 ? 'HISTORICAL_ACCURACY' : 'ALTERNATE_UNIVERSE');
  const homeRot = buildRotation(home, regulationMinutes, config, profile, rng, timelineMode);
  const awayRot = buildRotation(away, regulationMinutes, config, profile, rng, timelineMode);

  const homeQuarterScores: number[] = [];
  const awayQuarterScores: number[] = [];

  const homeTotals = {
    points: 0,
    fgm: 0,
    fga: 0,
    tpm: 0,
    tpa: 0,
    ftm: 0,
    fta: 0,
    oreb: 0,
    dreb: 0,
    teamReb: 0,
    ast: 0,
    stl: 0,
    blk: 0,
    tov: 0,
    teamTov: 0,
    fouls: 0,
    pip: 0,
    fbp: 0,
    scp: 0,
    poss: 0,
  };
  const awayTotals = { ...homeTotals };

  const playByPlay: PlayByPlayEvent[] = [];
  const shots: ShotEvent[] = [];
  const highlights: GameHighlight[] = [];
  let eventSeq = 1;
  let largestLeadHome = 0;
  let largestLeadAway = 0;
  let leadChanges = 0;
  let lastLeader: 'home' | 'away' | null = null;

  const trackLead = () => {
    const diff = homeTotals.points - awayTotals.points;
    if (diff > largestLeadHome) largestLeadHome = diff;
    if (-diff > largestLeadAway) largestLeadAway = -diff;
    const cur: 'home' | 'away' | null = diff > 0 ? 'home' : diff < 0 ? 'away' : lastLeader;
    if (cur && lastLeader && cur !== lastLeader) leadChanges++;
    if (cur) lastLeader = cur;
  };

  const emitEvent = (
    period: number,
    clock: string,
    teamId: string,
    teamAbbr: string,
    type: PlayByPlayEvent['type'],
    text: string,
    opts?: {
      playerId?: string;
      secondaryPlayerId?: string;
      action?: OffensiveActionType;
      isHighlight?: boolean;
      highlightTitle?: string;
      highlightCat?: string;
      pointsScored?: number;
    },
  ) => {
    if (!detailed) return;
    const seq = eventSeq++;
    const id = `ev_${seq}`;
    playByPlay.push({
      id,
      possessionIndex: seq,
      period,
      clock,
      teamId,
      teamAbbr,
      type,
      action: opts?.action,
      actorId: opts?.playerId,
      text,
      homeScore: homeTotals.points,
      awayScore: awayTotals.points,
      isKeyMoment: opts?.isHighlight,
      pointsScored: opts?.pointsScored,
    });
    if (opts?.isHighlight && opts.highlightTitle) {
      highlights.push({
        id: `hl_${seq}`,
        period,
        clock,
        label: opts.highlightTitle,
        description: text,
        playerId: opts.playerId,
      });
    }
  };

  // Pace calculation (possessions per team across regulation)
  const fallbackPace = ruleset.paceBaseline ?? (isHS ? 64 : isNCAA ? 69 : isFIBA ? 73 : 99);
  const homeTacPaceDelta =
    typeof home.tacticalProfile?.pace === 'number' ? (home.tacticalProfile.pace - 55) * 0.14 : 0;
  const awayTacPaceDelta =
    typeof away.tacticalProfile?.pace === 'number' ? (away.tacticalProfile.pace - 55) * 0.14 : 0;
  const homePaceBase = (home.lineupOverride?.paceOverride ?? home.pace ?? fallbackPace) + homeTacPaceDelta;
  const awayPaceBase = (away.lineupOverride?.paceOverride ?? away.pace ?? fallbackPace) + awayTacPaceDelta;
  const avgRawPace = Number.isFinite((homePaceBase + awayPaceBase) / 2)
    ? (homePaceBase + awayPaceBase) / 2
    : fallbackPace;

  let baseRegPossessions: number;
  if (isHS) {
    const scaled = avgRawPace > 82 ? avgRawPace * 0.62 : avgRawPace;
    baseRegPossessions = Math.round(clamp(scaled * profile.paceMultiplier + (rng() - 0.5) * 6, 52, 68));
  } else if (isNCAA) {
    const scaled = avgRawPace > 84 ? avgRawPace * 0.72 : avgRawPace;
    baseRegPossessions = Math.round(clamp(scaled * profile.paceMultiplier + (rng() - 0.5) * 6, 62, 76));
  } else if (isFIBA || ruleset.id === 'WNBA_PRO' || ruleset.id === 'NBA_SUMMER_LEAGUE') {
    const scaled = avgRawPace > 86 ? avgRawPace * 0.78 : avgRawPace;
    baseRegPossessions = Math.round(clamp(scaled * profile.paceMultiplier + (rng() - 0.5) * 6, 68, 84));
  } else {
    // NBA / G League / Historical 48 minutes
    baseRegPossessions = Math.round(
      clamp(avgRawPace * config.paceScale * profile.paceMultiplier + (rng() - 0.5) * 6, 86, 112),
    );
  }

  const totalEstPoss = baseRegPossessions;

  const homeCourtBonus = neutralSite ? 0 : isNCAA ? 0.014 : isHS ? 0.01 : isFIBA ? 0.012 : 0.009;
  const homeChemBoost = (((home.teamChemistry ?? 75) - 70) / 1000) + (((home.readiness ?? 80) - 80) / 1600);
  const awayChemBoost = (((away.teamChemistry ?? 75) - 70) / 1000) + (((away.readiness ?? 80) - 80) / 1600);

  /**
   * Rebounding Competition Resolver (v2.0):
   * - Resolves every missed FG or eligible missed final FT strictly once.
   * - Includes realistic team/dead-ball rebounds (~10.5% of missed FGs in NBA).
   * - Separates short paint rebounds vs long 3PT/mid rebounds so guards/wings earn realistic boards.
   * - Combines rebounding attributes, boxout, IQ, height, wingspan, strength, vertical, and role positioning.
   */
  const resolveRebound = (
    offLineup: RotationSlot[],
    defLineup: RotationSlot[],
    offTotals: typeof homeTotals,
    defTotals: typeof homeTotals,
    offTeam: SimTeamInput,
    defTeam: SimTeamInput,
    shotCat: ShotCategoryKey | 'freeThrow',
    defSchemeMod: ReturnType<typeof schemeModifiers>,
  ): { isOffReb: boolean; isTeamReb: boolean; rebounder: RotationSlot | null } => {
    const isFT = shotCat === 'freeThrow';
    const isThree = shotCat === 'cornerThree' || shotCat === 'aboveBreakThree';
    const isMid = shotCat === 'shortMid' || shotCat === 'longMid';

    // 1. Dead-ball / out-of-bounds Team Rebound check (v2 only)
    if (!isLegacy) {
      const deadBallRate = isFT
        ? config.teamDeadBallReboundRate * 1.15
        : isThree
        ? config.teamDeadBallReboundRate * 1.08
        : config.teamDeadBallReboundRate * 0.96;
      if (rng() < deadBallRate) {
        // Assign to defense ~75% of the time (or ~85% on missed FTs)
        const defGetsTeamReb = rng() < (isFT ? 0.86 : 0.72);
        if (defGetsTeamReb) defTotals.teamReb++;
        else offTotals.teamReb++;
        return { isOffReb: !defGetsTeamReb, isTeamReb: true, rebounder: null };
      }
    }

    // 2. Determine Offensive vs Defensive Rebound
    const offOrebAvg =
      offLineup.reduce((s, p) => s + p.player.attributes.offensiveRebound * 0.6 + p.player.attributes.reboundingIQ * 0.4, 0) /
      Math.max(1, offLineup.length);
    const defDrebAvg =
      defLineup.reduce(
        (s, p) =>
          s +
          p.player.attributes.defensiveRebound * 0.55 +
          p.player.attributes.boxout * 0.3 +
          p.player.attributes.reboundingIQ * 0.15,
        0,
      ) / Math.max(1, defLineup.length);

    const orebTacBoost =
      offTeam.tacticalProfile ? (offTeam.tacticalProfile.offensiveReboundPriority - 55) * 0.0009 : 0;

    let orebProb: number;
    if (isFT) {
      orebProb = clamp(0.115 + (offOrebAvg - defDrebAvg) * 0.0022, 0.06, 0.18);
    } else if (isLegacy) {
      orebProb = clamp(
        0.255 + (offOrebAvg - defDrebAvg) * 0.0038 + defSchemeMod.orebMod + orebTacBoost,
        0.14,
        0.38,
      );
    } else {
      const distanceBase =
        shotCat === 'restrictedArea' || shotCat === 'otherPaint'
          ? config.offReboundBaseRate + 0.032
          : isMid
          ? config.offReboundBaseRate - 0.012
          : config.offReboundBaseRate - 0.024;
      orebProb = clamp(
        distanceBase + (offOrebAvg - defDrebAvg) * 0.0032 + defSchemeMod.orebMod + orebTacBoost,
        0.14,
        0.36,
      );
    }

    const isOffReb = rng() < orebProb;
    const winners = isOffReb ? offLineup : defLineup;
    const opponents = isOffReb ? defLineup : offLineup;

    // 3. Long rebound vs interior rebound positioning + uncontested DREB distinction
    const isLongRebound = !isFT && (isThree ? rng() < config.longReboundThreeShare : isMid ? rng() < 0.24 : rng() < 0.08);
    const isUncontestedDreb = !isOffReb && !isFT && rng() < (isLongRebound ? 0.68 : 0.42);

    // 4. Individual Rebounding Competition Model
    const avgOppBoxout =
      opponents.reduce((s, o) => s + o.player.attributes.boxout, 0) / Math.max(1, opponents.length);

    const weights = winners.map((slot) => {
      const a = slot.player.attributes;
      const pos = slot.player.position;

      if (isLegacy) {
        const phys = getPhysicalModifiers(slot.player);
        const posBoost =
          pos === 'C'
            ? isOffReb
              ? 1.55
              : 1.5
            : pos === 'PF'
            ? isOffReb
              ? 1.35
              : 1.3
            : pos === 'SF'
            ? isOffReb
              ? 0.95
              : 1.0
            : isOffReb
            ? 0.55
            : 0.65;
        const badgeBoost = (slot.badgeBonus.rebound_chaser ?? 0) * 4 + (slot.badgeBonus.boxout_beast ?? 0) * 3;
        const base = isOffReb
          ? a.offensiveRebound * 0.62 + a.vertical * 0.16 + a.strength * 0.12 + a.reboundingIQ * 0.1
          : a.defensiveRebound * 0.58 + a.boxout * 0.18 + a.strength * 0.12 + a.reboundingIQ * 0.12;
        return Math.max(8, (base - 35 + badgeBoost + phys.reboundMod * 1.6) * posBoost);
      }

      // Calibrated v2 Competition Score
      const rebAttr = isOffReb
        ? a.offensiveRebound * 0.54 + a.reboundingIQ * 0.22 + a.vertical * 0.12 + a.strength * 0.12
        : a.defensiveRebound * 0.48 + a.boxout * 0.18 + a.reboundingIQ * 0.18 + a.strength * 0.08 + a.vertical * 0.08;

      // Physical reach contribution (height + wingspan, normalized around 79" height / 82" wingspan)
      const reachScale = isUncontestedDreb ? 0.45 : 1.0;
      const heightFactor =
        1 + clamp((slot.player.heightInches - 79) * 0.024 * config.reboundHeightWeight * 4.2 * reachScale, -0.14, 0.18);
      const wingFactor =
        1 + clamp((slot.player.wingspanInches - 82) * 0.018 * config.reboundWingspanWeight * 4.2 * reachScale, -0.09, 0.13);

      // Role & positioning modifier based on shot distance (interior vs long rebound vs uncontested DREB)
      let zonePosMult: number;
      if (isLongRebound) {
        zonePosMult =
          pos === 'PG' ? 1.24 : pos === 'SG' ? 1.18 : pos === 'SF' ? 1.2 : pos === 'PF' ? 1.0 : 0.78;
      } else if (isOffReb) {
        zonePosMult =
          pos === 'C' ? 1.48 : pos === 'PF' ? 1.24 : pos === 'SF' ? 0.86 : pos === 'SG' ? 0.58 : 0.5;
      } else if (isUncontestedDreb) {
        // On uncontested DREBs, bigs box out while guards/wings/ballhandlers routinely secure boards to push pace
        const ballhandlerGrab =
          slot.identity.role === 'Heliocentric Engine' || slot.identity.role === 'Primary Ball Handler' ? 1.18 : 1.0;
        zonePosMult =
          (pos === 'C' ? 1.12 : pos === 'PF' ? 1.05 : pos === 'SF' ? 1.0 : pos === 'SG' ? 0.89 : 0.94) * ballhandlerGrab;
      } else {
        zonePosMult =
          pos === 'C' ? 1.32 : pos === 'PF' ? 1.14 : pos === 'SF' ? 0.94 : pos === 'SG' ? 0.78 : 0.78;
      }

      // Stretch bigs / perimeter-spacing bigs crash slightly less on OREB when spacing the floor
      if (isOffReb && slot.identity.role === 'Stretch Big') {
        zonePosMult *= 0.8;
      }

      // Opponent boxout suppression: strong opposing boxouts specifically dampen raw vertical/interior crashers
      const boxoutResistance = (a.boxout + a.strength) / 2;
      const boxoutSuppression =
        1 - clamp(((avgOppBoxout - boxoutResistance) / 100) * config.reboundBoxoutSuppression, -0.1, 0.2);

      // Rebound crash tendency
      const crashMult = 0.8 + slot.identity.tendencies.reboundCrash * 0.38;
      const badgeMult = 1 + (slot.badgeBonus.rebound_chaser ?? 0) * 0.045 + (slot.badgeBonus.boxout_beast ?? 0) * 0.035;

      // User pregame focus
      let userBoost = 1;
      if (slot.player.isUser) {
        const plan = isOffReb ? offTeam.pregamePlan : defTeam.pregamePlan;
        if (plan?.personalFocus === 'Crash the Glass') userBoost = 1.28;
      }

      // Tighter baseline floor on uncontested DREBs prevents 18+ RPG big inflation and restores realistic 4-8.5 RPG guard/wing boards
      const effectiveExp = isUncontestedDreb
        ? Math.max(0.75, config.reboundAttrExponent * 0.65)
        : config.reboundAttrExponent * profile.reboundCompetitionSpread;
      const curvedAttr = Math.pow(Math.max(38, rebAttr) / 68, effectiveExp);
      return Math.max(0.14, curvedAttr * heightFactor * wingFactor * zonePosMult * crashMult * boxoutSuppression * badgeMult * userBoost);
    });

    // Credit rebound chances & boxouts to participants
    const topWeight = Math.max(...weights);
    winners.forEach((slot, i) => {
      if (weights[i] >= topWeight * 0.52) {
        slot.stats.reboundChances = (slot.stats.reboundChances ?? 0) + 1;
      }
    });
    if (!isOffReb) {
      // Defensive bigs/forwards logging boxouts
      const boxoutCandidate = defLineup
        .slice()
        .sort((a, b) => b.player.attributes.boxout - a.player.attributes.boxout)[0];
      if (boxoutCandidate) {
        boxoutCandidate.stats.boxouts = (boxoutCandidate.stats.boxouts ?? 0) + 1;
      }
    }

    const rebounder = weightedPick(winners, weights, rng);
    rebounder.stats.rebounds++;
    if (isOffReb) {
      rebounder.stats.offensiveRebounds++;
      offTotals.oreb++;
    } else {
      rebounder.stats.defensiveRebounds++;
      defTotals.dreb++;
    }
    // Contested rebound tracking (higher rate on OREBs and interior misses)
    const contestedChance = isOffReb ? 0.68 : isLongRebound ? 0.22 : 0.36;
    if (rng() < contestedChance) {
      rebounder.stats.contestedRebounds = (rebounder.stats.contestedRebounds ?? 0) + 1;
    }

    return { isOffReb, isTeamReb: false, rebounder };
  };

  /**
   * Selects the primary playmaker/assister on a shot or setup pass using steep power-law weighting.
   */
  const pickPasser = (
    shooter: RotationSlot,
    offLineup: RotationSlot[],
    offTeam: SimTeamInput,
    excludeId?: string,
  ): RotationSlot | null => {
    const candidates = offLineup.filter(
      (p) => p.player.id !== shooter.player.id && p.player.id !== excludeId,
    );
    if (candidates.length === 0) return null;

    const weights = candidates.map((c) => {
      const a = c.player.attributes;
      if (isLegacy) {
        const posW = c.player.position === 'PG' ? 1.55 : c.player.position === 'SG' ? 1.1 : 0.85;
        return Math.max(
          5,
          (a.passVision * 0.55 + a.passAccuracy * 0.45 + (c.badgeBonus.dimer ?? 0) * 6) * posW,
        );
      }

      // Calibrated v2.1 passer weighting: separates elite creators (~9.5-11.0 APG) while keeping secondary creators/wings at authentic 2.5-5.5 APG
      const pmScore = c.identity.playmakingScore * 0.84 + c.identity.creationScore * 0.16;
      const roleMult = rolePasserFactor(c.identity.role, config);
      const passFirstMult = 0.78 + c.identity.tendencies.passFirst * 0.48;
      const badgeMult = 1 + (c.badgeBonus.dimer ?? 0) * 0.045 + (c.badgeBonus.floor_general ?? 0) * 0.035;
      const userBoost =
        c.player.isUser &&
        (offTeam.pregamePlan?.offensiveRole === 'Create for Teammates' ||
          offTeam.pregamePlan?.offensiveRole === 'Run the Offense')
          ? 1.32
          : 1.0;
      const tacticBoost = offTeam.tacticalProfile?.primaryCreatorId === c.player.id ? 1.14 : 1.0;

      return Math.max(
        0.12,
        Math.pow(Math.max(46, pmScore) / 72, config.passerWeightExponent) *
          roleMult *
          passFirstMult *
          badgeMult *
          userBoost *
          tacticBoost,
      );
    });

    return weightedPick(candidates, weights, rng);
  };

  /**
   * Simulates one full possession (including offensive rebounds / second chances)
   */
  const simulatePossession = (
    isHomeOff: boolean,
    period: number,
    clockSec: number,
    isClutch: boolean,
    offLineup: RotationSlot[],
    defLineup: RotationSlot[],
    isSecondChance = false,
  ): number => {
    const offTeam = isHomeOff ? home : away;
    const defTeam = isHomeOff ? away : home;
    const offTotals = isHomeOff ? homeTotals : awayTotals;
    const defTotals = isHomeOff ? awayTotals : homeTotals;
    const defSchemeMod = isHomeOff ? awaySchemeMod : homeSchemeMod;
    const clock = formatClock(clockSec);

    if (!isSecondChance) {
      offTotals.poss++;
      for (const s of offLineup) {
        s.possessionsPlayed++;
        s.stats.possessionsOnCourt = (s.stats.possessionsOnCourt ?? 0) + 1;
      }
      for (const s of defLineup) {
        s.possessionsPlayed++;
        s.stats.possessionsOnCourt = (s.stats.possessionsOnCourt ?? 0) + 1;
      }
    }

    const avgOffIQ = offLineup.reduce((s, p) => s + p.player.attributes.offensiveIQ, 0) / offLineup.length;
    const avgDefPerim = defLineup.reduce((s, p) => s + p.player.attributes.perimeterDefense, 0) / defLineup.length;
    const avgDefSteal = defLineup.reduce((s, p) => s + p.player.attributes.steal, 0) / defLineup.length;

    const addPoints = (pts: number, scorer: RotationSlot, isFastBreak = false, isPaint = false) => {
      offTotals.points += pts;
      scorer.stats.points += pts;
      if (isFastBreak) offTotals.fbp += pts;
      if (isPaint) offTotals.pip += pts;
      if (isSecondChance) offTotals.scp += pts;
      for (const p of offLineup) {
        p.stats.plusMinus += pts;
        p.stats.teamPointsWhileOn = (p.stats.teamPointsWhileOn ?? 0) + pts;
      }
      for (const p of defLineup) {
        p.stats.plusMinus -= pts;
        p.stats.oppPointsWhileOn = (p.stats.oppPointsWhileOn ?? 0) + pts;
      }
      trackLead();
    };

    // 1. Choose primary ball-handler / shooter for this possession (with realistic defensive shading on high-volume scorers)
    const teamShotsSoFar = offTotals.fga + offTotals.tov + 10;
    const shooterWeights = offLineup.map((slot) => {
      let w = slot.usageWeight;
      if (!isLegacy) {
        const playerUsageShare = (slot.stats.fga + 0.44 * slot.stats.fta + slot.stats.turnovers + 1.5) / teamShotsSoFar;
        // Defensive attention / double-team shading when a scorer dominates possessions (permits 30-34 PPG stars, prevents 41% USG seasons)
        if (playerUsageShare > 0.305) {
          w *= clamp(1 - (playerUsageShare - 0.305) * 2.6, 0.38, 1.0);
        }
        // Hot hand slight tilt
        w *= 1 + clamp(slot.gameForm * 0.85, -0.1, 0.12);
      }
      if (isClutch) {
        w *= 0.82 + (slot.player.attributes.clutch / 100) * 0.48;
        if (slot.player.tendencyProfile) {
          const clutchPref = (slot.player.tendencyProfile.clutchShotWillingness - slot.player.tendencyProfile.clutchPassPreference) / 100;
          const lateIso = (slot.player.tendencyProfile.lateClockShotTendency - 50) / 100;
          w *= clamp(1 + clutchPref * 0.35 + lateIso * 0.18, 0.72, 1.38);
        }
        if (slot.player.personalityProfile) {
          const poise = ((slot.player.personalityProfile.confidence + slot.player.personalityProfile.emotionalControl) / 2 - 65) / 100;
          w *= clamp(1 + poise * 0.25, 0.85, 1.2);
        }
      }
      if (isSecondChance && (slot.player.position === 'C' || slot.player.position === 'PF')) {
        w *= 1.35;
      }
      return Math.max(0.15, w);
    });
    const shooter = weightedPick(offLineup, shooterWeights, rng);
    const primaryDef = pickPrimaryDefender(shooter, defLineup, defTeam, rng);
    shooter.stats.touches = (shooter.stats.touches ?? 0) + 1;
    shooter.stats.timeOfPossessionSec = Number(
      ((shooter.stats.timeOfPossessionSec ?? 0) + (shooter.identity.tendencies.pullUpBias * 3.2 + 1.6)).toFixed(1),
    );

    // Occasional non-shooting defensive foul (reach-in / off-ball / loose ball) for realistic team PF (~18-20/g)
    const defFoulTendencyMod = primaryDef.player.tendencyProfile
      ? clamp(
          1 +
            (((100 - primaryDef.player.tendencyProfile.foulTroubleCaution) - 50) / 100) * 0.35 +
            ((primaryDef.player.tendencyProfile.defensiveGambleTendency - 50) / 100) * 0.2 -
            (primaryDef.player.personalityProfile
              ? ((primaryDef.player.personalityProfile.discipline - 65) / 100) * 0.25
              : 0),
          0.7,
          1.45,
        )
      : 1;
    if (!isLegacy && !isSecondChance && rng() < 0.042 * profile.foulRateMultiplier * defFoulTendencyMod) {
      const fouler = rng() < 0.65 ? primaryDef : defLineup[Math.floor(rng() * defLineup.length)];
      fouler.stats.fouls++;
      defTotals.fouls++;
    }

    // 2. Turnover check (with explicit turnover type + realistic steal attribution)
    const defPressureBoost = defTeam.tacticalProfile ? (defTeam.tacticalProfile.defensivePressure - 55) * 0.0005 : 0;
    const ballSecurity =
      shooter.player.attributes.ballSecurity * 0.42 +
      shooter.player.attributes.ballHandle * 0.33 +
      shooter.player.attributes.passingIQ * 0.15 +
      shooter.player.attributes.offensiveIQ * 0.1;

    const baseTov =
      (isHS ? 0.168 : isNCAA ? 0.148 : isFIBA ? 0.132 : 0.128) *
      config.turnoverRateScale *
      profile.turnoverRateMultiplier;
    const tovProb = clamp(
      baseTov +
        (avgDefSteal - ballSecurity) * 0.0014 +
        (avgDefPerim - avgOffIQ) * 0.0007 +
        defSchemeMod.tovMod +
        defPressureBoost -
        (shooter.badgeBonus.unpluckable ?? 0) * 0.006,
      0.075,
      0.24,
    );

    if (!isSecondChance && rng() < tovProb) {
      // Attribute turnover to handler or primary initiator
      const tovPlayer =
        rng() < 0.72
          ? shooter
          : weightedPick(
              offLineup,
              offLineup.map((s) => s.usageWeight + s.identity.tendencies.passFirst * 1.4),
              rng,
            );
      tovPlayer.stats.turnovers++;
      offTotals.tov++;

      // Categorize turnover type: Bad Pass (48%), Lost Ball (30%), Offensive Foul (12%), Violation (10%)
      const typeRoll = rng();
      const isBadPass = typeRoll < 0.48;
      const isLostBall = !isBadPass && typeRoll < 0.78;
      const isOffFoul = !isBadPass && !isLostBall && typeRoll < 0.9;

      if (isBadPass) tovPlayer.stats.badPassTurnovers = (tovPlayer.stats.badPassTurnovers ?? 0) + 1;
      else if (isLostBall) tovPlayer.stats.lostBallTurnovers = (tovPlayer.stats.lostBallTurnovers ?? 0) + 1;
      else if (isOffFoul) {
        tovPlayer.stats.offensiveFoulTurnovers = (tovPlayer.stats.offensiveFoulTurnovers ?? 0) + 1;
        tovPlayer.stats.fouls++;
        offTotals.fouls++;
      } else {
        tovPlayer.stats.violationTurnovers = (tovPlayer.stats.violationTurnovers ?? 0) + 1;
      }

      // Steals ONLY happen on bad-pass or lost-ball turnovers (max 1 steal per possession, 100% tied to turnover).
      // Deflections are tracked distinctly — a deflection can disrupt play / force dead-ball TOV without awarding a steal.
      const canSteal = isBadPass || isLostBall;
      const stealChance = isBadPass ? config.stealOfTurnoverRate * 1.1 : config.stealOfTurnoverRate * 1.12;
      const deflectionOnlyChance = isBadPass ? 0.24 : 0.18;

      if (canSteal && rng() < clamp(stealChance, 0.32, 0.78)) {
        const isPassingLane = isBadPass;
        const isLooseBall = isLostBall && rng() < 0.25;
        const stealer = weightedPick(
          defLineup,
          defLineup.map((d) => {
            const da = d.player.attributes;
            if (isLegacy) {
              return Math.max(10, da.steal - 35 + (d.badgeBonus.glove ?? 0) * 6 + (d.badgeBonus.interceptor ?? 0) * 5);
            }

            // Calibrated v2.1 steal model: true defensive disruptors (steal + hands + awareness + wingspan) separate from offense-first guards
            const isMatched = d.player.id === primaryDef.player.id;
            const pos = d.player.position;
            const isPerim = pos === 'PG' || pos === 'SG' || pos === 'SF';
            const posMult = isPassingLane
              ? pos === 'SG' || pos === 'SF'
                ? config.perimeterStealBias
                : pos === 'PG'
                ? config.perimeterStealBias * 0.9
                : pos === 'PF'
                ? 0.88
                : 0.48
              : isLooseBall
              ? isPerim
                ? 1.06
                : 0.88
              : isMatched
              ? 1.28 * (isPerim ? 1.04 : 0.82)
              : isPerim
              ? 0.94
              : 0.56;

            const skillCore =
              da.steal * 0.56 +
              da.defensiveAwareness * 0.16 +
              da.perimeterDefense * 0.14 +
              da.hands * 0.08 +
              da.defensiveIQ * 0.06;
            const wingMult = 1 + clamp((d.player.wingspanInches - 81) * 0.018, -0.1, 0.18);
            const gambleMult = 0.78 + d.identity.tendencies.defensiveGamble * 0.46;
            const badgeMult =
              1 +
              (d.badgeBonus.glove ?? 0) * (isPassingLane ? 0.035 : 0.08) +
              (d.badgeBonus.interceptor ?? 0) * (isPassingLane ? 0.08 : 0.03);
            const userBoost =
              d.player.isUser && defTeam.pregamePlan?.personalFocus === 'Set Defensive Tone' ? 1.22 : 1.0;

            return Math.max(
              0.04,
              Math.pow(Math.max(20, skillCore - 32) / 48, config.stealAttrExponent) *
                posMult *
                wingMult *
                gambleMult *
                badgeMult *
                userBoost,
            );
          }),
          rng,
        );

        stealer.stats.steals++;
        stealer.stats.deflections = (stealer.stats.deflections ?? 0) + 1;
        stealer.stats.turnoversForced = (stealer.stats.turnoversForced ?? 0) + 1;
        if (isPassingLane) stealer.stats.passingLaneSteals = (stealer.stats.passingLaneSteals ?? 0) + 1;
        else if (isLooseBall) stealer.stats.looseBallSteals = (stealer.stats.looseBallSteals ?? 0) + 1;
        else stealer.stats.onBallSteals = (stealer.stats.onBallSteals ?? 0) + 1;
        defTotals.stl++;

        emitEvent(
          period,
          clock,
          defTeam.id,
          defTeam.abbr,
          'turnover',
          `${stealer.stats.playerName} ${isPassingLane ? 'jumps the passing lane to pick off' : 'strips'} ${tovPlayer.stats.playerName}!`,
          {
            playerId: stealer.player.id,
            secondaryPlayerId: tovPlayer.player.id,
            isHighlight: isClutch,
            highlightTitle: isClutch ? 'Clutch Steal' : undefined,
            highlightCat: isClutch ? 'Clutch' : undefined,
          },
        );
      } else {
        if (canSteal && !isLegacy && rng() < deflectionOnlyChance) {
          // Deflection forced out-of-bounds turnover — NOT credited as a steal!
          primaryDef.stats.deflections = (primaryDef.stats.deflections ?? 0) + 1;
          primaryDef.stats.turnoversForced = (primaryDef.stats.turnoversForced ?? 0) + 1;
        }
        if (isOffFoul) {
          primaryDef.stats.turnoversForced = (primaryDef.stats.turnoversForced ?? 0) + 1;
        }
        emitEvent(
          period,
          clock,
          offTeam.id,
          offTeam.abbr,
          'turnover',
          `${tovPlayer.stats.playerName} commits a ${isOffFoul ? 'charging foul' : isBadPass ? 'bad-pass turnover' : isLostBall ? 'lost-ball turnover' : 'shot-clock violation'}.`,
          { playerId: tovPlayer.player.id },
        );
      }
      return 0;
    }

    // 3. Determine shot category & play context from individualized tendencies
    const a = shooter.player.attributes;
    const t = shooter.identity.tendencies;
    const isTransition = !isSecondChance && rng() < clamp(t.transitionBias * (offTeam.coachingStyle === 'Fast Pace' ? 1.24 : 1.0), 0.06, 0.28);
    const isLateClock = !isTransition && !isSecondChance && rng() < 0.095;
    const isPutback = isSecondChance && rng() < (shooter.player.position === 'C' || shooter.player.position === 'PF' ? 0.44 : 0.18);

    const styleThreeMult =
      offTeam.coachingStyle === 'Perimeter Oriented'
        ? 1.18
        : offTeam.coachingStyle === 'Motion Offense'
        ? 1.1
        : offTeam.coachingStyle === 'Inside Oriented'
        ? 0.8
        : 1.0;
    const tac = offTeam.tacticalProfile;
    const tacThreeMult = tac
      ? (0.56 + ((tac.threePointEmphasis ?? 55) / 100) * 0.96) *
        (tac.offensiveSystem === 'Five-Out' || tac.offensiveSystem === 'Pace-and-Space'
          ? 1.18
          : tac.offensiveSystem === 'Post-Centric'
          ? 0.72
          : 1.0)
      : 1.0;
    const tacRimMult = tac
      ? (0.66 + ((tac.rimPressure ?? 55) / 100) * 0.68) *
        (tac.offensiveSystem === 'Post-Centric' ? 1.24 : tac.offensiveSystem === 'Five-Out' ? 0.92 : 1.0)
      : 1.0;
    const tacMidMult = tac
      ? (0.68 + ((tac.midRangeFrequency ?? 45) / 100) * 0.68) * (tac.offensiveSystem === 'Post-Centric' ? 1.15 : 1.0)
      : 1.0;
    const totalThreeScale = threePtAllowed
      ? config.threePointRateScale * profile.threePointRateMultiplier * styleThreeMult * tacThreeMult
      : 0;

    let shotCat: ShotCategoryKey;
    if (isPutback) {
      shotCat = 'restrictedArea';
    } else if (isTransition && rng() < 0.56) {
      shotCat = rng() < 0.8 ? 'restrictedArea' : threePtAllowed && rng() < 0.65 ? 'aboveBreakThree' : 'otherPaint';
    } else {
      let wRim = t.rimRate * tacRimMult;
      let wPaint = t.paintRate * tacRimMult;
      let wShortMid = t.shortMidRate * tacMidMult;
      let wLongMid = t.longMidRate * tacMidMult;
      let wCorner3 = t.cornerThreeRate * totalThreeScale;
      let wAbove3 = t.aboveBreakThreeRate * totalThreeScale;

      if (shooter.player.isUser && offTeam.pregamePlan) {
        if (offTeam.pregamePlan.personalFocus === 'Attack the Basket') {
          wRim *= 1.45;
          wPaint *= 1.25;
        } else if (offTeam.pregamePlan.personalFocus === 'Catch-and-Shoot') {
          wCorner3 *= 1.4;
          wAbove3 *= 1.45;
        }
      }

      if (!threePtAllowed) {
        shotCat = weightedPick<ShotCategoryKey>(
          ['restrictedArea', 'otherPaint', 'shortMid', 'longMid'],
          [wRim, wPaint, wShortMid, wLongMid],
          rng,
        );
      } else {
        shotCat = weightedPick<ShotCategoryKey>(
          ['restrictedArea', 'otherPaint', 'shortMid', 'longMid', 'cornerThree', 'aboveBreakThree'],
          [wRim, wPaint, wShortMid, wLongMid, wCorner3, wAbove3],
          rng,
        );
      }
    }

    const isThree = shotCat === 'cornerThree' || shotCat === 'aboveBreakThree';
    const isRim = shotCat === 'restrictedArea';
    const isPaint = isRim || shotCat === 'otherPaint';
    const isMid = shotCat === 'shortMid' || shotCat === 'longMid';
    const action = chooseOffensiveAction(shooter, isTransition, isLateClock, isPutback, offTeam.coachingStyle, rng);

    // Determine shot creation type (Catch & Shoot vs Pull-Up vs Post vs Transition vs Putback vs Drive)
    let creationType: ShotCreationType;
    if (isPutback) creationType = 'putback';
    else if (isTransition) creationType = 'transition';
    else if (action === 'Post-Up') creationType = 'post';
    else if (isThree || isMid) {
      const pullUpProb = clamp(
        t.pullUpBias * (action === 'Isolation' || isLateClock ? 1.45 : action === 'Spot-Up' || action === 'Pin-Down' ? 0.25 : 1.0) -
          (shotCat === 'cornerThree' ? 0.42 : 0),
        0.04,
        0.92,
      );
      creationType = rng() < pullUpProb ? 'pullUp' : 'catchAndShoot';
    } else {
      creationType = 'drive';
    }

    // 4. Shooting Foul check (with realistic FT rebounding on missed final FT!)
    const foulBase = isRim ? 0.175 : isPaint ? 0.135 : isMid ? 0.068 : 0.018;
    const drawFoulMod = (a.drawFoul - 74) * 0.0022 + (shooter.identity.role === 'Primary Scoring Option' || shooter.identity.role === 'Heliocentric Engine' || shooter.identity.role === 'Slasher' ? 0.014 : 0);
    const foulProb = clamp(
      (foulBase + drawFoulMod + defSchemeMod.foulMod) * config.foulRateScale * profile.foulRateMultiplier,
      0.008,
      0.34,
    );

    if (rng() < foulProb) {
      primaryDef.stats.fouls++;
      defTotals.fouls++;

      // Track passes leading to shooting fouls
      if (creationType === 'catchAndShoot' || action === 'Pick-and-Slip' || action === 'Backdoor Cut' || isRim) {
        const setupPasser = pickPasser(shooter, offLineup, offTeam);
        if (setupPasser && rng() < 0.52) {
          setupPasser.stats.passesLeadingToFoul = (setupPasser.stats.passesLeadingToFoul ?? 0) + 1;
        }
      }

      const numFT = isThree ? 3 : 2;
      const ftPct = clamp(
        (isHS ? 0.64 : isNCAA ? 0.7 : 0.745) + (a.freeThrow - 73) * 0.0044 + (isClutch ? (a.clutch - 75) * 0.0012 : 0),
        0.48,
        0.945,
      );
      let made = 0;
      let lastFTMissed = false;
      for (let i = 0; i < numFT; i++) {
        shooter.stats.fta++;
        offTotals.fta++;
        const hit = rng() < ftPct;
        if (hit) {
          made++;
          shooter.stats.ftm++;
          offTotals.ftm++;
        }
        if (i === numFT - 1) lastFTMissed = !hit;
      }
      if (made > 0) addPoints(made, shooter);

      emitEvent(
        period,
        clock,
        offTeam.id,
        offTeam.abbr,
        made > 0 ? 'score' : 'foul',
        `${shooter.stats.playerName} draws the shooting foul on ${primaryDef.stats.playerName} (${made}/${numFT} FT).`,
        { playerId: shooter.player.id, secondaryPlayerId: primaryDef.player.id, action, pointsScored: made },
      );

      // Rebound missed final FT!
      if (lastFTMissed) {
        const reb = resolveRebound(offLineup, defLineup, offTotals, defTotals, offTeam, defTeam, 'freeThrow', defSchemeMod);
        if (reb.isOffReb && !reb.isTeamReb && !isSecondChance) {
          return made + simulatePossession(isHomeOff, period, Math.max(1, clockSec - 6), isClutch, offLineup, defLineup, true);
        }
      }
      return made;
    }

    // 5. Block Opportunity & Rim Protection Model (v2.1):
    // Distinguishes rim contests & altered shots from actual blocks, uses standing reach + block + interior defense + help positioning,
    // preserves Wembanyama-class outliers without inflating non-rim-protector centers, and allows athletic forwards & guards realistic blocks.
    const rimProtector = isLegacy
      ? defLineup
          .slice()
          .sort(
            (x, y) =>
              y.player.attributes.block +
              y.player.heightInches * 0.9 -
              (x.player.attributes.block + x.player.heightInches * 0.9),
          )[0] ?? primaryDef
      : weightedPick(
          defLineup,
          defLineup.map((d) => {
            const da = d.player.attributes;
            const isPrimary = d.player.id === primaryDef.player.id;
            const posM =
              d.player.position === 'C'
                ? 1.38
                : d.player.position === 'PF'
                ? 1.18
                : d.player.position === 'SF'
                ? 0.86
                : 0.56;
            const reachInches = d.player.heightInches + d.player.wingspanInches; // ~160 typical wing, ~184 Wemby
            const reachM = 1 + clamp((reachInches - 164) * 0.03, -0.2, 0.75);
            const blockCore = da.block * 0.58 + da.interiorDefense * 0.18 + da.vertical * 0.12 + da.helpDefense * 0.12;
            const blkCurve = Math.pow(Math.max(16, blockCore - 32) / 48, 1.78);
            const anchorM = 1 + (d.badgeBonus.anchor ?? 0) * 0.12 + (d.badgeBonus.chase_down_artist ?? 0) * 0.12;
            const primaryM = isPrimary ? 1.32 : 1.0;
            return Math.max(0.05, blkCurve * posM * reachM * anchorM * primaryM);
          }),
          rng,
        );
    const blocker = isPaint ? (rng() < 0.62 ? rimProtector : primaryDef) : primaryDef;
    if (isPaint && !isLegacy) {
      blocker.stats.rimContests = (blocker.stats.rimContests ?? 0) + 1;
    }

    const blockBase = isRim ? 0.068 : isPaint ? 0.04 : isMid ? 0.028 : 0.015;
    const blockerCore =
      blocker.player.attributes.block * 0.6 +
      blocker.player.attributes.vertical * 0.18 +
      blocker.player.attributes.interiorDefense * 0.12 +
      blocker.player.attributes.defensiveIQ * 0.1;
    const blockerSkillFactor = isLegacy
      ? 1
      : clamp(Math.pow(Math.max(20, blockerCore - 34) / 50, 1.55), 0.24, 2.05);
    const reachAdvantage = (blocker.player.wingspanInches - shooter.player.heightInches - 2) * 0.0021;
    const blockProb = clamp(
      (blockBase * blockerSkillFactor +
        reachAdvantage +
        (blocker.badgeBonus.anchor ?? 0) * 0.0055 +
        (blocker.badgeBonus.chase_down_artist ?? 0) * (isTransition ? 0.0085 : 0.0035)) *
        config.blockRateScale,
      0.003,
      0.165,
    );

    const breakdown = shooter.stats.shotBreakdown ?? (shooter.stats.shotBreakdown = createEmptyShotBreakdown());
    const shotCoords = mapCategoryToZone(shotCat, rng);

    if (rng() < blockProb) {
      shooter.stats.fga++;
      offTotals.fga++;
      breakdown[shotCat].fga++;
      if (isThree) {
        shooter.stats.tpa++;
        offTotals.tpa++;
      }
      blocker.stats.blocks++;
      blocker.stats.contests = (blocker.stats.contests ?? 0) + 1;
      blocker.stats.opponentFga = (blocker.stats.opponentFga ?? 0) + 1;
      if (isThree) blocker.stats.opponentTpa = (blocker.stats.opponentTpa ?? 0) + 1;
      defTotals.blk++;

      if (detailed) {
        shots.push({
          id: `sh_${eventSeq}`,
          period,
          clock,
          teamId: offTeam.id,
          playerId: shooter.player.id,
          playerName: shooter.stats.playerName,
          defenderName: blocker.stats.playerName,
          zone: shotCoords.zone,
          x: shotCoords.x,
          y: shotCoords.y,
          made: false,
          points: 0,
          shotQuality: 25,
          action,
        });
      }

      emitEvent(
        period,
        clock,
        defTeam.id,
        defTeam.abbr,
        'block',
        `${blocker.stats.playerName} rejects ${shooter.stats.playerName}'s ${shotCoords.zone.toLowerCase()} attempt!`,
        {
          playerId: blocker.player.id,
          secondaryPlayerId: shooter.player.id,
          action,
          isHighlight: blocker.player.attributes.block >= 85 || isClutch,
          highlightTitle: 'Rim Rejection',
          highlightCat: 'Block',
        },
      );

      const reb = resolveRebound(offLineup, defLineup, offTotals, defTotals, offTeam, defTeam, shotCat, defSchemeMod);
      if (reb.isOffReb && !reb.isTeamReb && !isSecondChance) {
        return simulatePossession(isHomeOff, period, Math.max(1, clockSec - 6), isClutch, offLineup, defLineup, true);
      }
      return 0;
    }

    // 6. Field Goal Attempt — Shot Quality, Contest Model & Calibrated Make Probability
    const defAttr = isPaint
      ? primaryDef.player.attributes.interiorDefense * 0.55 + rimProtector.player.attributes.interiorDefense * 0.45
      : primaryDef.player.attributes.perimeterDefense * 0.65 +
        primaryDef.player.attributes.lateralQuickness * 0.2 +
        primaryDef.player.attributes.defensiveIQ * 0.15;

    // Height/wingspan contest mismatch
    const sizeContest = clamp((primaryDef.player.wingspanInches - shooter.player.heightInches - 2) * 0.0022, -0.015, 0.022);
    const contestQuality = clamp(
      0.52 +
        (defAttr - a.offDribbleShooting) * 0.008 +
        (creationType === 'pullUp' ? 0.16 : creationType === 'catchAndShoot' ? -0.18 : creationType === 'transition' ? -0.24 : 0.06) +
        (isLateClock ? 0.24 : 0),
      0.1,
      0.95,
    );
    const isContested = rng() < contestQuality;
    if (isContested) {
      primaryDef.stats.contests = (primaryDef.stats.contests ?? 0) + 1;
      if (isPaint && !isLegacy && rng() < 0.45) {
        blocker.stats.alteredShots = (blocker.stats.alteredShots ?? 0) + 1;
      }
    }
    primaryDef.stats.opponentFga = (primaryDef.stats.opponentFga ?? 0) + 1;
    if (isThree) primaryDef.stats.opponentTpa = (primaryDef.stats.opponentTpa ?? 0) + 1;

    // Event-level Assist Creation vs Self-Creation Rule (v2.1):
    // Distinguishes a pass that directly creates the shot from a dribble-reset / isolation self-created bucket.
    const assistTypeBase =
      creationType === 'putback'
        ? 0
        : creationType === 'catchAndShoot'
        ? 0.94
        : action === 'Backdoor Cut' || action === 'Pick-and-Slip'
        ? 0.9
        : action === 'Pick-and-Pop' || action === 'Pin-Down' || action === 'Off-Ball Screen' || action === 'Dribble Handoff'
        ? 0.86
        : creationType === 'transition'
        ? 0.72
        : action === 'High Pick-and-Roll' || action === 'Side Pick-and-Roll'
        ? creationType === 'pullUp'
          ? 0.24
          : 0.68
        : creationType === 'post'
        ? 0.56
        : action === 'Isolation'
        ? 0.08
        : creationType === 'pullUp'
        ? 0.22
        : 0.54;

    const styleAstMult =
      offTeam.coachingStyle === 'Motion Offense'
        ? 1.08
        : offTeam.coachingStyle === 'Pick-and-Roll Heavy'
        ? 1.03
        : 1.0;

    // A teammate pass precedes most half-court shots; only passes that directly create the look qualify as assist opportunities
    const precedingPasser = !isPutback && rng() < 0.94 ? pickPasser(shooter, offLineup, offTeam) : null;
    if (precedingPasser) {
      precedingPasser.stats.passesLeadingToShots = (precedingPasser.stats.passesLeadingToShots ?? 0) + 1;
      precedingPasser.stats.touches = (precedingPasser.stats.touches ?? 0) + 1;
    }

    const isAssistedLook =
      !isPutback &&
      !!precedingPasser &&
      rng() < clamp(assistTypeBase * config.assistBaseRateScale * profile.assistRateMultiplier * styleAstMult, 0, 0.95);
    const passer = isAssistedLook ? precedingPasser : null;
    if (passer) {
      passer.stats.potentialAssists = (passer.stats.potentialAssists ?? 0) + 1;
      passer.stats.assistOpportunities = (passer.stats.assistOpportunities ?? 0) + 1;
    }

    // Calculate Make Probability
    let makeProb: number;
    const chemBoost = isHomeOff ? homeChemBoost : awayChemBoost;
    const clutchShift = isClutch ? (a.clutch - 75) * 0.0012 : 0;
    const fatiguePenalty = Math.max(0, (shooter.player.fatigue - 60) * 0.0008);
    const dimerBonus = passer ? (passer.badgeBonus.dimer ?? 0) * 0.005 : 0;

    if (isLegacy) {
      if (isThree) {
        makeProb =
          0.352 +
          (a.threePointShot - 75) * 0.0042 -
          (defAttr - 74) * 0.0022 +
          (shooter.badgeBonus.deadeye ?? 0) * 0.006 +
          (shooter.badgeBonus.catch_and_shoot ?? 0) * 0.006 +
          (shooter.badgeBonus.agent_3 ?? 0) * 0.005 +
          defSchemeMod.threeMod;
      } else if (isMid) {
        makeProb =
          0.432 +
          (a.midRangeShot - 75) * 0.0044 +
          (a.offDribbleShooting - 75) * 0.0012 -
          (defAttr - 74) * 0.0022 +
          (shooter.badgeBonus.middy_magician ?? 0) * 0.007 +
          defSchemeMod.midMod;
      } else {
        makeProb =
          0.562 +
          ((a.drivingLayup + a.closeShot) / 2 - 75) * 0.0044 -
          (defAttr - 74) * 0.0024 +
          (shooter.badgeBonus.fearless_finisher ?? 0) * 0.007 +
          defSchemeMod.rimMod;
      }
      makeProb += (isHomeOff ? homeCourtBonus : 0) + chemBoost + clutchShift + dimerBonus;
      makeProb = clamp(makeProb, isThree ? 0.18 : 0.28, isThree ? 0.56 : 0.78);
    } else {
      // Calibrated v2 Efficiency Model
      let baseCatPct: number;
      let rawSkill: number;
      let schemeDelta: number;
      let badgeBoost = 0;

      if (shotCat === 'cornerThree') {
        baseCatPct = config.cornerThreeBasePct;
        rawSkill = a.threePointShot * 0.72 + a.shotSelection * 0.16 + a.contestedShooting * 0.12;
        schemeDelta = defSchemeMod.threeMod;
        badgeBoost = (shooter.badgeBonus.catch_and_shoot ?? 0) * 0.0045 + (shooter.badgeBonus.deadeye ?? 0) * 0.003;
      } else if (shotCat === 'aboveBreakThree') {
        baseCatPct = config.aboveBreakThreeBasePct;
        rawSkill =
          creationType === 'pullUp'
            ? a.threePointShot * 0.56 + a.offDribbleShooting * 0.32 + a.contestedShooting * 0.12
            : a.threePointShot * 0.74 + a.shotSelection * 0.14 + a.contestedShooting * 0.12;
        schemeDelta = defSchemeMod.threeMod;
        badgeBoost =
          (shooter.badgeBonus.limitless_range ?? 0) * 0.004 +
          (shooter.badgeBonus.agent_3 ?? 0) * 0.004 +
          (shooter.badgeBonus.deadeye ?? 0) * 0.0035;
      } else if (shotCat === 'shortMid') {
        baseCatPct = config.shortMidBasePct;
        rawSkill = a.midRangeShot * 0.68 + a.offDribbleShooting * 0.2 + a.contestedShooting * 0.12;
        schemeDelta = defSchemeMod.midMod;
        badgeBoost = (shooter.badgeBonus.middy_magician ?? 0) * 0.005;
      } else if (shotCat === 'longMid') {
        baseCatPct = config.longMidBasePct;
        rawSkill = a.midRangeShot * 0.64 + a.offDribbleShooting * 0.24 + a.contestedShooting * 0.12;
        schemeDelta = defSchemeMod.midMod;
        badgeBoost = (shooter.badgeBonus.middy_magician ?? 0) * 0.0045;
      } else if (shotCat === 'otherPaint') {
        baseCatPct = config.paintBasePct;
        rawSkill = a.closeShot * 0.6 + a.drivingLayup * 0.22 + a.postControl * 0.18;
        schemeDelta = defSchemeMod.rimMod * 0.75;
        badgeBoost = (shooter.badgeBonus.fearless_finisher ?? 0) * 0.0045;
      } else {
        baseCatPct = config.rimBasePct;
        rawSkill =
          shooter.player.position === 'C' || shooter.player.position === 'PF'
            ? a.closeShot * 0.45 + a.standingDunk * 0.3 + a.drivingLayup * 0.25
            : a.drivingLayup * 0.52 + a.contactFinishing * 0.23 + a.closeShot * 0.25;
        schemeDelta = defSchemeMod.rimMod;
        badgeBoost =
          (shooter.badgeBonus.fearless_finisher ?? 0) * 0.005 + (shooter.badgeBonus.posterizer ?? 0) * 0.004;
      }

      const effSkill = effectiveShootingAttr(rawSkill, config);
      const skillDelta = (effSkill - 76) * config.attrEfficiencySlope;
      const defDelta = (defAttr - 75) * config.contestStrength + sizeContest;

      let creationDelta = 0;
      if (creationType === 'catchAndShoot') creationDelta += config.catchAndShootBonus;
      else if (creationType === 'pullUp') creationDelta -= isThree ? config.pullUpThreePenalty : config.pullUpThreePenalty * 0.55;
      else if (creationType === 'transition') creationDelta += config.transitionBonus;
      else if (creationType === 'putback') creationDelta += 0.035;

      const contestPenalty = isContested
        ? (isThree ? 0.044 : isMid ? 0.038 : 0.034) * (1 - (shooter.badgeBonus.deadeye ?? 0) * 0.07)
        : -0.024;
      const latePenalty = isLateClock ? config.lateClockPenalty : 0;

      makeProb =
        baseCatPct +
        profile.efficiencyOffset +
        skillDelta -
        defDelta +
        creationDelta -
        contestPenalty -
        latePenalty +
        schemeDelta +
        badgeBoost +
        dimerBonus +
        (isHomeOff ? homeCourtBonus : 0) +
        chemBoost +
        clutchShift -
        fatiguePenalty +
        shooter.gameForm;

      const loBound = isThree ? 0.16 : isMid ? 0.22 : 0.34;
      const hiBound = isThree ? 0.475 : isMid ? 0.55 : isRim ? 0.76 : 0.62;
      makeProb = clamp(makeProb, loBound, hiBound);
    }

    // Record FGA & shot category counters
    shooter.stats.fga++;
    offTotals.fga++;
    breakdown[shotCat].fga++;
    if (creationType === 'catchAndShoot') breakdown.catchAndShoot.fga++;
    else if (creationType === 'pullUp') breakdown.pullUp.fga++;
    else if (creationType === 'transition') breakdown.transition.fga++;
    else if (creationType === 'post') breakdown.post.fga++;
    else if (creationType === 'putback') breakdown.putback.fga++;
    if (isContested) breakdown.contested.fga++;

    if (isThree) {
      shooter.stats.tpa++;
      offTotals.tpa++;
    }

    const made = rng() < makeProb;
    const ptsValue = isThree ? 3 : 2;

    const madeShotEventId = made ? `fgm_${eventSeq}_${offTotals.fgm + 1}` : undefined;
    const assistEventId = made && passer ? `ast_${eventSeq}_${offTotals.ast + 1}` : undefined;

    if (detailed) {
      shots.push({
        id: `sh_${eventSeq}`,
        period,
        clock,
        teamId: offTeam.id,
        playerId: shooter.player.id,
        playerName: shooter.stats.playerName,
        defenderName: primaryDef.stats.playerName,
        zone: shotCoords.zone,
        x: shotCoords.x,
        y: shotCoords.y,
        made,
        points: made ? (ptsValue as 2 | 3) : 0,
        shotQuality: Math.round(clamp(makeProb * 145, 10, 99)),
        action,
        assistedBy: made && passer ? passer.stats.playerName : undefined,
        assistEventId,
        madeShotEventId,
      });
    }

    if (made) {
      shooter.stats.fgm++;
      offTotals.fgm++;
      breakdown[shotCat].fgm++;
      if (creationType === 'catchAndShoot') breakdown.catchAndShoot.fgm++;
      else if (creationType === 'pullUp') breakdown.pullUp.fgm++;
      else if (creationType === 'transition') breakdown.transition.fgm++;
      else if (creationType === 'post') breakdown.post.fgm++;
      else if (creationType === 'putback') breakdown.putback.fgm++;
      if (isContested) breakdown.contested.fgm++;

      if (isThree) {
        shooter.stats.tpm++;
        offTotals.tpm++;
      }
      primaryDef.stats.opponentFgm = (primaryDef.stats.opponentFgm ?? 0) + 1;
      if (isThree) primaryDef.stats.opponentTpm = (primaryDef.stats.opponentTpm ?? 0) + 1;

      for (const p of offLineup) {
        p.stats.teamFgmWhileOn = (p.stats.teamFgmWhileOn ?? 0) + 1;
      }

      if (passer) {
        passer.stats.assists++;
        offTotals.ast++;
        // Hockey / secondary assist on swing-swing / motion / spot-up buckets
        if (
          !isLegacy &&
          (action === 'Swing-Swing Motion' || action === 'Drive-and-Kick' || creationType === 'catchAndShoot') &&
          rng() < 0.24
        ) {
          const secondary = pickPasser(shooter, offLineup, offTeam, passer.player.id);
          if (secondary) {
            secondary.stats.secondaryAssists = (secondary.stats.secondaryAssists ?? 0) + 1;
          }
        }
      }

      // And-1 opportunity on paint/rim makes (and rare 3PT four-point plays)
      let bonusPts = 0;
      const and1Chance = isRim ? 0.085 : isPaint ? 0.045 : isThree ? 0.008 : 0.015;
      if (rng() < and1Chance * config.foulRateScale) {
        primaryDef.stats.fouls++;
        defTotals.fouls++;
        shooter.stats.fta++;
        offTotals.fta++;
        const ftPct = clamp(0.74 + (a.freeThrow - 74) * 0.0042, 0.5, 0.94);
        if (rng() < ftPct) {
          shooter.stats.ftm++;
          offTotals.ftm++;
          bonusPts = 1;
        } else {
          // Missed and-1 FT is live and reboundable!
          addPoints(ptsValue, shooter, isTransition, isPaint);
          const reb = resolveRebound(offLineup, defLineup, offTotals, defTotals, offTeam, defTeam, 'freeThrow', defSchemeMod);
          if (reb.isOffReb && !reb.isTeamReb && !isSecondChance) {
            return ptsValue + simulatePossession(isHomeOff, period, Math.max(1, clockSec - 6), isClutch, offLineup, defLineup, true);
          }
          return ptsValue;
        }
      }

      const totalPts = ptsValue + bonusPts;
      addPoints(totalPts, shooter, isTransition, isPaint);

      const isDunk = isRim && a.drivingDunk + a.standingDunk >= 158 && rng() < 0.36;
      const isHighlight = isDunk || (isThree && (isClutch || shotCoords.zone === 'Deep 3')) || bonusPts > 0;
      const shotDesc = isDunk
        ? 'throws down a thunderous dunk'
        : isThree
        ? `drains a ${shotCoords.zone.toLowerCase()}`
        : isRim
        ? 'finishes at the rim'
        : `connects from ${shotCoords.zone.toLowerCase()}`;

      emitEvent(
        period,
        clock,
        offTeam.id,
        offTeam.abbr,
        'score',
        `${shooter.stats.playerName} ${shotDesc}${passer ? ` (AST: ${passer.stats.playerName})` : ''}${bonusPts ? ' — AND-ONE!' : ''}.`,
        {
          playerId: shooter.player.id,
          secondaryPlayerId: passer?.player.id,
          action,
          isHighlight,
          highlightTitle: isDunk ? 'Poster Dunk' : isClutch ? 'Clutch Bucket' : bonusPts ? 'And-One Finish' : 'Deep Splash',
          highlightCat: isDunk ? 'Dunk' : isClutch ? 'Clutch' : isThree ? 'Three-Pointer' : 'Assist',
          pointsScored: totalPts,
        },
      );

      return totalPts;
    }

    // Missed Field Goal -> Rebound Competition
    emitEvent(
      period,
      clock,
      offTeam.id,
      offTeam.abbr,
      'miss',
      `${shooter.stats.playerName} misses a ${isContested ? 'contested ' : ''}${shotCoords.zone.toLowerCase()} jumper.`,
      { playerId: shooter.player.id, action },
    );

    const reb = resolveRebound(offLineup, defLineup, offTotals, defTotals, offTeam, defTeam, shotCat, defSchemeMod);

    // Track on-court team/opponent rebounding opportunities for TRB%/ORB%/DRB%
    if (!reb.isTeamReb) {
      for (const p of offLineup) {
        if (reb.isOffReb) p.stats.teamReboundsWhileOn = (p.stats.teamReboundsWhileOn ?? 0) + 1;
        else p.stats.oppReboundsWhileOn = (p.stats.oppReboundsWhileOn ?? 0) + 1;
      }
      for (const p of defLineup) {
        if (!reb.isOffReb) p.stats.teamReboundsWhileOn = (p.stats.teamReboundsWhileOn ?? 0) + 1;
        else p.stats.oppReboundsWhileOn = (p.stats.oppReboundsWhileOn ?? 0) + 1;
      }
    }

    if (reb.isOffReb && !reb.isTeamReb && !isSecondChance) {
      return simulatePossession(isHomeOff, period, Math.max(1, clockSec - 6), isClutch, offLineup, defLineup, true);
    }

    return 0;
  };

  // =========================================================================
  // RUN REGULATION PERIODS + OVERTIME(S) WITH STINT-BASED SUBSTITUTIONS
  // =========================================================================
  const possPerPeriod = Math.max(10, Math.round(baseRegPossessions / regulationPeriods));
  let homePossCounter = 0;
  let awayPossCounter = 0;
  let activeHomeLineup = homeRot.slice(0, 5);
  let activeAwayLineup = awayRot.slice(0, 5);

  const runPeriod = (periodNum: number, possEach: number, periodSecs: number, isOT: boolean) => {
    const startH = homeTotals.points;
    const startA = awayTotals.points;
    const stintLen = Math.max(1, config.stintLengthPossessions);

    for (let i = 0; i < possEach; i++) {
      const progress = i / Math.max(1, possEach);
      const clockSec = periodSecs * (1 - progress);
      const scoreDiff = Math.abs(homeTotals.points - awayTotals.points);
      const isClutch =
        isOT || (periodNum === regulationPeriods && clockSec <= 240 && scoreDiff <= 10);

      // Update lineups on stint boundaries, clutch transitions, or foul-outs
      const needSub =
        isLegacy ||
        i % stintLen === 0 ||
        isClutch ||
        activeHomeLineup.some((s) => s.stats.fouls >= foulOutLimit) ||
        activeAwayLineup.some((s) => s.stats.fouls >= foulOutLimit);

      if (needSub) {
        activeHomeLineup = isLegacy
          ? selectLegacyLineup(homeRot, isClutch, foulOutLimit, rng)
          : selectBalancedLineup(homeRot, homePossCounter, totalEstPoss, periodNum, regulationPeriods, isClutch, foulOutLimit, rng);
        activeAwayLineup = isLegacy
          ? selectLegacyLineup(awayRot, isClutch, foulOutLimit, rng)
          : selectBalancedLineup(awayRot, awayPossCounter, totalEstPoss, periodNum, regulationPeriods, isClutch, foulOutLimit, rng);
      }

      homePossCounter++;
      simulatePossession(true, periodNum, clockSec, isClutch, activeHomeLineup, activeAwayLineup);
      awayPossCounter++;
      simulatePossession(false, periodNum, Math.max(1, clockSec - periodSecs / (possEach * 2)), isClutch, activeAwayLineup, activeHomeLineup);
    }

    homeQuarterScores.push(homeTotals.points - startH);
    awayQuarterScores.push(awayTotals.points - startA);
  };

  for (let p = 1; p <= regulationPeriods; p++) {
    runPeriod(p, possPerPeriod, periodMinutes * 60, false);
  }

  let overtimePeriods = 0;
  while (homeTotals.points === awayTotals.points && overtimePeriods < 6) {
    overtimePeriods++;
    const otPoss = Math.max(8, Math.round(baseRegPossessions * (otMinutes / regulationMinutes)));
    runPeriod(regulationPeriods + overtimePeriods, otPoss, otMinutes * 60, true);
  }

  // Final tie-breaker safeguard (rare after 6 OTs)
  if (homeTotals.points === awayTotals.points) {
    const closer = homeRot[0];
    closer.stats.fgm++;
    closer.stats.fga++;
    closer.stats.points += 2;
    homeTotals.fgm++;
    homeTotals.fga++;
    homeTotals.points += 2;
    homeQuarterScores[homeQuarterScores.length - 1] += 2;
  }

  // =========================================================================
  // RECONCILE DISPLAYED MINUTES TO EXACT TEAM TOTALS (240 / 200 / 160 + OT)
  // =========================================================================
  const totalTeamMinutes = regulationMinutes * 5 + overtimePeriods * otMinutes * 5;
  const finalizeTeamMinutesAndMetrics = (rot: RotationSlot[], totals: typeof homeTotals) => {
    const totalPlayerPoss = rot.reduce((s, r) => s + r.possessionsPlayed, 0);
    const rawMins = rot.map((r) => {
      if (isLegacy) {
        return r.targetMinutes + (r.started ? overtimePeriods * otMinutes : 0);
      }
      if (totalPlayerPoss <= 0) return r.targetMinutes;
      return (r.possessionsPlayed / totalPlayerPoss) * totalTeamMinutes;
    });
    const rawSum = rawMins.reduce((a, b) => a + b, 0);
    const scaled = rawMins.map((m) => Math.max(0, Math.round((m / Math.max(1, rawSum)) * totalTeamMinutes)));

    // Guarantee exact integer sum === totalTeamMinutes
    let diff = totalTeamMinutes - scaled.reduce((a, b) => a + b, 0);
    let idx = 0;
    while (diff !== 0 && idx < 400) {
      const targetIdx = idx % scaled.length;
      if (diff > 0) {
        scaled[targetIdx]++;
        diff--;
      } else if (scaled[targetIdx] > 1) {
        scaled[targetIdx]--;
        diff++;
      }
      idx++;
    }

    const teamUsedPoss = totals.fga + 0.44 * totals.fta + totals.tov;
    rot.forEach((slot, i) => {
      const st = slot.stats;
      st.minutes = scaled[i];
      // Usage % formula: 100 * ((FGA + 0.44*FTA + TOV) * (TmMP / 5)) / (MP * (TmFGA + 0.44*TmFTA + TmTOV))
      const pUsed = st.fga + 0.44 * st.fta + st.turnovers;
      if (st.minutes > 0 && teamUsedPoss > 0) {
        st.usagePct = Number(
          clamp(100 * ((pUsed * (totalTeamMinutes / 5)) / (st.minutes * teamUsedPoss)), 4, 48).toFixed(1),
        );
      } else {
        st.usagePct = 0;
      }
      st.gameScore = Number(
        (
          st.points +
          0.4 * st.fgm -
          0.7 * st.fga -
          0.4 * (st.fta - st.ftm) +
          0.7 * st.offensiveRebounds +
          0.3 * st.defensiveRebounds +
          st.steals +
          0.7 * st.assists +
          0.7 * st.blocks -
          0.4 * st.fouls -
          st.turnovers
        ).toFixed(1),
      );
    });
  };

  finalizeTeamMinutesAndMetrics(homeRot, homeTotals);
  finalizeTeamMinutesAndMetrics(awayRot, awayTotals);

  const buildTeamBox = (team: SimTeamInput, rot: RotationSlot[], totals: typeof homeTotals, qScores: number[]): TeamBoxScore => {
    const activePlayers = rot.filter((r) => r.stats.minutes > 0 || r.stats.fga > 0 || r.stats.rebounds > 0 || r.started).map((r) => r.stats);
    const sumReb = activePlayers.reduce((s, p) => s + p.rebounds, 0);
    const sumOreb = activePlayers.reduce((s, p) => s + p.offensiveRebounds, 0);
    const sumDreb = activePlayers.reduce((s, p) => s + p.defensiveRebounds, 0);
    return {
      teamId: team.id,
      teamName: team.name,
      teamAbbr: team.abbr,
      points: totals.points,
      quarterScores: qScores,
      fgm: totals.fgm,
      fga: totals.fga,
      tpm: totals.tpm,
      tpa: totals.tpa,
      ftm: totals.ftm,
      fta: totals.fta,
      offensiveRebounds: sumOreb,
      defensiveRebounds: sumDreb,
      rebounds: sumReb,
      teamRebounds: totals.teamReb,
      assists: totals.ast,
      steals: totals.stl,
      blocks: totals.blk,
      turnovers: totals.tov,
      teamTurnovers: totals.teamTov,
      fouls: totals.fouls,
      pointsInPaint: totals.pip,
      fastBreakPoints: totals.fbp,
      secondChancePoints: totals.scp,
      possessions: totals.poss,
      players: activePlayers,
    };
  };

  const homeBox = buildTeamBox(home, homeRot, homeTotals, homeQuarterScores);
  const awayBox = buildTeamBox(away, awayRot, awayTotals, awayQuarterScores);

  const winnerBox = homeBox.points >= awayBox.points ? homeBox : awayBox;
  const mvp = [...winnerBox.players].sort((a, b) => b.gameScore - a.gameScore)[0] ?? winnerBox.players[0];

  const userPlayerId = [...home.roster, ...away.roster].find((p) => p.isUser)?.id;

  const box: GameBoxScore = {
    gameId: options.gameId,
    seed: resolvedSeed,
    date: options.date,
    seasonLabel: options.seasonLabel,
    league,
    competitionType: options.competitionType,
    rulesetId: ruleset.id,
    competitionId: options.competitionId,
    neutralSite,
    overtimePeriods,
    home: homeBox,
    away: awayBox,
    mvpPlayerId: mvp.playerId,
    mvpPlayerName: mvp.playerName,
    summary: `${winnerBox.teamName} ${winnerBox.points}, ${(winnerBox === homeBox ? awayBox : homeBox).teamName} ${(winnerBox === homeBox ? awayBox : homeBox).points}${overtimePeriods > 0 ? ` (${overtimePeriods > 1 ? `${overtimePeriods}OT` : 'OT'})` : ''} — ${mvp.playerName}: ${mvp.points} PTS, ${mvp.rebounds} REB, ${mvp.assists} AST.`,
    homeScheme,
    awayScheme,
    largestLeadHome,
    largestLeadAway,
    leadChanges,
    simEngineVersion: config.version,
    ...(detailed
      ? {
          playByPlay,
          shots,
          highlights,
        }
      : {}),
  };

  if (detailed) {
    box.filmRoomNotes = generateFilmRoomNotes(box, userPlayerId);
  }

  return box;
}
