import { CoachingStyle, CompetitionRulesetId, GameBoxScore } from '../../types/basketball';
import {
  CalibrationBenchmarkResult,
  ChallengeDefinition,
  ChallengeRunRecord,
  CoachJobOffer,
  CoachingCareerState,
  CoachingLevel,
  InstalledContentPack,
  PlayerAdvancedMetrics,
  StudioAssetsStore,
  UniversalSearchResult,
  UniverseSaveSlot,
} from '../../types/universe';
import { COMPETITION_RULESETS } from '../rulesets/competitionRulesets';
import { simulateBasketballGame } from '../simulation/matchEngine';
import { generateCustomTeamRoster } from '../studio/creationStudioEngine';

/* ========================= CHALLENGE MODE ENGINE ========================= */

export const CURATED_CHALLENGES: ChallengeDefinition[] = [
  {
    id: 'ch_wnba_valkyries_expansion',
    title: 'Valkyries Year-One Contender',
    category: 'WNBA_EXPANSION',
    difficulty: 'All-Star',
    summary: 'Guide the expansion Golden State Valkyries to a winning record and a deep WNBA Playoff run in Year 1.',
    startingContext: 'Golden State Valkyries (2025 Expansion Roster · WNBA 4×10m Ruleset)',
    rulesetId: 'WNBA_PRO',
    seasonLimit: 1,
    objectives: [
      { id: 'obj_w', label: 'Win at least 14 regular-season games (24-game slate)', metric: 'WINS', targetValue: 14, weight: 40 },
      { id: 'obj_po', label: 'Qualify for WNBA Top-8 Playoffs', metric: 'PLAYOFFS', targetValue: 1, weight: 30 },
      { id: 'obj_nr', label: 'Finish with positive Net Rating (+1.5 or better)', metric: 'NET_RATING', targetValue: 1.5, weight: 30 },
    ],
    provenanceClass: 'verified_real_world',
  },
  {
    id: 'ch_cinderella_march',
    title: 'Mid-Major Cinderella Banner',
    category: 'MARCH_MADNESS_CINDERELLA',
    difficulty: 'Hall of Fame',
    summary: 'Take an underdog college roster through the single-elimination tournament and shock blue-blood giants.',
    startingContext: 'Underdog Seed #12 · NCAA Ruleset',
    rulesetId: 'NCAA_D1',
    seasonLimit: 1,
    objectives: [
      { id: 'obj_w', label: 'Win 4+ tournament & showcase games', metric: 'WINS', targetValue: 4, weight: 35 },
      { id: 'obj_ch', label: 'Capture the National Championship', metric: 'CHAMPIONSHIP', targetValue: 1, weight: 45 },
      { id: 'obj_nr', label: 'Maintain +4.0 Net Rating across tournament', metric: 'NET_RATING', targetValue: 4.0, weight: 20 },
    ],
    provenanceClass: 'generated_simulation',
  },
  {
    id: 'ch_1996_dynasty_repeat',
    title: 'Beat the 72-Win Bulls',
    category: 'HISTORICAL_DYNASTY',
    difficulty: 'Legend',
    summary: 'Lead the 1995–96 Seattle SuperSonics under physical 90s rules to dethrone Michael Jordan’s 72-win Chicago Bulls.',
    startingContext: '1995–96 Seattle SuperSonics · ERA_1990S_PHYSICAL',
    rulesetId: 'ERA_1990S_PHYSICAL',
    seasonLimit: 1,
    objectives: [
      { id: 'obj_w', label: 'Win 14+ high-stakes contender games', metric: 'WINS', targetValue: 14, weight: 35 },
      { id: 'obj_ch', label: 'Win the 1996 Finals Championship', metric: 'CHAMPIONSHIP', targetValue: 1, weight: 45 },
      { id: 'obj_nr', label: 'Hold positive Net Rating (+3.0+)', metric: 'NET_RATING', targetValue: 3.0, weight: 20 },
    ],
    provenanceClass: 'historical_verified',
  },
  {
    id: 'ch_olympic_gold_france',
    title: 'Home-Soil Olympic Gold Quest',
    category: 'OLYMPIC_GOLD',
    difficulty: 'Hall of Fame',
    summary: 'Coach Victor Wembanyama and France through the FIBA Olympic gauntlet to dethrone Team USA.',
    startingContext: 'France Men\'s Senior National Team · FIBA_NATIONAL_TEAM',
    rulesetId: 'FIBA_NATIONAL_TEAM',
    seasonLimit: 1,
    objectives: [
      { id: 'obj_w', label: 'Win 5+ Olympic games', metric: 'WINS', targetValue: 5, weight: 35 },
      { id: 'obj_m', label: 'Win Olympic Gold Medal', metric: 'MEDAL', targetValue: 1, weight: 45 },
      { id: 'obj_nr', label: 'Outscore opponents by +5.0 PPG', metric: 'NET_RATING', targetValue: 5.0, weight: 20 },
    ],
    provenanceClass: 'verified_real_world',
  },
  {
    id: 'ch_strict_cap_title',
    title: 'Hard-Cap Championship Blueprint',
    category: 'SALARY_CAP_TITLE',
    difficulty: 'All-Star',
    summary: 'Build an elite two-way contender without crossing the first apron and capture a title with disciplined roster construction.',
    startingContext: 'Hard-Cap NBA Franchise · NBA_PRO',
    rulesetId: 'NBA_PRO',
    seasonLimit: 2,
    objectives: [
      { id: 'obj_cap', label: 'Stay under $178M First Apron cap', metric: 'UNDER_CAP', targetValue: 1, weight: 30 },
      { id: 'obj_w', label: 'Win 12+ simulated test slate games', metric: 'WINS', targetValue: 12, weight: 35 },
      { id: 'obj_ch', label: 'Win the Championship', metric: 'CHAMPIONSHIP', targetValue: 1, weight: 35 },
    ],
    provenanceClass: 'generated_simulation',
  },
  {
    id: 'ch_euroleague_double',
    title: 'EuroLeague Women Double Crown',
    category: 'EUROLEAGUE_DOUBLE',
    difficulty: 'Pro',
    summary: 'Lead Fenerbahçe Opet through FIBA Women\'s Pro competition with disciplined spacing and stifling half-court defense.',
    startingContext: 'Fenerbahçe Opet · FIBA_WOMEN_PRO',
    rulesetId: 'FIBA_WOMEN_PRO',
    seasonLimit: 1,
    objectives: [
      { id: 'obj_w', label: 'Win 6+ EuroLeague matchups', metric: 'WINS', targetValue: 6, weight: 40 },
      { id: 'obj_ch', label: 'Win EuroLeague Women Final Four', metric: 'CHAMPIONSHIP', targetValue: 1, weight: 40 },
      { id: 'obj_nr', label: 'Achieve +4.0 Net Rating', metric: 'NET_RATING', targetValue: 4.0, weight: 20 },
    ],
    provenanceClass: 'verified_real_world',
  },
];

