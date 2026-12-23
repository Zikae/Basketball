import {
  CareerState,
  CompetitionStatBucket,
  GameBoxScore,
  LeagueRecordEntry,
  LeagueType,
  Player,
  PlayerBoxScore,
  PlayerSeasonStats,
  PlayerShotBreakdown,
  TeamRecord,
} from '../../types/basketball';
import { createEmptyStats } from '../../data/nba/rosters';

export interface DerivedPlayerAverages {
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  tpg: number;
  mpg: number;
  fgPct: number;
  tpPct: number;
  ftPct: number;
  efgPct: number;
  tsPct: number;
  perEstimate: number;
}

export interface ExpandedAdvancedAnalytics extends DerivedPlayerAverages {
  // Offensive
  usgPct: number;
  ortg: number;
  astPct: number;
  astToTov: number;
  potentialAstPg: number;
  secondaryAstPg: number;
  passesToFoulPg: number;
  tovPct: number;
  ppp: number;
  rimFreq: number;
  rimPct: number;
  paintFreq: number;
  paintPct: number;
  midFreq: number;
  midPct: number;
  threePAr: number;
  cornerThreePct: number;
  aboveBreakThreePct: number;
  // Defensive
  drtg: number;
  netRtg: number;
  stlPct: number;
  blkPct: number;
  drebPct: number;
  oppFgPct: number;
  oppThreePct: number;
  contestRate: number;
  turnoversForcedPg: number;
  onBallStlPg: number;
  passingLaneStlPg: number;
  looseBallStlPg: number;
  // Rebounding
  trbPct: number;
  orbPct: number;
  drbPct: number;
  orebPg: number;
  drebPg: number;
  rebChancesPg: number;
  rebConversionPct: number;
  contestedRebPg: number;
  contestedRebPct: number;
  boxoutsPg: number;
  // Efficiency
  pps: number;
  ftr: number;
  // v2.1 Event-Level Playmaking & Defensive Granularity
  assistOppPg: number;
  passesLeadingToShotsPg: number;
  touchesPg: number;
  timeOfPossessionSecPg: number;
  deflectionsPg: number;
  alteredShotsPg: number;
  rimContestsPg: number;
}

export interface Per36Rates {
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  tpg: number;
  fga: number;
  tpa: number;
  fta: number;
  pts36: number;
  reb36: number;
  ast36: number;
  stl36: number;
  blk36: number;
  tov36: number;
  fga36: number;
  tpa36: number;
  fta36: number;
}

export interface Per100Rates {
  ppg: number;
  rpg: number;
  apg: number;
  spg: number;
  bpg: number;
  tpg: number;
  pts100: number;
  reb100: number;
  ast100: number;
  stl100: number;
  blk100: number;
  tov100: number;
}

export function computePer36Rates(s: PlayerSeasonStats): Per36Rates {
  const mins = s.minutes;
  if (mins <= 0) {
    return {
      ppg: 0,
      rpg: 0,
      apg: 0,
      spg: 0,
      bpg: 0,
      tpg: 0,
      fga: 0,
      tpa: 0,
      fta: 0,
      pts36: 0,
      reb36: 0,
      ast36: 0,
      stl36: 0,
      blk36: 0,
      tov36: 0,
      fga36: 0,
      tpa36: 0,
      fta36: 0,
    };
  }
  const scale = 36 / mins;
  const r1 = (n: number) => Number((Number.isFinite(n) ? n : 0).toFixed(1));
  const pts36 = r1(s.points * scale);
  const reb36 = r1(s.rebounds * scale);
  const ast36 = r1(s.assists * scale);
  const stl36 = r1(s.steals * scale);
  const blk36 = r1(s.blocks * scale);
  const tov36 = r1(s.turnovers * scale);
  const fga36 = r1(s.fga * scale);
  const tpa36 = r1(s.tpa * scale);
  const fta36 = r1(s.fta * scale);
  return {
    ppg: pts36,
    rpg: reb36,
    apg: ast36,
    spg: stl36,
    bpg: blk36,
    tpg: tov36,
    fga: fga36,
    tpa: tpa36,
    fta: fta36,
    pts36,
    reb36,
    ast36,
    stl36,
    blk36,
    tov36,
    fga36,
    tpa36,
    fta36,
  };
}

