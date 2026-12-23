import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInitialNBATeams } from '../../src/data/nba/teams';
import { buildInitialNBAPlayers, createEmptyStats } from '../../src/data/nba/rosters';
import { buildInitialCollegeTeams } from '../../src/data/college/schools';
import { buildInitialCollegePlayers } from '../../src/data/college/rosters';
import { buildInitialHighSchoolTeams } from '../../src/data/highSchool/schools';
import { buildInitialHighSchoolPlayers } from '../../src/data/highSchool/rosters';
import { buildInitialInternationalClubs } from '../../src/data/international/clubs';
import { buildInitialInternationalPlayers } from '../../src/data/international/rosters';
import { simulateBasketballGame } from '../../src/engine/simulation/matchEngine';
import {
  CALIBRATED_SIM_CONFIG_V2,
  LEGACY_SIM_CONFIG_V1,
  LEGACY_SIM_ENGINE_VERSION,
  SIM_ENGINE_VERSION,
} from '../../src/engine/simulation/simConfig';
import {
  runSimLabBenchmark,
  runSimLabComparison,
} from '../../src/engine/simulation/simLabEngine';
import {
  applyBoxScoreToPlayer,
  computeAdvancedAnalytics,
  resetPlayerSeasonTracking,
} from '../../src/engine/statistics/statsEngine';
import { createDemoAutostartCareer } from '../../src/engine/season-management/careerManager';
import { migrateCareerState } from '../../src/services/saves/saveManager';
import { migrateFranchiseState } from '../../src/services/saves/franchiseSaveManager';
import { createFranchiseSave } from '../../src/engine/franchise/franchiseInitializer';
import { CompetitionRulesetId, PlayerBoxScore } from '../../src/types/basketball';

// Run the full deterministic 82-game NBA season benchmark once and share across realism assertions
const fullNbaV2 = runSimLabBenchmark('1_NBA_SEASON', CALIBRATED_SIM_CONFIG_V2, 202601);

function findStar(lastName: string) {
  const lower = lastName.toLowerCase();
  return fullNbaV2.starDiagnostics.find((s) =>
    s.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(lower),
  );
}

test('v2.0 NBA Full 82-Game Season: Rebounding realism & no 18+ RPG inflation', () => {
  assert.equal(fullNbaV2.gamesSimulated, 1230);
  assert.equal(fullNbaV2.gpIntegrity.playersOver82, 0);
  assert.ok(fullNbaV2.gpIntegrity.maxPlayerGp <= 82);

  // Team player RPG in realistic 41.0 - 47.5 range + dead-ball rebounds tracked
  assert.ok(
    fullNbaV2.teamAverages.rpg >= 41.0 && fullNbaV2.teamAverages.rpg <= 47.5,
    `Team RPG ${fullNbaV2.teamAverages.rpg} out of realistic NBA range`,
  );
  assert.ok(
    fullNbaV2.teamAverages.teamDeadBallReb >= 2.0,
    `Expected dead-ball team rebounds >= 2.0, got ${fullNbaV2.teamAverages.teamDeadBallReb}`,
  );

  // Top rebounder realistic (10.0 - 15.5 RPG, never 17-19 RPG)
  const topReb = fullNbaV2.leaderboards.rpg[0];
  assert.ok(topReb, 'Expected rebounding leader');
  assert.ok(
    topReb.rpg >= 10.0 && topReb.rpg <= 15.5,
    `Top rebounder ${topReb.name} had ${topReb.rpg} RPG (expected 10.0–15.5)`,
  );

  // Stretch bigs and forwards no longer hyper-inflated
  const turner = findStar('Turner');
  const markkanen = findStar('Markkanen');
  const wemby = findStar('Wembanyama');
  assert.ok(turner && turner.rpg <= 9.0, `Myles Turner RPG ${turner?.rpg} too high`);
  assert.ok(markkanen && markkanen.rpg <= 9.5, `Markkanen RPG ${markkanen?.rpg} too high`);
  assert.ok(wemby && wemby.rpg >= 9.0 && wemby.rpg <= 14.5, `Wemby RPG ${wemby?.rpg} out of range`);

  // Guard rebounding is realistic (>= 3.0 RPG)
  const pgAvg = fullNbaV2.positionalAverages.find((p) => p.position === 'PG');
  const sgAvg = fullNbaV2.positionalAverages.find((p) => p.position === 'SG');
  assert.ok(pgAvg && pgAvg.rpg >= 3.0, `PG average RPG ${pgAvg?.rpg} too depressed`);
  assert.ok(sgAvg && sgAvg.rpg >= 3.0, `SG average RPG ${sgAvg?.rpg} too depressed`);
});