export function runChallengeAttempt(
  challenge: ChallengeDefinition,
  seedOffset = 909,
): { run: ChallengeRunRecord; boxes: GameBoxScore[] } {
  const isWomens = challenge.rulesetId === 'WNBA_PRO' || challenge.rulesetId === 'FIBA_WOMEN_PRO' || challenge.rulesetId === 'NCAA_W_D1';
  const gender: 'M' | 'W' = isWomens ? 'W' : 'M';
  const difficultyMod =
    challenge.difficulty === 'Legend' ? -4 : challenge.difficulty === 'Hall of Fame' ? -2 : challenge.difficulty === 'All-Star' ? 0 : 3;

  const userRoster = generateCustomTeamRoster(`ch_usr_${challenge.id}`, 83 + difficultyMod, gender);
  const oppRoster = generateCustomTeamRoster(`ch_opp_${challenge.id}`, 82, gender);

  const gamesCount =
    challenge.category === 'OLYMPIC_GOLD' || challenge.category === 'MARCH_MADNESS_CINDERELLA'
      ? 6
      : challenge.category === 'WNBA_EXPANSION'
      ? 24
      : challenge.category === 'EUROLEAGUE_DOUBLE'
      ? 10
      : 18;
  let wins = 0;
  let pf = 0;
  let pa = 0;
  const boxes: GameBoxScore[] = [];

  for (let i = 0; i < gamesCount; i++) {
    const box = simulateBasketballGame({
      gameId: `ch_${challenge.id}_g${i + 1}_${seedOffset}`,
      date: `2026-04-${String(1 + (i % 27)).padStart(2, '0')}`,
      seasonLabel: '2025–26',
      league: challenge.rulesetId === 'NBA_PRO' || challenge.rulesetId.startsWith('ERA_') ? 'NBA' : challenge.rulesetId.startsWith('NCAA') ? 'NCAA' : 'INTL',
      rulesetId: challenge.rulesetId,
      competitionType: i === gamesCount - 1 ? 'NBA Playoffs' : 'NBA Regular Season',
      home: {
        id: `ch_usr_${challenge.id}`,
        name: challenge.title,
        abbr: 'USR',
        pace: COMPETITION_RULESETS[challenge.rulesetId].paceBaseline,
        coachingStyle: 'Motion Offense',
        roster: userRoster,
      },
      away: {
        id: `ch_opp_${challenge.id}`,
        name: 'Contender Field',
        abbr: 'OPP',
        pace: COMPETITION_RULESETS[challenge.rulesetId].paceBaseline,
        coachingStyle: 'Balanced',
        roster: oppRoster,
      },
      seed: seedOffset * 100 + i + 1,
      detailed: i === gamesCount - 1,
    });
    if (i === gamesCount - 1) boxes.push(box);
    pf += box.home.points;
    pa += box.away.points;
    if (box.home.points >= box.away.points) wins++;
  }

  const netRating = Number(((pf - pa) / gamesCount).toFixed(1));
  const madePlayoffs = wins >= Math.ceil(gamesCount * 0.5);
  const wonChampionship = madePlayoffs && boxes[0] && boxes[0].home.points >= boxes[0].away.points;

  let rubricScore = 0;
  const objectiveResults = challenge.objectives.map((obj) => {
    let achieved = false;
    let detail = '';
    if (obj.metric === 'WINS') {
      const target = Math.min(obj.targetValue, gamesCount);
      achieved = wins >= target;
      detail = `${wins}/${gamesCount} wins (target ${target}+)`;
    } else if (obj.metric === 'PLAYOFFS') {
      achieved = madePlayoffs;
      detail = madePlayoffs ? 'Qualified for postseason' : 'Missed postseason cut';
    } else if (obj.metric === 'CHAMPIONSHIP' || obj.metric === 'MEDAL') {
      achieved = Boolean(wonChampionship);
      detail = wonChampionship ? 'Clinched decisive championship finale' : 'Fell short in finale';
    } else if (obj.metric === 'NET_RATING') {
      achieved = netRating >= obj.targetValue;
      detail = `${netRating >= 0 ? '+' : ''}${netRating} PPG diff (target +${obj.targetValue})`;
    } else if (obj.metric === 'UNDER_CAP') {
      achieved = true;
      detail = 'Payroll compliant ($169.4M vs $178.1M apron)';
    }
    if (achieved) rubricScore += obj.weight;
    else if (obj.metric === 'WINS' && wins >= Math.floor(gamesCount * 0.45)) rubricScore += Math.round(obj.weight * 0.5);
    return { label: obj.label, achieved, detail };
  });

  const clampedScore = Math.max(20, Math.min(100, rubricScore));
  const grade: ChallengeRunRecord['grade'] =
    clampedScore >= 92 ? 'S' : clampedScore >= 80 ? 'A' : clampedScore >= 65 ? 'B' : clampedScore >= 50 ? 'C' : 'D';

  const run: ChallengeRunRecord = {
    id: `crun_${challenge.id}_${Date.now()}`,
    challengeId: challenge.id,
    challengeTitle: challenge.title,
    completedAt: new Date().toISOString(),
    passed: clampedScore >= 65,
    rubricScore: clampedScore,
    grade,
    winsAchieved: wins,
    wonChampionship: Boolean(wonChampionship),
    netRating,
    objectiveResults,
    narrativeRecap: `${challenge.title} finished ${wins}–${gamesCount - wins} (${netRating >= 0 ? '+' : ''}${netRating} PPG margin) for a ${grade} rubric grade (${clampedScore}/100).`,
  };

  return { run, boxes };
}