export function computePer100Rates(s: PlayerSeasonStats): Per100Rates {
  const possOn = s.possessionsOnCourt ?? 0;
  const offPossOn = possOn > 0 ? possOn / 2 : s.minutes * 2.04;
  if (offPossOn <= 0) {
    return {
      ppg: 0,
      rpg: 0,
      apg: 0,
      spg: 0,
      bpg: 0,
      tpg: 0,
      pts100: 0,
      reb100: 0,
      ast100: 0,
      stl100: 0,
      blk100: 0,
      tov100: 0,
    };
  }
  const scale = 100 / offPossOn;
  const r1 = (n: number) => Number((Number.isFinite(n) ? n : 0).toFixed(1));
  const pts100 = r1(s.points * scale);
  const reb100 = r1(s.rebounds * scale);
  const ast100 = r1(s.assists * scale);
  const stl100 = r1(s.steals * scale);
  const blk100 = r1(s.blocks * scale);
  const tov100 = r1(s.turnovers * scale);
  return {
    ppg: pts100,
    rpg: reb100,
    apg: ast100,
    spg: stl100,
    bpg: blk100,
    tpg: tov100,
    pts100,
    reb100,
    ast100,
    stl100,
    blk100,
    tov100,
  };
}

function createEmptyShotBreakdownLocal(): PlayerShotBreakdown {
  return {
    restrictedArea: { fga: 0, fgm: 0 },
    otherPaint: { fga: 0, fgm: 0 },
    shortMid: { fga: 0, fgm: 0 },
    longMid: { fga: 0, fgm: 0 },
    cornerThree: { fga: 0, fgm: 0 },
    aboveBreakThree: { fga: 0, fgm: 0 },
    catchAndShoot: { fga: 0, fgm: 0 },
    pullUp: { fga: 0, fgm: 0 },
    contested: { fga: 0, fgm: 0 },
    transition: { fga: 0, fgm: 0 },
    post: { fga: 0, fgm: 0 },
    putback: { fga: 0, fgm: 0 },
  };
}

export function computePlayerAverages(s: PlayerSeasonStats): DerivedPlayerAverages {
  const g = Math.max(1, s.gamesPlayed);
  const fgPct = s.fga > 0 ? (s.fgm / s.fga) * 100 : 0;
  const tpPct = s.tpa > 0 ? (s.tpm / s.tpa) * 100 : 0;
  const ftPct = s.fta > 0 ? (s.ftm / s.fta) * 100 : 0;
  const efgPct = s.fga > 0 ? ((s.fgm + 0.5 * s.tpm) / s.fga) * 100 : 0;
  const tsDenom = 2 * (s.fga + 0.44 * s.fta);
  const tsPct = tsDenom > 0 ? (s.points / tsDenom) * 100 : 0;

  const perEst =
    s.minutes > 0
      ? ((s.points +
          s.rebounds * 0.85 +
          s.assists * 1.1 +
          s.steals * 1.4 +
          s.blocks * 1.3 -
          (s.fga - s.fgm) * 0.65 -
          (s.fta - s.ftm) * 0.35 -
          s.turnovers * 1.1) /
          s.minutes) *
        28
      : 0;

  return {
    ppg: Number((s.points / g).toFixed(1)),
    rpg: Number((s.rebounds / g).toFixed(1)),
    apg: Number((s.assists / g).toFixed(1)),
    spg: Number((s.steals / g).toFixed(1)),
    bpg: Number((s.blocks / g).toFixed(1)),
    tpg: Number((s.turnovers / g).toFixed(1)),
    mpg: Number((s.minutes / g).toFixed(1)),
    fgPct: Number(fgPct.toFixed(1)),
    tpPct: Number(tpPct.toFixed(1)),
    ftPct: Number(ftPct.toFixed(1)),
    efgPct: Number(efgPct.toFixed(1)),
    tsPct: Number(tsPct.toFixed(1)),
    perEstimate: Number(Math.max(0, perEst).toFixed(1)),
  };
}

/**
 * Genuine, zero-denominator-safe Advanced Basketball Analytics calculated directly from tracked box-score,
 * shot-zone, matchup, and on-court possession totals.
 */
