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
  PlayerTendencies,
  Position,
  PregamePlan,
  ShotEvent,
  ShotZone,
  TeamBoxScore,
  TeamLineupOverride,
} from '../../types/basketball';
import { TeamTacticalProfile } from '../../types/franchise';
import { BADGE_TIER_WEIGHT } from '../../data/badges';
import { getPhysicalModifiers } from '../ratings/overall';
import { COMPETITION_RULESETS, getDefaultRulesetForLeague } from '../rulesets/competitionRulesets';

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
  detailed?: boolean; // when true, emits full PlayByPlayEvent[], ShotEvent[], GameHighlight[], and filmRoomNotes[]
  rng?: () => number;
}

interface RotationSlot {
  player: Player;
  started: boolean;
  targetMinutes: number;
  actualMinutes: number;
  usageWeight: number;
  tendencies: PlayerTendencies;
  badgeBonus: Record<string, number>;
  stats: PlayerBoxScore;
  fouledOutAnnounced: boolean;
}

const POS_ORDER: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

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

/**
 * Separates player behavior (tendencies) from ability (attributes).
 * Derived coherently from attributes, position, and archetype and marked as simulation estimates.
 */
export function computePlayerTendencies(player: Player): PlayerTendencies {
  const a = player.attributes;
  const threeRaw = Math.max(8, a.threePointShot - 42);
  const midRaw = Math.max(8, a.midRangeShot - 44);
  const rimRaw = Math.max(12, (a.drivingLayup + a.closeShot + a.drivingDunk) / 3 - 38);
  const sum = threeRaw + midRaw + rimRaw;

  const isBig = player.position === 'C' || player.position === 'PF';
  const threeRate = Math.round(Math.max(5, Math.min(65, (threeRaw / sum) * 100 - (isBig && a.threePointShot < 72 ? 18 : 0))));
  const midRate = Math.round(Math.max(10, Math.min(42, (midRaw / sum) * 100)));
  const rimRate = Math.max(15, 100 - threeRate - midRate);

  return {
    rimRate,
    midRate,
    threeRate,
    catchAndShootBias: Math.min(95, Math.max(15, Math.round(62 + (a.threePointShot - a.offDribbleShooting) * 0.9))),
    passFirst: Math.min(95, Math.max(15, Math.round((a.passVision + a.passingIQ) / 2 - (a.threePointShot - 75) * 0.25))),
    dunkBias: Math.min(95, Math.max(5, Math.round((a.drivingDunk * 0.65 + a.standingDunk * 0.35) - 18))),
    postBias: Math.min(95, Math.max(5, Math.round(a.postControl - (isBig ? 5 : 32)))),
    defensiveGamble: Math.min(90, Math.max(15, Math.round(a.steal - (a.discipline - 70) * 0.4))),
    reboundCrash: Math.min(95, Math.max(15, Math.round((a.offensiveRebound + a.defensiveRebound) / 2))),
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
      return { rimMod: -0.008, midMod: 0.006, threeMod: -0.015, tovMod: 0.004, orebMod: 0.018, foulMod: 0.006 };
    case 'Drop Coverage':
      return { rimMod: -0.025, midMod: 0.022, threeMod: 0.014, tovMod: -0.005, orebMod: -0.015, foulMod: -0.008 };
    case 'Blitz Ball Handler':
      return { rimMod: 0.016, midMod: -0.01, threeMod: 0.012, tovMod: 0.028, orebMod: 0.01, foulMod: 0.018 };
    case 'Zone 2-3':
      return { rimMod: -0.028, midMod: -0.01, threeMod: 0.028, tovMod: 0.006, orebMod: 0.014, foulMod: -0.014 };
    case 'Pack the Paint':
      return { rimMod: -0.032, midMod: 0.005, threeMod: 0.024, tovMod: -0.004, orebMod: -0.02, foulMod: -0.006 };
    case 'Perimeter Denial':
      return { rimMod: 0.02, midMod: 0.004, threeMod: -0.026, tovMod: 0.01, orebMod: 0.005, foulMod: 0.01 };
    case 'Full-Court Press':
      return { rimMod: 0.015, midMod: 0.008, threeMod: 0.005, tovMod: 0.032, orebMod: 0.01, foulMod: 0.025 };
    default:
      return { rimMod: 0, midMod: 0, threeMod: 0, tovMod: 0, orebMod: 0, foulMod: 0 };
  }
}

function badgeScore(player: Player, badgeId: string): number {
  const found = player.badges.find((b) => b.badgeId === badgeId);
  return found ? BADGE_TIER_WEIGHT[found.tier] : 0;
}

function effectiveSelectionScore(player: Player, coachTrust?: number): number {
  const trustAdj = player.isUser && coachTrust !== undefined ? (coachTrust - 50) * 0.14 : 0;
  return player.overall + player.recentForm * 0.4 + trustAdj - player.fatigue * 0.08;
}

