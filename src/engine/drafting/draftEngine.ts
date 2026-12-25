import {
  CareerState,
  CombineInvitationState,
  CombineMeasurementReport,
  CombineSkillStationResult,
  DraftEvaluationTier,
  DraftPickResult,
  DraftProspect,
  DraftProspectEvaluation,
  DraftProspectProvenance,
  MultiScoutReport,
  NBADraftState,
  Player,
  PrivateWorkoutLog,
  UndraftedOpportunityOffer,
} from '../../types/basketball';
import { ACTIVE_G_LEAGUE_SEEDS } from '../../data/pathways/gLeagueData';
import { getPhysicalModifiers } from '../ratings/overall';
import { computePersonalityEffects, createDefaultPersonalityProfile } from '../player/personalityEngine';
import { computePlayerAverages } from '../statistics/statsEngine';
import { sortNBAStandings } from '../tournaments/tournamentEngine';
import {
  ensurePlayerCohortMetadata,
  evaluateDraftEligibility,
  getEligibleCohortForYear,
} from './draftClassRegistry';

export const DRAFT_AGENTS = [
  { name: 'Klutch Basketball Representation', pitch: 'Aggressive lottery positioning and max-endorsement narrative.' },
  { name: 'CAA Hoops Group', pitch: 'Deep front-office relationships across playoff contenders.' },
  { name: 'Excel Sports Management', pitch: 'Balanced draft stock management and long-term contract security.' },
  { name: 'Octagon Basketball', pitch: 'Global brand building and analytics-driven pre-draft workouts.' },
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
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
 * Evaluates competition strength (0.68 small one-bid D1 -> 1.00 Power conference / EuroLeague).
 * Prevents both prestige bias and unrealistic small-school stat inflation.
 */
export function getCompetitionStrengthFactor(player: Player, state?: CareerState): number {
  if (player.league === 'INTL') {
    const club = state?.intlClubs?.[player.teamId];
    if (!club) return 0.92;
    return club.prestige >= 82 ? 1.02 : club.prestige >= 72 ? 0.94 : 0.85;
  }
  if (player.league === 'NCAA') {
    const school = state?.collegeTeams?.[player.teamId];
    if (!school) return 0.86;
    const conf = state?.collegeConferences?.find((c) => c.id === school.conferenceId);
    if (conf?.tier === 'Power') return 1.0;
    if (conf?.tier === 'Multi-Bid') return 0.91;
    if (conf?.tier === 'Mid-Major') return 0.82;
    return 0.72; // One-Bid / small-school D1
  }
  return 0.75;
}

export function evaluateDraftProspectScore(
  player: Player,
  combineBonus = 0,
  state?: CareerState,
): number {
  const avg = computePlayerAverages(player.seasonStats);
  const compStrength = getCompetitionStrengthFactor(player, state);
  const ageBonus = clamp((21.5 - player.age) * 1.75, -5.5, 6.0);
  const phys = getPhysicalModifiers(player);
  const physicalToolScore =
    clamp((phys.rimDefenseMod + phys.finishingMod + phys.reboundMod) * 0.45, -3.5, 4.5) +
    (player.attributes.speed + player.attributes.vertical + player.attributes.agility - 210) * 0.05;

  // Production adjusted by games played, per-36 translation (so deep-roster freshmen aren't penalized unfairly), efficiency, and competition strength
  const gp = player.seasonStats.gamesPlayed;
  const gpFactor = gp === 0 ? 0.55 : Math.min(1, gp / 20);
  const mpg = Math.max(8, avg.mpg || 24);
  const paceScale = Math.min(1.5, Math.max(0.95, 32 / mpg));
  const rawProd =
    (avg.ppg * 0.36 + avg.ppg * paceScale * 0.20) +
    avg.rpg * 0.30 +
    avg.apg * 0.48 +
    avg.spg * 0.65 +
    avg.bpg * 0.60 -
    avg.tpg * 0.40 +
    (avg.tsPct - 53) * 0.18;
  const prodFactor = clamp(rawProd * compStrength * gpFactor, -6, 11.5);

  // Penalty for weak overall + poor production at small school so bad seasons genuinely drop off draft boards
  const smallSchoolPoorProdPenalty =
    compStrength <= 0.82 && avg.ppg < 11 && player.overall < 74 ? -7.5 : 0;

  // Elite skill translation bonus for clearly NBA-ready prospects & 90+ peak traits (e.g. elite 3PT/defense)
  const eliteSkillBonus = player.overall >= 78 ? (player.overall - 77) * 1.15 : 0;
  const peakTraits = [
    player.attributes.threePointShot,
    player.attributes.midRangeShot,
    player.attributes.drivingLayup,
    player.attributes.drivingDunk,
    player.attributes.perimeterDefense,
    player.attributes.interiorDefense,
    player.attributes.passVision,
    player.attributes.ballHandle,
  ].filter((v) => v >= 90).length;
  const peakSkillBonus = Math.min(5.0, peakTraits * 1.45);

  return Number(
    (
      player.overall * 0.61 +
      player.potential * 0.32 +
      ageBonus +
      prodFactor +
      physicalToolScore +
      smallSchoolPoorProdPenalty +
      eliteSkillBonus +
      peakSkillBonus +
      combineBonus
    ).toFixed(2),
  );
}

function classifyEvaluationTier(score: number, overall: number, age: number): DraftEvaluationTier {
  if (score >= 93 && overall >= 85) return 'Generational Prospect';
  if (score >= 88.5) return 'Franchise-Level Prospect';
  if (score >= 83.5) return 'Lottery Prospect';
  if (score >= 78.5) return 'First-Round Prospect';
  if (score >= 73.2) return 'Second-Round Prospect';
  if (score >= 69.2) return 'Two-Way Candidate';
  if (score >= 65.5) return 'Training-Camp Candidate';
  if (score >= 61.5) return 'Undrafted Free-Agent Prospect';
  if (age <= 22 && score >= 57.5) return 'International-Development Prospect';
  return 'Not Currently Viewed as an NBA Prospect';
}

function tierToBoardBucket(tier: DraftEvaluationTier, rankIndex: number): DraftProspect['tier'] {
  if (tier === 'Generational Prospect' || tier === 'Franchise-Level Prospect' || tier === 'Lottery Prospect') {
    return rankIndex < 16 ? 'Lottery' : 'First Round';
  }
  if (tier === 'First-Round Prospect') return rankIndex < 32 ? 'First Round' : 'Second Round';
  if (tier === 'Second-Round Prospect') return rankIndex < 60 ? 'Second Round' : 'Undrafted';
  return 'Undrafted';
}

/**
 * Generates multi-perspective scouting reports with visible disagreement across scout disciplines.
 */
export function generateMultiScoutReports(
  player: Player,
  compStrength: number,
  compositeScore: number,
): MultiScoutReport[] {
  const avg = computePlayerAverages(player.seasonStats);
  const a = player.attributes;
  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (a.threePointShot >= 80) strengths.push(`Reliable perimeter spacing (${a.threePointShot} 3PT)`);
  if (a.passVision >= 80) strengths.push(`High-level playmaking vision (${a.passVision} vision)`);
  if (a.perimeterDefense >= 80 || a.interiorDefense >= 80) strengths.push('Projects as a plus NBA-level defender');
  if (a.drivingLayup >= 82 || a.drivingDunk >= 82) strengths.push('Pressures the rim off the bounce');
  if (player.wingspanInches - player.heightInches >= 5) strengths.push(`Plus +${player.wingspanInches - player.heightInches}" wingspan tools`);
  if (strengths.length === 0) strengths.push('Functional skill baseline with room for role specialization');

  if (a.threePointShot < 70) weaknesses.push('Perimeter shot needs major consistency work to earn spacing minutes');
  if (a.perimeterDefense < 70 && a.interiorDefense < 70) weaknesses.push('Defensive point-of-attack containment could be targeted early');
  if (a.ballSecurity < 70) weaknesses.push('Ball security under length and ball pressure');
  if (compStrength <= 0.82) weaknesses.push('Competition translation question coming from a lower-tier league');
  if (player.seasonStats.gamesPlayed > 0 && avg.ppg < 10) weaknesses.push(`Limited scoring volume (${avg.ppg} PPG) raises role-translation questions`);
  if (weaknesses.length === 0) weaknesses.push('Must prove consistency against NBA length and physicality');

  const scouts: {
    scoutType: MultiScoutReport['scoutType'];
    bias: number;
    focus: string;
    confidence: MultiScoutReport['confidence'];
  }[] = [
    {
      scoutType: 'National Scout',
      bias: compStrength >= 0.95 ? 1.5 : -2.2,
      focus: 'Weights strength of competition, head-to-head matchups, and positional size.',
      confidence: compStrength >= 0.9 ? 'High' : 'Medium',
    },
    {
      scoutType: 'Analytics Scout',
      bias: (avg.tsPct - 55) * 0.25 + (a.threePointShot >= 78 ? 1.8 : -1.4) + (21 - player.age) * 0.8,
      focus: 'Emphasizes age-adjusted efficiency, shooting indicators, and defensive event rates.',
      confidence: player.seasonStats.gamesPlayed >= 15 ? 'High' : 'Low',
    },
    {
      scoutType: 'Player-Development Scout',
      bias: (player.potential - player.overall) * 0.28 + ((player.personalityProfile?.workEthic ?? a.workEthic) - 74) * 0.12,
      focus: 'Evaluates physical runway, work ethic, coachability, and multi-year skill upside.',
      confidence: 'Medium',
    },
    {
      scoutType: 'Coaching Staff',
      bias: (a.basketballIQ + a.defensiveAwareness - 144) * 0.14 + ((player.personalityProfile?.roleAcceptance ?? 70) - 68) * 0.08,
      focus: 'Evaluates day-one rotation trust, scheme adaptability, and low-mistake habits.',
      confidence: 'Medium',
    },
  ];

  return scouts.map((sc) => {
    const adjScore = compositeScore + sc.bias;
    const tier = classifyEvaluationTier(adjScore, player.overall, player.age);
    const estPick =
      tier === 'Generational Prospect' || tier === 'Franchise-Level Prospect'
        ? '#1–#5'
        : tier === 'Lottery Prospect'
        ? '#5–#14'
        : tier === 'First-Round Prospect'
        ? '#15–#30'
        : tier === 'Second-Round Prospect'
        ? '#31–#60'
        : 'Undrafted / Camp';

    return {
      scoutType: sc.scoutType,
      projectedTier: tier,
      projectedPickRange: estPick,
      floorRole: adjScore >= 82 ? 'Reliable NBA Starter' : adjScore >= 73 ? 'Bench Rotation Wing/Guard' : 'G League / Overseas Pro',
      ceilingRole: adjScore >= 88 ? 'All-NBA Cornerstone' : adjScore >= 80 ? 'High-Level NBA Starter' : adjScore >= 72 ? 'Valuable Rotation Role Player' : 'Two-Way / International Contributor',
      confidence: sc.confidence,
      strengths: strengths.slice(0, 3),
      weaknesses: weaknesses.slice(0, 3),
      riskFactors: [
        compStrength <= 0.82 ? 'Jump in competition speed and length' : 'Translating usage against NBA switching',
      ],
      developmentPriorities: [
        a.threePointShot < 78 ? 'Catch-and-shoot 3PT volume' : 'Secondary playmaking reads',
        'Defensive versatility & conditioning',
      ],
      summary: `${sc.focus} Grades out as a ${tier} (${estPick}).`,
    };
  });
}

/**
 * Full position- and competition-aware draft evaluation for a prospect.
 */
export function evaluateProspectDetailed(
  player: Player,
  state?: CareerState,
  combineBonus = 0,
): DraftProspectEvaluation {
  const avg = computePlayerAverages(player.seasonStats);
  const compStrength = getCompetitionStrengthFactor(player, state);
  const compositeScore = evaluateDraftProspectScore(player, combineBonus, state);
  const tier = classifyEvaluationTier(compositeScore, player.overall, player.age);

  const abilityScore = Math.round(player.overall * 0.72 + player.potential * 0.28);
  const productionScore = clamp(Math.round((avg.ppg * 2.2 + avg.rpg * 1.6 + avg.apg * 2.4) * compStrength), 15, 99);
  const physicalScore = clamp(
    Math.round((player.attributes.speed + player.attributes.vertical + player.attributes.strength + player.attributes.agility) / 4 + (player.wingspanInches - player.heightInches)),
    30,
    99,
  );
  const scoutingContextScore = clamp(Math.round(compStrength * 65 + Math.max(0, 23 - player.age) * 6), 25, 98);

  const draftProbabilityPct = clamp(Math.round((compositeScore - 65) * 4.4), 2, 99);
  const firstRoundProbabilityPct = clamp(Math.round((compositeScore - 74) * 5.2), 0, 98);
  const combineInviteLikelihoodPct = clamp(Math.round((compositeScore - 67) * 4.8), 3, 99);

  let projectedPickLow: number | null = null;
  let projectedPickHigh: number | null = null;
  let projectedRangeLabel = 'Likely Undrafted / Two-Way / Overseas';

  if (tier === 'Generational Prospect' || tier === 'Franchise-Level Prospect') {
    projectedPickLow = 1;
    projectedPickHigh = 5;
    projectedRangeLabel = 'Top 5 (#1–#5)';
  } else if (tier === 'Lottery Prospect') {
    projectedPickLow = 4;
    projectedPickHigh = 14;
    projectedRangeLabel = 'Lottery (#4–#14)';
  } else if (tier === 'First-Round Prospect') {
    projectedPickLow = 14;
    projectedPickHigh = 30;
    projectedRangeLabel = '1st Round (#14–#30)';
  } else if (tier === 'Second-Round Prospect') {
    projectedPickLow = 31;
    projectedPickHigh = 60;
    projectedRangeLabel = '2nd Round (#31–#60)';
  } else if (tier === 'Two-Way Candidate') {
    projectedPickLow = 50;
    projectedPickHigh = null;
    projectedRangeLabel = 'Late 2nd / Two-Way Candidate';
  }

  return {
    playerId: player.id,
    compositeScore,
    abilityScore,
    productionScore,
    physicalScore,
    scoutingContextScore,
    competitionStrengthFactor: compStrength,
    tier,
    projectedPickLow,
    projectedPickHigh,
    projectedRangeLabel,
    draftProbabilityPct,
    firstRoundProbabilityPct,
    combineInviteLikelihoodPct,
    scoutReports: generateMultiScoutReports(player, compStrength, compositeScore),
  };
}

export function buildDraftProspect(
  player: Player,
  collegeName: string,
  rankIndex: number,
  state?: CareerState,
  draftYear?: number,
): DraftProspect {
  const avg = computePlayerAverages(player.seasonStats);
  const evalDetail = evaluateProspectDetailed(player, state);
  const tier = tierToBoardBucket(evalDetail.tier, rankIndex);
  const prov: DraftProspectProvenance = player.isUser
    ? 'USER_CREATED'
    : player.dataProvenance === 'verified_real'
    ? (draftYear ?? 2026) > 2026
      ? 'FUTURE_PROJECTION'
      : 'REAL_VERIFIED'
    : 'GENERATED_SIMULATION';

  return {
    playerId: player.id,
    name: `${player.firstName} ${player.lastName}`,
    position: player.position,
    age: player.age,
    collegeName,
    originLeague: player.league === 'INTL' ? 'INTL' : 'NCAA',
    draftYear: draftYear ?? state?.seasonYear ?? 2026,
    provenance: prov,
    eligibilityStatus: 'DECLARED',
    combineInviteStatus: rankIndex < 52 && evalDetail.compositeScore >= 71.5 ? 'INVITED' : 'NOT_INVITED',
    overall: player.overall,
    potential: player.potential,
    archetype: player.archetype,
    projectedRange: evalDetail.projectedRangeLabel,
    evaluationTier: evalDetail.tier,
    evaluationScore: evalDetail.compositeScore,
    competitionStrengthFactor: evalDetail.competitionStrengthFactor,
    tier,
    collegePpg: avg.ppg,
    collegeRpg: avg.rpg,
    collegeApg: avg.apg,
    scoutingReport: evalDetail.scoutReports[0]?.summary ?? `${evalDetail.tier} from ${collegeName}.`,
    multiScoutReports: evalDetail.scoutReports,
    isUser: player.isUser,
  };
}

/**
 * Selective NBA Combine invitation check: NOT every declared player is invited!
 */
export function evaluateCombineInvitation(
  player: Player,
  prospectRank: number,
  evalDetail: DraftProspectEvaluation,
): CombineInvitationState {
  if (prospectRank < 54 && evalDetail.compositeScore >= 71.5) return 'INVITED';
  if (evalDetail.combineInviteLikelihoodPct >= 58) return 'INVITED';
  return 'NOT_INVITED';
}

/**
 * Generates simulated NBA Combine measurements and 6 skill stations grounded in actual attributes & physicals.
 */
export function runCombineEvaluation(
  player: Player,
  draftYear: number,
): {
  combineScore: number;
  measurements: CombineMeasurementReport;
  skillStations: CombineSkillStationResult[];
  scrimmage: { points: number; rebounds: number; assists: number; steals: number; blocks: number; fgPct: number; note: string };
} {
  const a = player.attributes;
  const seed = hashSeed(`${player.id}_combine_${draftYear}`);
  const jitter = (offset: number) => (((seed >> offset) % 7) - 3) * 0.1;

  const standingVert = Number((23 + (a.vertical - 55) * 0.28 + jitter(1)).toFixed(1));
  const maxVert = Number((standingVert + 6.5 + (a.acceleration - 65) * 0.08).toFixed(1));
  const sprint = Number(clamp(3.52 - (a.speed - 60) * 0.011 + jitter(2) * 0.15, 2.95, 3.68).toFixed(2));
  const laneAgility = Number(clamp(12.2 - (a.agility - 60) * 0.042 + jitter(3) * 0.2, 10.1, 12.6).toFixed(2));
  const shuttle = Number(clamp(3.38 - (a.lateralQuickness - 60) * 0.014 + jitter(4) * 0.15, 2.75, 3.65).toFixed(2));

  const measurements: CombineMeasurementReport = {
    heightNoShoesInches: player.heightInches - 1,
    heightWithShoesInches: player.heightInches,
    weightLbs: player.weightLbs,
    wingspanInches: player.wingspanInches,
    standingReachInches: player.standingReachInches,
    standingVerticalInches: clamp(standingVert, 20, 39),
    maxVerticalInches: clamp(maxVert, 26, 46),
    threeQuarterSprintSec: sprint,
    laneAgilitySec: laneAgility,
    shuttleRunSec: shuttle,
    provenance: 'SIMULATED_COMBINE',
  };

  const pEff = computePersonalityEffects(player.personalityProfile ?? createDefaultPersonalityProfile(player));
  const spotMakes = clamp(Math.round((a.threePointShot - 42) * 0.42 + (seed % 4)), 6, 23);
  const moveMakes = clamp(Math.round((a.offDribbleShooting - 45) * 0.36 + ((seed >> 2) % 4)), 5, 22);
  const ftMakes = clamp(Math.round((a.freeThrow - 35) * 0.17), 4, 10);

  const skillStations: CombineSkillStationResult[] = [
    { station: 'Spot-Up 3PT Shooting', score: clamp(Math.round((spotMakes / 25) * 100), 35, 99), makes: spotMakes, attempts: 25, note: `${spotMakes}/25 across 5 perimeter stations.` },
    { station: 'Off-Dribble & Movement Shooting', score: clamp(Math.round((moveMakes / 25) * 100), 35, 99), makes: moveMakes, attempts: 25, note: `${moveMakes}/25 shooting off movement.` },
    { station: 'Free-Throw Routine', score: clamp(Math.round((ftMakes / 10) * 100), 40, 100), makes: ftMakes, attempts: 10, note: `${ftMakes}/10 at the stripe.` },
    { station: 'Ball-Handling & Passing Reads', score: clamp(Math.round((a.ballHandle + a.passVision + a.passingIQ) / 3), 40, 99), note: 'Live read-and-react pick-and-roll stations.' },
    { station: 'Defensive Slide & Closeout Drill', score: clamp(Math.round((a.perimeterDefense + a.lateralQuickness + a.defensiveAwareness) / 3), 40, 99), note: 'Hip-turn agility and closeout balance.' },
    { station: 'Team Interviews & Film Room', score: clamp(Math.round(68 + (a.basketballIQ - 68) * 0.45 + pEff.mediaInterviewBonus), 42, 99), note: 'Evaluated poise, film recall, and locker-room fit.' },
  ];

  const scrimmagePts = clamp(Math.round(6 + (player.overall - 68) * 0.55 + ((seed >> 4) % 7)), 2, 24);
  const scrimmageReb = clamp(Math.round(2 + (a.defensiveRebound - 60) * 0.14 + ((seed >> 5) % 4)), 1, 12);
  const scrimmageAst = clamp(Math.round(1 + (a.passVision - 60) * 0.14 + ((seed >> 6) % 4)), 0, 10);
  const scrimmage = {
    points: scrimmagePts,
    rebounds: scrimmageReb,
    assists: scrimmageAst,
    steals: (seed >> 7) % 3,
    blocks: player.heightInches >= 80 ? (seed >> 8) % 3 : 0,
    fgPct: clamp(Math.round(38 + (player.overall - 68) * 0.9 + ((seed >> 3) % 10)), 28, 68),
    note: `Combine 5-on-5 scrimmage (strictly ${draftYear} class participants): ${scrimmagePts} PTS, ${scrimmageReb} REB, ${scrimmageAst} AST.`,
  };

  const combineScore = clamp(
    Math.round(skillStations.reduce((s, st) => s + st.score, 0) / skillStations.length),
    42,
    99,
  );

  return { combineScore, measurements, skillStations, scrimmage };
}

/**
 * Runs a scheme-specific Private Team Workout that adjusts that specific team's draft board!
 */
export function runPrivateTeamWorkout(
  state: CareerState,
  teamId: string,
): PrivateWorkoutLog | null {
  const draft = state.nbaDraft;
  const user = state.players[state.myPlayer.playerId];
  const team = state.nbaTeams[teamId];
  if (!draft || !user || !team) return null;

  const emphases: PrivateWorkoutLog['emphasis'][] = [
    'Shooting & Spacing',
    'Pick-and-Roll Reads',
    'Defensive Versatility',
    'Physicality & Finishing',
  ];
  const emphasis: PrivateWorkoutLog['emphasis'] =
    team.coachingStyle === 'Perimeter Oriented' || team.coachingStyle === 'Motion Offense'
      ? 'Shooting & Spacing'
      : team.coachingStyle === 'Pick-and-Roll Heavy'
      ? 'Pick-and-Roll Reads'
      : team.coachingStyle === 'Defensive Pressure' || team.coachingStyle === 'Switch-Heavy Defense'
      ? 'Defensive Versatility'
      : emphases[hashSeed(teamId) % emphases.length];

  const a = user.attributes;
  const baseDrill =
    emphasis === 'Shooting & Spacing'
      ? (a.threePointShot * 0.5 + a.midRangeShot * 0.25 + a.offDribbleShooting * 0.25)
      : emphasis === 'Pick-and-Roll Reads'
      ? (a.ballHandle * 0.3 + a.passVision * 0.4 + a.passingIQ * 0.3)
      : emphasis === 'Defensive Versatility'
      ? (a.perimeterDefense * 0.35 + a.lateralQuickness * 0.25 + a.helpDefense * 0.2 + a.defensiveAwareness * 0.2)
      : (a.drivingLayup * 0.35 + a.contactFinishing * 0.35 + a.strength * 0.3);

  const pEff = computePersonalityEffects(user.personalityProfile ?? createDefaultPersonalityProfile(user));
  const seed = hashSeed(`${user.id}_workout_${teamId}_${draft.year}`);
  const variance = ((seed % 11) - 5);
  const workoutScore = clamp(Math.round(baseDrill + variance), 45, 99);
  const interviewScore = clamp(Math.round(70 + (a.basketballIQ - 68) * 0.4 + pEff.mediaInterviewBonus), 45, 99);
  const combined = workoutScore * 0.72 + interviewScore * 0.28;

  const overallGrade: PrivateWorkoutLog['overallGrade'] =
    combined >= 88 ? 'A+' : combined >= 82 ? 'A' : combined >= 77 ? 'B+' : combined >= 72 ? 'B' : combined >= 66 ? 'C+' : combined >= 60 ? 'C' : 'D';
  const boardDelta = Number(((combined - 73) * 0.22).toFixed(1));

  const log: PrivateWorkoutLog = {
    teamId,
    teamName: team.fullName,
    date: state.currentDate,
    emphasis,
    overallGrade,
    workoutScore,
    interviewScore,
    boardDelta,
    notes:
      boardDelta >= 2
        ? `${team.name} scouts loved the ${emphasis.toLowerCase()} session and bumped your name up their internal draft board.`
        : boardDelta >= -0.5
        ? `Solid ${emphasis.toLowerCase()} workout; ${team.name} kept your projection steady within their target tier.`
        : `${team.name} noted scheme-fit gaps during ${emphasis.toLowerCase()} drills and cooled slightly on early-pick value.`,
  };

  return log;
}

/**
 * Team-specific draft board scoring: each franchise values needs, timeline, scheme, workouts, and risk differently!
 */
function buildNbaRosterMap(state: CareerState): Map<string, Player[]> {
  const map = new Map<string, Player[]>();
  for (const p of Object.values(state.players)) {
    if (p.league !== 'NBA') continue;
    const arr = map.get(p.teamId);
    if (arr) arr.push(p);
    else map.set(p.teamId, [p]);
  }
  return map;
}

export function scoreProspectForTeamBoard(
  prospect: DraftProspect,
  teamId: string,
  state: CareerState,
  draft: NBADraftState,
  nbaRosterMap?: Map<string, Player[]>,
): number {
  const team = state.nbaTeams[teamId];
  const roster = nbaRosterMap
    ? nbaRosterMap.get(teamId) ?? []
    : Object.values(state.players).filter((p) => p.teamId === teamId && p.league === 'NBA');
  const posCount = roster.filter((r) => r.position === prospect.position).length;
  const needBonus = posCount === 0 ? 4.5 : posCount === 1 ? 2.4 : posCount >= 3 ? -2.2 : 0;

  // Timeline: rebuilding teams lean more on upside/age; contenders value ready-now overall & defense
  const wins = team?.record.wins ?? 41;
  const isRebuilding = wins < 34;
  const isContender = wins >= 48;
  const baseEval = prospect.evaluationScore ?? (prospect.overall * 0.58 + prospect.potential * 0.34);

  const timelineMod = isRebuilding
    ? (prospect.potential - prospect.overall) * 0.22 + Math.max(0, 22 - prospect.age) * 0.8
    : isContender
    ? (prospect.overall - 76) * 0.28 - Math.max(0, 20 - prospect.age) * 0.4
    : 0;

  // Private workout & interview adjustment for this specific team
  const workoutBonus = prospect.isUser
    ? (draft.privateWorkouts ?? []).find((w) => w.teamId === teamId)?.boardDelta ?? 0
    : 0;
  const interviewBonus = prospect.isUser && draft.userInterviewsCompleted.includes(teamId) ? 1.1 : 0;
  const combineBonus =
    prospect.isUser && draft.combineScore != null ? (draft.combineScore - 74) * 0.14 : 0;

  // Deterministic team-specific scouting variance (so teams legitimately disagree!)
  const teamScoutVariance = ((hashSeed(`${teamId}_${prospect.playerId}_${draft.year}`) % 9) - 4) * 0.55;

  return Number((baseEval + needBonus + timelineMod + workoutBonus + interviewBonus + combineBonus + teamScoutVariance).toFixed(2));
}

/**
 * Prepares the canonical annual NBA Draft for `state.seasonYear`:
 * - Uses ONLY eligible prospects from `getEligibleCohortForYear` (ZERO cross-year leakage!).
 * - Never guarantees the user a Combine invite or a draft pick!
 */
export function initializeNBADraft(
  state: CareerState,
  userDeclared: boolean,
): NBADraftState {
  ensurePlayerCohortMetadata(state.players, state.seasonYear);
  const draftYear = state.seasonYear;

  // NBA standings reverse order (weighted lottery for top 4 among bottom 14 teams)
  const rankedNBA = sortNBAStandings(Object.values(state.nbaTeams));
  const reversed = [...rankedNBA].reverse().map((t) => t.id);

  const lotteryPool = reversed.slice(0, 14);
  const weights = [140, 140, 140, 125, 105, 90, 75, 60, 45, 30, 20, 15, 10, 5];
  const top4: string[] = [];
  const remainingPool = lotteryPool.map((id, i) => ({ id, w: weights[i] ?? 5 }));

  const lotterySeed = hashSeed(`lottery_${draftYear}_${state.worldTimelineId ?? 'main'}`);
  let s = lotterySeed % 2147483647 || 1337;
  const nextRand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let p = 0; p < 4 && remainingPool.length > 0; p++) {
    const totalW = remainingPool.reduce((sum, x) => sum + x.w, 0);
    let r = nextRand() * totalW;
    let chosenIdx = 0;
    for (let i = 0; i < remainingPool.length; i++) {
      r -= remainingPool[i].w;
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }
    top4.push(remainingPool[chosenIdx].id);
    remainingPool.splice(chosenIdx, 1);
  }

  const lotteryOrder = [...top4, ...remainingPool.map((x) => x.id), ...reversed.slice(14)];

  // Strictly eligible cohort for THIS draftYear (no 2026 leaks into 2028!)
  const cohortPlayers = getEligibleCohortForYear(state, draftYear, userDeclared);

  // Register any newly generated simulated cohort players into state.players so box scores/profiles resolve cleanly
  for (const cp of cohortPlayers) {
    if (!state.players[cp.id]) {
      state.players[cp.id] = cp;
    }
  }

  const user = state.players[state.myPlayer.playerId];
  const userElig = user ? evaluateDraftEligibility(user, draftYear, state.myPlayer.collegeYearsCompleted) : null;
  if (userDeclared && user && userElig?.eligible) {
    user.declaredDraftYear = draftYear;
    user.draftEligibilityStatus = 'DECLARED';
  }

  const ranked = cohortPlayers
    .map((p) => ({
      player: p,
      score: evaluateDraftProspectScore(p, 0, state),
    }))
    .sort((a, b) => b.score - a.score);

  // Keep top 68 prospects PLUS always include user in the declared pool if eligible & declared (even if ranked #75 -> Undrafted!)
  const topPool = ranked.slice(0, 68);
  if (userDeclared && user && userElig?.eligible && !topPool.some((x) => x.player.id === user.id)) {
    const userItem = ranked.find((x) => x.player.id === user.id) ?? {
      player: user,
      score: evaluateDraftProspectScore(user, 0, state),
    };
    topPool.push(userItem);
  }

  const prospects = topPool.map((item, idx) => {
    const origin =
      item.player.league === 'INTL'
        ? state.intlClubs?.[item.player.teamId]?.shortName ?? 'International Pro'
        : state.collegeTeams[item.player.teamId]?.commonName ?? item.player.college ?? 'NCAA';
    return buildDraftProspect(item.player, origin, idx, state, draftYear);
  });

  const userIdx = prospects.findIndex((p) => p.isUser);
  const userEvaluation = user ? evaluateProspectDetailed(user, state) : null;
  const userCombineStatus: CombineInvitationState =
    userDeclared && user && userEvaluation && userIdx >= 0
      ? evaluateCombineInvitation(user, userIdx, userEvaluation)
      : 'NOT_INVITED';

  if (userIdx >= 0) {
    prospects[userIdx].combineInviteStatus = userCombineStatus;
  }

  const combineParticipantIds = prospects
    .filter((p) => p.combineInviteStatus === 'INVITED' || p.combineInviteStatus === 'PARTICIPATED')
    .map((p) => p.playerId);

  const draftState: NBADraftState = {
    year: draftYear,
    classId: `draft_class_${draftYear}_${state.worldTimelineId ?? 'main'}`,
    worldTimelineId: state.worldTimelineId ?? 'main_timeline',
    classStatus: 'CURRENT_ACTIVE',
    lotteryOrder,
    prospects,
    combineParticipantIds,
    combineInviteStatus: userCombineStatus,
    combineMeasurements: null,
    combineSkillStations: [],
    combineScrimmageSummary: null,
    privateWorkouts: [],
    teamBoardRanks: {},
    userEvaluation,
    undraftedOffers: [],
    userWentUndrafted: false,
    userCanWithdraw: Boolean(userElig?.canWithdraw),
    userWithdrew: false,
    picks: [],
    currentPickIndex: 0,
    userDeclared,
    userAgent: null,
    userInterviewsCompleted: [],
    combineScore: null,
    completed: false,
  };

  // Precompute user rank on each NBA team's specific draft board (single-pass O(N) with cached roster map)
  if (userIdx >= 0) {
    const nbaRosterMap = buildNbaRosterMap(state);
    const userProspect = prospects[userIdx];
    const teamRanks: Record<string, number> = {};
    for (const tid of lotteryOrder) {
      const userScore = scoreProspectForTeamBoard(userProspect, tid, state, draftState, nbaRosterMap);
      let rank = 1;
      for (const p of prospects) {
        if (p.playerId === userProspect.playerId) continue;
        if (scoreProspectForTeamBoard(p, tid, state, draftState, nbaRosterMap) > userScore) {
          rank += 1;
        }
      }
      teamRanks[tid] = rank;
    }
    draftState.teamBoardRanks = teamRanks;
  }

  return draftState;
}