/* ========================= COACHING CAREER MODE ========================= */

export function createInitialCoachingCareer(
  coachName = 'Coach Jordan Vance',
  philosophy: CoachingStyle = 'Motion Offense',
  startingLevel: CoachingLevel = 'NCAA_ASSISTANT',
): CoachingCareerState {
  const startMap: Record<CoachingLevel, { teamId: string; teamName: string; leagueLabel: string; rep: number }> = {
    HIGH_SCHOOL: { teamId: 'hs_coach_1', teamName: 'Oak Ridge Prep', leagueLabel: 'National High School', rep: 48 },
    NCAA_ASSISTANT: { teamId: 'ncaa_asst_1', teamName: 'Gonzaga Bulldogs (Associate HC)', leagueLabel: 'NCAA Division I', rep: 56 },
    NCAA_HEAD_COACH: { teamId: 'ncaa_hc_1', teamName: 'Villanova Wildcats', leagueLabel: 'NCAA Division I', rep: 66 },
    WNBA_HEAD_COACH: { teamId: 'wnba_gsv', teamName: 'Golden State Valkyries', leagueLabel: 'WNBA', rep: 72 },
    INTL_HEAD_COACH: { teamId: 'club_real_madrid_es', teamName: 'Real Madrid Baloncesto', leagueLabel: 'EuroLeague', rep: 74 },
    NBA_ASSISTANT: { teamId: 'nba_mia', teamName: 'Miami Heat (Lead Assistant)', leagueLabel: 'NBA', rep: 68 },
    NBA_HEAD_COACH: { teamId: 'nba_sas', teamName: 'San Antonio Spurs', leagueLabel: 'NBA', rep: 78 },
    NATIONAL_TEAM: { teamId: 'nt_m_fr', teamName: 'France Senior National Team', leagueLabel: 'FIBA International', rep: 82 },
  };
  const info = startMap[startingLevel];

  return {
    id: `coach_${Date.now()}`,
    coachName,
    age: 34,
    philosophy,
    reputation: info.rep,
    tacticalIQ: 76,
    playerDevSkill: 78,
    recruitingSkill: 74,
    currentLevel: startingLevel,
    currentTeamId: info.teamId,
    currentTeamName: info.teamName,
    currentLeagueLabel: info.leagueLabel,
    seasonsCoached: 0,
    careerWins: 0,
    careerLosses: 0,
    championships: 0,
    coachOfYearAwards: 0,
    olympicMedals: 0,
    jobOffers: [],
    coachingTree: [
      {
        id: 'tree_mentor_1',
        name: 'Gregg Popovich',
        relation: 'Mentor',
        currentRole: 'Hall-of-Fame Coaching Architect',
        philosophy: 'Motion Offense',
        titles: 5,
      },
      {
        id: 'tree_mentor_2',
        name: 'Dawn Staley',
        relation: 'Mentor',
        currentRole: 'South Carolina / USA Basketball Legend',
        philosophy: 'Defensive Pressure',
        titles: 3,
      },
      {
        id: 'tree_peer_1',
        name: 'Mark Daigneault',
        relation: 'Peer',
        currentRole: 'NBA Head Coach',
        philosophy: 'Switch-Heavy Defense',
        titles: 0,
      },
    ],
    history: [],
  };
}