function buildRotation(
  team: SimTeamInput,
  league: LeagueType,
  regulationTeamMinutes: number,
): RotationSlot[] {
  const available = team.roster.filter((p) => !p.injury);
  const pool = available.length >= 5 ? [...available] : [...team.roster];

  const starters: Player[] = [];
  const remaining = [...pool];
  const override = team.lineupOverride;

  // 1. Respect explicit sandbox lineup overrides first
  if (override && override.starterIds.length > 0) {
    for (const sid of override.starterIds.slice(0, 5)) {
      const idx = remaining.findIndex((p) => p.id === sid);
      if (idx >= 0) {
        starters.push(remaining.splice(idx, 1)[0]);
      }
    }
  }

  // 2. Respect manual role override if user forced Starter+
  const userPlayer = remaining.find((p) => p.isUser);
  const forceStartUser =
    userPlayer &&
    team.userRoleOverride &&
    ['Starter', 'Star Player', 'Team Leader', 'All-Star', 'Franchise Cornerstone', 'Superstar', 'League Legend'].includes(
      team.userRoleOverride,
    );

  if (forceStartUser && userPlayer && starters.length < 5) {
    starters.push(userPlayer);
    const idx = remaining.indexOf(userPlayer);
    if (idx >= 0) remaining.splice(idx, 1);
  }

  for (const pos of POS_ORDER) {
    if (starters.length >= 5) break;
    if (starters.some((s) => s.position === pos)) continue;
    const candidates = remaining
      .filter((p) => p.position === pos || p.secondaryPosition === pos)
      .sort((a, b) => effectiveSelectionScore(b, team.coachTrust) - effectiveSelectionScore(a, team.coachTrust));
    if (candidates.length > 0) {
      const pick = candidates[0];
      starters.push(pick);
      remaining.splice(remaining.indexOf(pick), 1);
    }
  }

  while (starters.length < 5 && remaining.length > 0) {
    remaining.sort((a, b) => effectiveSelectionScore(b, team.coachTrust) - effectiveSelectionScore(a, team.coachTrust));
    starters.push(remaining.shift()!);
  }

  remaining.sort((a, b) => effectiveSelectionScore(b, team.coachTrust) - effectiveSelectionScore(a, team.coachTrust));
  const rotationSize = Math.min(league === 'NBA' ? 9 : 8, starters.length + remaining.length);
  const activeBench = remaining.slice(0, Math.max(0, rotationSize - starters.length));

  if (userPlayer && !starters.includes(userPlayer) && !activeBench.includes(userPlayer)) {
    if (activeBench.length > 0) {
      activeBench[activeBench.length - 1] = userPlayer;
    } else {
      activeBench.push(userPlayer);
    }
  }

  const allActive = [...starters, ...activeBench];

  const rawWeights = allActive.map((p, idx) => {
    if (override?.minutesTargets?.[p.id]) {
      return Math.max(4, override.minutesTargets[p.id]);
    }
    const isStarter = idx < starters.length;
    let w = isStarter ? 30 + (p.overall - 75) * 0.45 : 14 + (p.overall - 72) * 0.35;
    if (p.isUser) {
      if (team.userRoleOverride === 'Bench Player' || team.userRoleOverride === 'End of Bench') w = 9;
      else if (team.userRoleOverride === 'Deep Rotation' || team.userRoleOverride === 'Developmental Prospect') w = 13;
      else if (team.userRoleOverride === 'Rotation Player') w = 18;
      else if (team.userRoleOverride === 'Sixth Man') w = 24;
      else if (
        team.userRoleOverride === 'Star Player' ||
        team.userRoleOverride === 'Superstar' ||
        team.userRoleOverride === 'Franchise Cornerstone'
      )
        w = 36;
      else if (!isStarter) {
        const trust = team.coachTrust ?? 45;
        w = 10 + (trust / 100) * 14;
      }
    }
    w *= Math.max(0.75, 1 - p.fatigue * 0.0025);
    return Math.max(league === 'NBA' ? 8 : league === 'HS' ? 4 : 6, w);
  });

  const weightTotal = rawWeights.reduce((s, n) => s + n, 0);
  const maxPlayerMin = league === 'NBA' ? 40 : league === 'HS' ? 30 : 37;
  const minAlloc = rawWeights.map((w) =>
    Math.min(maxPlayerMin, Math.max(4, Math.round((w / weightTotal) * regulationTeamMinutes))),
  );

  let sumMin = minAlloc.reduce((s, n) => s + n, 0);
  let safety = 0;
  while (sumMin !== regulationTeamMinutes && safety < 200) {
    safety++;
    if (sumMin < regulationTeamMinutes) {
      const idx = minAlloc.findIndex((m) => m < maxPlayerMin);
      if (idx === -1) break;
      minAlloc[idx]++;
      sumMin++;
    } else {
      let bestIdx = minAlloc.length - 1;
      for (let i = minAlloc.length - 1; i >= 0; i--) {
        if (minAlloc[i] > 5) {
          bestIdx = i;
          break;
        }
      }
      minAlloc[bestIdx]--;
      sumMin--;
    }
  }

  return allActive.map((player, idx) => {
    const offensiveRating =
      player.attributes.threePointShot * 0.25 +
      player.attributes.midRangeShot * 0.18 +
      player.attributes.drivingLayup * 0.2 +
      player.attributes.closeShot * 0.18 +
      player.attributes.ballHandle * 0.1 +
      player.attributes.offensiveIQ * 0.09;

    let usageBase = Math.pow(Math.max(50, offensiveRating + player.recentForm * 0.7) / 72, 2.35);

    // Apply Pregame Plan usage influence for user player (meaningful trade-off, not guaranteed stat inflation)
    if (player.isUser && team.pregamePlan) {
      if (team.pregamePlan.offensiveRole === 'Prioritize Scoring') usageBase *= 1.24;
      else if (team.pregamePlan.offensiveRole === 'Run the Offense') usageBase *= 1.15;
      else if (team.pregamePlan.offensiveRole === 'Attack Mismatches') usageBase *= 1.16;
      else if (team.pregamePlan.offensiveRole === 'Create for Teammates') usageBase *= 0.94;
      else if (team.pregamePlan.offensiveRole === 'Space the Floor') usageBase *= 0.92;
      if (team.pregamePlan.gameApproach === 'Aggressive') usageBase *= 1.12;
      if (team.pregamePlan.gameApproach === 'Patient') usageBase *= 0.94;
    }

    return {
      player,
      started: idx < starters.length,
      targetMinutes: minAlloc[idx],
      actualMinutes: minAlloc[idx],
      usageWeight: usageBase,
      tendencies: computePlayerTendencies(player),
      fouledOutAnnounced: false,
      badgeBonus: {
        deadeye: badgeScore(player, 'deadeye'),
        agent_3: badgeScore(player, 'agent_3'),
        catch_and_shoot: badgeScore(player, 'catch_and_shoot'),
        limitless_range: badgeScore(player, 'limitless_range'),
        middy_magician: badgeScore(player, 'middy_magician'),
        posterizer: badgeScore(player, 'posterizer'),
        acrobat: badgeScore(player, 'acrobat'),
        fearless_finisher: badgeScore(player, 'fearless_finisher'),
        rise_up: badgeScore(player, 'rise_up'),
        dimer: badgeScore(player, 'dimer'),
        needle_threader: badgeScore(player, 'needle_threader'),
        unpluckable: badgeScore(player, 'unpluckable'),
        clamps: badgeScore(player, 'clamps'),
        challenger: badgeScore(player, 'challenger'),
        glove: badgeScore(player, 'glove'),
        interceptor: badgeScore(player, 'interceptor'),
        anchor: badgeScore(player, 'anchor'),
        boxout_beast: badgeScore(player, 'boxout_beast'),
        rebound_chaser: badgeScore(player, 'rebound_chaser'),
      },
      stats: {
        playerId: player.id,
        playerName: `${player.firstName} ${player.lastName}`,
        position: player.position,
        started: idx < starters.length,
        minutes: minAlloc[idx],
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
      },
    };
  });
}

function pickWeighted<T>(items: T[], weights: number[], rng: () => number): T {
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0) return items[0];
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function selectLineupForPossession(
  rotation: RotationSlot[],
  foulLimit: number,
  isClutch: boolean,
  rng: () => number,
): RotationSlot[] {
  if (rotation.length <= 5) return rotation;
  const starterChance = isClutch ? 0.92 : 0.64;
  if (rng() < starterChance) {
    let ok = true;
    for (let i = 0; i < 5; i++) {
      // Bench players in foul trouble early unless it's clutch time
      if (rotation[i].stats.fouls >= foulLimit || (!isClutch && rotation[i].stats.fouls >= foulLimit - 1 && rng() < 0.55)) {
        ok = false;
        break;
      }
    }
    if (ok) return rotation.slice(0, 5);
  }
  const benchStart = Math.min(rotation.length - 5, 1 + Math.floor(rng() * Math.max(1, rotation.length - 5)));
  const unit: RotationSlot[] = [];
  for (let i = 0; i < rotation.length && unit.length < 5; i++) {
    const slot = rotation[(benchStart + i) % rotation.length];
    if (slot.stats.fouls < foulLimit) unit.push(slot);
  }
  if (unit.length < 5) {
    for (let i = 0; i < rotation.length && unit.length < 5; i++) {
      if (!unit.includes(rotation[i])) unit.push(rotation[i]);
    }
  }
  return unit;
}

function styleModifiers(style: CoachingStyle) {
  switch (style) {
    case 'Fast Pace':
      return { paceDelta: 4, threeRate: 0.03, rimRate: 0.03, defBoost: -0.008, fastBreakProb: 0.22 };
    case 'Slow Pace':
      return { paceDelta: -4.5, threeRate: -0.02, rimRate: 0.01, defBoost: 0.012, fastBreakProb: 0.09 };
    case 'Perimeter Oriented':
      return { paceDelta: 1.5, threeRate: 0.09, rimRate: -0.04, defBoost: 0, fastBreakProb: 0.14 };
    case 'Inside Oriented':
      return { paceDelta: -1.5, threeRate: -0.08, rimRate: 0.09, defBoost: 0.005, fastBreakProb: 0.11 };
    case 'Defensive Pressure':
      return { paceDelta: 1.5, threeRate: 0, rimRate: 0.01, defBoost: 0.022, fastBreakProb: 0.18 };
    case 'Switch-Heavy Defense':
      return { paceDelta: 0, threeRate: 0.02, rimRate: -0.01, defBoost: 0.018, fastBreakProb: 0.14 };
    case 'Zone Defense':
      return { paceDelta: -2, threeRate: 0.01, rimRate: -0.02, defBoost: 0.014, fastBreakProb: 0.1 };
    case 'Pick-and-Roll Heavy':
      return { paceDelta: 1, threeRate: 0.03, rimRate: 0.04, defBoost: 0, fastBreakProb: 0.14 };
    case 'Motion Offense':
      return { paceDelta: 0.5, threeRate: 0.04, rimRate: 0.01, defBoost: 0.004, fastBreakProb: 0.13 };
    default:
      return { paceDelta: 0, threeRate: 0, rimRate: 0, defBoost: 0, fastBreakProb: 0.14 };
  }
}

