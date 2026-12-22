import {
  CareerState,
  FrontOfficeStrategy,
  Player,
  PlayerTendencies,
  ShotEvent,
  ShotZone,
} from '../../types/basketball';
import { computePlayerTendencies } from '../simulation/matchEngine';
import { computePlayerAverages } from '../statistics/statsEngine';

export interface PlayerScoutingReport {
  playerId: string;
  headline: string;
  bestRole: string;
  strengths: string[];
  weaknesses: string[];
  matchupRisks: string[];
  tendencies: PlayerTendencies;
  radar: { axis: string; score: number }[];
  provenanceLabel: string;
}

export interface PlayerComparisonResult {
  playerA: Player;
  playerB: Player;
  avgA: ReturnType<typeof computePlayerAverages>;
  avgB: ReturnType<typeof computePlayerAverages>;
  careerAvgA: ReturnType<typeof computePlayerAverages>;
  careerAvgB: ReturnType<typeof computePlayerAverages>;
  tendenciesA: PlayerTendencies;
  tendenciesB: PlayerTendencies;
  radarData: { axis: string; A: number; B: number }[];
  edges: { category: string; winner: 'A' | 'B' | 'Even'; summary: string }[];
  reportA: PlayerScoutingReport;
  reportB: PlayerScoutingReport;
}

export interface ShotZoneSummary {
  zone: ShotZone;
  makes: number;
  attempts: number;
  fgPct: number;
  sharePct: number;
  avgQuality: number;
}

export function computeRadarAxes(player: Player): { axis: string; score: number }[] {
  const a = player.attributes;
  const clamp99 = (v: number) => Math.max(25, Math.min(99, Math.round(v)));
  return [
    {
      axis: 'Finishing',
      score: clamp99((a.drivingLayup + a.closeShot + a.drivingDunk + a.contactFinishing) / 4),
    },
    {
      axis: 'Shooting',
      score: clamp99((a.threePointShot * 1.2 + a.midRangeShot + a.freeThrow + a.offDribbleShooting) / 4.2),
    },
    {
      axis: 'Playmaking',
      score: clamp99((a.ballHandle + a.passAccuracy + a.passVision + a.passingIQ) / 4),
    },
    {
      axis: 'Defense',
      score: clamp99((a.perimeterDefense + a.interiorDefense + a.defensiveAwareness + a.lateralQuickness) / 4),
    },
    {
      axis: 'Rebounding',
      score: clamp99((a.defensiveRebound * 1.2 + a.offensiveRebound + a.boxout + a.reboundingIQ) / 4.2),
    },
    {
      axis: 'Physical/IQ',
      score: clamp99((a.speed + a.strength + a.vertical + a.basketballIQ + a.clutch) / 5),
    },
  ];
}

export function formatProvenanceBadge(player: Player): string {
  if (player.isUser) return 'MyPLAYER (User-Created)';
  if (player.id.startsWith('custom_')) return 'Custom Fictional Player';
  if (player.dataProvenance === 'verified_real') {
    return player.attributesProvenance === 'derived_estimate'
      ? 'Real Player (Derived Attributes)'
      : 'Verified Real Player';
  }
  return 'Fictional Generated Player';
}