export function computeAdvancedAnalytics(s: PlayerSeasonStats): ExpandedAdvancedAnalytics {
  const base = computePlayerAverages(s);
  const g = Math.max(1, s.gamesPlayed);
  const possOn = s.possessionsOnCourt ?? 0;
  const offPossOn = possOn > 0 ? possOn / 2 : s.minutes * 2.04;
  const defPossOn = possOn > 0 ? possOn / 2 : s.minutes * 2.04;
  const usedPoss = s.fga + 0.44 * s.fta + s.turnovers;

  // Offensive
  const usgPct = offPossOn > 0 ? Math.min(48, (usedPoss / offPossOn) * 100) : 0;
  const ortg =
    possOn > 0 && (s.teamPointsWhileOn ?? 0) > 0
      ? ((s.teamPointsWhileOn ?? 0) / Math.max(1, offPossOn)) * 100
      : usedPoss > 0
      ? (s.points / usedPoss) * 100
      : 0;
  const drtg =
    possOn > 0 && (s.oppPointsWhileOn ?? 0) > 0
      ? ((s.oppPointsWhileOn ?? 0) / Math.max(1, defPossOn)) * 100
      : 112;
  const netRtg = ortg - drtg;

  const teamFgmOn = Math.max(s.fgm, s.teamFgmWhileOn ?? Math.round((s.minutes / 48) * 41));
  const nonSelfFgm = Math.max(1, teamFgmOn - s.fgm);
  const astPct = s.minutes > 0 ? Math.min(65, (s.assists / nonSelfFgm) * 100) : 0;
  const astToTov = s.turnovers > 0 ? s.assists / s.turnovers : s.assists;
  const tovPct = usedPoss > 0 ? (s.turnovers / usedPoss) * 100 : 0;
  const ppp = usedPoss > 0 ? s.points / usedPoss : 0;

  const sb = s.shotBreakdown;
  const fgaSafe = Math.max(1, s.fga);
  const rimFga = sb?.restrictedArea.fga ?? 0;
  const rimFgm = sb?.restrictedArea.fgm ?? 0;
  const paintFga = sb?.otherPaint.fga ?? 0;
  const paintFgm = sb?.otherPaint.fgm ?? 0;
  const midFga = (sb?.shortMid.fga ?? 0) + (sb?.longMid.fga ?? 0);
  const midFgm = (sb?.shortMid.fgm ?? 0) + (sb?.longMid.fgm ?? 0);
  const corner3Fga = sb?.cornerThree.fga ?? 0;
  const corner3Fgm = sb?.cornerThree.fgm ?? 0;
  const ab3Fga = sb?.aboveBreakThree.fga ?? 0;
  const ab3Fgm = sb?.aboveBreakThree.fgm ?? 0;

  // Defensive
  const stlPct = defPossOn > 0 ? (s.steals / defPossOn) * 100 : 0;
  const estOpp2PA = Math.max(1, defPossOn * 0.56);
  const blkPct = defPossOn > 0 ? (s.blocks / estOpp2PA) * 100 : 0;
  const oppFga = s.opponentFga ?? 0;
  const oppFgm = s.opponentFgm ?? 0;
  const oppTpa = s.opponentTpa ?? 0;
  const oppTpm = s.opponentTpm ?? 0;
  const oppFgPct = oppFga > 0 ? (oppFgm / oppFga) * 100 : 0;
  const oppThreePct = oppTpa > 0 ? (oppTpm / oppTpa) * 100 : 0;
  const contestRate = oppFga > 0 ? ((s.contests ?? 0) / oppFga) * 100 : 0;

  // Rebounding
  const totalRebsOn = (s.teamReboundsWhileOn ?? 0) + (s.oppReboundsWhileOn ?? 0);
  const trbPct =
    totalRebsOn > 0
      ? Math.min(35, (s.rebounds / totalRebsOn) * 100)
      : s.minutes > 0
      ? Math.min(35, (s.rebounds / (s.minutes * 1.84)) * 100)
      : 0;
  const estOffChances = Math.max(1, totalRebsOn > 0 ? totalRebsOn * 0.5 : s.minutes * 0.92);
  const estDefChances = Math.max(1, totalRebsOn > 0 ? totalRebsOn * 0.5 : s.minutes * 0.92);
  const orbPct = s.minutes > 0 ? Math.min(25, (s.offensiveRebounds / estOffChances) * 100) : 0;
  const drbPct = s.minutes > 0 ? Math.min(42, (s.defensiveRebounds / estDefChances) * 100) : 0;
  const rebChances = s.reboundChances ?? 0;
  const rebConversionPct = rebChances > 0 ? Math.min(100, (s.rebounds / rebChances) * 100) : 0;
  const contestedRebPct = s.rebounds > 0 ? ((s.contestedRebounds ?? 0) / s.rebounds) * 100 : 0;

  const pps = s.fga > 0 ? s.points / s.fga : 0;
  const ftr = s.fga > 0 ? (s.fta / s.fga) * 100 : 0;

  const r1 = (n: number) => Number((Number.isFinite(n) ? n : 0).toFixed(1));
  const r2 = (n: number) => Number((Number.isFinite(n) ? n : 0).toFixed(2));

  return {
    ...base,
    usgPct: r1(usgPct),
    ortg: r1(ortg),
    astPct: r1(astPct),
    astToTov: r2(astToTov),
    potentialAstPg: r1((s.potentialAssists ?? 0) / g),
    secondaryAstPg: r1((s.secondaryAssists ?? 0) / g),
    passesToFoulPg: r1((s.passesLeadingToFoul ?? 0) / g),
    tovPct: r1(tovPct),
    ppp: r2(ppp),
    rimFreq: s.fga > 0 ? r1((rimFga / fgaSafe) * 100) : 0,
    rimPct: rimFga > 0 ? r1((rimFgm / rimFga) * 100) : 0,
    paintFreq: s.fga > 0 ? r1((paintFga / fgaSafe) * 100) : 0,
    paintPct: paintFga > 0 ? r1((paintFgm / paintFga) * 100) : 0,
    midFreq: s.fga > 0 ? r1((midFga / fgaSafe) * 100) : 0,
    midPct: midFga > 0 ? r1((midFgm / midFga) * 100) : 0,
    threePAr: s.fga > 0 ? r1((s.tpa / fgaSafe) * 100) : 0,
    cornerThreePct: corner3Fga > 0 ? r1((corner3Fgm / corner3Fga) * 100) : 0,
    aboveBreakThreePct: ab3Fga > 0 ? r1((ab3Fgm / ab3Fga) * 100) : 0,
    drtg: r1(drtg),
    netRtg: r1(netRtg),
    stlPct: r1(stlPct),
    blkPct: r1(blkPct),
    drebPct: r1(drbPct),
    oppFgPct: r1(oppFgPct),
    oppThreePct: r1(oppThreePct),
    contestRate: r1(contestRate),
    turnoversForcedPg: r1((s.turnoversForced ?? 0) / g),
    onBallStlPg: r2((s.onBallSteals ?? 0) / g),
    passingLaneStlPg: r2((s.passingLaneSteals ?? 0) / g),
    looseBallStlPg: r2((s.looseBallSteals ?? 0) / g),
    trbPct: r1(trbPct),
    orbPct: r1(orbPct),
    drbPct: r1(drbPct),
    orebPg: r1(s.offensiveRebounds / g),
    drebPg: r1(s.defensiveRebounds / g),
    rebChancesPg: r1(rebChances / g),
    rebConversionPct: r1(rebConversionPct),
    contestedRebPg: r1((s.contestedRebounds ?? 0) / g),
    contestedRebPct: r1(contestedRebPct),
    boxoutsPg: r1((s.boxouts ?? 0) / g),
    pps: r2(pps),
    ftr: r1(ftr),
    assistOppPg: r1((s.assistOpportunities ?? 0) / g),
    passesLeadingToShotsPg: r1((s.passesLeadingToShots ?? 0) / g),
    touchesPg: r1((s.touches ?? 0) / g),
    timeOfPossessionSecPg: r1((s.timeOfPossessionSec ?? 0) / g),
    deflectionsPg: r1((s.deflections ?? 0) / g),
    alteredShotsPg: r1((s.alteredShots ?? 0) / g),
    rimContestsPg: r1((s.rimContests ?? 0) / g),
  };
}