test('v2.0 NBA Full 82-Game Season: Scoring, usage & perimeter efficiency realism', () => {
  // Team scoring and league shooting splits
  assert.ok(
    fullNbaV2.teamAverages.ppg >= 108.0 && fullNbaV2.teamAverages.ppg <= 120.0,
    `Team PPG ${fullNbaV2.teamAverages.ppg} out of range`,
  );
  assert.ok(
    fullNbaV2.teamAverages.fgPct >= 44.5 && fullNbaV2.teamAverages.fgPct <= 49.0,
    `League FG% ${fullNbaV2.teamAverages.fgPct} out of range`,
  );
  assert.ok(
    fullNbaV2.teamAverages.tpPct >= 34.0 && fullNbaV2.teamAverages.tpPct <= 38.5,
    `League 3P% ${fullNbaV2.teamAverages.tpPct} out of range`,
  );
  assert.ok(
    fullNbaV2.teamAverages.tsPct >= 55.5 && fullNbaV2.teamAverages.tsPct <= 60.5,
    `League TS% ${fullNbaV2.teamAverages.tsPct} out of range`,
  );

  // Elite scoring leader & star guard/wing presence
  const topScorer = fullNbaV2.leaderboards.ppg[0];
  assert.ok(
    topScorer && topScorer.ppg >= 28.0 && topScorer.ppg <= 38.0,
    `Top scorer ${topScorer?.name} PPG ${topScorer?.ppg} out of range`,
  );

  for (const starLast of ['Gilgeous-Alexander', 'Doncic', 'Curry', 'Edwards', 'Tatum', 'Booker', 'Mitchell', 'Durant', 'Jokic']) {
    const s = findStar(starLast);
    assert.ok(s && s.ppg >= 23.0, `Expected ${starLast} to score >= 23 PPG, got ${s?.ppg}`);
  }

  // Perimeter stars no longer hit broken 55%+ FG / 68-71% TS
  const tatum = findStar('Tatum');
  const edwards = findStar('Edwards');
  const booker = findStar('Booker');
  assert.ok(tatum && tatum.fgPct < 53.0 && tatum.tsPct < 65.0, `Tatum efficiency inflated: ${tatum?.fgPct}% FG / ${tatum?.tsPct}% TS`);
  assert.ok(edwards && edwards.fgPct < 53.0 && edwards.tsPct < 65.0, `Edwards efficiency inflated: ${edwards?.fgPct}% FG / ${edwards?.tsPct}% TS`);
  assert.ok(booker && booker.tsPct < 65.0, `Booker TS% inflated: ${booker?.tsPct}%`);
});

test('v2.0 NBA Full 82-Game Season: Playmaking, assists & Playmaking Center realism', () => {
  assert.ok(
    fullNbaV2.teamAverages.apg >= 23.5 && fullNbaV2.teamAverages.apg <= 29.5,
    `Team APG ${fullNbaV2.teamAverages.apg} out of range`,
  );

  const topAst = fullNbaV2.leaderboards.apg[0];
  assert.ok(
    topAst && topAst.apg >= 8.5 && topAst.apg <= 13.5,
    `Assist leader ${topAst?.name} APG ${topAst?.apg} out of range`,
  );

  const jokic = findStar('Jokic');
  const sengun = findStar('Sengun');
  const mitchell = findStar('Mitchell');
  const booker = findStar('Booker');

  assert.ok(jokic && jokic.apg >= 7.5, `Jokic APG ${jokic?.apg} too low for Playmaking Center`);
  assert.ok(sengun && sengun.apg >= 4.5, `Sengun APG ${sengun?.apg} too low for Playmaking Center`);
  assert.ok(mitchell && mitchell.apg >= 4.5, `Mitchell APG ${mitchell?.apg} too low`);
  assert.ok(booker && booker.apg >= 4.5, `Booker APG ${booker?.apg} too low`);
});