export function buildPlayerScoutingReport(
  player: Player,
  state?: CareerState,
): PlayerScoutingReport {
  const a = player.attributes;
  const tendencies = computePlayerTendencies(player);
  const radar = computeRadarAxes(player);
  const avg = computePlayerAverages(player.seasonStats);

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const matchupRisks: string[] = [];

  if (a.threePointShot >= 82) strengths.push(`High-level perimeter spacing (${a.threePointShot} 3PT, ${tendencies.threeRate}% 3PA profile)`);
  if (a.drivingLayup >= 82 || a.drivingDunk >= 82) strengths.push(`Pressure at the rim (${a.drivingLayup} layup / ${a.drivingDunk} dunk)`);
  if (a.passVision >= 80 && a.ballHandle >= 80) strengths.push(`Reliable primary creation (${a.ballHandle} handle, ${a.passVision} vision)`);
  if (a.perimeterDefense >= 82) strengths.push(`Point-of-attack containment (${a.perimeterDefense} PerDef, ${a.lateralQuickness} lateral)`);
  if (a.interiorDefense >= 82 || a.block >= 82) strengths.push(`Rim deterrence and paint protection (${a.interiorDefense} IntDef, ${a.block} BLK)`);
  if (a.defensiveRebound >= 82) strengths.push(`Strong defensive glass control (${a.defensiveRebound} DREB)`);
  if (a.clutch >= 84) strengths.push(`Proven late-clock composure (${a.clutch} Clutch)`);
  if (strengths.length === 0) {
    const topAxis = [...radar].sort((x, y) => y.score - x.score)[0];
    strengths.push(`Most dependable impact comes in ${topAxis.axis.toLowerCase()} (${topAxis.score} index)`);
  }

  if (a.threePointShot < 68) weaknesses.push(`Limited floor spacing from deep (${a.threePointShot} 3PT) allows defenders to sag`);
  if (a.freeThrow < 70) weaknesses.push(`Vulnerable in late-game intentional foul situations (${a.freeThrow} FT)`);
  if (a.ballSecurity < 70 || a.ballHandle < 66) weaknesses.push(`Ball security can fray under heavy blitz or full-court pressure (${a.ballSecurity} security)`);
  if (a.perimeterDefense < 68) weaknesses.push(`Can be targeted in high pick-and-roll switches (${a.perimeterDefense} PerDef)`);
  if (a.interiorDefense < 62 && (player.position === 'PF' || player.position === 'C')) {
    weaknesses.push(`Undersized interior resistance against physical post scorers (${a.interiorDefense} IntDef)`);
  }
  if (a.stamina < 72) weaknesses.push(`Efficiency dips during extended stretches without rest (${a.stamina} stamina)`);
  if (weaknesses.length === 0) {
    const lowAxis = [...radar].sort((x, y) => x.score - y.score)[0];
    weaknesses.push(`Few glaring holes; relative growth area is ${lowAxis.axis.toLowerCase()} (${lowAxis.score} index)`);
  }

  if (player.heightInches <= 74 && a.strength < 72) {
    matchupRisks.push('Cross-matched against bigger wings in post-up or mismatch-hunt sets');
  }
  if (a.lateralQuickness < 72 && (player.position === 'PF' || player.position === 'C')) {
    matchupRisks.push('Pulled onto the perimeter by five-out spacing and pick-and-pop bigs');
  }
  if (a.discipline < 70) {
    matchupRisks.push('Prone to early foul trouble against physical drivers');
  }
  if (matchupRisks.length === 0) {
    matchupRisks.push('Balanced physical profile limits easy defensive mismatches');
  }

  let bestRole = 'Rotation Contributor';
  if (player.overall >= 90) bestRole = 'Franchise Primary Option';
  else if (player.overall >= 84) bestRole = 'All-Star Two-Way Cornerstone';
  else if (player.overall >= 79) bestRole = 'High-Impact Starter';
  else if (a.threePointShot >= 80 && a.perimeterDefense >= 78) bestRole = '3-and-D Wing / Spacer';
  else if (a.passVision >= 80) bestRole = 'Floor General / Secondary Playmaker';
  else if (a.interiorDefense >= 80) bestRole = 'Rim-Protecting Anchor';
  else if (player.overall >= 73) bestRole = 'Sparkplug Sixth Man';

  const teamName = state
    ? player.league === 'NBA'
      ? state.nbaTeams[player.teamId]?.abbr ?? 'NBA'
      : state.collegeTeams[player.teamId]?.commonName ?? 'NCAA'
    : player.league;

  const statSummary =
    player.seasonStats.gamesPlayed > 0
      ? `Averaging ${avg.ppg} PPG, ${avg.rpg} RPG, ${avg.apg} APG on ${avg.tsPct}% TS for ${teamName}.`
      : `${player.overall} OVR ${player.archetype} (${player.position}) projected as a ${bestRole.toLowerCase()}.`;

  return {
    playerId: player.id,
    headline: statSummary,
    bestRole,
    strengths: strengths.slice(0, 4),
    weaknesses: weaknesses.slice(0, 3),
    matchupRisks: matchupRisks.slice(0, 2),
    tendencies,
    radar,
    provenanceLabel: formatProvenanceBadge(player),
  };
}

