import {
  CoachingStyle,
  GameBoxScore,
  LeagueType,
  Player,
  PlayerBoxScore,
  Position,
  TeamBoxScore,
} from '../../types/basketball';
import { BADGE_TIER_WEIGHT } from '../../data/badges';
import { getPhysicalModifiers } from '../ratings/overall';

export interface SimTeamInput {
  id: string;
  name: string;
  abbr: string;
  pace: number;
  coachingStyle: CoachingStyle;
  roster: Player[];
  userRoleOverride?: string | null;
  coachTrust?: number;
}

export interface SimGameOptions {
  gameId: string;
  date: string;
  seasonLabel: string;
  league: LeagueType;
  competitionType: GameBoxScore['competitionType'];
  home: SimTeamInput;
  away: SimTeamInput;
  neutralSite?: boolean;
  importance?: number; // 1.0 regular, 1.15 tournament/playoff
  rng?: () => number;
}

interface RotationSlot {
  player: Player;
  started: boolean;
  targetMinutes: number;
  actualMinutes: number;
  usageWeight: number;
  badgeBonus: Record<string, number>;
  stats: PlayerBoxScore;
}

const POS_ORDER: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

function badgeScore(player: Player, badgeId: string): number {
  const found = player.badges.find((b) => b.badgeId === badgeId);
  return found ? BADGE_TIER_WEIGHT[found.tier] : 0;
}