test('v2.0 NBA Full 82-Game Season: Steal positionality & box-score event reconciliation', () => {
  // Guards/wings out-steal centers; centers do NOT dominate steals leaderboard
  const pgAvg = fullNbaV2.positionalAverages.find((p) => p.position === 'PG');
  const sgAvg = fullNbaV2.positionalAverages.find((p) => p.position === 'SG');
  const cAvg = fullNbaV2.positionalAverages.find((p) => p.position === 'C');
  assert.ok(pgAvg && cAvg && pgAvg.spg > cAvg.spg, `Expected PG SPG (${pgAvg?.spg}) > C SPG (${cAvg?.spg})`);
  assert.ok(sgAvg && cAvg && sgAvg.spg > cAvg.spg, `Expected SG SPG (${sgAvg?.spg}) > C SPG (${cAvg?.spg})`);

  const topStl = fullNbaV2.leaderboards.spg[0];
  assert.ok(topStl && topStl.position !== 'C', `Steals leader should not be a Center, got ${topStl?.name} (${topStl?.position})`);

  const jokic = findStar('Jokic');
  const sengun = findStar('Sengun');
  assert.ok(jokic && jokic.spg <= 1.6, `Jokic SPG ${jokic?.spg} inflated`);
  assert.ok(sengun && sengun.spg <= 1.6, `Sengun SPG ${sengun?.spg} inflated`);

  // Single-game exact reconciliation check across 10 games
  const nbaTeams = buildInitialNBATeams();
  const nbaPlayers = buildInitialNBAPlayers();
  const teams = Object.values(nbaTeams);
  const byTeam: Record<string, typeof nbaPlayers[string][]> = {};
  for (const p of Object.values(nbaPlayers)) {
    if (!byTeam[p.teamId]) byTeam[p.teamId] = [];
    byTeam[p.teamId].push(p);
  }

  for (let i = 0; i < 10; i++) {
    const h = teams[i * 2];
    const a = teams[i * 2 + 1];
    const box = simulateBasketballGame({
      gameId: `reconcile_${i}`,
      date: '2026-01-10',
      seasonLabel: '2025-26',
      league: 'NBA',
      competitionType: 'NBA Regular Season',
      rulesetId: 'NBA_PRO',
      home: { id: h.id, name: h.fullName, abbr: h.abbr, pace: h.pace, coachingStyle: h.coachingStyle, roster: byTeam[h.id] },
      away: { id: a.id, name: a.fullName, abbr: a.abbr, pace: a.pace, coachingStyle: a.coachingStyle, roster: byTeam[a.id] },
      seed: 9001 + i * 37,
    });

    // Steals <= opponent turnovers
    assert.ok(box.home.steals <= box.away.turnovers, 'Home steals exceeded away turnovers');
    assert.ok(box.away.steals <= box.home.turnovers, 'Away steals exceeded home turnovers');

    for (const side of [box.home, box.away]) {
      let sumPotAst = 0;
      for (const pl of side.players) {
        assert.equal(pl.offensiveRebounds + pl.defensiveRebounds, pl.rebounds, 'OREB + DREB !== REB');
        assert.ok(pl.tpa <= pl.fga && pl.tpm <= pl.tpa && pl.fgm <= pl.fga && pl.ftm <= pl.fta);
        const stealTypes = (pl.onBallSteals ?? 0) + (pl.passingLaneSteals ?? 0) + (pl.looseBallSteals ?? 0);
        assert.equal(stealTypes, pl.steals, 'Steal subtype sum mismatch');
        const tovTypes =
          (pl.badPassTurnovers ?? 0) +
          (pl.lostBallTurnovers ?? 0) +
          (pl.offensiveFoulTurnovers ?? 0) +
          (pl.violationTurnovers ?? 0);
        assert.equal(tovTypes, pl.turnovers, 'Turnover subtype sum mismatch');
        sumPotAst += pl.potentialAssists ?? 0;

        if (pl.shotBreakdown) {
          const sb = pl.shotBreakdown;
          const spatialZones = [
            sb.restrictedArea,
            sb.otherPaint,
            sb.shortMid,
            sb.longMid,
            sb.cornerThree,
            sb.aboveBreakThree,
          ];
          const zFga = spatialZones.reduce((s, z) => s + z.fga, 0);
          const zFgm = spatialZones.reduce((s, z) => s + z.fgm, 0);
          assert.equal(zFga, pl.fga, 'shotBreakdown spatial FGA mismatch');
          assert.equal(zFgm, pl.fgm, 'shotBreakdown spatial FGM mismatch');
        }
      }
      assert.ok(sumPotAst >= side.assists, 'Potential assists should be >= actual assists');
    }
  }
});