export function comparePlayers(
  playerA: Player,
  playerB: Player,
  state?: CareerState,
): PlayerComparisonResult {
  const reportA = buildPlayerScoutingReport(playerA, state);
  const reportB = buildPlayerScoutingReport(playerB, state);
  const avgA = computePlayerAverages(playerA.seasonStats);
  const avgB = computePlayerAverages(playerB.seasonStats);
  const careerAvgA = computePlayerAverages(playerA.careerStats);
  const careerAvgB = computePlayerAverages(playerB.careerStats);

  const radarData = reportA.radar.map((item, idx) => ({
    axis: item.axis,
    A: item.score,
    B: reportB.radar[idx]?.score ?? 60,
  }));

  const edges: PlayerComparisonResult['edges'] = radarData.map((r) => {
    const diff = r.A - r.B;
    const winner: 'A' | 'B' | 'Even' = Math.abs(diff) <= 2 ? 'Even' : diff > 0 ? 'A' : 'B';
    return {
      category: r.axis,
      winner,
      summary:
        winner === 'Even'
          ? `Virtually even (${r.A} vs ${r.B})`
          : winner === 'A'
          ? `${playerA.lastName} +${diff} (${r.A} vs ${r.B})`
          : `${playerB.lastName} +${Math.abs(diff)} (${r.B} vs ${r.A})`,
    };
  });

  return {
    playerA,
    playerB,
    avgA,
    avgB,
    careerAvgA,
    careerAvgB,
    tendenciesA: reportA.tendencies,
    tendenciesB: reportB.tendencies,
    radarData,
    edges,
    reportA,
    reportB,
  };
}

const ZONE_ORDER: ShotZone[] = [
  'Restricted Area',
  'In The Paint',
  'Short Midrange',
  'Long Midrange',
  'Left Corner 3',
  'Right Corner 3',
  'Left Wing 3',
  'Right Wing 3',
  'Top of Key 3',
  'Deep 3',
];

export function summarizeShotZones(shots: ShotEvent[]): ShotZoneSummary[] {
  const total = Math.max(1, shots.length);
  const buckets = new Map<ShotZone, { makes: number; attempts: number; qualitySum: number }>();

  for (const s of shots) {
    const cur = buckets.get(s.zone) ?? { makes: 0, attempts: 0, qualitySum: 0 };
    cur.attempts += 1;
    if (s.made) cur.makes += 1;
    cur.qualitySum += s.shotQuality;
    buckets.set(s.zone, cur);
  }

  return ZONE_ORDER.filter((z) => buckets.has(z)).map((zone) => {
    const b = buckets.get(zone)!;
    return {
      zone,
      makes: b.makes,
      attempts: b.attempts,
      fgPct: Number(((b.makes / b.attempts) * 100).toFixed(1)),
      sharePct: Number(((b.attempts / total) * 100).toFixed(1)),
      avgQuality: Math.round(b.qualitySum / b.attempts),
    };
  });
}

/**
 * Classifies all 30 NBA franchises into strategic front-office tiers based on
 * live roster talent, win percentage, and core age.
 */