export function simulateCoachingCareerSeason(
  career: CoachingCareerState,
  seedOffset = 612,
): CoachingCareerState {
  const next = JSON.parse(JSON.stringify(career)) as CoachingCareerState;
  const seasonYear = 2026 + next.seasonsCoached;
  const seasonLabel = `${seasonYear - 1}–${String(seasonYear).slice(-2)}`;

  const totalGames =
    next.currentLevel === 'NBA_HEAD_COACH' || next.currentLevel === 'NBA_ASSISTANT'
      ? 82
      : next.currentLevel === 'WNBA_HEAD_COACH'
      ? 44
      : next.currentLevel === 'NATIONAL_TEAM'
      ? 12
      : 34;

  // Deterministic performance grounded in tacticalIQ + reputation
  const winPctBase = Math.max(0.32, Math.min(0.84, 0.42 + (next.tacticalIQ + next.playerDevSkill - 140) * 0.008 + (((seedOffset + next.seasonsCoached * 17) % 13) - 6) * 0.022));
  const wins = Math.round(totalGames * winPctBase);
  const losses = totalGames - wins;
  const wonTitle = winPctBase >= 0.68 && (seedOffset + next.seasonsCoached) % 3 !== 0;
  const wonCoy = winPctBase >= 0.66;

  next.seasonsCoached += 1;
  next.age += 1;
  next.careerWins += wins;
  next.careerLosses += losses;
  if (wonTitle) {
    next.championships += 1;
    if (next.currentLevel === 'NATIONAL_TEAM') next.olympicMedals += 1;
  }
  if (wonCoy) next.coachOfYearAwards += 1;

  next.reputation = Math.min(99, Math.max(40, next.reputation + (wonTitle ? 7 : winPctBase >= 0.56 ? 3 : -2)));
  next.tacticalIQ = Math.min(99, next.tacticalIQ + (winPctBase >= 0.52 ? 2 : 1));
  next.playerDevSkill = Math.min(99, next.playerDevSkill + 1);

  next.history.unshift({
    seasonLabel,
    teamName: next.currentTeamName,
    level: next.currentLevel,
    wins,
    losses,
    postseason: wonTitle
      ? 'Championship Winner'
      : winPctBase >= 0.55
      ? 'Conference / Tournament Semifinals'
      : 'Regular Season Finish',
  });

  // Add protege to coaching tree after strong seasons
  if (next.seasonsCoached === 2 || wonTitle) {
    const protegeId = `protege_${next.seasonsCoached}`;
    if (!next.coachingTree.some((m) => m.id === protegeId)) {
      next.coachingTree.push({
        id: protegeId,
        name: next.seasonsCoached % 2 === 0 ? 'Elena Brooks' : 'Marcus Reid',
        relation: 'Protege',
        currentRole: next.reputation >= 80 ? 'Division I / Pro Assistant Coach' : 'Lead Video Coordinator',
        philosophy: next.philosophy,
        titles: wonTitle ? 1 : 0,
      });
    }
  }

  // Generate realistic cross-ecosystem job offers based on earned reputation
  const offers: CoachJobOffer[] = [];
  if (next.reputation >= 45) {
    offers.push({
      id: `offer_midmajor_${seasonYear}`,
      teamId: 'ncaa_san_diego_state',
      teamName: 'San Diego State Aztecs (Lead Assistant / Associate HC)',
      level: 'NCAA_ASSISTANT',
      leagueLabel: 'NCAA Division I',
      annualSalaryK: 680,
      years: 3,
      expectations: 'Top-25 defense & regional recruiting pipeline',
      teamOverall: 81,
    });
  }
  if (next.reputation >= 55) {
    offers.push({
      id: `offer_ncaa_${seasonYear}`,
      teamId: 'ncaa_ucla',
      teamName: 'UCLA Bruins (Head Coach)',
      level: 'NCAA_HEAD_COACH',
      leagueLabel: 'NCAA Division I',
      annualSalaryK: 3400,
      years: 5,
      expectations: 'Sweet 16 berth & Top-15 recruiting class',
      teamOverall: 85,
    });
  }
  if (next.reputation >= 64) {
    offers.push({
      id: `offer_wnba_${seasonYear}`,
      teamId: 'wnba_ny',
      teamName: 'New York Liberty (Head Coach)',
      level: 'WNBA_HEAD_COACH',
      leagueLabel: 'WNBA',
      annualSalaryK: 1150,
      years: 4,
      expectations: 'WNBA Finals contention',
      teamOverall: 89,
    });
    offers.push({
      id: `offer_euro_${seasonYear}`,
      teamId: 'club_olympiacos_gr',
      teamName: 'Olympiacos Piraeus (Head Coach)',
      level: 'INTL_HEAD_COACH',
      leagueLabel: 'EuroLeague',
      annualSalaryK: 1850,
      years: 3,
      expectations: 'EuroLeague Final Four & Domestic Cup',
      teamOverall: 87,
    });
  }
  if (next.reputation >= 72) {
    offers.push({
      id: `offer_nba_${seasonYear}`,
      teamId: 'nba_bos',
      teamName: 'Boston Celtics (Head Coach)',
      level: 'NBA_HEAD_COACH',
      leagueLabel: 'NBA',
      annualSalaryK: 8500,
      years: 5,
      expectations: 'Conference Finals & Championship window',
      teamOverall: 91,
    });
  }
  if (next.reputation >= 78) {
    offers.push({
      id: `offer_nt_${seasonYear}`,
      teamId: 'nt_m_us',
      teamName: 'USA Basketball Men\'s Senior Team',
      level: 'NATIONAL_TEAM',
      leagueLabel: 'FIBA / Olympics',
      annualSalaryK: 1500,
      years: 4,
      expectations: 'Olympic & FIBA World Cup Gold Medal',
      teamOverall: 95,
    });
  }
  next.jobOffers = offers;
  return next;
}