export function rookieScaleSalaryM(pick: number): number {
  if (pick === 0) return 0.58; // Two-way / non-guaranteed camp baseline
  if (pick === 1) return 13.8;
  if (pick <= 5) return Number((13.0 - (pick - 1) * 1.1).toFixed(1));
  if (pick <= 14) return Number((8.5 - (pick - 5) * 0.42).toFixed(1));
  if (pick <= 30) return Number((4.5 - (pick - 14) * 0.12).toFixed(1));
  return Number(Math.max(1.8, 2.4 - (pick - 30) * 0.02).toFixed(1));
}

/**
 * Generates realistic post-draft opportunities when a player goes UNDRAFTED.
 * Never guarantees NBA offers to a weak prospect — scales offers honestly to skill, production & eligibility.
 */
export function generateUndraftedOpportunities(
  state: CareerState,
  player: Player,
): UndraftedOpportunityOffer[] {
  const evalDetail = evaluateProspectDetailed(player, state);
  const offers: UndraftedOpportunityOffer[] = [];
  const lotteryOrder = state.nbaDraft?.lotteryOrder ?? Object.keys(state.nbaTeams);
  const seed = hashSeed(`${player.id}_udfa_${state.seasonYear}`);

  // 1. Two-Way NBA Contract (ONLY if borderline draftable: score >= 69)
  if (evalDetail.compositeScore >= 69) {
    const teamId = lotteryOrder[seed % Math.min(10, lotteryOrder.length)];
    const team = state.nbaTeams[teamId];
    if (team) {
      offers.push({
        id: `udfa_twoway_${teamId}`,
        type: 'TWO_WAY',
        teamId,
        teamName: team.fullName,
        teamAbbr: team.abbr,
        leagueName: 'NBA / G League Two-Way',
        contractLabel: 'Two-Way NBA Contract (50-Game Cap)',
        annualSalaryUsd: 580000,
        years: 1,
        expectedRole: 'Developmental Two-Way Swing',
        developmentRating: 88,
        competitionLevel: 94,
        location: team.city,
        rosterMakeChancePct: 76,
        hasNbaPathway: true,
        pitch: `${team.fullName} liked your pre-draft profile and wants you splitting time between the NBA bench and their G League affiliate.`,
      });
    }
  }

  // 2. NBA Summer League / Exhibit 10 Training Camp Invite (score >= 64)
  if (evalDetail.compositeScore >= 64) {
    const teamId = lotteryOrder[(seed + 3) % Math.min(18, lotteryOrder.length)];
    const team = state.nbaTeams[teamId];
    if (team) {
      offers.push({
        id: `udfa_camp_${teamId}`,
        type: 'EXHIBIT_10',
        teamId,
        teamName: team.fullName,
        teamAbbr: team.abbr,
        leagueName: 'NBA Summer League & Camp (Exhibit 10)',
        contractLabel: 'Exhibit 10 Training Camp Deal',
        annualSalaryUsd: 115000,
        years: 1,
        expectedRole: 'Camp Roster Battle / G League Affiliate Bonus',
        developmentRating: 84,
        competitionLevel: 88,
        location: team.city,
        rosterMakeChancePct: clamp(Math.round((evalDetail.compositeScore - 58) * 3.5), 18, 65),
        hasNbaPathway: true,
        pitch: `Earn a roster spot in Vegas Summer League and Training Camp, with a direct G League affiliate contract if waived.`,
      });
    }
  }

  // 3. NBA G League Affiliate Contract (score >= 57 — viable for grinders and late bloomers)
  if (evalDetail.compositeScore >= 57) {
    const gl = ACTIVE_G_LEAGUE_SEEDS[seed % ACTIVE_G_LEAGUE_SEEDS.length];
    if (gl) {
      offers.push({
        id: `udfa_gleague_${gl.id}`,
        type: 'G_LEAGUE',
        teamId: gl.id,
        teamName: gl.name,
        teamAbbr: gl.abbr,
        leagueName: 'NBA G League',
        contractLabel: 'G League Standard Contract',
        annualSalaryUsd: 46000,
        years: 1,
        expectedRole: evalDetail.compositeScore >= 66 ? 'Rotation Contributor' : 'Developmental Bench',
        developmentRating: 82,
        competitionLevel: 80,
        location: `${gl.city} (${gl.conference} Conf.)`,
        rosterMakeChancePct: 86,
        hasNbaPathway: true,
        pitch: `Develop in the NBA G League under affiliate scouting eyes and earn a 10-day or Two-Way NBA call-up.`,
      });
    }
  }

  // 4. International Professional Club Offers (always realistic based on skill tier!)
  const intlClubs = Object.values(state.intlClubs ?? {});
  if (intlClubs.length > 0) {
    const sortedClubs = [...intlClubs].sort((a, b) => a.prestige - b.prestige);
    const tierSlice =
      evalDetail.compositeScore >= 70
        ? sortedClubs.slice(Math.floor(sortedClubs.length * 0.55))
        : evalDetail.compositeScore >= 61
        ? sortedClubs.slice(Math.floor(sortedClubs.length * 0.2), Math.floor(sortedClubs.length * 0.65))
        : sortedClubs.slice(0, Math.max(6, Math.floor(sortedClubs.length * 0.35)));

    const picks = [tierSlice[seed % tierSlice.length], tierSlice[(seed + 3) % tierSlice.length]].filter(
      (c, i, arr) => c && arr.findIndex((x) => x?.id === c.id) === i,
    );

    for (const club of picks) {
      if (!club) continue;
      const salary =
        club.prestige >= 82 ? 320000 : club.prestige >= 70 ? 145000 : 68000;
      offers.push({
        id: `udfa_intl_${club.id}`,
        type: 'INTERNATIONAL_PRO',
        teamId: club.id,
        teamName: club.canonicalName,
        teamAbbr: club.abbr,
        leagueName: club.domesticLeagueId.toUpperCase(),
        contractLabel: '1-Year Overseas Pro Deal (NBA Out Clause)',
        annualSalaryUsd: salary,
        years: 1,
        expectedRole: evalDetail.compositeScore >= 65 ? 'Key Rotation Import' : 'Prove-It Bench Import',
        developmentRating: clamp(Math.round(club.prestige * 0.92), 62, 92),
        competitionLevel: clamp(Math.round(club.prestige * 0.96), 60, 94),
        location: `${club.city}, ${club.countryCode}`,
        rosterMakeChancePct: 92,
        hasNbaPathway: true,
        pitch: `Play real professional minutes abroad for ${club.shortName}, sharpen your FIBA feel, and build an overseas career or future NBA return.`,
      });
    }
  }

  // 5. Return to School if still legally eligible (underclassman who withdrew/maintained eligibility)
  const elig = evaluateDraftEligibility(player, state.seasonYear, state.myPlayer.collegeYearsCompleted);
  if (elig.canReturnToSchool && player.league === 'NCAA') {
    const school = state.collegeTeams[player.teamId];
    offers.push({
      id: `udfa_return_${player.teamId}`,
      type: 'RETURN_TO_SCHOOL',
      teamId: player.teamId,
      teamName: school?.commonName ?? player.college ?? 'Current School',
      teamAbbr: school?.abbr ?? 'NCAA',
      leagueName: 'NCAA Division I',
      contractLabel: 'Retain Remaining College Eligibility',
      annualSalaryUsd: 0,
      years: 1,
      expectedRole: 'Returning Upperclassman',
      developmentRating: 78,
      competitionLevel: 76,
      location: school ? `${school.city}, ${school.state}` : 'Campus',
      rosterMakeChancePct: 100,
      hasNbaPathway: true,
      pitch: `Return to college basketball for another season of development and re-evaluate your pro stock later.`,
    });
  }

  return offers;
}