export function assignNBAFrontOfficeStrategies(
  state: CareerState,
): Record<string, FrontOfficeStrategy> {
  const strategies: Record<string, FrontOfficeStrategy> = {};
  const byTeam: Record<string, Player[]> = {};
  for (const p of Object.values(state.players)) {
    if (p.league !== 'NBA') continue;
    if (!byTeam[p.teamId]) byTeam[p.teamId] = [];
    byTeam[p.teamId].push(p);
  }

  for (const team of Object.values(state.nbaTeams)) {
    const roster = (byTeam[team.id] ?? []).sort((a, b) => b.overall - a.overall);
    const core = roster.slice(0, 7);
    const avgAge = core.length ? core.reduce((s, p) => s + p.age, 0) / core.length : 26;
    const games = team.record.wins + team.record.losses;
    const winPct = games >= 8 ? team.record.wins / games : (team.teamOverall - 68) / 30;
    const hasSuperstar = (roster[0]?.overall ?? 0) >= 90;

    if ((team.teamOverall >= 84 && winPct >= 0.56) || (hasSuperstar && winPct >= 0.58)) {
      strategies[team.id] = 'Contending';
    } else if (team.teamOverall >= 80 && (winPct >= 0.48 || avgAge >= 27.5)) {
      strategies[team.id] = 'Win-Now';
    } else if (team.teamOverall <= 76 && avgAge <= 25.2) {
      strategies[team.id] = 'Rebuilding';
    } else if (winPct < 0.36 && games >= 15) {
      strategies[team.id] = 'Rebuilding';
    } else {
      strategies[team.id] = 'Retooling';
    }
  }

  state.nbaStrategies = strategies;
  return strategies;
}

export function evaluateTradeFairness(
  state: CareerState,
  teamAId: string,
  teamBId: string,
  sentAIds: string[],
  sentBIds: string[],
): { accepted: boolean; reason: string; valueDiff: number } {
  const strategies = state.nbaStrategies ?? assignNBAFrontOfficeStrategies(state);
  const stratA = strategies[teamAId] ?? 'Retooling';
  const stratB = strategies[teamBId] ?? 'Retooling';

  const playerTradeValue = (p: Player, receiverStrat: FrontOfficeStrategy): number => {
    const base = Math.max(5, Math.pow(Math.max(1, p.overall - 62), 1.45));
    const youthBonus = p.age <= 24 ? (25 - p.age) * 8 + Math.max(0, p.potential - p.overall) * 3 : 0;
    const vetBonus = p.age >= 26 && p.overall >= 80 ? 14 : 0;
    if (receiverStrat === 'Rebuilding') return base * 0.8 + youthBonus * 1.45;
    if (receiverStrat === 'Contending' || receiverStrat === 'Win-Now') return base * 1.15 + vetBonus + youthBonus * 0.45;
    return base + youthBonus * 0.85;
  };

  const sentA = sentAIds.map((id) => state.players[id]).filter(Boolean);
  const sentB = sentBIds.map((id) => state.players[id]).filter(Boolean);
  if (!sentA.length || !sentB.length) {
    return { accepted: false, reason: 'Both sides must include at least one player.', valueDiff: 0 };
  }

  const valForB = sentA.reduce((s, p) => s + playerTradeValue(p, stratB), 0);
  const valForA = sentB.reduce((s, p) => s + playerTradeValue(p, stratA), 0);
  const ratio = valForB / Math.max(1, valForA);

  if (ratio < 0.72 || ratio > 1.38) {
    const lowTeam = ratio < 0.72 ? state.nbaTeams[teamBId]?.name ?? 'Partner' : state.nbaTeams[teamAId]?.name ?? 'Team';
    return {
      accepted: false,
      valueDiff: Math.round(valForB - valForA),
      reason: `${lowTeam} declined the package because the talent-and-timeline valuation did not fit their ${ratio < 0.72 ? stratB : stratA} direction.`,
    };
  }

  return {
    accepted: true,
    valueDiff: Math.round(valForB - valForA),
    reason: `Fits both franchises (${state.nbaTeams[teamAId]?.abbr}: ${stratA}, ${state.nbaTeams[teamBId]?.abbr}: ${stratB}).`,
  };
}