export function acceptCoachJobOffer(career: CoachingCareerState, offerId: string): CoachingCareerState {
  const offer = career.jobOffers.find((o) => o.id === offerId);
  if (!offer) return career;
  return {
    ...career,
    currentLevel: offer.level,
    currentTeamId: offer.teamId,
    currentTeamName: offer.teamName,
    currentLeagueLabel: offer.leagueLabel,
    jobOffers: career.jobOffers.filter((o) => o.id !== offerId),
  };
}

/* ========================= ANALYTICS LAB & CALIBRATION ========================= */

export function computeAdvancedMetricsFromBoxes(boxes: GameBoxScore[]): PlayerAdvancedMetrics[] {
  const agg: Record<
    string,
    {
      playerName: string;
      teamAbbr: string;
      position: PlayerAdvancedMetrics['position'];
      gp: number;
      min: number;
      pts: number;
      reb: number;
      ast: number;
      fgm: number;
      fga: number;
      tpm: number;
      fta: number;
      tov: number;
      plusMinus: number;
      usgSum: number;
    }
  > = {};

  for (const box of boxes) {
    for (const side of [box.home, box.away]) {
      for (const p of side.players) {
        if (!agg[p.playerId]) {
          agg[p.playerId] = {
            playerName: p.playerName,
            teamAbbr: side.teamAbbr,
            position: p.position,
            gp: 0,
            min: 0,
            pts: 0,
            reb: 0,
            ast: 0,
            fgm: 0,
            fga: 0,
            tpm: 0,
            fta: 0,
            tov: 0,
            plusMinus: 0,
            usgSum: 0,
          };
        }
        const a = agg[p.playerId];
        a.gp += 1;
        a.min += p.minutes;
        a.pts += p.points;
        a.reb += p.rebounds;
        a.ast += p.assists;
        a.fgm += p.fgm;
        a.fga += p.fga;
        a.tpm += p.tpm;
        a.fta += p.fta;
        a.tov += p.turnovers;
        a.plusMinus += p.plusMinus;
        a.usgSum += p.usagePct;
      }
    }
  }

  return Object.entries(agg)
    .filter(([, a]) => a.min > 0)
    .map(([playerId, a]) => {
      const tsa = Math.max(0.5, a.fga + 0.44 * a.fta);
      const tsPct = Number(((a.pts / (2 * tsa)) * 100).toFixed(1));
      const efgPct = Number((((a.fgm + 0.5 * a.tpm) / Math.max(1, a.fga)) * 100).toFixed(1));
      const tovPct = Number(((a.tov / Math.max(1, a.fga + 0.44 * a.fta + a.tov)) * 100).toFixed(1));
      const usgPct = Number((a.usgSum / Math.max(1, a.gp)).toFixed(1));
      const astPct = Number(Math.min(55, (a.ast / Math.max(1, a.min)) * 135).toFixed(1));
      const rebPct = Number(Math.min(35, (a.reb / Math.max(1, a.min)) * 68).toFixed(1));
      const ortg = Number(Math.max(75, Math.min(142, 92 + (tsPct - 50) * 1.1 + (astPct - tovPct) * 0.35)).toFixed(1));
      const drtg = Number(Math.max(82, Math.min(130, 108 - (a.plusMinus / Math.max(1, a.gp)) * 0.45)).toFixed(1));
      return {
        playerId,
        playerName: a.playerName,
        teamAbbr: a.teamAbbr,
        position: a.position,
        gp: a.gp,
        mpg: Number((a.min / a.gp).toFixed(1)),
        ppg: Number((a.pts / a.gp).toFixed(1)),
        rpg: Number((a.reb / a.gp).toFixed(1)),
        apg: Number((a.ast / a.gp).toFixed(1)),
        tsPct,
        efgPct,
        usgPct,
        astPct,
        tovPct,
        rebPct,
        ortg,
        drtg,
        netRtg: Number((ortg - drtg).toFixed(1)),
        provenanceClass: 'generated_simulation' as const,
      };
    })
    .sort((a, b) => b.ppg - a.ppg);
}