test('Zero-denominator safety on computeAdvancedAnalytics', () => {
  const emptyAdv = computeAdvancedAnalytics(createEmptyStats());
  for (const [key, val] of Object.entries(emptyAdv)) {
    assert.ok(Number.isFinite(val), `Expected finite number for ${key}, got ${val}`);
  }
});

test('82-GP NBA ceiling, competition separation, All-Star exclusion, dedupe & midseason trade splits', () => {
  const nbaPlayers = buildInitialNBAPlayers();
  const samplePlayer = Object.values(nbaPlayers)[0];
  resetPlayerSeasonTracking(samplePlayer);

  const makeBoxLine = (pts = 20): PlayerBoxScore => ({
    playerId: samplePlayer.id,
    playerName: `${samplePlayer.firstName} ${samplePlayer.lastName}`,
    position: samplePlayer.position,
    started: true,
    minutes: 34,
    points: pts,
    rebounds: 6,
    offensiveRebounds: 1,
    defensiveRebounds: 5,
    assists: 5,
    steals: 1,
    blocks: 1,
    turnovers: 2,
    fouls: 2,
    fgm: 8,
    fga: 16,
    tpm: 2,
    tpa: 6,
    ftm: 2,
    fta: 2,
    plusMinus: 4,
    gameScore: 17.5,
  });

  // Play 40 regular-season games with Team A
  for (let g = 1; g <= 40; g++) {
    const ok = applyBoxScoreToPlayer(samplePlayer, makeBoxLine(22), {
      gameId: `nba_reg_${g}`,
      teamId: 'nba_bos',
      league: 'NBA',
      competitionType: 'NBA Regular Season',
    });
    assert.equal(ok, true);
  }

  // Duplicate gameId must be rejected
  const dup = applyBoxScoreToPlayer(samplePlayer, makeBoxLine(50), {
    gameId: 'nba_reg_10',
    teamId: 'nba_bos',
    league: 'NBA',
    competitionType: 'NBA Regular Season',
  });
  assert.equal(dup, false);
  assert.equal(samplePlayer.seasonStats.gamesPlayed, 40);

  // Midseason trade to Team B: play 45 remaining games -> MUST cap at 82 regular-season GP!
  for (let g = 41; g <= 85; g++) {
    applyBoxScoreToPlayer(samplePlayer, makeBoxLine(24), {
      gameId: `nba_reg_${g}`,
      teamId: 'nba_lal',
      league: 'NBA',
      competitionType: 'NBA Regular Season',
    });
  }
  assert.equal(samplePlayer.seasonStats.gamesPlayed, 82, 'Player exceeded 82 regular-season GP after trade');
  assert.equal(samplePlayer.teamSplits?.['nba_bos']?.gamesPlayed, 40);
  assert.equal(samplePlayer.teamSplits?.['nba_lal']?.gamesPlayed, 42);

  // NBA Cup Knockout, Play-In, Playoffs, and All-Star NEVER inflate regular-season GP > 82
  applyBoxScoreToPlayer(samplePlayer, makeBoxLine(30), {
    gameId: 'nba_cup_ko_1',
    teamId: 'nba_lal',
    league: 'NBA',
    competitionType: 'NBA Cup',
    isCupKnockout: true,
  });
  applyBoxScoreToPlayer(samplePlayer, makeBoxLine(28), {
    gameId: 'nba_playin_1',
    teamId: 'nba_lal',
    league: 'NBA',
    competitionType: 'NBA Play-In',
  });
  applyBoxScoreToPlayer(samplePlayer, makeBoxLine(35), {
    gameId: 'nba_po_1',
    teamId: 'nba_lal',
    league: 'NBA',
    competitionType: 'NBA Playoffs',
  });
  const careerBeforeAllStar = samplePlayer.careerStats.gamesPlayed;
  applyBoxScoreToPlayer(samplePlayer, makeBoxLine(40), {
    gameId: 'nba_allstar_1',
    teamId: 'nba_lal',
    league: 'NBA',
    competitionType: 'NBA All-Star',
  });

  assert.equal(samplePlayer.seasonStats.gamesPlayed, 82);
  assert.equal(samplePlayer.competitionStats?.NBA_CUP?.gamesPlayed, 1);
  assert.equal(samplePlayer.competitionStats?.NBA_PLAY_IN?.gamesPlayed, 1);
  assert.equal(samplePlayer.competitionStats?.NBA_PLAYOFFS?.gamesPlayed, 1);
  assert.equal(samplePlayer.competitionStats?.ALL_STAR?.gamesPlayed, 1);
  assert.equal(samplePlayer.careerStats.gamesPlayed, careerBeforeAllStar, 'All-Star game should not count in careerStats');
});