export function gradeBoxScore(s: PlayerBoxScore): string {
  const gs = s.gameScore;
  if (gs >= 28) return 'A+';
  if (gs >= 22) return 'A';
  if (gs >= 17) return 'A-';
  if (gs >= 13) return 'B+';
  if (gs >= 9.5) return 'B';
  if (gs >= 6.5) return 'B-';
  if (gs >= 4) return 'C+';
  if (gs >= 1.5) return 'C';
  return 'C-';
}

export function applyBoxScoreToStats(
  target: PlayerSeasonStats,
  line: PlayerBoxScore,
): void {
  target.gamesPlayed += 1;
  if (line.started) target.gamesStarted += 1;
  target.minutes += line.minutes;
  target.points += line.points;
  target.rebounds += line.rebounds;
  target.offensiveRebounds += line.offensiveRebounds;
  target.defensiveRebounds += line.defensiveRebounds;
  target.assists += line.assists;
  target.steals += line.steals;
  target.blocks += line.blocks;
  target.turnovers += line.turnovers;
  target.fouls += line.fouls;
  target.fgm += line.fgm;
  target.fga += line.fga;
  target.tpm += line.tpm;
  target.tpa += line.tpa;
  target.ftm += line.ftm;
  target.fta += line.fta;
  target.plusMinus += line.plusMinus;

  // Granular v2 analytics accumulation
  if (line.reboundChances) target.reboundChances = (target.reboundChances ?? 0) + line.reboundChances;
  if (line.contestedRebounds) target.contestedRebounds = (target.contestedRebounds ?? 0) + line.contestedRebounds;
  if (line.boxouts) target.boxouts = (target.boxouts ?? 0) + line.boxouts;
  if (line.potentialAssists) target.potentialAssists = (target.potentialAssists ?? 0) + line.potentialAssists;
  if (line.secondaryAssists) target.secondaryAssists = (target.secondaryAssists ?? 0) + line.secondaryAssists;
  if (line.passesLeadingToFoul) target.passesLeadingToFoul = (target.passesLeadingToFoul ?? 0) + line.passesLeadingToFoul;
  if (line.onBallSteals) target.onBallSteals = (target.onBallSteals ?? 0) + line.onBallSteals;
  if (line.passingLaneSteals) target.passingLaneSteals = (target.passingLaneSteals ?? 0) + line.passingLaneSteals;
  if (line.looseBallSteals) target.looseBallSteals = (target.looseBallSteals ?? 0) + line.looseBallSteals;
  if (line.badPassTurnovers) target.badPassTurnovers = (target.badPassTurnovers ?? 0) + line.badPassTurnovers;
  if (line.lostBallTurnovers) target.lostBallTurnovers = (target.lostBallTurnovers ?? 0) + line.lostBallTurnovers;
  if (line.offensiveFoulTurnovers) target.offensiveFoulTurnovers = (target.offensiveFoulTurnovers ?? 0) + line.offensiveFoulTurnovers;
  if (line.violationTurnovers) target.violationTurnovers = (target.violationTurnovers ?? 0) + line.violationTurnovers;
  if (line.opponentFgm) target.opponentFgm = (target.opponentFgm ?? 0) + line.opponentFgm;
  if (line.opponentFga) target.opponentFga = (target.opponentFga ?? 0) + line.opponentFga;
  if (line.opponentTpm) target.opponentTpm = (target.opponentTpm ?? 0) + line.opponentTpm;
  if (line.opponentTpa) target.opponentTpa = (target.opponentTpa ?? 0) + line.opponentTpa;
  if (line.contests) target.contests = (target.contests ?? 0) + line.contests;
  if (line.turnoversForced) target.turnoversForced = (target.turnoversForced ?? 0) + line.turnoversForced;
  if (line.possessionsOnCourt) target.possessionsOnCourt = (target.possessionsOnCourt ?? 0) + line.possessionsOnCourt;
  if (line.teamPointsWhileOn) target.teamPointsWhileOn = (target.teamPointsWhileOn ?? 0) + line.teamPointsWhileOn;
  if (line.oppPointsWhileOn) target.oppPointsWhileOn = (target.oppPointsWhileOn ?? 0) + line.oppPointsWhileOn;
  if (line.teamReboundsWhileOn) target.teamReboundsWhileOn = (target.teamReboundsWhileOn ?? 0) + line.teamReboundsWhileOn;
  if (line.oppReboundsWhileOn) target.oppReboundsWhileOn = (target.oppReboundsWhileOn ?? 0) + line.oppReboundsWhileOn;
  if (line.teamFgmWhileOn) target.teamFgmWhileOn = (target.teamFgmWhileOn ?? 0) + line.teamFgmWhileOn;
  // v2.1 granular playmaking & defensive tracking
  if (line.assistOpportunities) target.assistOpportunities = (target.assistOpportunities ?? 0) + line.assistOpportunities;
  if (line.passesLeadingToShots) target.passesLeadingToShots = (target.passesLeadingToShots ?? 0) + line.passesLeadingToShots;
  if (line.touches) target.touches = (target.touches ?? 0) + line.touches;
  if (line.timeOfPossessionSec) target.timeOfPossessionSec = (target.timeOfPossessionSec ?? 0) + line.timeOfPossessionSec;
  if (line.deflections) target.deflections = (target.deflections ?? 0) + line.deflections;
  if (line.alteredShots) target.alteredShots = (target.alteredShots ?? 0) + line.alteredShots;
  if (line.rimContests) target.rimContests = (target.rimContests ?? 0) + line.rimContests;

  if (line.shotBreakdown) {
    if (!target.shotBreakdown) target.shotBreakdown = createEmptyShotBreakdownLocal();
    const zones: (keyof PlayerShotBreakdown)[] = [
      'restrictedArea',
      'otherPaint',
      'shortMid',
      'longMid',
      'cornerThree',
      'aboveBreakThree',
      'catchAndShoot',
      'pullUp',
      'contested',
      'transition',
      'post',
      'putback',
    ];
    for (const z of zones) {
      if (line.shotBreakdown[z]) {
        target.shotBreakdown[z].fga += line.shotBreakdown[z].fga;
        target.shotBreakdown[z].fgm += line.shotBreakdown[z].fgm;
      }
    }
  }

  const doubleCats = [line.points, line.rebounds, line.assists, line.steals, line.blocks].filter(
    (v) => v >= 10,
  ).length;
  if (doubleCats >= 2) target.doubleDoubles += 1;
  if (doubleCats >= 3) target.tripleDoubles += 1;
}