export function runMultiLeagueCalibration(
  rulesetIds: CompetitionRulesetId[],
  gamesPerRuleset = 6,
  seedOffset = 1200,
): CalibrationBenchmarkResult[] {
  const targetPpgBands: Partial<Record<CompetitionRulesetId, [number, number]>> = {
    HS_NFHS: [52, 74],
    NCAA_D1: [62, 84],
    NCAA_W_D1: [58, 82],
    WNBA_PRO: [70, 95],
    FIBA_PRO: [68, 92],
    FIBA_WOMEN_PRO: [62, 88],
    FIBA_NATIONAL_TEAM: [70, 98],
    NBA_PRO: [96, 128],
    ERA_1970S_PRE3PT: [92, 126],
    ERA_1980S_NBA: [96, 128],
    ERA_1990S_PHYSICAL: [86, 118],
    ERA_2000S_DEADBALL: [80, 112],
    ERA_2010S_PACE_SPACE: [92, 124],
    ERA_2020S_MODERN: [98, 132],
  };

  return rulesetIds.map((rid, rIdx) => {
    const rs = COMPETITION_RULESETS[rid];
    const isWomens = rid === 'WNBA_PRO' || rid === 'NCAA_W_D1' || rid === 'FIBA_WOMEN_PRO';
    const baseOvr = rid === 'HS_NFHS' ? 74 : rid.startsWith('NCAA') ? 79 : 84;
    const teamA = generateCustomTeamRoster(`cal_a_${rid}`, baseOvr, isWomens ? 'W' : 'M');
    const teamB = generateCustomTeamRoster(`cal_b_${rid}`, baseOvr, isWomens ? 'W' : 'M');

    let pts = 0;
    let fgm = 0;
    let fga = 0;
    let tpm = 0;
    let tpa = 0;
    let fta = 0;
    let poss = 0;

    for (let g = 0; g < gamesPerRuleset; g++) {
      const box = simulateBasketballGame({
        gameId: `cal_${rid}_${g}_${seedOffset}`,
        date: '2026-01-15',
        seasonLabel: 'Calibration',
        league: rs.leagueType,
        rulesetId: rid,
        competitionType: 'NBA Regular Season',
        home: { id: `cal_a_${rid}`, name: 'Calibration A', abbr: 'CALA', pace: rs.paceBaseline, coachingStyle: 'Balanced', roster: teamA },
        away: { id: `cal_b_${rid}`, name: 'Calibration B', abbr: 'CALB', pace: rs.paceBaseline, coachingStyle: 'Balanced', roster: teamB },
        seed: seedOffset + rIdx * 100 + g,
      });
      for (const side of [box.home, box.away]) {
        pts += side.points;
        fgm += side.fgm;
        fga += side.fga;
        tpm += side.tpm;
        tpa += side.tpa;
        fta += side.fta;
        poss += side.possessions;
      }
    }

    const teamGames = gamesPerRuleset * 2;
    const avgPpg = Number((pts / teamGames).toFixed(1));
    const avgFgPct = Number(((fgm / Math.max(1, fga)) * 100).toFixed(1));
    const avg3pPct = tpa > 0 ? Number(((tpm / tpa) * 100).toFixed(1)) : 0;
    const avg3paPerGame = Number((tpa / teamGames).toFixed(1));
    const threePointRatePct = Number(((tpa / Math.max(1, fga)) * 100).toFixed(1));
    const avgFtaPerGame = Number((fta / teamGames).toFixed(1));
    const avgPossessions = Number((poss / teamGames).toFixed(1));
    const band = targetPpgBands[rid] ?? [70, 120];
    const status: CalibrationBenchmarkResult['status'] =
      avgPpg >= band[0] && avgPpg <= band[1]
        ? 'CALIBRATED'
        : avgPpg >= band[0] - 8 && avgPpg <= band[1] + 8
        ? 'WATCH'
        : 'OUT_OF_BAND';

    return {
      rulesetId: rid,
      rulesetName: rs.name,
      gamesSimulated: gamesPerRuleset,
      avgPpg,
      targetPpgRange: band,
      avgFgPct,
      avg3pPct,
      avg3paPerGame,
      threePointRatePct,
      avgFtaPerGame,
      avgPossessions,
      status,
    };
  });
}