test('Multi-league calibration profiles produce authentic league-specific scoring & 3PA', () => {
  const nbaTeams = Object.values(buildInitialNBATeams());
  const nbaPlayers = Object.values(buildInitialNBAPlayers());
  const colTeams = Object.values(buildInitialCollegeTeams());
  const colPlayers = Object.values(buildInitialCollegePlayers(buildInitialCollegeTeams()));
  const hsTeams = Object.values(buildInitialHighSchoolTeams());
  const hsPlayers = Object.values(buildInitialHighSchoolPlayers(buildInitialHighSchoolTeams()));
  const intlClubsObj = buildInitialInternationalClubs();
  const intlClubs = Object.values(intlClubsObj);
  const intlPlayers = Object.values(buildInitialInternationalPlayers(intlClubsObj));

  const runSample = (
    rulesetId: CompetitionRulesetId,
    league: 'NBA' | 'NCAA' | 'HS' | 'INTL',
    rosterA: typeof nbaPlayers,
    rosterB: typeof nbaPlayers,
    games = 16,
  ) => {
    let pts = 0;
    let tpa = 0;
    for (let i = 0; i < games; i++) {
      const box = simulateBasketballGame({
        gameId: `ml_${rulesetId}_${i}`,
        date: '2026-01-15',
        seasonLabel: '2025-26',
        league,
        competitionType: 'Regular',
        rulesetId,
        home: { id: 'h', name: 'Home', abbr: 'HOM', pace: 98, coachingStyle: 'Balanced', roster: rosterA },
        away: { id: 'a', name: 'Away', abbr: 'AWY', pace: 98, coachingStyle: 'Balanced', roster: rosterB },
        seed: 7777 + i * 29,
      });
      pts += box.home.points + box.away.points;
      tpa += box.home.tpa + box.away.tpa;
    }
    return { ppg: pts / (games * 2), tpa: tpa / (games * 2) };
  };

  const nbaA = nbaPlayers.filter((p) => p.teamId === nbaTeams[0].id);
  const nbaB = nbaPlayers.filter((p) => p.teamId === nbaTeams[1].id);
  const colA = colPlayers.filter((p) => p.teamId === colTeams[0].id);
  const colB = colPlayers.filter((p) => p.teamId === colTeams[1].id);
  const hsA = hsPlayers.filter((p) => p.teamId === hsTeams[0].id);
  const hsB = hsPlayers.filter((p) => p.teamId === hsTeams[1].id);
  const intlA = intlPlayers.filter((p) => p.teamId === intlClubs[0].id);
  const intlB = intlPlayers.filter((p) => p.teamId === intlClubs[1].id);

  const ncaaRes = runSample('NCAA_D1', 'NCAA', colA, colB);
  const hsRes = runSample('HS_NFHS', 'HS', hsA, hsB);
  const euroRes = runSample('FIBA_PRO', 'INTL', intlA, intlB);
  const era70sRes = runSample('ERA_1970S_PRE3PT', 'NBA', nbaA, nbaB);

  assert.ok(ncaaRes.ppg >= 58 && ncaaRes.ppg <= 84, `NCAA PPG ${ncaaRes.ppg} out of range`);
  assert.ok(hsRes.ppg >= 46 && hsRes.ppg <= 74, `HS PPG ${hsRes.ppg} out of range`);
  assert.ok(euroRes.ppg >= 65 && euroRes.ppg <= 92, `EuroLeague PPG ${euroRes.ppg} out of range`);
  assert.equal(era70sRes.tpa, 0, 'Pre-3PT 1970s era must have exact 0 3PA');
});