/**
 * Maps a league + competitionType string into its isolated statistical competition bucket.
 */
export function mapCompetitionTypeToBucket(
  league: LeagueType,
  competitionType: string,
  isCupKnockout = false,
): CompetitionStatBucket {
  const ct = (competitionType || 'Regular').toLowerCase();
  if (ct.includes('all-star') || ct.includes('all star')) return 'ALL_STAR';
  if (ct.includes('olympic') || ct.includes('world cup') || ct.includes('national team') || ct.includes('fiba')) {
    return 'NATIONAL_TEAM';
  }
  if (league === 'NBA') {
    if (ct.includes('play-in') || ct.includes('play in')) return 'NBA_PLAY_IN';
    if (ct.includes('playoff') || ct.includes('finals')) return 'NBA_PLAYOFFS';
    if (ct.includes('cup') && (isCupKnockout || ct.includes('knockout') || ct.includes('championship'))) {
      return 'NBA_CUP';
    }
    return 'NBA_REGULAR';
  }
  if (league === 'NCAA') {
    if (ct.includes('conference tournament')) return 'NCAA_CONF_TOURNAMENT';
    if (ct.includes('ncaa tournament') || ct.includes('march madness')) return 'NCAA_TOURNAMENT';
    return 'NCAA_REGULAR';
  }
  if (league === 'HS') {
    if (ct.includes('playoff') || ct.includes('championship')) return 'HS_PLAYOFFS';
    return 'HS_REGULAR';
  }
  // INTL
  if (ct.includes('playoff') || ct.includes('final')) return 'INTL_PLAYOFFS';
  if (ct.includes('euroleague') || ct.includes('continental')) return 'INTL_CONTINENTAL';
  return 'INTL_DOMESTIC';
}