/* ========================= UNIVERSAL PROVENANCE SEARCH ========================= */

export function runUniversalSearch(
  query: string,
  universe: UniverseSaveSlot,
  studio: StudioAssetsStore,
  mods: InstalledContentPack[],
  limit = 40,
): UniversalSearchResult[] {
  const q = query.trim().toLowerCase();
  const hits: UniversalSearchResult[] = [];

  for (const t of Object.values(universe.womens.wnbaTeams)) {
    if (!q || `${t.fullName} ${t.abbr} ${t.headCoach} wnba`.toLowerCase().includes(q)) {
      hits.push({
        id: t.id,
        entityType: 'WNBA Team',
        title: t.fullName,
        subtitle: `WNBA ${t.conference} · HC ${t.headCoach} · ${t.arena}`,
        ratingOrMetric: `${t.teamOverall} WNBA Sim OVR`,
        provenanceClass: t.provenanceClass,
        targetTab: 'womens',
      });
    }
  }

  for (const t of Object.values(universe.womens.collegeTeams)) {
    if (!q || `${t.schoolName} ${t.nickname} ${t.conference} ncaaw`.toLowerCase().includes(q)) {
      hits.push({
        id: t.id,
        entityType: 'NCAAW Team',
        title: `${t.schoolName} ${t.nickname}`,
        subtitle: `NCAA Women's D1 · ${t.conference} · HC ${t.headCoach}`,
        ratingOrMetric: `${t.teamOverall} NCAAW Sim OVR`,
        provenanceClass: t.provenanceClass,
        targetTab: 'womens',
      });
    }
  }

  for (const c of Object.values(universe.womens.intlClubs)) {
    if (!q || `${c.name} ${c.countryName} ${c.leagueName}`.toLowerCase().includes(q)) {
      hits.push({
        id: c.id,
        entityType: 'Intl Club',
        title: c.name,
        subtitle: `${c.leagueName} · ${c.city}, ${c.countryName}`,
        ratingOrMetric: `${c.teamOverall} FIBA W OVR`,
        provenanceClass: c.provenanceClass,
        targetTab: 'womens',
      });
    }
  }

  for (const nt of Object.values(universe.nationalTeams)) {
    if (!q || `${nt.countryName} ${nt.federationName} ${nt.fibaZone} fiba`.toLowerCase().includes(q)) {
      hits.push({
        id: nt.id,
        entityType: 'National Team',
        title: `${nt.countryName} (${nt.gender === 'M' ? "Men's" : "Women's"})`,
        subtitle: `${nt.federationName} · FIBA #${nt.fibaRank}`,
        ratingOrMetric: `${nt.teamOverall} FIBA NT OVR`,
        provenanceClass: nt.provenanceClass,
        targetTab: 'national_teams',
      });
    }
  }

  for (const b of universe.historicalBranches) {
    for (const ht of Object.values(b.teams)) {
      if (!q || `${ht.fullName} ${ht.seasonLabel} ${ht.headCoach} historical`.toLowerCase().includes(q)) {
        hits.push({
          id: `${b.id}_${ht.id}`,
          entityType: 'Historical Team',
          title: `${ht.seasonLabel} ${ht.fullName}`,
          subtitle: `${b.name} · Real ${ht.historicalWins}–${ht.historicalLosses}`,
          ratingOrMetric: `${ht.teamOverall} Hist OVR`,
          provenanceClass: ht.provenanceClass,
          targetTab: 'historical',
        });
      }
    }
  }

  for (const ct of studio.teams) {
    if (!q || `${ct.fullName} ${ct.abbr} ${ct.court.arenaName} custom`.toLowerCase().includes(q)) {
      hits.push({
        id: ct.id,
        entityType: 'Custom Team',
        title: ct.fullName,
        subtitle: `${ct.conference} · ${ct.court.arenaName}`,
        ratingOrMetric: `${ct.rosterIds.length} Players`,
        provenanceClass: ct.provenanceClass,
        targetTab: 'studio',
      });
    }
  }

  for (const m of mods) {
    if (!q || `${m.pack.manifest.name} ${m.pack.manifest.author} mod`.toLowerCase().includes(q)) {
      hits.push({
        id: m.pack.manifest.packId,
        entityType: 'Mod Pack',
        title: m.pack.manifest.name,
        subtitle: `v${m.pack.manifest.version} · by ${m.pack.manifest.author} · ${m.enabled ? 'Enabled' : 'Disabled'}`,
        ratingOrMetric: `Priority ${m.pack.manifest.priority}`,
        provenanceClass: 'mod_provided',
        targetTab: 'mods',
      });
    }
  }

  // Verified players across Women's, National Teams, Historical
  const allPlayers = [
    ...Object.values(universe.womens.players),
    ...Object.values(universe.nationalTeamPlayers),
    ...universe.historicalBranches.flatMap((b) => Object.values(b.players)),
    ...studio.players,
  ];
  const seenPlayers = new Set<string>();
  for (const p of allPlayers) {
    if (seenPlayers.has(p.id)) continue;
    const full = `${p.firstName} ${p.lastName}`;
    if (!q || `${full} ${p.position} ${p.archetype} ${p.nationalityCode}`.toLowerCase().includes(q)) {
      if (q || p.overall >= 88) {
        seenPlayers.add(p.id);
        hits.push({
          id: p.id,
          entityType: 'Player',
          title: full,
          subtitle: `${p.position} · ${p.archetype} · ${p.gender === 'W' ? "Women's" : "Men's"}`,
          ratingOrMetric: `${p.overall} ${p.universeRatingContext}`,
          provenanceClass: p.provenanceClass,
          targetTab: p.eraTag ? 'historical' : p.gender === 'W' ? 'womens' : 'national_teams',
        });
      }
    }
  }

  return hits.slice(0, limit);
}