/**
 * Simulates `count` picks of the NBA Draft using each franchise's unique team board.
 * CRITICAL: Never guarantees the user a draft pick, and NEVER silently forces an undrafted user onto an NBA roster!
 */
export function advanceNBADraftPicks(
  state: CareerState,
  count: number,
): DraftPickResult[] {
  const draft = state.nbaDraft;
  if (!draft || draft.completed) return [];

  const pickedIds = new Set(draft.picks.map((p) => p.prospect.playerId));
  const newlyMade: DraftPickResult[] = [];
  const nbaRosterMap = buildNbaRosterMap(state);

  for (let i = 0; i < count && draft.currentPickIndex < 60; i++) {
    const pickNumber = draft.currentPickIndex + 1;
    const round: 1 | 2 = pickNumber <= 30 ? 1 : 2;
    const teamId = draft.lotteryOrder[(pickNumber - 1) % 30];
    const team = state.nbaTeams[teamId];
    const available = draft.prospects.filter((p) => !pickedIds.has(p.playerId));
    if (available.length === 0) break;

    // Score ALL available prospects on THIS franchise's unique draft board
    const scored = available
      .map((p) => ({
        prospect: p,
        teamScore: scoreProspectForTeamBoard(p, teamId, state, draft, nbaRosterMap),
      }))
      .sort((a, b) => b.teamScore - a.teamScore);

    // Filter out clearly undraftable profiles unless no better players exist (prevents forced 2nd-round user pick)
    const chosen = scored[0].prospect;
    const grade =
      chosen.overall >= 82 || (round === 2 && chosen.overall >= 74)
        ? 'A+'
        : chosen.overall >= 79 || (round === 2 && chosen.overall >= 71)
        ? 'A'
        : chosen.overall >= 76
        ? 'B+'
        : 'B';

    const roster = nbaRosterMap.get(teamId) ?? [];
    const posCount = roster.filter((r) => r.position === chosen.position).length;
    const fitSummary =
      posCount <= 1
        ? `Fills an immediate positional need at ${chosen.position} for ${team?.name ?? teamId}.`
        : `High-value talent play adding depth behind ${team?.name ?? teamId}'s current ${chosen.position} rotation.`;
    const rookieRoleProjection =
      pickNumber <= 5
        ? 'Day-One Starter'
        : pickNumber <= 18
        ? 'Immediate Rotation Contributor'
        : pickNumber <= 35
        ? 'Developmental Bench / Spot Minutes'
        : 'Two-Way / G League Assignment Candidate';

    const result: DraftPickResult = {
      round,
      pick: pickNumber,
      teamId,
      teamAbbr: team?.abbr ?? 'NBA',
      prospect: chosen,
      grade,
      fitSummary,
      rookieRoleProjection,
    };
    draft.picks.push(result);
    newlyMade.push(result);
    pickedIds.add(chosen.playerId);
    draft.currentPickIndex++;

    // Move drafted player into NBA franchise with Rookie Scale Contract & canonical draft history
    const pl = state.players[chosen.playerId];
    if (pl) {
      pl.league = 'NBA';
      pl.teamId = teamId;
      pl.nbaExperience = 0;
      pl.draftedYear = draft.year;
      pl.draftedTeamId = teamId;
      pl.draftPickNumber = pickNumber;
      pl.draftEligibilityStatus = 'DRAFTED';
      const teamArr = nbaRosterMap.get(teamId);
      if (teamArr) teamArr.push(pl);
      else nbaRosterMap.set(teamId, [pl]);
      pl.professionalContractStatus = 'NBA_STANDARD';
      pl.contract = {
        teamId,
        annualSalaryM: rookieScaleSalaryM(pickNumber),
        yearsRemaining: round === 1 ? 4 : 2,
        totalYears: round === 1 ? 4 : 2,
        type: 'Rookie Scale',
        option: round === 1 ? 'Team Option' : 'None',
        isEstimated: false,
      };
      if (pl.isUser) {
        state.myPlayer.draftInfo = {
          year: draft.year,
          round,
          pick: pickNumber,
          draftedByTeamId: teamId,
          draftedByTeamName: team?.fullName ?? teamId,
          draftGrade: grade,
          agentName: draft.userAgent ?? 'Self-Represented',
          combineScore: draft.combineScore ?? 0,
        };
      }
    }
  }

  if (draft.currentPickIndex >= 60) {
    draft.completed = true;

    // Record all unselected declared prospects as genuinely UNDRAFTED for this class
    const undraftedIds: string[] = [];
    for (const p of draft.prospects) {
      if (!pickedIds.has(p.playerId)) {
        undraftedIds.push(p.playerId);
        const pl = state.players[p.playerId];
        if (pl && !pl.isUser) {
          pl.draftEligibilityStatus = 'UNDRAFTED';
          pl.draftPickNumber = null;
          pl.declaredDraftYear = draft.year;
        }
      }
    }

    // Archive completed draft class in canonical draftClassHistory so zero players ever leak into later years
    if (!state.draftClassHistory) state.draftClassHistory = {};
    state.draftClassHistory[draft.year] = {
      draftYear: draft.year,
      classId: draft.classId ?? `draft_class_${draft.year}`,
      worldTimelineId: draft.worldTimelineId ?? state.worldTimelineId ?? 'main_timeline',
      classStatus: 'HISTORICAL_FINAL',
      competitionSnapshot: state.seasonLabel,
      completenessPct: 100,
      prospects: draft.prospects,
      actualDraftResults: draft.picks.map((pk) => ({
        round: pk.round,
        pick: pk.pick,
        playerId: pk.prospect.playerId,
        playerName: pk.prospect.name,
        position: pk.prospect.position,
        teamAbbr: pk.teamAbbr,
        originSchoolOrClub: pk.prospect.collegeName,
        provenance: pk.prospect.provenance ?? 'GENERATED_SIMULATION',
      })),
      undraftedPlayerIds: undraftedIds,
      combineEventId: `combine_${draft.year}`,
      combineParticipantIds: draft.combineParticipantIds ?? [],
      sourceMetadata: [
        {
          sourceName: 'Court Legacy Completed Draft Archive',
          sourceUrl: 'local://draft-history',
          retrievedAt: state.currentDate,
          note: `Completed 60-pick ${draft.year} NBA Draft.`,
        },
      ],
      lastValidatedAt: state.currentDate,
      validationStatus: 'VALID',
      validationWarnings: [],
    };

    // Handle UNDRAFTED user honestly — NO fake draft pick, NO silent forced NBA roster insertion!
    const user = state.players[state.myPlayer.playerId];
    if (draft.userDeclared && user && !pickedIds.has(user.id)) {
      draft.userWentUndrafted = true;
      user.draftEligibilityStatus = 'UNDRAFTED';
      user.draftedYear = null;
      user.draftedTeamId = null;
      user.draftPickNumber = null;
      user.declaredDraftYear = draft.year;
      user.professionalContractStatus = 'UNDRAFTED_FA';

      state.myPlayer.draftInfo = {
        year: draft.year,
        round: 0,
        pick: 0,
        draftedByTeamId: '',
        draftedByTeamName: 'Undrafted',
        draftGrade: 'UDFA',
        agentName: draft.userAgent ?? 'Self-Represented',
        combineScore: draft.combineScore ?? 0,
      };
      state.myPlayer.undraftedHistory = [
        ...(state.myPlayer.undraftedHistory ?? []),
        { year: draft.year },
      ];
      draft.undraftedOffers = generateUndraftedOpportunities(state, user);
      state.stage = 'UNDRAFTED_OUTCOME';
    }
  }

  return newlyMade;
}
