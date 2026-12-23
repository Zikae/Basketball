import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceWomensMyPlayerSeason,
  createInitialWomensUniverse,
  createWomensMyPlayer,
  simulateEuroLeagueWomenFinalFour,
  simulateNCAAWTournament,
  simulateWNBASeasonAndPlayoffs,
} from '../../src/engine/womens/womensSeasonEngine';
import { buildNationalTeamsDataset } from '../../src/data/nationalTeams/federationsData';
import {
  applyTournamentMedals,
  evaluateNationalTeamEligibility,
  evaluatePlayerCallup,
  simulateInternationalTournament,
} from '../../src/engine/nationalTeams/nationalTeamEngine';
import {
  applyTimelineMovePlayer,
  cloneUniverseBranch,
  compareTimelines,
  createBaseHistoricalBranch,
  createBranchFromWhatIfScenario,
  simulateHistoricalBranchSeason,
} from '../../src/engine/historical/historicalAndWhatIfEngine';
import {
  createDefaultStudioAssets,
  renderLogoToSvgString,
  simulateCustomLeagueSeason,
  validateCustomLeagueConfig,
  validateUniformContrast,
} from '../../src/engine/studio/creationStudioEngine';
import {
  applyActiveModsOverlay,
  createSampleContentPack,
  detectModConflicts,
  exportContentPackJson,
  validateContentPackJson,
} from '../../src/engine/mods/modManagerEngine';
import {
  acceptCoachJobOffer,
  createInitialCoachingCareer,
  CURATED_CHALLENGES,
  runChallengeAttempt,
  runMultiLeagueCalibration,
  runUniversalSearch,
  simulateCoachingCareerSeason,
} from '../../src/engine/challenges/challengeAndCoachingEngine';
import { createInitialUniverseSlot } from '../../src/engine/universe/universeInitializer';
import {
  cloneUniverseSlot,
  exportUniverseJson,
  parseImportedUniverseJson,
} from '../../src/services/saves/universeSaveManager';

test('Part 5.1: Women’s Basketball ecosystem has 13 dynamic WNBA teams incl. Valkyries, full playoffs, NCAAW & MyPLAYER', () => {
  let womens = createInitialWomensUniverse('2025–26');
  assert.equal(Object.keys(womens.wnbaTeams).length, 13);
  assert.ok(womens.wnbaTeams.wnba_gsv, 'Golden State Valkyries must exist');
  assert.equal(Object.keys(womens.collegeTeams).length, 16);
  assert.ok(Object.keys(womens.intlClubs).length >= 8);

  // Verify no duplicate player IDs across all Women's rosters
  const seen = new Set<string>();
  for (const p of Object.values(womens.players)) {
    assert.equal(p.gender, 'W');
    assert.ok(!seen.has(p.id), `Duplicate player id ${p.id}`);
    seen.add(p.id);
  }

  // Simulate full WNBA season + Commissioner's Cup + 8-team playoffs
  womens = simulateWNBASeasonAndPlayoffs(womens, 111);
  assert.ok(womens.wnbaChampionId);
  assert.ok(womens.commissionersCupWinnerId);
  assert.equal(womens.wnbaPlayoffs.length, 7);
  assert.ok(womens.awardsHistory.some((a) => a.league === 'WNBA'));

  // Simulate NCAAW 16-team tournament & EuroLeague Women Final Four
  womens = simulateNCAAWTournament(womens, 222);
  assert.ok(womens.ncaawChampionId);
  assert.equal(womens.ncaawTournament.length, 15);
  womens = simulateEuroLeagueWomenFinalFour(womens, 333);
  assert.ok(womens.euroLeagueWChampionId);

  // Women's MyPLAYER NCAAW -> WNBA Draft -> WNBA + Overseas progression
  womens = createWomensMyPlayer(womens, {
    firstName: 'Maya',
    lastName: 'Lin',
    position: 'PG',
    collegeTeamId: 'ncaaw_uconn',
    archetype: 'Playmaking Star',
  });
  assert.equal(womens.myPlayer?.activeLeague, 'NCAAW');
  womens = advanceWomensMyPlayerSeason(womens, 444);
  assert.equal(womens.myPlayer?.activeLeague, 'WNBA');
  assert.ok(womens.myPlayer?.draftPick && womens.myPlayer.draftPick >= 1);
  womens = advanceWomensMyPlayerSeason(womens, 555);
  assert.equal(womens.myPlayer?.seasonLog.length, 2);
  assert.ok(womens.myPlayer?.overseasClubId);
});