export interface ApplyBoxScoreOptions {
  gameId: string;
  teamId: string;
  league: LeagueType;
  competitionType: string;
  isCupKnockout?: boolean;
  isCupGroupGame?: boolean;
}

/**
 * Authoritative single entry point for recording a player's box score:
 * - Prevents duplicate gameId counting via playedGameIds deduplication.
 * - Isolates competition stats (Regular Season vs NBA Cup Knockout vs Play-In vs Playoffs vs All-Star).
 * - Enforces NBA 82-game regular-season GP ceiling (even across midseason trades).
 * - Tracks per-team splits (`teamSplits[teamId]`) cleanly when a player is traded midseason.
 * - Excludes exhibition All-Star games from seasonStats & careerStats.
 */
export function applyBoxScoreToPlayer(
  player: Player,
  line: PlayerBoxScore,
  opts: ApplyBoxScoreOptions,
): boolean {
  const bucket = mapCompetitionTypeToBucket(opts.league, opts.competitionType, opts.isCupKnockout);

  if (!player.competitionStats) player.competitionStats = {};
  if (!player.competitionStats[bucket]) {
    player.competitionStats[bucket] = createEmptyStats();
  }
  const bucketStats = player.competitionStats[bucket]!;
  if (!bucketStats.playedGameIds) bucketStats.playedGameIds = [];

  // Strict gameId deduplication per bucket
  if (bucketStats.playedGameIds.includes(opts.gameId)) {
    return false;
  }

  // Enforce strict NBA 82-game regular-season ceiling (e.g., if a player is traded to a team with more remaining games)
  if (bucket === 'NBA_REGULAR' && player.seasonStats.gamesPlayed >= 82) {
    return false;
  }

  bucketStats.playedGameIds.push(opts.gameId);
  applyBoxScoreToStats(bucketStats, line);

  // Also mirror NBA Cup Group Play into NBA_CUP bucket for NBA Cup leaderboards without double counting seasonStats
  if (opts.isCupGroupGame && bucket === 'NBA_REGULAR') {
    if (!player.competitionStats.NBA_CUP) {
      player.competitionStats.NBA_CUP = createEmptyStats();
    }
    const cupStats = player.competitionStats.NBA_CUP!;
    if (!cupStats.playedGameIds) cupStats.playedGameIds = [];
    if (!cupStats.playedGameIds.includes(opts.gameId)) {
      cupStats.playedGameIds.push(opts.gameId);
      applyBoxScoreToStats(cupStats, line);
    }
  }

  // Determine whether this competition counts toward primary seasonStats
  const countsForSeason =
    bucket === 'NBA_REGULAR' ||
    bucket === 'NCAA_REGULAR' ||
    bucket === 'NCAA_CONF_TOURNAMENT' ||
    bucket === 'NCAA_TOURNAMENT' ||
    bucket === 'HS_REGULAR' ||
    bucket === 'INTL_DOMESTIC' ||
    bucket === 'INTL_CONTINENTAL';

  if (countsForSeason) {
    if (!player.seasonStats.playedGameIds) player.seasonStats.playedGameIds = [];
    if (!player.seasonStats.playedGameIds.includes(opts.gameId)) {
      player.seasonStats.playedGameIds.push(opts.gameId);
      applyBoxScoreToStats(player.seasonStats, line);

      // Per-team split tracking (preserves traded players' splits across teams without wiping stats)
      if (!player.teamSplits) player.teamSplits = {};
      if (!player.teamSplits[opts.teamId]) {
        player.teamSplits[opts.teamId] = createEmptyStats();
      }
      applyBoxScoreToStats(player.teamSplits[opts.teamId], line);
    }
  }

  // Career stats include all official competitive games, excluding All-Star exhibition games
  if (bucket !== 'ALL_STAR') {
    applyBoxScoreToStats(player.careerStats, line);
  }

  return true;
}