function buildRotation(team: SimTeamInput, league: LeagueType): RotationSlot[] {
  const regulationTeamMinutes = league === 'NBA' ? 240 : 200; // 48*5 or 40*5
  const available = team.roster.filter((p) => !p.injury);
  const pool = available.length >= 5 ? [...available] : [...team.roster];

  // Pick 5 starters covering PG..C cleanly using best fit at each spot
  const starters: Player[] = [];
  const remaining = [...pool];

  // Check if user has manual sandbox role override or earned starter trust
  const userPlayer = remaining.find((p) => p.isUser);
  const forceStartUser =
    userPlayer &&
    team.userRoleOverride &&
    ['Starter', 'Star Player', 'Team Leader', 'All-Star', 'Franchise Cornerstone', 'Superstar', 'League Legend'].includes(
      team.userRoleOverride,
    );

  if (forceStartUser && userPlayer) {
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

  // Ensure user player gets rotation minutes if not injured (according to role, not forced 35!)
  if (userPlayer && !starters.includes(userPlayer) && !activeBench.includes(userPlayer)) {
    if (activeBench.length > 0) {
      activeBench[activeBench.length - 1] = userPlayer;
    } else {
      activeBench.push(userPlayer);
    }
  }

  const allActive = [...starters, ...activeBench];

  // Assign target minutes summing strictly to regulationTeamMinutes (200 NCAA / 240 NBA)
  const rawWeights = allActive.map((p, idx) => {
    const isStarter = idx < starters.length;
    let w = isStarter ? 30 + (p.overall - 75) * 0.45 : 14 + (p.overall - 72) * 0.35;
    if (p.isUser) {
      if (team.userRoleOverride === 'Bench Player' || team.userRoleOverride === 'End of Bench') w = 9;
      else if (team.userRoleOverride === 'Deep Rotation' || team.userRoleOverride === 'Developmental Prospect') w = 13;
      else if (team.userRoleOverride === 'Rotation Player') w = 18;
      else if (team.userRoleOverride === 'Sixth Man') w = 24;
      else if (team.userRoleOverride === 'Star Player' || team.userRoleOverride === 'Superstar' || team.userRoleOverride === 'Franchise Cornerstone') w = 36;
      else if (!isStarter) {
        const trust = team.coachTrust ?? 45;
        w = 10 + (trust / 100) * 14;
      }
    }
    w *= Math.max(0.75, 1 - p.fatigue * 0.0025);
    return Math.max(league === 'NBA' ? 8 : 6, w);
  });

  const weightTotal = rawWeights.reduce((s, n) => s + n, 0);
  const maxPlayerMin = league === 'NBA' ? 40 : 37;
  const minAlloc = rawWeights.map((w) =>
    Math.min(maxPlayerMin, Math.max(4, Math.round((w / weightTotal) * regulationTeamMinutes))),
  );

  // Exact normalization to regulationTeamMinutes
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

    // Dampened usage curve so even a 99 OVR doesn't take 90% of team shots
    const usageBase = Math.pow(Math.max(50, offensiveRating + player.recentForm * 0.7) / 72, 2.35);

    return {
      player,
      started: idx < starters.length,
      targetMinutes: minAlloc[idx],
      actualMinutes: minAlloc[idx],
      usageWeight: usageBase,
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

function effectiveSelectionScore(player: Player, coachTrust?: number): number {
  const trustAdj = player.isUser && coachTrust !== undefined ? (coachTrust - 50) * 0.14 : 0;
  return player.overall + player.recentForm * 0.4 + trustAdj - player.fatigue * 0.08;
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
  rng: () => number,
): RotationSlot[] {
  if (rotation.length <= 5) return rotation;
  // 64% starters on floor, 36% mixed rotation unit weighted by minutes (realistic NBA/NCAA rotation)
  if (rng() < 0.64) {
    let ok = true;
    for (let i = 0; i < 5; i++) {
      if (rotation[i].stats.fouls >= foulLimit) {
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
      return { paceDelta: 1, threeRate: 0.09, rimRate: -0.04, defBoost: 0, fastBreakProb: 0.14 };
    case 'Inside Oriented':
      return { paceDelta: -1.5, threeRate: -0.08, rimRate: 0.09, defBoost: 0.005, fastBreakProb: 0.11 };
    case 'Motion Offense':
      return { paceDelta: 0.5, threeRate: 0.04, rimRate: 0.02, defBoost: 0.004, fastBreakProb: 0.15 };
    case 'Pick-and-Roll Heavy':
      return { paceDelta: 1, threeRate: 0.02, rimRate: 0.04, defBoost: 0, fastBreakProb: 0.15 };
    case 'Defensive Pressure':
      return { paceDelta: 0, threeRate: -0.01, rimRate: 0, defBoost: 0.018, fastBreakProb: 0.17 };
    case 'Switch-Heavy Defense':
      return { paceDelta: 0, threeRate: 0, rimRate: 0, defBoost: 0.015, fastBreakProb: 0.14 };
    case 'Zone Defense':
      return { paceDelta: -2, threeRate: 0, rimRate: 0, defBoost: 0.012, fastBreakProb: 0.12 };
    default:
      return { paceDelta: 0, threeRate: 0, rimRate: 0, defBoost: 0, fastBreakProb: 0.14 };
  }
}

export function simulateBasketballGame(options: SimGameOptions): GameBoxScore {
  const rng = options.rng ?? Math.random;
  const isNBA = options.league === 'NBA';
  const foulLimit = isNBA ? 6 : 5;
  const periods = isNBA ? 4 : 2;

  const homeRot = buildRotation(options.home, options.league);
  const awayRot = buildRotation(options.away, options.league);

  const homeStyle = styleModifiers(options.home.coachingStyle);
  const awayStyle = styleModifiers(options.away.coachingStyle);

  // Calculate possessions per team from both teams' paces + slight game variance
  const rawPace =
    (options.home.pace + options.away.pace) / 2 +
    (homeStyle.paceDelta + awayStyle.paceDelta) * 0.5 +
    (rng() - 0.5) * (isNBA ? 5 : 4.5);

  const basePossessions = isNBA
    ? Math.max(91, Math.min(108, Math.round(rawPace)))
    : Math.max(61, Math.min(77, Math.round(rawPace)));

  const homeQuarters: number[] = Array(periods).fill(0);
  const awayQuarters: number[] = Array(periods).fill(0);

  const homeExtras = { paint: 0, fastBreak: 0, secondChance: 0, poss: 0 };
  const awayExtras = { paint: 0, fastBreak: 0, secondChance: 0, poss: 0 };

  const homeCourtBonus = options.neutralSite ? 0 : isNBA ? 0.014 : 0.022;

  const simPossession = (
    offRot: RotationSlot[],
    defRot: RotationSlot[],
    offStyle: ReturnType<typeof styleModifiers>,
    defStyle: ReturnType<typeof styleModifiers>,
    isHomeOffense: boolean,
    periodIdx: number,
    isSecondChance: boolean,
  ): number => {
    const offLineup = selectLineupForPossession(offRot, foulLimit, rng);
    const defLineup = selectLineupForPossession(defRot, foulLimit, rng);
    const extras = isHomeOffense ? homeExtras : awayExtras;
    if (!isSecondChance) extras.poss++;

    const shooter = pickWeighted(
      offLineup,
      offLineup.map((s) => s.usageWeight),
      rng,
    );
    const teammates = offLineup.filter((s) => s.player.id !== shooter.player.id);
    const passer =
      teammates.length > 0
        ? pickWeighted(
            teammates,
            teammates.map(
              (t) =>
                t.player.attributes.passVision * 0.4 +
                t.player.attributes.passAccuracy * 0.35 +
                t.player.attributes.ballHandle * 0.25,
            ),
            rng,
          )
        : null;

    // Match defender by position if possible
    const defender =
      defLineup.find((d) => d.player.position === shooter.player.position) ??
      defLineup[Math.floor(rng() * defLineup.length)];

    const rimProtector = [...defLineup].sort(
      (a, b) =>
        b.player.attributes.block +
        b.player.attributes.interiorDefense -
        (a.player.attributes.block + a.player.attributes.interiorDefense),
    )[0];

    // 1. TURNOVER CHECK
    const ballSecurity =
      shooter.player.attributes.ballSecurity * 0.55 +
      shooter.player.attributes.ballHandle * 0.3 +
      shooter.player.attributes.passingIQ * 0.15;
    const defStealPressure =
      defender.player.attributes.steal * 0.55 +
      defender.player.attributes.perimeterDefense * 0.45 +
      (defender.badgeBonus.glove + defender.badgeBonus.interceptor) * 2.2;

    const baseTovProb = isNBA ? 0.122 : 0.158;
    const tovProb = Math.max(
      0.06,
      Math.min(
        0.24,
        baseTovProb +
          (defStealPressure - ballSecurity) * 0.0016 -
          shooter.badgeBonus.unpluckable * 0.006,
      ),
    );

    if (rng() < tovProb) {
      shooter.stats.turnovers++;
      // ~55% of turnovers are live-ball steals
      if (rng() < 0.56) {
        const stealer = pickWeighted(
          defLineup,
          defLineup.map(
            (d) =>
              d.player.attributes.steal * 1.4 +
              (d.badgeBonus.glove + d.badgeBonus.interceptor) * 8,
          ),
          rng,
        );
        stealer.stats.steals++;
      }
      return 0;
    }

    // 2. DETERMINE SHOT TYPE (3PT, Mid-Range, Layup, Dunk)
    const a = shooter.player.attributes;
    const threeWeight = Math.max(
      4,
      (a.threePointShot - 45) * 1.15 + offStyle.threeRate * 180 + (shooter.player.position === 'C' ? -18 : 6),
    );
    const midWeight = Math.max(6, (a.midRangeShot - 42) * 0.72);
    const layupWeight = Math.max(
      12,
      (a.drivingLayup * 0.6 + a.closeShot * 0.4 - 40) * 1.1 + offStyle.rimRate * 160,
    );
    const dunkWeight = Math.max(
      2,
      (a.drivingDunk * 0.55 + a.standingDunk * 0.45 - 52) * 0.65 +
        (shooter.player.position === 'C' || shooter.player.position === 'PF' ? 10 : 0),
    );

    const shotType = pickWeighted<'3PT' | 'MID' | 'LAYUP' | 'DUNK'>(
      ['3PT', 'MID', 'LAYUP', 'DUNK'],
      [threeWeight, midWeight, layupWeight, dunkWeight],
      rng,
    );

    const isFastBreak = !isSecondChance && rng() < offStyle.fastBreakProb;
    const isAssisted =
      passer !== null &&
      rng() <
        (shotType === '3PT'
          ? 0.76
          : shotType === 'DUNK'
          ? 0.68
          : shotType === 'LAYUP'
          ? 0.52
          : 0.48) +
          (passer.player.attributes.passVision - 72) * 0.003;

    const dimerBoost = isAssisted && passer ? passer.badgeBonus.dimer * 0.011 : 0;

    // 3. FOUL CHECK (Shooting Foul)
    const foulBase = shotType === '3PT' ? 0.025 : shotType === 'MID' ? 0.08 : 0.19;
    const drawFoulFactor = (a.drawFoul - defender.player.attributes.discipline) * 0.0018;
    const shootingFoulProb = Math.max(0.015, Math.min(0.32, foulBase + drawFoulFactor));
    const isShootingFoul = rng() < shootingFoulProb;

    if (isShootingFoul && rng() < 0.82) {
      // Non-and-1 shooting foul -> Free Throws
      const fouler = shotType === 'LAYUP' || shotType === 'DUNK' ? rimProtector : defender;
      fouler.stats.fouls++;
      const numFT = shotType === '3PT' ? 3 : 2;
      const ftProb = Math.max(
        0.48,
        Math.min(0.95, 0.52 + (a.freeThrow - 50) * 0.0085 - shooter.player.fatigue * 0.0006),
      );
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
      }
      return pts;
    }

    // 4. BLOCK CHECK (for paint & jump shots — calibrated for ~4-6 team blocks per game)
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
      // Rebound after block
      return handleRebound(
        offLineup,
        defLineup,
        offRot,
        defRot,
        offStyle,
        defStyle,
        isHomeOffense,
        periodIdx,
        isSecondChance,
        shotType,
      );
    }

    // 5. SHOT MAKE PROBABILITY
    const leagueBaseEff = isNBA ? 0 : -0.026; // NCAA shoots slightly lower FG% than NBA
    const hcAdj = isHomeOffense ? homeCourtBonus : -homeCourtBonus * 0.5;
    const formAdj = shooter.player.recentForm * 0.0035;
    const fatiguePenalty = shooter.player.fatigue * 0.0005;

    let makeProb = 0.45;
    if (shotType === '3PT') {
      const contest =
        (defender.player.attributes.perimeterDefense - 74) * 0.0022 +
        defender.badgeBonus.challenger * 0.008 -
        shooter.badgeBonus.deadeye * 0.007;
      makeProb =
        0.352 +
        leagueBaseEff * 0.65 +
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
        (a.drivingLayup * 0.6 + a.closeShot * 0.4 - 75) * 0.0044 +
        (offPhys.finishingMod - defPhys.rimDefenseMod) * 0.004 +
        (shooter.badgeBonus.acrobat + shooter.badgeBonus.fearless_finisher) * 0.008 +
        (isFastBreak ? 0.075 : 0) +
        dimerBoost -
        contest -
        defStyle.defBoost;
    } else {
      // DUNK
      const contest =
        (rimProtector.player.attributes.interiorDefense - 74) * 0.002 +
        rimProtector.badgeBonus.anchor * 0.009;
      makeProb =
        0.74 +
        leagueBaseEff * 0.6 +
        (a.drivingDunk * 0.55 + a.standingDunk * 0.45 - 75) * 0.0038 +
        (shooter.badgeBonus.posterizer + shooter.badgeBonus.rise_up) * 0.009 +
        (isFastBreak ? 0.08 : 0) -
        contest;
    }

    makeProb = Math.max(0.14, Math.min(0.88, makeProb + hcAdj + formAdj - fatiguePenalty));

    shooter.stats.fga++;
    if (shotType === '3PT') shooter.stats.tpa++;

    if (rng() < makeProb) {
      const pts = shotType === '3PT' ? 3 : 2;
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

      // Occasional And-1 free throw
      if (isShootingFoul) {
        defender.stats.fouls++;
        shooter.stats.fta++;
        const ftProb = Math.max(0.48, Math.min(0.95, 0.52 + (a.freeThrow - 50) * 0.0085));
        if (rng() < ftProb) {
          shooter.stats.ftm++;
          shooter.stats.points++;
          totalScored++;
          if (isSecondChance) extras.secondChance++;
        }
      }

      updatePlusMinus(offLineup, defLineup, totalScored);
      return totalScored;
    }

    // Missed shot -> Rebound
    return handleRebound(
      offLineup,
      defLineup,
      offRot,
      defRot,
      offStyle,
      defStyle,
      isHomeOffense,
      periodIdx,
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
    isHomeOffense: boolean,
    periodIdx: number,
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

    const orebBase = shotType === '3PT' ? 0.25 : 0.23;
    const orebProb = Math.max(
      0.14,
      Math.min(0.36, orebBase + (offRebStrength - defRebStrength) * 0.00045),
    );

    if (rng() < orebProb) {
      const oRebber = pickWeighted(
        offLineup,
        offLineup.map((p) => {
          const posBoost = p.player.position === 'C' ? 1.55 : p.player.position === 'PF' ? 1.35 : p.player.position === 'SF' ? 0.95 : 0.55;
          return (
            Math.max(15, p.player.attributes.offensiveRebound + getPhysicalModifiers(p.player).reboundMod * 2) *
            posBoost *
            (1 + p.badgeBonus.rebound_chaser * 0.08)
          );
        }),
        rng,
      );
      oRebber.stats.offensiveRebounds++;
      oRebber.stats.rebounds++;
      // Allow at most one second-chance putback/possession chain to keep tempo realistic
      if (!alreadySecondChance) {
        return simPossession(offRot, defRot, offStyle, defStyle, isHomeOffense, periodIdx, true);
      }
      return 0;
    } else {
      const dRebber = pickWeighted(
        defLineup,
        defLineup.map((p) => {
          const posBoost = p.player.position === 'C' ? 1.5 : p.player.position === 'PF' ? 1.3 : p.player.position === 'SF' ? 1.0 : 0.65;
          return (
            Math.max(20, p.player.attributes.defensiveRebound + p.player.attributes.boxout * 0.3 + getPhysicalModifiers(p.player).reboundMod * 2) *
            posBoost *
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
    for (let i = 0; i < count; i++) {
      homeQuarters[p] += simPossession(homeRot, awayRot, homeStyle, awayStyle, true, p, false);
      awayQuarters[p] += simPossession(awayRot, homeRot, awayStyle, homeStyle, false, p, false);
    }
  }

  // Overtime periods if tied (each OT adds 5 minutes per floor spot = 25 team minutes)
  let overtimePeriods = 0;
  let homeTotal = homeQuarters.reduce((s, n) => s + n, 0);
  let awayTotal = awayQuarters.reduce((s, n) => s + n, 0);

  while (homeTotal === awayTotal && overtimePeriods < 4) {
    overtimePeriods++;
    const otPoss = isNBA ? 10 : 8;
    let hOt = 0;
    let aOt = 0;
    // Add 5 mins to each starter (exact +25 team minutes per OT)
    for (let s = 0; s < Math.min(5, homeRot.length); s++) {
      homeRot[s].stats.minutes += 5;
      homeRot[s].actualMinutes += 5;
    }
    for (let s = 0; s < Math.min(5, awayRot.length); s++) {
      awayRot[s].stats.minutes += 5;
      awayRot[s].actualMinutes += 5;
    }

    for (let i = 0; i < otPoss; i++) {
      hOt += simPossession(homeRot, awayRot, homeStyle, awayStyle, true, periods + overtimePeriods - 1, false);
      aOt += simPossession(awayRot, homeRot, awayStyle, homeStyle, false, periods + overtimePeriods - 1, false);
    }
    homeQuarters.push(hOt);
    awayQuarters.push(aOt);
    homeTotal += hOt;
    awayTotal += aOt;
  }

  // Sudden-death single tiebreak possession if still deadlocked after 4OT (prevents draws)
  if (homeTotal === awayTotal) {
    const winnerSlot = homeRot[0];
    winnerSlot.stats.fga++;
    winnerSlot.stats.fgm++;
    winnerSlot.stats.points += 2;
    homeQuarters[homeQuarters.length - 1] += 2;
    homeTotal += 2;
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
      // Hollinger Game Score formula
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

  return {
    gameId: options.gameId,
    date: options.date,
    seasonLabel: options.seasonLabel,
    league: options.league,
    competitionType: options.competitionType,
    neutralSite: Boolean(options.neutralSite),
    overtimePeriods,
    home: homeBox,
    away: awayBox,
    mvpPlayerId: mvp.playerId,
    mvpPlayerName: mvp.playerName,
    summary,
  };
}