test('Save compatibility & SIM_ENGINE_VERSION migration preserve legacy saves cleanly', () => {
  const career = createDemoAutostartCareer();
  assert.equal(career.simEngineVersion, SIM_ENGINE_VERSION);

  // Simulate a legacy v1 save missing simEngineVersion & historical version tags
  const legacyCareer = structuredClone(career);
  delete legacyCareer.simEngineVersion;
  legacyCareer.history = [
    {
      seasonLabel: '2024-25',
      seasonYear: 2025,
      ncaaChampionId: 'col_duke',
      ncaaChampionName: 'Duke Blue Devils',
      ncaaMopName: 'Legacy Star',
      ncaaPoyName: 'Legacy Star',
      nbaChampionId: 'nba_bos',
      nbaChampionName: 'Boston Celtics',
      nbaFinalsMvpName: 'Jayson Tatum',
      nbaMvpName: 'Nikola Jokic',
      nbaCupChampionName: 'Milwaukee Bucks',
      draftNumberOnePick: 'Cooper Flagg',
    },
  ];
  const migratedCareer = migrateCareerState(legacyCareer);
  assert.equal(migratedCareer.simEngineVersion, SIM_ENGINE_VERSION);
  assert.equal(migratedCareer.history[0].simEngineVersion, LEGACY_SIM_ENGINE_VERSION);

  const franchise = createFranchiseSave({
    slotId: 1,
    saveName: 'Test Franchise',
    managerName: 'Alex Vance',
    mode: 'NBA_FRANCHISE',
    role: 'FULL_CONTROL',
    scenario: 'START_TODAY',
    activeLeague: 'NBA',
    teamId: 'nba_bos',
    difficulty: 'Standard',
    philosophy: 'Win Now',
    strictSalaryCap: true,
    strictRosterRules: true,
    injuriesEnabled: true,
    scoutingFogOfWar: false,
  });
  assert.equal(franchise.simEngineVersion, SIM_ENGINE_VERSION);
  const legacyFranchise = structuredClone(franchise);
  delete legacyFranchise.simEngineVersion;
  const migratedFranchise = migrateFranchiseState(legacyFranchise);
  assert.equal(migratedFranchise.simEngineVersion, SIM_ENGINE_VERSION);
});

test('Simulation Lab deterministic A/B test: v2.0 measurably improves over Legacy v1.0', () => {
  const cmp1 = runSimLabComparison('100_GAMES', CALIBRATED_SIM_CONFIG_V2, LEGACY_SIM_CONFIG_V1, 202601);
  const cmp2 = runSimLabComparison('100_GAMES', CALIBRATED_SIM_CONFIG_V2, LEGACY_SIM_CONFIG_V1, 202601);

  // Strict determinism check
  assert.equal(cmp1.resultA.teamAverages.ppg, cmp2.resultA.teamAverages.ppg);
  assert.equal(cmp1.resultA.teamAverages.rpg, cmp2.resultA.teamAverages.rpg);
  assert.equal(cmp1.resultA.teamAverages.apg, cmp2.resultA.teamAverages.apg);

  // Measurable improvements in v2.0 over Legacy v1.0
  const topRebV2 = cmp1.resultA.leaderboards.rpg[0]?.rpg ?? 0;
  const topRebV1 = cmp1.resultB.leaderboards.rpg[0]?.rpg ?? 0;
  assert.ok(topRebV2 < topRebV1, `Expected v2 top RPG (${topRebV2}) < v1 inflated RPG (${topRebV1})`);

  const topAstV2 = cmp1.resultA.leaderboards.apg[0]?.apg ?? 0;
  const topAstV1 = cmp1.resultB.leaderboards.apg[0]?.apg ?? 0;
  assert.ok(topAstV2 > topAstV1, `Expected v2 top APG (${topAstV2}) > v1 depressed APG (${topAstV1})`);

  assert.ok(
    cmp1.resultA.teamAverages.tpa > cmp1.resultB.teamAverages.tpa,
    `Expected v2 3PA (${cmp1.resultA.teamAverages.tpa}) > v1 depressed 3PA (${cmp1.resultB.teamAverages.tpa})`,
  );
});