test('Part 5.2: National Teams enforce FIBA eligibility, zero club conflict checks, and Olympic/World Cup medal tables', () => {
  const { teams, players, initialMedalTable } = buildNationalTeamsDataset();
  const usaMen = teams.nt_m_us;
  const usaWomen = teams.nt_w_us;
  const spainMen = teams.nt_m_es;
  assert.ok(usaMen && usaWomen && spainMen);

  // Division mismatch must be INELIGIBLE
  const womensStar = players[usaWomen.rosterIds[0]];
  const mismatch = evaluateNationalTeamEligibility(womensStar, usaMen);
  assert.equal(mismatch.status, 'INELIGIBLE');

  // Club schedule conflict produces transparent non-selection explanation
  const mensStar = players[usaMen.rosterIds[0]];
  const conflictRes = evaluatePlayerCallup(mensStar, usaMen, players, true);
  assert.equal(conflictRes.selected, false);
  assert.equal(conflictRes.clubWindowConflictChecked, true);
  assert.match(conflictRes.reason, /zero-conflict/i);

  // Valid call-up succeeds
  const validCallup = evaluatePlayerCallup(mensStar, usaMen, players, false);
  assert.equal(validCallup.selected, true);

  // Simulate Olympics Men's & update medal table
  const olympics = simulateInternationalTournament({
    type: 'OLYMPICS',
    gender: 'M',
    year: 2028,
    teams,
    players,
    seedOffset: 777,
  });
  assert.equal(olympics.groupStandings.length, 8);
  assert.equal(olympics.knockoutMatchups.length, 4);
  assert.equal(olympics.allTournamentFive.length, 5);
  assert.ok(olympics.goldTeamId && olympics.silverTeamId && olympics.bronzeTeamId);

  const prevGoldSum = initialMedalTable.filter((m) => m.gender === 'M').reduce((s, r) => s + r.gold, 0);
  const updatedMedals = applyTournamentMedals(initialMedalTable, olympics, teams);
  const nextGoldSum = updatedMedals.filter((m) => m.gender === 'M').reduce((s, r) => s + r.gold, 0);
  assert.equal(nextGoldSum, prevGoldSum + 1);
});

test('Part 5.3: Historical Eras obey era rulesets (1976-77 has 0 3PA) and independent What-If branches never mutate parent', () => {
  // 1976-77 Pre-3PT Era MUST have 0 three-point attempts!
  const branch77 = createBaseHistoricalBranch('1976_77_PRE3PT');
  const sim77 = simulateHistoricalBranchSeason(branch77, 101);
  assert.equal(sim77.result.leagueAvg3pa, 0, '1976-77 Pre-3PT era must produce exactly 0 3PA');
  assert.equal(sim77.result.leagueThreeRatePct, 0);

  // 2015-16 Pace-and-Space shoots substantial 3PA
  const branch16 = createBaseHistoricalBranch('2015_16_PACE_SPACE');
  const sim16 = simulateHistoricalBranchSeason(branch16, 101);
  assert.ok(sim16.result.leagueAvg3pa > 18, `2015-16 should have high 3PA, got ${sim16.result.leagueAvg3pa}`);

  // Independent branching & What-If isolation test
  const base96 = simulateHistoricalBranchSeason(createBaseHistoricalBranch('1995_96_PHYSICAL'), 711).updatedBranch;
  const origJordanTeam = base96.players.hist_96_chi_s_1.teamId;
  assert.equal(origJordanTeam, 'hist_96_chi');

  const cloned = cloneUniverseBranch(base96, 'Jordan to Seattle What-If');
  const edited = applyTimelineMovePlayer(cloned, 'hist_96_chi_s_1', 'hist_96_sea');
  assert.equal(base96.players.hist_96_chi_s_1.teamId, 'hist_96_chi', 'Parent branch must remain untouched');
  assert.equal(edited.players.hist_96_chi_s_1.teamId, 'hist_96_sea');

  // What-If template & side-by-side timeline comparison
  const whatIf96 = createBranchFromWhatIfScenario('whatif_96_modern_spacing', base96);
  const simAlt = simulateHistoricalBranchSeason(whatIf96, 711).updatedBranch;
  const report = compareTimelines(base96, simAlt);
  assert.ok(report);
  assert.ok(report.threeRateDeltaPct > 5, 'Switching 1995-96 to 2020s Modern rules must raise 3PT rate');
});

test('Part 5.4: Creation Studio validates WCAG uniform contrast, exports SVG logos, and simulates Custom Leagues', () => {
  const studio = createDefaultStudioAssets();
  assert.ok(studio.teams.length >= 4);

  // SVG logo serializer
  const svg = renderLogoToSvgString(studio.teams[0].logo);
  assert.ok(svg.startsWith('<svg') && svg.includes(studio.teams[0].logo.monogram));

  // WCAG contrast checker catches low contrast and passes high contrast
  const badContrast = validateUniformContrast({
    ...studio.teams[0].uniforms.home,
    baseColor: '#FFFFFF',
    numberColor: '#E2E8F0',
    wordmarkColor: '#E2E8F0',
  });
  assert.equal(badContrast.wcagPass, false);
  assert.ok(badContrast.warning);

  const goodContrast = validateUniformContrast({
    ...studio.teams[0].uniforms.away,
    baseColor: '#0F172A',
    numberColor: '#FFFFFF',
    wordmarkColor: '#FFFFFF',
  });
  assert.equal(goodContrast.wcagPass, true);

  // Custom League validation & full simulated season
  const league = studio.leagues[0];
  assert.equal(validateCustomLeagueConfig(league).valid, true);
  const simLeague = simulateCustomLeagueSeason(league, studio.teams, studio.players, 808);
  assert.ok(simLeague.lastSeasonResult?.championTeamId);
  assert.equal(simLeague.lastSeasonResult?.standings.length, studio.teams.length);
  assert.ok(simLeague.lastSeasonResult!.promotedTeamNames.length === 1);
});