function selectOffensiveAction(
  shooter: RotationSlot,
  style: CoachingStyle,
  isFastBreak: boolean,
  isSecondChance: boolean,
  isLateClock: boolean,
  plan: PregamePlan | undefined,
  rng: () => number,
): OffensiveActionType {
  if (isSecondChance) return 'Offensive Putback';
  if (isFastBreak) return rng() < 0.65 ? 'Transition Attack' : 'Early Offense';
  if (isLateClock && rng() < 0.45) return 'Late-Clock Bailout';

  if (shooter.player.isUser && plan) {
    if (plan.offensiveRole === 'Establish the Post' && rng() < 0.42) return 'Post-Up';
    if (plan.offensiveRole === 'Attack Mismatches' && rng() < 0.42) return 'Mismatch Hunt';
    if (plan.offensiveRole === 'Space the Floor' && rng() < 0.45) return 'Spot-Up';
    if (plan.offensiveRole === 'Run the Offense' && rng() < 0.45) return 'High Pick-and-Roll';
  }

  const pos = shooter.player.position;
  const t = shooter.tendencies;
  const pool: [OffensiveActionType, number][] = [
    ['High Pick-and-Roll', style === 'Pick-and-Roll Heavy' ? 24 : 14],
    ['Side Pick-and-Roll', style === 'Pick-and-Roll Heavy' ? 14 : 8],
    ['Pick-and-Pop', t.threeRate > 34 && (pos === 'PF' || pos === 'C') ? 16 : 6],
    ['Pick-and-Slip', pos === 'PF' || pos === 'C' ? 11 : 4],
    ['Isolation', shooter.player.overall >= 82 ? 14 : 6],
    ['Post-Up', t.postBias > 60 ? 18 : 5],
    ['Dribble Handoff', style === 'Motion Offense' ? 14 : 8],
    ['Off-Ball Screen', t.catchAndShootBias > 62 ? 12 : 6],
    ['Flare Screen', style === 'Perimeter Oriented' ? 11 : 5],
    ['Pin-Down', pos === 'SG' || pos === 'SF' ? 10 : 4],
    ['Backdoor Cut', style === 'Motion Offense' ? 10 : 5],
    ['Basket Cut', 7],
    ['Spot-Up', t.threeRate > 32 ? 14 : 7],
    ['Drive-and-Kick', pos === 'PG' || pos === 'SG' ? 14 : 8],
    ['Swing-Swing Motion', style === 'Motion Offense' ? 16 : 9],
    ['Mismatch Hunt', shooter.player.overall >= 85 ? 10 : 4],
  ];

  return pickWeighted(
    pool.map((x) => x[0]),
    pool.map((x) => x[1]),
    rng,
  );
}

function assignShotZoneAndCoords(
  shotType: '3PT' | 'MID' | 'LAYUP' | 'DUNK',
  action: OffensiveActionType,
  rng: () => number,
): { zone: ShotZone; x: number; y: number } {
  if (shotType === 'DUNK' || (shotType === 'LAYUP' && rng() < 0.62)) {
    return {
      zone: 'Restricted Area',
      x: Number((45 + rng() * 10).toFixed(1)),
      y: Number((4 + rng() * 5).toFixed(1)),
    };
  }
  if (shotType === 'LAYUP') {
    return {
      zone: 'In The Paint',
      x: Number((39 + rng() * 22).toFixed(1)),
      y: Number((9 + rng() * 8).toFixed(1)),
    };
  }
  if (shotType === 'MID') {
    if (action === 'Post-Up' || rng() < 0.45) {
      const side = rng() < 0.5 ? -1 : 1;
      return {
        zone: 'Short Midrange',
        x: Number((50 + side * (14 + rng() * 11)).toFixed(1)),
        y: Number((8 + rng() * 11).toFixed(1)),
      };
    }
    const angle = (rng() * 0.75 + 0.125) * Math.PI;
    const dist = 16 + rng() * 5;
    return {
      zone: 'Long Midrange',
      x: Number(Math.max(12, Math.min(88, 50 + Math.cos(angle) * dist * 1.65)).toFixed(1)),
      y: Number(Math.max(6, Math.min(26, 6 + Math.sin(angle) * dist)).toFixed(1)),
    };
  }

  // 3PT zones
  const roll = rng();
  if (roll < 0.14) {
    return { zone: 'Left Corner 3', x: Number((4.5 + rng() * 3).toFixed(1)), y: Number((5 + rng() * 6).toFixed(1)) };
  }
  if (roll < 0.28) {
    return { zone: 'Right Corner 3', x: Number((92.5 + rng() * 3).toFixed(1)), y: Number((5 + rng() * 6).toFixed(1)) };
  }
  if (roll < 0.54) {
    return { zone: 'Left Wing 3', x: Number((12 + rng() * 14).toFixed(1)), y: Number((22 + rng() * 8).toFixed(1)) };
  }
  if (roll < 0.8) {
    return { zone: 'Right Wing 3', x: Number((74 + rng() * 14).toFixed(1)), y: Number((22 + rng() * 8).toFixed(1)) };
  }
  if (roll < 0.94) {
    return { zone: 'Top of Key 3', x: Number((38 + rng() * 24).toFixed(1)), y: Number((28 + rng() * 4).toFixed(1)) };
  }
  return { zone: 'Deep 3', x: Number((30 + rng() * 40).toFixed(1)), y: Number((32.5 + rng() * 4.5).toFixed(1)) };
}