/**
 * Cleanly resets per-season stat containers on offseason rollover while keeping careerStats 100% intact.
 */
export function resetPlayerSeasonTracking(player: Player): void {
  player.seasonStats = createEmptyStats();
  player.competitionStats = {};
  player.teamSplits = {};
}

export function applyGameToTeamRecord(
  record: TeamRecord,
  ptsFor: number,
  ptsAgainst: number,
  possessions: number,
  location: 'home' | 'away' | 'neutral',
  isConferenceGame: boolean,
): void {
  const won = ptsFor > ptsAgainst;
  if (won) {
    record.wins += 1;
    if (isConferenceGame) record.confWins += 1;
    if (location === 'home') record.homeWins += 1;
    else if (location === 'away') record.awayWins += 1;
    else record.neutralWins += 1;
    record.streak = record.streak > 0 ? record.streak + 1 : 1;
    record.last10 = [...record.last10.slice(-9), 'W'];
  } else {
    record.losses += 1;
    if (isConferenceGame) record.confLosses += 1;
    if (location === 'home') record.homeLosses += 1;
    else if (location === 'away') record.awayLosses += 1;
    else record.neutralLosses += 1;
    record.streak = record.streak < 0 ? record.streak - 1 : -1;
    record.last10 = [...record.last10.slice(-9), 'L'];
  }

  record.pointsFor += ptsFor;
  record.pointsAgainst += ptsAgainst;
  const totalGames = Math.max(1, record.wins + record.losses);
  const estPoss = Math.max(60, possessions);
  const gameOff = (ptsFor / estPoss) * 100;
  const gameDef = (ptsAgainst / estPoss) * 100;
  record.offRating = Number(((record.offRating * (totalGames - 1) + gameOff) / totalGames).toFixed(1));
  record.defRating = Number(((record.defRating * (totalGames - 1) + gameDef) / totalGames).toFixed(1));
  record.netRating = Number((record.offRating - record.defRating).toFixed(1));
}