test('Part 5.5: Safe Mod Manager rejects script payloads, detects conflicts, and restores base data when disabled', () => {
  // Reject unsafe executable payload
  const unsafeRes = validateContentPackJson(
    JSON.stringify({
      manifest: {
        packId: 'evil_pack',
        name: 'Evil Pack',
        version: '1.0.0',
        supportedGameVersion: '5.0',
        categories: ['ROSTER_PACK'],
      },
      script: 'window.location="http://evil"',
    }),
  );
  assert.equal(unsafeRes.valid, false);
  assert.ok(unsafeRes.errors.length > 0);

  // Valid roundtrip install + export + re-import
  const sampleExp = createSampleContentPack('EXPANSION');
  const sampleBal = createSampleContentPack('BALANCE');
  const expJson = exportContentPackJson(sampleExp);
  const resExp = validateContentPackJson(expJson);
  const resBal = validateContentPackJson(exportContentPackJson(sampleBal));
  assert.equal(resExp.valid, true);
  assert.equal(resBal.valid, true);

  // Conflict detection when two packs override same player
  const secondOverride = validateContentPackJson(
    JSON.stringify({
      manifest: {
        packId: 'mod_override_2',
        name: 'Second Override',
        author: 'Test',
        version: '1.0.0',
        supportedGameVersion: '5.0',
        description: 'Overlaps wnba_ind_p_1',
        categories: ['ROSTER_PACK'],
        dependencies: [],
        priority: 40,
        createdAt: new Date().toISOString(),
      },
      playerRatingOverrides: { wnba_ind_p_1: { overall: 99 } },
    }),
  );
  assert.equal(secondOverride.valid, true);
  const conflicts = detectModConflicts([resBal.installedPack!, secondOverride.installedPack!]);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].winningPackId, 'mod_override_2');

  // Non-destructive overlay & disable rollback
  const universe = createInitialUniverseSlot();
  const baseOvr = universe.womens.players.wnba_ind_p_1.overall;
  const applied = applyActiveModsOverlay(universe.womens.players, [], [resBal.installedPack!]);
  assert.equal(applied.players.wnba_ind_p_1.overall, 97);
  assert.equal(universe.womens.players.wnba_ind_p_1.overall, baseOvr, 'Base player must remain untouched');

  const disabledPack = { ...resBal.installedPack!, enabled: false };
  const afterDisable = applyActiveModsOverlay(universe.womens.players, [], [disabledPack]);
  assert.equal(afterDisable.players.wnba_ind_p_1.overall, baseOvr, 'Disabling mod restores base OVR');
});

test('Part 5.6: Challenges rubric grading, Coaching Career mobility, Multi-League Calibration & Universe JSON roundtrip', () => {
  // Challenge rubric grading
  const { run } = runChallengeAttempt(CURATED_CHALLENGES[0], 909);
  assert.ok(run.rubricScore >= 20 && run.rubricScore <= 100);
  assert.equal(run.objectiveResults.length, CURATED_CHALLENGES[0].objectives.length);

  // Coaching Career progression & job offers
  let coach = createInitialCoachingCareer('Coach Jordan', 'Motion Offense', 'NCAA_ASSISTANT');
  coach = simulateCoachingCareerSeason(coach, 612);
  assert.equal(coach.seasonsCoached, 1);
  assert.ok(coach.jobOffers.length > 0);
  const offer = coach.jobOffers[0];
  coach = acceptCoachJobOffer(coach, offer.id);
  assert.equal(coach.currentTeamName, offer.teamName);

  // Multi-League Calibration verifies distinct scoring/3PT profiles
  const cal = runMultiLeagueCalibration(['HS_NFHS', 'WNBA_PRO', 'ERA_1970S_PRE3PT', 'ERA_2020S_MODERN'], 3, 1200);
  assert.equal(cal.length, 4);
  const pre3pt = cal.find((c) => c.rulesetId === 'ERA_1970S_PRE3PT')!;
  const modern = cal.find((c) => c.rulesetId === 'ERA_2020S_MODERN')!;
  assert.equal(pre3pt.avg3paPerGame, 0);
  assert.ok(modern.avg3paPerGame > 20);

  // Universal Search & Universe JSON Export/Import roundtrip
  const universe = createInitialUniverseSlot();
  const studio = createDefaultStudioAssets();
  const hits = runUniversalSearch('Valkyries', universe, studio, []);
  assert.ok(hits.some((h) => h.title.includes('Valkyries') && h.provenanceClass === 'verified_real_world'));

  const cloned = cloneUniverseSlot(universe, 'univ_clone_2', 'Cloned Universe');
  assert.notEqual(cloned.slotId, universe.slotId);
  const raw = exportUniverseJson(cloned);
  const parsed = parseImportedUniverseJson(raw);
  assert.ok(parsed.slot && !parsed.error);
  assert.equal(parsed.slot.slotId, 'univ_clone_2');
});