function formatClock(secondsRemaining: number): string {
  const s = Math.max(0, Math.round(secondsRemaining));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function simulateBasketballGame(options: SimGameOptions): GameBoxScore {
  const seed = options.seed ?? hashStringToSeed(`${options.gameId}_${options.date}`);
  const rng = options.rng ?? createSeededRng(seed);
  const detailed = Boolean(options.detailed);

  const ruleset = options.rulesetId
    ? COMPETITION_RULESETS[options.rulesetId]
    : getDefaultRulesetForLeague(options.league);

  const isNBA = options.league === 'NBA';
  const isHS = options.league === 'HS';
  const isIntl = options.league === 'INTL';
  const periods = ruleset.periods;
  const periodSeconds = ruleset.periodMinutes * 60;
  const foulLimit = ruleset.foulLimit;

  const homeStyleChoice = options.home.lineupOverride?.coachingStyleOverride ?? options.home.coachingStyle;
  const awayStyleChoice = options.away.lineupOverride?.coachingStyleOverride ?? options.away.coachingStyle;

  const homeStyle = styleModifiers(homeStyleChoice);
  const awayStyle = styleModifiers(awayStyleChoice);

  const homeDefScheme = pickDefensiveScheme(
    homeStyleChoice,
    options.home.pregamePlan?.defensiveScheme ?? options.home.lineupOverride?.defensiveScheme,
  );
  const awayDefScheme = pickDefensiveScheme(
    awayStyleChoice,
    options.away.pregamePlan?.defensiveScheme ?? options.away.lineupOverride?.defensiveScheme,
  );
  const homeSchemeMod = schemeModifiers(homeDefScheme);
  const awaySchemeMod = schemeModifiers(awayDefScheme);

  const homePace = options.home.lineupOverride?.paceOverride ?? options.home.pace;
  const awayPace = options.away.lineupOverride?.paceOverride ?? options.away.pace;

  let paceAdj = 0;
  if (options.home.pregamePlan?.gameApproach === 'Push Tempo' || options.away.pregamePlan?.gameApproach === 'Push Tempo') {
    paceAdj += 3;
  }
  if (options.home.pregamePlan?.gameApproach === 'Patient' || options.away.pregamePlan?.gameApproach === 'Patient') {
    paceAdj -= 2.5;
  }

  const avgPace = (homePace + awayPace) / 2 + (homeStyle.paceDelta + awayStyle.paceDelta) * 0.45 + paceAdj;
  const basePossessions = isNBA
    ? Math.max(88, Math.min(108, Math.round(avgPace + (rng() * 6 - 3))))
    : isHS
    ? Math.max(54, Math.min(72, Math.round(avgPace - 2 + (rng() * 5 - 2.5))))
    : isIntl
    ? Math.max(66, Math.min(82, Math.round(avgPace + 1 + (rng() * 5 - 2.5))))
    : Math.max(58, Math.min(77, Math.round(avgPace + (rng() * 5 - 2.5))));

  const homeRot = buildRotation(options.home, options.league, ruleset.teamMinutesRegulation);
  const awayRot = buildRotation(options.away, options.league, ruleset.teamMinutesRegulation);

  const homeQuarters = Array(periods).fill(0);
  const awayQuarters = Array(periods).fill(0);

  const homeExtras = { paint: 0, fastBreak: 0, secondChance: 0, poss: 0 };
  const awayExtras = { paint: 0, fastBreak: 0, secondChance: 0, poss: 0 };
  const homeCourtBonus = options.neutralSite ? 0 : isNBA ? 0.015 : 0.022;

  const playByPlay: PlayByPlayEvent[] = [];
  const shots: ShotEvent[] = [];
  const highlights: GameHighlight[] = [];
  let runningHomeScore = 0;
  let runningAwayScore = 0;
  let largestLeadHome = 0;
  let largestLeadAway = 0;
  let leadChanges = 0;
  let lastLeader: 'home' | 'away' | 'tie' = 'tie';
  let currentRunTeam: 'home' | 'away' | null = null;
  let currentRunPts = 0;
  let homeTimeouts = isNBA ? 7 : 4;
  let awayTimeouts = isNBA ? 7 : 4;
  let possCounter = 0;
  let firstBasketLogged = false;

  const pushPbp = (ev: Omit<PlayByPlayEvent, 'id' | 'homeScore' | 'awayScore'>) => {
    if (!detailed) return;
    playByPlay.push({
      id: `pbp_${possCounter}_${playByPlay.length}`,
      homeScore: runningHomeScore,
      awayScore: runningAwayScore,
      ...ev,
    });
  };

  const trackScoreSwing = (isHome: boolean, pts: number, period: number, clock: string, scorer: RotationSlot) => {
    if (pts <= 0) return;
    if (isHome) runningHomeScore += pts;
    else runningAwayScore += pts;

    const diff = runningHomeScore - runningAwayScore;
    if (diff > largestLeadHome) largestLeadHome = diff;
    if (-diff > largestLeadAway) largestLeadAway = -diff;

    const nowLeader: 'home' | 'away' | 'tie' = diff > 0 ? 'home' : diff < 0 ? 'away' : 'tie';
    if (lastLeader !== 'tie' && nowLeader !== 'tie' && nowLeader !== lastLeader) {
      leadChanges++;
    }
    if (nowLeader !== 'tie') lastLeader = nowLeader;

    const side = isHome ? 'home' : 'away';
    if (currentRunTeam === side) {
      currentRunPts += pts;
    } else {
      currentRunTeam = side;
      currentRunPts = pts;
    }

    if (detailed) {
      if (!firstBasketLogged) {
        firstBasketLogged = true;
        highlights.push({
          id: `hl_first_${possCounter}`,
          period,
          clock,
          label: 'Opening Basket',
          description: `${scorer.stats.playerName} opens the scoring with ${pts} points.`,
          playerId: scorer.player.id,
        });
      }

      // Coach calls timeout to halt an 8+ unanswered run
      if (currentRunPts >= 8) {
        const trailingIsHome = !isHome;
        const trailingTimeouts = trailingIsHome ? homeTimeouts : awayTimeouts;
        if (trailingTimeouts > 1) {
          if (trailingIsHome) homeTimeouts--;
          else awayTimeouts--;
          const trailingTeam = trailingIsHome ? options.home : options.away;
          const surgingTeam = isHome ? options.home : options.away;
          pushPbp({
            possessionIndex: possCounter,
            period,
            clock,
            teamId: trailingTeam.id,
            teamAbbr: trailingTeam.abbr,
            type: 'timeout',
            text: `${trailingTeam.name} calls timeout to stop a ${currentRunPts}–0 ${surgingTeam.abbr} run.`,
            isKeyMoment: true,
          });
          highlights.push({
            id: `hl_run_${possCounter}`,
            period,
            clock,
            label: `${currentRunPts}–0 Scoring Run`,
            description: `${surgingTeam.name} surges on a ${currentRunPts}–0 run, forcing a ${trailingTeam.name} timeout.`,
          });
          currentRunPts = 0;
        }
      }
    }
  };

  const simPossession = (
    offRot: RotationSlot[],
    defRot: RotationSlot[],
    offStyle: ReturnType<typeof styleModifiers>,
    defStyle: ReturnType<typeof styleModifiers>,
    offTeamInput: SimTeamInput,
    defTeamInput: SimTeamInput,
    defSchemeMod: ReturnType<typeof schemeModifiers>,
    isHomeOffense: boolean,
    periodIdx: number,
    clockSec: number,
    isSecondChance: boolean,
  ): number => {
    const extras = isHomeOffense ? homeExtras : awayExtras;
    const periodNum = periodIdx + 1;
    const clockStr = formatClock(clockSec);
    if (!isSecondChance) {
      extras.poss++;
      possCounter++;
    }

    const isClutch = periodIdx >= periods - 1 && clockSec <= 180 && Math.abs(runningHomeScore - runningAwayScore) <= 8;
    const offLineup = selectLineupForPossession(offRot, foulLimit, isClutch, rng);
    const defLineup = selectLineupForPossession(defRot, foulLimit, isClutch, rng);

    const offTac = offTeamInput.tacticalProfile;
    const defTac = defTeamInput.tacticalProfile;
    const tacFastBreakBoost =
      (offTac ? (offTac.pace - 50) * 0.0018 + (offTac.offensiveSystem === 'Transition-Heavy' ? 0.055 : 0) : 0) +
      (defTac ? (defTac.offensiveReboundPriority - 50) * 0.0008 - (defTac.transitionDefense - 50) * 0.0012 : 0);
    const isFastBreak = !isSecondChance && rng() < Math.max(0.04, Math.min(0.32, offStyle.fastBreakProb + tacFastBreakBoost));
    const isLateClock = !isFastBreak && !isSecondChance && rng() < 0.14;

    const shooter = pickWeighted(
      offLineup,
      offLineup.map((s) => {
        let w = s.usageWeight * (isClutch ? 1 + (s.tendencies.clutchWillingness - 60) * 0.008 : 1);
        if (offTac?.primaryCreatorId === s.player.id) w *= 1.24;
        else if (offTac?.secondaryCreatorId === s.player.id) w *= 1.12;
        return w;
      }),
      rng,
    );

    // Matchup intelligence: pick primary defender by position + pregame/manager tactical assignment
    let defender = defLineup.find((d) => d.player.position === shooter.player.position) ?? defLineup[0];
    if (defTac?.defensiveStopperId && (defTac.matchupDoubleTeamTargetId === shooter.player.id || shooter === offLineup[0])) {
      const stopper = defLineup.find((d) => d.player.id === defTac.defensiveStopperId);
      if (stopper) defender = stopper;
    } else if (defTeamInput.pregamePlan?.defensiveAssignment === 'Guard Primary Creator') {
      const userDef = defLineup.find((d) => d.player.isUser);
      if (userDef && shooter === offLineup[0]) defender = userDef;
    }
    const isDoubleTeamed = Boolean(defTac?.matchupDoubleTeamTargetId && defTac.matchupDoubleTeamTargetId === shooter.player.id);

    const rimProtector = [...defLineup].sort(
      (a, b) =>
        b.player.attributes.interiorDefense +
        b.player.attributes.block -
        (a.player.attributes.interiorDefense + a.player.attributes.block),
    )[0];

    const action = selectOffensiveAction(
      shooter,
      offTeamInput.lineupOverride?.coachingStyleOverride ?? offTeamInput.coachingStyle,
      isFastBreak,
      isSecondChance,
      isLateClock,
      offTeamInput.pregamePlan,
      rng,
    );

    const offChemistryMod = ((offTeamInput.teamChemistry ?? 74) - 70) * 0.0005;
    const readinessMod = shooter.player.isUser ? ((offTeamInput.readiness ?? 80) - 75) * 0.0007 : 0;
    const confidenceMod = shooter.player.isUser ? ((offTeamInput.confidence ?? 72) - 70) * 0.0006 : 0;

    // 1. TURNOVER CHECK
    const avgSteal = defLineup.reduce((s, d) => s + d.player.attributes.steal + d.badgeBonus.glove * 3, 0) / 5;
    const tovBase = isNBA ? 0.118 : isHS ? 0.165 : isIntl ? 0.132 : 0.146;
    let planTovAdj = 0;
    if (shooter.player.isUser && offTeamInput.pregamePlan) {
      if (offTeamInput.pregamePlan.personalFocus === 'Limit Turnovers' || offTeamInput.pregamePlan.gameApproach === 'Protect Possessions') {
        planTovAdj -= 0.025;
      }
      if (offTeamInput.pregamePlan.gameApproach === 'Aggressive') planTovAdj += 0.014;
    }
    const tacTovAdj =
      (defTac ? (defTac.defensivePressure - 55) * 0.0009 + (defTac.defensiveIdentity === 'Full-Court Pressure' || defTac.defensiveIdentity === 'Blitz Coverage' ? 0.028 : 0) : 0) +
      (offTac ? (offTac.pace - 55) * 0.0004 - (offTac.ballMovement - 55) * 0.0003 : 0) +
      (isDoubleTeamed ? 0.025 : 0);
    const tovProb = Math.max(
      0.04,
      Math.min(
        0.26,
        tovBase +
          defSchemeMod.tovMod +
          planTovAdj +
          tacTovAdj +
          (avgSteal - (shooter.player.attributes.ballSecurity * 0.6 + shooter.player.attributes.ballHandle * 0.4)) * 0.0018 -
          shooter.badgeBonus.unpluckable * 0.008 +
          defStyle.defBoost * 0.5,
      ),
    );

    if (rng() < tovProb) {
      const handler = rng() < 0.72 ? shooter : offLineup[0];
      handler.stats.turnovers++;
      if (rng() < 0.58) {
        const stealer = pickWeighted(
          defLineup,
          defLineup.map((d) => Math.max(10, d.player.attributes.steal - 35 + d.badgeBonus.glove * 6 + d.badgeBonus.interceptor * 5)),
          rng,
        );
        stealer.stats.steals++;
        pushPbp({
          possessionIndex: possCounter,
          period: periodNum,
          clock: clockStr,
          teamId: defTeamInput.id,
          teamAbbr: defTeamInput.abbr,
          type: 'turnover',
          action,
          actorId: stealer.player.id,
          text: `${stealer.stats.playerName} jumps the ${action.toLowerCase()} pass and steals it from ${handler.stats.playerName}.`,
        });
      } else {
        pushPbp({
          possessionIndex: possCounter,
          period: periodNum,
          clock: clockStr,
          teamId: offTeamInput.id,
          teamAbbr: offTeamInput.abbr,
          type: 'turnover',
          action,
          actorId: handler.player.id,
          text: `${handler.stats.playerName} commits a turnover on the ${action.toLowerCase()} possession.`,
        });
      }
      return 0;
    }

    // 2. SHOT SELECTION (influenced by player tendencies, action, style, pregame & manager tactical system)
    const a = shooter.player.attributes;
    let threeW = Math.max(0.05, shooter.tendencies.threeRate / 100 + offStyle.threeRate);
    let midW = Math.max(0.08, shooter.tendencies.midRate / 100);
    let rimW = Math.max(0.15, shooter.tendencies.rimRate / 100 + offStyle.rimRate + (isFastBreak ? 0.25 : 0) + (isSecondChance ? 0.35 : 0));

    if (offTac) {
      threeW *= 1 + (offTac.threePointEmphasis - 55) * 0.011;
      rimW *= 1 + (offTac.rimPressure - 55) * 0.01;
      midW *= 1 + (offTac.midRangeFrequency - 35) * 0.008;
      if (offTac.offensiveSystem === 'Five-Out' || offTac.offensiveSystem === 'Pace-and-Space' || offTac.offensiveSystem === 'Drive-and-Kick') {
        threeW *= 1.32;
        midW *= 0.78;
      } else if (offTac.offensiveSystem === 'Post-Centric' || offTac.offensiveSystem === 'Two-Big Interior') {
        rimW *= 1.35;
        threeW *= 0.68;
      } else if (offTac.offensiveSystem === 'Motion Offense' || offTac.offensiveSystem === 'Princeton Motion') {
        threeW *= 1.12;
        rimW *= 1.1;
      }
    }
    if (defTac) {
      if (defTac.defensiveIdentity === 'Pack-the-Paint' || defTac.defensiveIdentity === 'Drop Coverage') {
        rimW *= 0.84;
        threeW *= 1.16;
      } else if (defTac.defensiveIdentity === '2-3 Zone' || defTac.defensiveIdentity === '3-2 Zone') {
        threeW *= 1.12;
        midW *= 1.08;
      }
    }

    if (action === 'Spot-Up' || action === 'Flare Screen' || action === 'Pick-and-Pop') threeW *= 1.55;
    if (action === 'Post-Up' || action === 'Backdoor Cut' || action === 'Basket Cut' || action === 'Offensive Putback') rimW *= 1.7;
    if (shooter.player.isUser && offTeamInput.pregamePlan) {
      if (offTeamInput.pregamePlan.personalFocus === 'Catch-and-Shoot' || offTeamInput.pregamePlan.offensiveRole === 'Space the Floor') {
        threeW *= 1.35;
      } else if (offTeamInput.pregamePlan.personalFocus === 'Attack the Basket') {
        rimW *= 1.38;
      }
    }

    const totalW = threeW + midW + rimW;
    const roll = rng() * totalW;
    let shotType: '3PT' | 'MID' | 'LAYUP' | 'DUNK';
    if (roll < threeW) {
      shotType = '3PT';
    } else if (roll < threeW + midW) {
      shotType = 'MID';
    } else {
      const dunkChance = Math.max(0.02, Math.min(0.45, (shooter.tendencies.dunkBias - 20) / 145));
      shotType = rng() < dunkChance ? 'DUNK' : 'LAYUP';
    }

    const passerCandidates = offLineup.filter((p) => p !== shooter);
    const passer =
      passerCandidates.length > 0
        ? pickWeighted(
            passerCandidates,
            passerCandidates.map((p) =>
              Math.max(
                10,
                (p.player.attributes.passVision * 0.55 + p.player.attributes.passAccuracy * 0.45) *
                  (p.player.position === 'PG' ? 1.55 : p.player.position === 'SG' ? 1.1 : 0.85) *
                  (p.player.isUser && offTeamInput.pregamePlan?.offensiveRole === 'Create for Teammates' ? 1.35 : 1) *
                  (1 + p.badgeBonus.dimer * 0.08 + p.badgeBonus.needle_threader * 0.06),
              ),
            ),
            rng,
          )
        : null;

    const ballMoveBoost = offTac ? (offTac.ballMovement - 55) * 0.003 : 0;
    const assistBase = Math.max(0.28, Math.min(0.92, (shotType === '3PT' ? 0.78 : shotType === 'DUNK' ? 0.68 : shotType === 'LAYUP' ? 0.48 : 0.44) + ballMoveBoost));
    const isAssisted = passer !== null && rng() < assistBase;
    const dimerBoost = isAssisted && passer ? passer.badgeBonus.dimer * 0.011 : 0;

    // 3. FOUL CHECK (high defensive pressure trades turnovers for fouls)
    const foulBase = shotType === '3PT' ? 0.025 : shotType === 'MID' ? 0.08 : 0.19;
    const tacFoulAdj = defTac ? (defTac.defensivePressure - 55) * 0.0009 + (defTac.defensiveIdentity === 'Full-Court Pressure' ? 0.025 : 0) : 0;
    const drawFoulFactor = (a.drawFoul - defender.player.attributes.discipline) * 0.0018 + defSchemeMod.foulMod + tacFoulAdj;
    const shootingFoulProb = Math.max(0.015, Math.min(0.34, foulBase + drawFoulFactor));
    const isShootingFoul = rng() < shootingFoulProb;

    if (isShootingFoul && rng() < 0.82) {
      const fouler = shotType === 'LAYUP' || shotType === 'DUNK' ? rimProtector : defender;
      fouler.stats.fouls++;
      if (fouler.stats.fouls >= foulLimit && !fouler.fouledOutAnnounced) {
        fouler.fouledOutAnnounced = true;
        pushPbp({
          possessionIndex: possCounter,
          period: periodNum,
          clock: clockStr,
          teamId: defTeamInput.id,
          teamAbbr: defTeamInput.abbr,
          type: 'sub',
          actorId: fouler.player.id,
          text: `${fouler.stats.playerName} picks up foul #${fouler.stats.fouls} and fouls out of the game!`,
          isKeyMoment: true,
        });
      }

      const numFT = shotType === '3PT' ? 3 : 2;
      const ftProb = Math.max(0.48, Math.min(0.95, 0.52 + (a.freeThrow - 50) * 0.0085 - shooter.player.fatigue * 0.0006));
      let pts = 0;
      for (let f = 0; f < numFT; f++) {
        shooter.stats.fta++;
        if (rng() < ftProb) {
          shooter.stats.ftm++;
          shooter.stats.points++;
          pts++;
        }
      }
      if (pts > 0) {
        updatePlusMinus(offLineup, defLineup, pts);
        if (isSecondChance) extras.secondChance += pts;
        if (isFastBreak) extras.fastBreak += pts;
        trackScoreSwing(isHomeOffense, pts, periodNum, clockStr, shooter);
      }
      pushPbp({
        possessionIndex: possCounter,
        period: periodNum,
        clock: clockStr,
        teamId: offTeamInput.id,
        teamAbbr: offTeamInput.abbr,
        type: 'foul',
        action,
        actorId: shooter.player.id,
        pointsScored: pts,
        text: `${fouler.stats.playerName} fouls ${shooter.stats.playerName} on the ${action.toLowerCase()}; ${shooter.stats.playerName} hits ${pts} of ${numFT} free throws.`,
      });
      return pts;
    }

    // 4. BLOCK CHECK
    const defPhys = getPhysicalModifiers(rimProtector.player);
    const offPhys = getPhysicalModifiers(shooter.player);
    const blockBase = shotType === '3PT' ? 0.007 : shotType === 'MID' ? 0.016 : 0.052;
    const blockProb = Math.max(
      0.004,
      Math.min(
        0.105,
        blockBase +
          (rimProtector.player.attributes.block - 74) * 0.0011 +
          (defPhys.rimDefenseMod - offPhys.finishingMod) * 0.0018 +
          rimProtector.badgeBonus.anchor * 0.005,
      ),
    );

    const { zone, x, y } = assignShotZoneAndCoords(shotType, action, rng);

    if (rng() < blockProb) {
      shooter.stats.fga++;
      if (shotType === '3PT') shooter.stats.tpa++;
      const blocker =
        shotType === '3PT' || shotType === 'MID'
          ? rng() < 0.65
            ? defender
            : rimProtector
          : pickWeighted(
              defLineup,
              defLineup.map((d) =>
                Math.pow(Math.max(25, d.player.attributes.block) / 50, 2.6) *
                (d === rimProtector ? 1.55 : d === defender ? 1.15 : 0.7),
              ),
              rng,
            );
      blocker.stats.blocks++;
      if (detailed) {
        shots.push({
          id: `${options.gameId}_sh_${possCounter}_${shots.length}`,
          period: periodNum,
          clock: clockStr,
          teamId: offTeamInput.id,
          playerId: shooter.player.id,
          playerName: shooter.stats.playerName,
          defenderName: blocker.stats.playerName,
          zone,
          action,
          x,
          y,
          made: false,
          points: 0,
          shotQuality: 25,
        });
        pushPbp({
          possessionIndex: possCounter,
          period: periodNum,
          clock: clockStr,
          teamId: defTeamInput.id,
          teamAbbr: defTeamInput.abbr,
          type: 'block',
          action,
          actorId: blocker.player.id,
          isKeyMoment: isClutch || blocker.player.isUser,
          text: `${blocker.stats.playerName} swats away ${shooter.stats.playerName}'s ${zone.toLowerCase()} attempt!`,
        });
      }
      return handleRebound(
        offLineup,
        defLineup,
        offRot,
        defRot,
        offStyle,
        defStyle,
        offTeamInput,
        defTeamInput,
        defSchemeMod,
        isHomeOffense,
        periodIdx,
        clockSec,
        isSecondChance,
        shotType,
      );
    }

    // 5. SHOT MAKE PROBABILITY
    const leagueBaseEff = isNBA ? 0 : isHS ? -0.045 : isIntl ? -0.012 : -0.026;
    const hcAdj = isHomeOffense ? homeCourtBonus : -homeCourtBonus * 0.5;
    const formAdj = shooter.player.recentForm * 0.0035;
    const fatiguePenalty = shooter.player.fatigue * 0.0005;
    const clutchBonus = isClutch ? (a.clutch - 72) * 0.0014 : 0;

    let makeProb = 0.45;
    if (shotType === '3PT') {
      const contest =
        (defender.player.attributes.perimeterDefense - 74) * 0.0022 +
        defender.badgeBonus.challenger * 0.008 -
        shooter.badgeBonus.deadeye * 0.007;
      makeProb =
        0.352 +
        leagueBaseEff * 0.65 +
        defSchemeMod.threeMod +
        (a.threePointShot - 75) * 0.0042 +
        (a.shotSelection - 75) * 0.001 +
        (isAssisted ? shooter.badgeBonus.catch_and_shoot * 0.008 : shooter.badgeBonus.agent_3 * 0.008) +
        shooter.badgeBonus.limitless_range * 0.005 +
        dimerBoost -
        contest -
        defStyle.defBoost;
    } else if (shotType === 'MID') {
      const contest =
        (defender.player.attributes.perimeterDefense - 74) * 0.002 +
        defender.badgeBonus.clamps * 0.007 -
        shooter.badgeBonus.deadeye * 0.006;
      makeProb =
        0.432 +
        leagueBaseEff +
        defSchemeMod.midMod +
        (a.midRangeShot - 75) * 0.0044 +
        (a.offDribbleShooting - 75) * 0.0012 +
        shooter.badgeBonus.middy_magician * 0.009 +
        dimerBoost -
        contest -
        defStyle.defBoost;
    } else if (shotType === 'LAYUP') {
      const contest =
        (rimProtector.player.attributes.interiorDefense - 74) * 0.0028 +
        rimProtector.badgeBonus.anchor * 0.011;
      makeProb =
        0.562 +
        leagueBaseEff +
        defSchemeMod.rimMod +
        (a.drivingLayup * 0.6 + a.closeShot * 0.4 - 75) * 0.0044 +
        (offPhys.finishingMod - defPhys.rimDefenseMod) * 0.004 +
        (shooter.badgeBonus.acrobat + shooter.badgeBonus.fearless_finisher) * 0.008 +
        (isFastBreak ? 0.075 : 0) +
        dimerBoost -
        contest -
        defStyle.defBoost;
    } else {
      const contest =
        (rimProtector.player.attributes.interiorDefense - 74) * 0.002 +
        rimProtector.badgeBonus.anchor * 0.009;
      makeProb =
        0.74 +
        leagueBaseEff * 0.6 +
        defSchemeMod.rimMod * 0.8 +
        (a.drivingDunk * 0.55 + a.standingDunk * 0.45 - 75) * 0.0038 +
        (shooter.badgeBonus.posterizer + shooter.badgeBonus.rise_up) * 0.009 +
        (isFastBreak ? 0.08 : 0) -
        contest;
    }

    makeProb = Math.max(
      0.14,
      Math.min(0.88, makeProb + hcAdj + formAdj + clutchBonus + offChemistryMod + readinessMod + confidenceMod - fatiguePenalty),
    );
    const shotQuality = Math.min(99, Math.max(15, Math.round(makeProb * 125)));

    shooter.stats.fga++;
    if (shotType === '3PT') shooter.stats.tpa++;

    if (rng() < makeProb) {
      const pts: 2 | 3 = shotType === '3PT' ? 3 : 2;
      shooter.stats.fgm++;
      if (shotType === '3PT') shooter.stats.tpm++;
      shooter.stats.points += pts;

      if (isAssisted && passer) {
        passer.stats.assists++;
      }

      if (shotType === 'LAYUP' || shotType === 'DUNK') extras.paint += pts;
      if (isFastBreak) extras.fastBreak += pts;
      if (isSecondChance) extras.secondChance += pts;

      let totalScored = pts;
      let andOneMade = false;

      if (isShootingFoul) {
        defender.stats.fouls++;
        shooter.stats.fta++;
        const ftProb = Math.max(0.48, Math.min(0.95, 0.52 + (a.freeThrow - 50) * 0.0085));
        if (rng() < ftProb) {
          shooter.stats.ftm++;
          shooter.stats.points++;
          totalScored++;
          andOneMade = true;
          if (isSecondChance) extras.secondChance++;
        }
      }

      updatePlusMinus(offLineup, defLineup, totalScored);
      trackScoreSwing(isHomeOffense, totalScored, periodNum, clockStr, shooter);

      if (detailed) {
        shots.push({
          id: `${options.gameId}_sh_${possCounter}_${shots.length}`,
          period: periodNum,
          clock: clockStr,
          teamId: offTeamInput.id,
          playerId: shooter.player.id,
          playerName: shooter.stats.playerName,
          defenderName: defender.stats.playerName,
          zone,
          action,
          x,
          y,
          made: true,
          points: pts,
          shotQuality,
          assistedBy: isAssisted && passer ? passer.stats.playerName : undefined,
        });

        const verb =
          shotType === 'DUNK'
            ? 'throws down a dunk'
            : shotType === '3PT'
            ? `drills a ${zone}`
            : shotType === 'LAYUP'
            ? 'finishes in the paint'
            : `hits the ${zone.toLowerCase()} jumper`;
        const astText = isAssisted && passer ? ` (AST: ${passer.stats.playerName})` : '';
        const andOneText = isShootingFoul ? (andOneMade ? ' — AND-ONE converted!' : ' — fouled on the shot!') : '';
        const isKey = isClutch || shotType === 'DUNK' || andOneMade || (shooter.player.isUser && pts === 3);

        pushPbp({
          possessionIndex: possCounter,
          period: periodNum,
          clock: clockStr,
          teamId: offTeamInput.id,
          teamAbbr: offTeamInput.abbr,
          type: 'score',
          action,
          actorId: shooter.player.id,
          pointsScored: totalScored,
          isKeyMoment: isKey,
          text: `${action}: ${shooter.stats.playerName} ${verb} over ${defender.stats.playerName}${astText}${andOneText}`,
        });

        if (isClutch && totalScored >= 2) {
          highlights.push({
            id: `${options.gameId}_hl_clutch_${possCounter}_${highlights.length}`,
            period: periodNum,
            clock: clockStr,
            label: 'Clutch Bucket',
            description: `${shooter.stats.playerName} ${verb} in crunch time (${runningAwayScore}–${runningHomeScore}).`,
            playerId: shooter.player.id,
          });
        }
      }
      return totalScored;
    }

    if (detailed) {
      shots.push({
        id: `${options.gameId}_sh_${possCounter}_${shots.length}`,
        period: periodNum,
        clock: clockStr,
        teamId: offTeamInput.id,
        playerId: shooter.player.id,
        playerName: shooter.stats.playerName,
        defenderName: defender.stats.playerName,
        zone,
        action,
        x,
        y,
        made: false,
        points: 0,
        shotQuality,
      });
      pushPbp({
        possessionIndex: possCounter,
        period: periodNum,
        clock: clockStr,
        teamId: offTeamInput.id,
        teamAbbr: offTeamInput.abbr,
        type: 'miss',
        action,
        actorId: shooter.player.id,
        text: `${action}: ${shooter.stats.playerName} misses the ${zone.toLowerCase()} look contested by ${defender.stats.playerName}.`,
      });
    }

    return handleRebound(
      offLineup,
      defLineup,
      offRot,
      defRot,
      offStyle,
      defStyle,
      offTeamInput,
      defTeamInput,
      defSchemeMod,
      isHomeOffense,
      periodIdx,
      clockSec,
      isSecondChance,
      shotType,
    );
  };

  const handleRebound = (
    offLineup: RotationSlot[],
    defLineup: RotationSlot[],
    offRot: RotationSlot[],
    defRot: RotationSlot[],
    offStyle: ReturnType<typeof styleModifiers>,
    defStyle: ReturnType<typeof styleModifiers>,
    offTeamInput: SimTeamInput,
    defTeamInput: SimTeamInput,
    defSchemeMod: ReturnType<typeof schemeModifiers>,
    isHomeOffense: boolean,
    periodIdx: number,
    clockSec: number,
    alreadySecondChance: boolean,
    shotType: '3PT' | 'MID' | 'LAYUP' | 'DUNK',
  ): number => {
    const offRebStrength = offLineup.reduce(
      (s, p) =>
        s +
        p.player.attributes.offensiveRebound * 0.7 +
        p.player.attributes.reboundingIQ * 0.3 +
        getPhysicalModifiers(p.player).reboundMod * 1.4 +
        p.badgeBonus.rebound_chaser * 5,
      0,
    );
    const defRebStrength = defLineup.reduce(
      (s, p) =>
        s +
        p.player.attributes.defensiveRebound * 0.65 +
        p.player.attributes.boxout * 0.35 +
        getPhysicalModifiers(p.player).reboundMod * 1.4 +
        (p.badgeBonus.boxout_beast + p.badgeBonus.rebound_chaser) * 5,
      0,
    );

    const tacOrebAdj =
      (offTeamInput.tacticalProfile ? (offTeamInput.tacticalProfile.offensiveReboundPriority - 52) * 0.0014 - (offTeamInput.tacticalProfile.offensiveSystem === 'Five-Out' ? 0.025 : 0) : 0);
    const orebBase = shotType === '3PT' ? 0.25 : 0.23;
    const orebProb = Math.max(
      0.12,
      Math.min(0.39, orebBase + defSchemeMod.orebMod + tacOrebAdj + (offRebStrength - defRebStrength) * 0.00045),
    );

    if (rng() < orebProb) {
      const oRebber = pickWeighted(
        offLineup,
        offLineup.map((p) => {
          const posBoost = p.player.position === 'C' ? 1.55 : p.player.position === 'PF' ? 1.35 : p.player.position === 'SF' ? 0.95 : 0.55;
          const focusBoost = p.player.isUser && offTeamInput.pregamePlan?.personalFocus === 'Crash the Glass' ? 1.38 : 1;
          return (
            Math.max(15, p.player.attributes.offensiveRebound + getPhysicalModifiers(p.player).reboundMod * 2) *
            posBoost *
            focusBoost *
            (1 + p.badgeBonus.rebound_chaser * 0.08)
          );
        }),
        rng,
      );
      oRebber.stats.offensiveRebounds++;
      oRebber.stats.rebounds++;
      if (!alreadySecondChance) {
        return simPossession(
          offRot,
          defRot,
          offStyle,
          defStyle,
          offTeamInput,
          defTeamInput,
          defSchemeMod,
          isHomeOffense,
          periodIdx,
          Math.max(4, clockSec - 4),
          true,
        );
      }
      return 0;
    } else {
      const dRebber = pickWeighted(
        defLineup,
        defLineup.map((p) => {
          const posBoost = p.player.position === 'C' ? 1.5 : p.player.position === 'PF' ? 1.3 : p.player.position === 'SF' ? 1.0 : 0.65;
          const focusBoost = p.player.isUser && defTeamInput.pregamePlan?.personalFocus === 'Crash the Glass' ? 1.35 : 1;
          return (
            Math.max(20, p.player.attributes.defensiveRebound + p.player.attributes.boxout * 0.3 + getPhysicalModifiers(p.player).reboundMod * 2) *
            posBoost *
            focusBoost *
            (1 + (p.badgeBonus.boxout_beast + p.badgeBonus.rebound_chaser) * 0.08)
          );
        }),
        rng,
      );
      dRebber.stats.defensiveRebounds++;
      dRebber.stats.rebounds++;
      return 0;
    }
  };

  const updatePlusMinus = (offLineup: RotationSlot[], defLineup: RotationSlot[], pts: number) => {
    for (const p of offLineup) p.stats.plusMinus += pts;
    for (const p of defLineup) p.stats.plusMinus -= pts;
  };

  // Run regulation periods
  const possPerPeriod = Math.floor(basePossessions / periods);
  const remainderPoss = basePossessions - possPerPeriod * periods;

  for (let p = 0; p < periods; p++) {
    const count = possPerPeriod + (p === periods - 1 ? remainderPoss : 0);
    const periodTag = periods === 4 ? `Quarter ${p + 1}` : p === 0 ? '1st Half' : '2nd Half';
    pushPbp({
      possessionIndex: possCounter,
      period: p + 1,
      clock: formatClock(periodSeconds),
      teamId: options.home.id,
      teamAbbr: options.home.abbr,
      type: 'period',
      text: `Tipoff — ${periodTag} begins (${options.away.abbr} ${runningAwayScore} – ${options.home.abbr} ${runningHomeScore}).`,
      isKeyMoment: true,
    });

    for (let i = 0; i < count; i++) {
      const clockHome = Math.max(8, periodSeconds * (1 - (i + 0.3) / count));
      const clockAway = Math.max(2, periodSeconds * (1 - (i + 0.8) / count));
      homeQuarters[p] += simPossession(
        homeRot,
        awayRot,
        homeStyle,
        awayStyle,
        options.home,
        options.away,
        awaySchemeMod,
        true,
        p,
        clockHome,
        false,
      );
      awayQuarters[p] += simPossession(
        awayRot,
        homeRot,
        awayStyle,
        homeStyle,
        options.away,
        options.home,
        homeSchemeMod,
        false,
        p,
        clockAway,
        false,
      );
    }
  }

  // Overtime periods if tied
  let overtimePeriods = 0;
  let homeTotal = homeQuarters.reduce((s, n) => s + n, 0);
  let awayTotal = awayQuarters.reduce((s, n) => s + n, 0);

  while (homeTotal === awayTotal && overtimePeriods < 4) {
    overtimePeriods++;
    const otPoss = isNBA ? 10 : isHS ? 7 : 8;
    const otMins = ruleset.overtimeMinutes;
    let hOt = 0;
    let aOt = 0;
    for (let s = 0; s < Math.min(5, homeRot.length); s++) {
      homeRot[s].stats.minutes += otMins;
      homeRot[s].actualMinutes += otMins;
    }
    for (let s = 0; s < Math.min(5, awayRot.length); s++) {
      awayRot[s].stats.minutes += otMins;
      awayRot[s].actualMinutes += otMins;
    }

    pushPbp({
      possessionIndex: possCounter,
      period: periods + overtimePeriods,
      clock: `${otMins}:00`,
      teamId: options.home.id,
      teamAbbr: options.home.abbr,
      type: 'period',
      text: `Overtime ${overtimePeriods} begins tied at ${homeTotal}–${awayTotal}!`,
      isKeyMoment: true,
    });

    for (let i = 0; i < otPoss; i++) {
      const clockHome = Math.max(10, 300 * (1 - (i + 0.3) / otPoss));
      const clockAway = Math.max(3, 300 * (1 - (i + 0.8) / otPoss));
      hOt += simPossession(
        homeRot,
        awayRot,
        homeStyle,
        awayStyle,
        options.home,
        options.away,
        awaySchemeMod,
        true,
        periods + overtimePeriods - 1,
        clockHome,
        false,
      );
      aOt += simPossession(
        awayRot,
        homeRot,
        awayStyle,
        homeStyle,
        options.away,
        options.home,
        homeSchemeMod,
        false,
        periods + overtimePeriods - 1,
        clockAway,
        false,
      );
    }
    homeQuarters.push(hOt);
    awayQuarters.push(aOt);
    homeTotal += hOt;
    awayTotal += aOt;
  }

  if (homeTotal === awayTotal) {
    const winnerSlot = homeRot[0];
    winnerSlot.stats.fga++;
    winnerSlot.stats.fgm++;
    winnerSlot.stats.points += 2;
    homeQuarters[homeQuarters.length - 1] += 2;
    homeTotal += 2;
    trackScoreSwing(true, 2, periods + overtimePeriods, '0:01', winnerSlot);
    pushPbp({
      possessionIndex: possCounter + 1,
      period: periods + overtimePeriods,
      clock: '0:01',
      teamId: options.home.id,
      teamAbbr: options.home.abbr,
      type: 'score',
      actorId: winnerSlot.player.id,
      pointsScored: 2,
      isKeyMoment: true,
      text: `BUZZER BEATER! ${winnerSlot.stats.playerName} hits the game-winner as time expires!`,
    });
  }

  const buildTeamBox = (
    team: SimTeamInput,
    rot: RotationSlot[],
    quarters: number[],
    extras: typeof homeExtras,
  ): TeamBoxScore => {
    const totalTeamFga = rot.reduce((s, r) => s + r.stats.fga, 0);
    const totalTeamFta = rot.reduce((s, r) => s + r.stats.fta, 0);
    const totalTeamTov = rot.reduce((s, r) => s + r.stats.turnovers, 0);
    const teamUsageDenom = Math.max(1, totalTeamFga + 0.44 * totalTeamFta + totalTeamTov);
    const teamMinutesTotal = rot.reduce((s, r) => s + r.stats.minutes, 0);

    const players: PlayerBoxScore[] = rot.map((r) => {
      const s = r.stats;
      const pPlays = s.fga + 0.44 * s.fta + s.turnovers;
      const usg =
        s.minutes > 0
          ? Math.min(48, Number((((pPlays * (teamMinutesTotal / 5)) / (s.minutes * teamUsageDenom)) * 100).toFixed(1)))
          : 0;
      const gs =
        s.points +
        0.4 * s.fgm -
        0.7 * s.fga -
        0.4 * (s.fta - s.ftm) +
        0.7 * s.offensiveRebounds +
        0.3 * s.defensiveRebounds +
        s.steals +
        0.7 * s.assists +
        0.7 * s.blocks -
        0.4 * s.fouls -
        s.turnovers;
      return {
        ...s,
        usagePct: usg,
        gameScore: Number(gs.toFixed(1)),
      };
    });

    const sum = (fn: (p: PlayerBoxScore) => number) => players.reduce((acc, p) => acc + fn(p), 0);

    return {
      teamId: team.id,
      teamName: team.name,
      teamAbbr: team.abbr,
      points: sum((p) => p.points),
      quarterScores: quarters,
      fgm: sum((p) => p.fgm),
      fga: sum((p) => p.fga),
      tpm: sum((p) => p.tpm),
      tpa: sum((p) => p.tpa),
      ftm: sum((p) => p.ftm),
      fta: sum((p) => p.fta),
      offensiveRebounds: sum((p) => p.offensiveRebounds),
      defensiveRebounds: sum((p) => p.defensiveRebounds),
      rebounds: sum((p) => p.rebounds),
      assists: sum((p) => p.assists),
      steals: sum((p) => p.steals),
      blocks: sum((p) => p.blocks),
      turnovers: sum((p) => p.turnovers),
      fouls: sum((p) => p.fouls),
      pointsInPaint: extras.paint,
      fastBreakPoints: extras.fastBreak,
      secondChancePoints: extras.secondChance,
      possessions: extras.poss,
      players,
    };
  };

  const homeBox = buildTeamBox(options.home, homeRot, homeQuarters, homeExtras);
  const awayBox = buildTeamBox(options.away, awayRot, awayQuarters, awayExtras);

  const winnerBox = homeBox.points >= awayBox.points ? homeBox : awayBox;
  const loserBox = homeBox.points >= awayBox.points ? awayBox : homeBox;
  const mvp = [...winnerBox.players].sort((a, b) => b.gameScore - a.gameScore)[0];

  const otText = overtimePeriods > 0 ? ` (${overtimePeriods > 1 ? `${overtimePeriods}OT` : 'OT'})` : '';
  const summary = `${winnerBox.teamName} defeated ${loserBox.teamName} ${winnerBox.points}–${loserBox.points}${otText}. ${mvp.playerName} led the way with ${mvp.points} PTS, ${mvp.rebounds} REB, ${mvp.assists} AST.`;

  // Evidence-based Film Room notes derived strictly from recorded box/shot data
  const filmRoomNotes: string[] = [];
  if (detailed) {
    const paintDiff = homeBox.pointsInPaint - awayBox.pointsInPaint;
    if (Math.abs(paintDiff) >= 8) {
      const paintTeam = paintDiff > 0 ? homeBox.teamName : awayBox.teamName;
      filmRoomNotes.push(
        `${paintTeam} controlled the interior, winning points in the paint ${Math.max(homeBox.pointsInPaint, awayBox.pointsInPaint)}–${Math.min(homeBox.pointsInPaint, awayBox.pointsInPaint)}.`,
      );
    }
    const home3Pct = homeBox.tpa > 0 ? Math.round((homeBox.tpm / homeBox.tpa) * 100) : 0;
    const away3Pct = awayBox.tpa > 0 ? Math.round((awayBox.tpm / awayBox.tpa) * 100) : 0;
    filmRoomNotes.push(
      `Perimeter battle: ${homeBox.teamAbbr} shot ${homeBox.tpm}/${homeBox.tpa} (${home3Pct}%) from three against ${awayDefScheme}, while ${awayBox.teamAbbr} went ${awayBox.tpm}/${awayBox.tpa} (${away3Pct}%) against ${homeDefScheme}.`,
    );
    const rebDiff = homeBox.rebounds - awayBox.rebounds;
    if (Math.abs(rebDiff) >= 6) {
      const rebTeam = rebDiff > 0 ? homeBox.teamName : awayBox.teamName;
      filmRoomNotes.push(
        `${rebTeam} dominated the glass by +${Math.abs(rebDiff)} total rebounds (${homeBox.offensiveRebounds} vs ${awayBox.offensiveRebounds} OREB).`,
      );
    }
    const tovDiff = awayBox.turnovers - homeBox.turnovers;
    if (Math.abs(tovDiff) >= 4) {
      const cleanTeam = tovDiff > 0 ? homeBox.teamName : awayBox.teamName;
      filmRoomNotes.push(
        `Ball security edge went to ${cleanTeam} (${homeBox.teamAbbr} ${homeBox.turnovers} TOV vs ${awayBox.teamAbbr} ${awayBox.turnovers} TOV).`,
      );
    }
    filmRoomNotes.push(
      `Game flow featured ${leadChanges} lead changes (largest leads: ${homeBox.teamAbbr} +${largestLeadHome}, ${awayBox.teamAbbr} +${largestLeadAway}).`,
    );
  }

  return {
    gameId: options.gameId,
    seed,
    date: options.date,
    seasonLabel: options.seasonLabel,
    league: options.league,
    competitionType: options.competitionType,
    rulesetId: ruleset.id,
    competitionId: options.competitionId,
    neutralSite: Boolean(options.neutralSite),
    overtimePeriods,
    home: homeBox,
    away: awayBox,
    mvpPlayerId: mvp.playerId,
    mvpPlayerName: mvp.playerName,
    summary,
    playByPlay: detailed ? playByPlay : undefined,
    shots: detailed ? shots : undefined,
    highlights: detailed ? highlights.slice(0, 10) : undefined,
    filmRoomNotes: detailed ? filmRoomNotes : undefined,
    homeScheme: homeDefScheme,
    awayScheme: awayDefScheme,
    largestLeadHome,
    largestLeadAway,
    leadChanges,
  };
}