export function createBaselineRecords(): LeagueRecordEntry[] {
  return [
    {
      id: 'rec_nba_pts_game',
      scope: 'NBA',
      category: 'Single Game',
      metric: 'Points',
      value: 100,
      displayValue: '100 PTS',
      holderId: 'hist_wilt',
      holderName: 'Wilt Chamberlain',
      teamAbbr: 'PHI',
      seasonLabel: '1961–62',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_nba_ast_game',
      scope: 'NBA',
      category: 'Single Game',
      metric: 'Assists',
      value: 30,
      displayValue: '30 AST',
      holderId: 'hist_skiles',
      holderName: 'Scott Skiles',
      teamAbbr: 'ORL',
      seasonLabel: '1990–91',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_nba_reb_game',
      scope: 'NBA',
      category: 'Single Game',
      metric: 'Rebounds',
      value: 55,
      displayValue: '55 REB',
      holderId: 'hist_wilt',
      holderName: 'Wilt Chamberlain',
      teamAbbr: 'PHI',
      seasonLabel: '1960–61',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_nba_3pm_game',
      scope: 'NBA',
      category: 'Single Game',
      metric: 'Three-Pointers Made',
      value: 14,
      displayValue: '14 3PM',
      holderId: 'hist_klay',
      holderName: 'Klay Thompson',
      teamAbbr: 'GSW',
      seasonLabel: '2018–19',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_nba_blk_game',
      scope: 'NBA',
      category: 'Single Game',
      metric: 'Blocks',
      value: 17,
      displayValue: '17 BLK',
      holderId: 'hist_elmore',
      holderName: 'Elmore Smith',
      teamAbbr: 'LAL',
      seasonLabel: '1973–74',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_ncaa_pts_game',
      scope: 'NCAA',
      category: 'Single Game',
      metric: 'Points (D1 Sim Record)',
      value: 52,
      displayValue: '52 PTS',
      holderId: 'hist_ncaa_pts',
      holderName: 'D1 Modern Benchmark',
      teamAbbr: 'NCAA',
      seasonLabel: 'Baseline',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_ncaa_ast_game',
      scope: 'NCAA',
      category: 'Single Game',
      metric: 'Assists (D1 Sim Record)',
      value: 18,
      displayValue: '18 AST',
      holderId: 'hist_ncaa_ast',
      holderName: 'D1 Modern Benchmark',
      teamAbbr: 'NCAA',
      seasonLabel: 'Baseline',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_ncaa_reb_game',
      scope: 'NCAA',
      category: 'Single Game',
      metric: 'Rebounds (D1 Sim Record)',
      value: 24,
      displayValue: '24 REB',
      holderId: 'hist_ncaa_reb',
      holderName: 'D1 Modern Benchmark',
      teamAbbr: 'NCAA',
      seasonLabel: 'Baseline',
      isHistoricalBaseline: true,
    },
    {
      id: 'rec_nba_sim_pts_game',
      scope: 'NBA',
      category: 'Single Game',
      metric: 'Career Universe Game High (PTS)',
      value: 0,
      displayValue: '0 PTS',
      holderId: '',
      holderName: 'Unclaimed',
      teamAbbr: '—',
      seasonLabel: '—',
    },
    {
      id: 'rec_ncaa_sim_pts_game',
      scope: 'NCAA',
      category: 'Single Game',
      metric: 'Career Universe Game High (PTS)',
      value: 0,
      displayValue: '0 PTS',
      holderId: '',
      holderName: 'Unclaimed',
      teamAbbr: '—',
      seasonLabel: '—',
    },
  ];
}

export function updateLeagueRecordsFromBoxScore(
  state: CareerState,
  box: GameBoxScore,
): void {
  const allLines: { line: PlayerBoxScore; teamAbbr: string }[] = [
    ...box.home.players.map((line) => ({ line, teamAbbr: box.home.teamAbbr })),
    ...box.away.players.map((line) => ({ line, teamAbbr: box.away.teamAbbr })),
  ];

  for (const { line, teamAbbr } of allLines) {
    for (const rec of state.records) {
      if (rec.scope !== box.league || rec.category !== 'Single Game') continue;
      let val = 0;
      let suffix = '';
      if (rec.metric.includes('Points') || rec.metric.includes('PTS')) {
        val = line.points;
        suffix = 'PTS';
      } else if (rec.metric.includes('Assists')) {
        val = line.assists;
        suffix = 'AST';
      } else if (rec.metric.includes('Rebounds')) {
        val = line.rebounds;
        suffix = 'REB';
      } else if (rec.metric.includes('Three-Pointers')) {
        val = line.tpm;
        suffix = '3PM';
      } else if (rec.metric.includes('Blocks')) {
        val = line.blocks;
        suffix = 'BLK';
      }
      if (val > rec.value) {
        rec.value = val;
        rec.displayValue = `${val} ${suffix}`;
        rec.holderId = line.playerId;
        rec.holderName = line.playerName;
        rec.teamAbbr = teamAbbr;
        rec.seasonLabel = box.seasonLabel;
        rec.date = box.date;
        rec.isHistoricalBaseline = false;
      }
    }
  }
}

export function findPlayerComparisons(
  subject: Player,
  allPlayers: Record<string, Player>,
  limit = 5,
): { player: Player; similarity: number }[] {
  const candidates = Object.values(allPlayers).filter(
    (p) => p.id !== subject.id && p.league === 'NBA' && p.position === subject.position,
  );

  const keys: (keyof Player['attributes'])[] = [
    'threePointShot',
    'midRangeShot',
    'drivingLayup',
    'drivingDunk',
    'ballHandle',
    'passVision',
    'perimeterDefense',
    'interiorDefense',
    'defensiveRebound',
    'block',
    'steal',
    'speed',
  ];

  return candidates
    .map((p) => {
      let diff = 0;
      for (const k of keys) {
        diff += Math.abs(subject.attributes[k] - p.attributes[k]);
      }
      diff += Math.abs(subject.heightInches - p.heightInches) * 3;
      const similarity = Math.max(50, Math.min(99, Math.round(100 - diff / (keys.length * 1.45))));
      return { player: p, similarity };
    })
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit);
}
