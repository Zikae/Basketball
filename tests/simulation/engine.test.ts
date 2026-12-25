import test from 'node:test';
import assert from 'node:assert/strict';
import { applyArchetype } from '../../src/data/archetypes';
import { COLLEGE_CONFERENCES } from '../../src/data/college/conferences';
import { buildInitialCollegeTeams } from '../../src/data/college/schools';
import { buildInitialCollegePlayers } from '../../src/data/college/rosters';
import { buildInitialNBATeams } from '../../src/data/nba/teams';
import { buildInitialNBAPlayers } from '../../src/data/nba/rosters';
import { calculateOverallRating, refreshAllTeamRatings } from '../../src/engine/ratings/overall';
import { simulateBasketballGame } from '../../src/engine/simulation/matchEngine';
import {
  advanceMarchMadnessAction,
  advanceNBAPlayoffsAction,
  beginCollegeSeasonFromCommitment,
  commitToCollege,
  createCareerFromCharacter,
  declareForNBADraftAction,
  enterDraftRoomAction,
  finishDraftAndBeginNBASeason,
  retireMyPlayerAction,
  runConferenceTournamentsAction,
  simDraftPicksAction,
  simulateRemainingRegularSeason,
  upgradeMyPlayerAttribute,
} from '../../src/engine/season-management/careerManager';

test('NCAA Division I dataset integrity: 360+ schools, 31 conferences, zero duplicates', () => {
  const teams = buildInitialCollegeTeams();
  const teamList = Object.values(teams);
  assert.ok(teamList.length >= 355, `Expected 355+ D1 schools, got ${teamList.length}`);
  assert.equal(COLLEGE_CONFERENCES.length, 31, 'Expected all 31 active D1 conferences');

  const confIds = new Set(COLLEGE_CONFERENCES.map((c) => c.id));
  const seenPerConf = new Map<string, Set<string>>();

  for (const t of teamList) {
    assert.ok(confIds.has(t.conferenceId), `Invalid conferenceId ${t.conferenceId} on ${t.commonName}`);
    if (!seenPerConf.has(t.conferenceId)) seenPerConf.set(t.conferenceId, new Set());
    assert.ok(!seenPerConf.get(t.conferenceId)!.has(t.id), `Duplicate school ${t.id} in ${t.conferenceId}`);
    seenPerConf.get(t.conferenceId)!.add(t.id);
  }
  for (const c of COLLEGE_CONFERENCES) {
    assert.ok((seenPerConf.get(c.id)?.size ?? 0) >= 6, `Conference ${c.shortName} too small`);
  }
});

test('NBA dataset integrity: exactly 30 franchises, valid conferences/divisions, 300 real players with 2K26 metadata', () => {
  const nbaTeams = buildInitialNBATeams();
  const list = Object.values(nbaTeams);
  assert.equal(list.length, 30, 'Must have exactly 30 NBA franchises');
  assert.equal(list.filter((t) => t.conference === 'Eastern').length, 15);
  assert.equal(list.filter((t) => t.conference === 'Western').length, 15);

  const nbaPlayers = buildInitialNBAPlayers();
  const pList = Object.values(nbaPlayers);
  assert.equal(pList.length, 300);

  const ids = new Set<string>();
  let verifiedCount = 0;
  for (const p of pList) {
    assert.ok(!ids.has(p.id), `Duplicate NBA player ${p.id}`);
    ids.add(p.id);
    assert.ok(nbaTeams[p.teamId], `Unknown NBA team ${p.teamId}`);
    assert.ok(p.nba2kMeta?.edition === 'NBA 2K26', `Missing 2K26 metadata on ${p.lastName}`);
    assert.ok(Boolean(p.nba2kMeta?.sourceUrl), `Missing 2K26 sourceUrl on ${p.lastName}`);
    if (p.nba2kMeta?.isVerified) verifiedCount++;
  }
  assert.ok(verifiedCount >= 20, `Expected at least 20 verified Top-Tier NBA 2K26 launch overalls, got ${verifiedCount}`);
});

test('Position-weighted overall rating differs meaningfully between PG and C', () => {
  const pgAttrs = applyArchetype('PG', 'floor_general', 74);
  const ovrAsPG = calculateOverallRating(pgAttrs, 'PG');
  const ovrAsC = calculateOverallRating(pgAttrs, 'C');
  assert.ok(ovrAsPG > ovrAsC + 6, `PG-weighted OVR (${ovrAsPG}) should substantially exceed C-weighted OVR (${ovrAsC})`);
});

test('100 NCAA + 100 NBA possession-based game simulations satisfy strict math & realism invariants', () => {
  const collegeTeams = buildInitialCollegeTeams();
  const nbaTeams = buildInitialNBATeams();
  const collegePlayers = buildInitialCollegePlayers(collegeTeams);
  const nbaPlayers = buildInitialNBAPlayers();
  refreshAllTeamRatings({ ...collegePlayers, ...nbaPlayers }, collegeTeams, nbaTeams);

  const duke = collegeTeams.ncaa_duke;
  const unc = collegeTeams.ncaa_unc;
  const dukeRoster = Object.values(collegePlayers).filter((p) => p.teamId === duke.id);
  const uncRoster = Object.values(collegePlayers).filter((p) => p.teamId === unc.id);

  let ncaaTotalPts = 0;
  for (let i = 0; i < 100; i++) {
    const box = simulateBasketballGame({
      gameId: `sim_ncaa_${i}`,
      date: '2026-02-01',
      seasonLabel: '2025–26',
      league: 'NCAA',
      competitionType: 'Conference',
      home: { id: duke.id, name: duke.commonName, abbr: duke.abbr, pace: duke.pace, coachingStyle: duke.coachingStyle, roster: dukeRoster },
      away: { id: unc.id, name: unc.commonName, abbr: unc.abbr, pace: unc.pace, coachingStyle: unc.coachingStyle, roster: uncRoster },
    });

    assert.notEqual(box.home.points, box.away.points, 'No tie games allowed');
    for (const side of [box.home, box.away]) {
      const sumPts = side.players.reduce((s, p) => s + p.points, 0);
      const formulaPts = side.fgm * 2 + side.tpm + side.ftm;
      const sumReb = side.players.reduce((s, p) => s + p.rebounds, 0);
      const sumMin = side.players.reduce((s, p) => s + p.minutes, 0);
      assert.equal(side.points, sumPts, 'Team points must equal sum of player points');
      assert.equal(side.points, formulaPts, 'Team points must equal 2*FGM + 3PM + FTM');
      assert.equal(side.rebounds, sumReb, 'Team rebounds must equal sum of player rebounds');
      assert.equal(sumMin, 200 + box.overtimePeriods * 25, 'NCAA minutes must sum to 200 + 25*OT');
      ncaaTotalPts += side.points;
    }
  }
  const avgNcaaPpg = ncaaTotalPts / 200;
  assert.ok(avgNcaaPpg >= 58 && avgNcaaPpg <= 90, `NCAA average PPG (${avgNcaaPpg.toFixed(1)}) out of realistic bounds`);

  const okc = nbaTeams.nba_okc;
  const bos = nbaTeams.nba_bos;
  const okcRoster = Object.values(nbaPlayers).filter((p) => p.teamId === okc.id);
  const bosRoster = Object.values(nbaPlayers).filter((p) => p.teamId === bos.id);

  let nbaTotalPts = 0;
  for (let i = 0; i < 100; i++) {
    const box = simulateBasketballGame({
      gameId: `sim_nba_${i}`,
      date: '2026-01-15',
      seasonLabel: '2025–26',
      league: 'NBA',
      competitionType: 'NBA Regular Season',
      home: { id: okc.id, name: okc.fullName, abbr: okc.abbr, pace: okc.pace, coachingStyle: okc.coachingStyle, roster: okcRoster },
      away: { id: bos.id, name: bos.fullName, abbr: bos.abbr, pace: bos.pace, coachingStyle: bos.coachingStyle, roster: bosRoster },
    });

    assert.notEqual(box.home.points, box.away.points, 'No tie games allowed');
    for (const side of [box.home, box.away]) {
      const sumPts = side.players.reduce((s, p) => s + p.points, 0);
      const formulaPts = side.fgm * 2 + side.tpm + side.ftm;
      const sumMin = side.players.reduce((s, p) => s + p.minutes, 0);
      assert.equal(side.points, sumPts);
      assert.equal(side.points, formulaPts);
      assert.equal(sumMin, 240 + box.overtimePeriods * 25, 'NBA minutes must sum to 240 + 25*OT');
      nbaTotalPts += side.points;
    }
  }
  const avgNbaPpg = nbaTotalPts / 200;
  assert.ok(avgNbaPpg >= 92 && avgNbaPpg <= 132, `NBA average PPG (${avgNbaPpg.toFixed(1)}) out of realistic bounds`);
});

test('Full end-to-end career lifecycle: Creation -> Infinite Upgrades -> College Season -> March Madness -> NBA Draft -> NBA Season -> Playoffs -> Retirement', () => {
  const attrs = applyArchetype('SG', 'three_level_scorer', 73);
  let state = createCareerFromCharacter(1, {
    firstName: 'Jalen',
    lastName: 'Mercer',
    nickname: 'Buckets',
    jerseyNumber: 8,
    dateOfBirth: '2006-05-12',
    age: 19,
    nationality: 'American',
    country: 'United States',
    hometown: 'Atlanta',
    stateOrRegion: 'Georgia',
    highSchool: 'Wheeler HS',
    preferredHand: 'Right',
    secondaryHand: 'Left',
    position: 'SG',
    secondaryPosition: 'PG',
    heightInches: 77,
    weightLbs: 205,
    wingspanInches: 81,
    standingReachInches: 102,
    bodyFrame: 'Athletic',
    shoeSize: 13,
    playStyle: 'Three-Level Scorer',
    archetypeId: 'three_level_scorer',
    attributes: attrs,
    overdriveEnabled: false,
    careerMode: 'CHEAT_SANDBOX',
  });

  // Infinite attribute upgrades never fail and update OVR immediately
  const initialOvr = state.players[state.myPlayer.playerId].overall;
  state = upgradeMyPlayerAttribute(state, 'threePointShot', 99);
  state = upgradeMyPlayerAttribute(state, 'midRangeShot', 99);
  state = upgradeMyPlayerAttribute(state, 'drivingLayup', 99);
  state = upgradeMyPlayerAttribute(state, 'perimeterDefense', 95);
  const upgradedOvr = state.players[state.myPlayer.playerId].overall;
  assert.ok(upgradedOvr > initialOvr, 'OVR should increase immediately after infinite attribute upgrades');

  // Commit to Duke & complete full College Regular Season + Conference Tournaments + 68-Team March Madness
  state = commitToCollege(state, 'ncaa_duke');
  state = beginCollegeSeasonFromCommitment(state);
  state = simulateRemainingRegularSeason(state);
  assert.equal(state.stage, 'COLLEGE_CONF_TOURNAMENT');

  state = runConferenceTournamentsAction(state);
  assert.equal(state.stage, 'COLLEGE_MARCH_MADNESS');
  assert.ok(state.marchMadness, 'March Madness bracket must be created');
  assert.equal(state.marchMadness!.selection.autoQualifiers.length, 31, 'Must include all 31 conference AQs');
  assert.equal(
    state.marchMadness!.selection.autoQualifiers.length + state.marchMadness!.selection.atLarge.length,
    68,
    'March Madness must select exactly 68 teams',
  );

  state = advanceMarchMadnessAction(state, true);
  assert.equal(state.stage, 'COLLEGE_OFFSEASON');
  assert.ok(state.marchMadness?.championId, 'NCAA National Champion must be recorded');
  assert.ok(state.myPlayer.gameLog.length >= 25, 'User college game log must persist across full season');

  // Declare for NBA Draft -> Complete 2-Round Draft -> Enter NBA
  state = declareForNBADraftAction(state);
  state = enterDraftRoomAction(state);
  state = simDraftPicksAction(state, 60);
  assert.equal(state.nbaDraft?.picks.length, 60, 'NBA Draft must have 60 picks across 2 rounds');
  assert.ok(state.myPlayer.draftInfo, 'User draft info must be recorded');

  state = finishDraftAndBeginNBASeason(state);
  assert.equal(state.stage, 'NBA_SEASON');
  assert.equal(state.players[state.myPlayer.playerId].league, 'NBA');

  // Complete full 82-game NBA season + NBA Cup + All-Star + Play-In + Best-of-7 Playoffs
  state = simulateRemainingRegularSeason(state);
  assert.ok(state.nbaCup?.completed, 'NBA Cup must complete');
  assert.ok(state.allStarWeekend?.completed, 'All-Star Weekend must complete');
  assert.equal(state.stage, 'NBA_PLAYOFFS');
  assert.ok(state.nbaPlayoffs?.playInCompleted, 'Play-In must complete');

  state = advanceNBAPlayoffsAction(state, true);
  assert.ok(state.nbaPlayoffs?.championId, 'NBA Champion must be recorded');
  assert.ok(state.nbaAwards.length >= 1, 'NBA season awards must be recorded');

  // Retire & verify legacy score
  state = retireMyPlayerAction(state);
  assert.equal(state.stage, 'RETIRED');
  assert.ok(state.myPlayer.legacyScore > 0, 'Legacy score must reflect career production');
});

test('Part 2: Deterministic seeded replay + detailed play-by-play, shot events, highlights, and film room integrity', async () => {
  const { createDemoAutostartCareer, prepareNextUserGame, simulateLiveUserGameBox, commitPlayedUserGame } =
    await import('../../src/engine/season-management/careerManager');
  const { summarizeShotZones } = await import('../../src/engine/analytics/scoutingEngine');

  const demo = createDemoAutostartCareer();
  const { state: prepped, game } = prepareNextUserGame(demo);
  assert.ok(game, 'Expected an upcoming scheduled user game');

  const plan = {
    offensiveRole: 'Prioritize Scoring' as const,
    gameApproach: 'Aggressive' as const,
    defensiveAssignment: 'Guard Primary Creator' as const,
    personalFocus: 'Attack the Basket' as const,
    defensiveScheme: 'Switch-Heavy' as const,
  };

  const runA = simulateLiveUserGameBox(prepped, game!.id, plan, 424242);
  const runB = simulateLiveUserGameBox(prepped, game!.id, plan, 424242);
  assert.ok(runA && runB, 'Detailed live game boxes must be generated');
  assert.equal(runA!.home.points, runB!.home.points, 'Deterministic seed must produce identical home score');
  assert.equal(runA!.away.points, runB!.away.points, 'Deterministic seed must produce identical away score');
  assert.equal(runA!.playByPlay?.length, runB!.playByPlay?.length, 'Deterministic seed must produce identical play-by-play length');
  assert.equal(runA!.shots?.length, runB!.shots?.length, 'Deterministic seed must produce identical shot count');
  assert.ok((runA!.playByPlay?.length ?? 0) > 40, 'Detailed game must emit rich play-by-play events');
  assert.ok((runA!.shots?.length ?? 0) > 60, 'Detailed game must emit shot chart events');
  assert.ok((runA!.filmRoomNotes?.length ?? 0) >= 2, 'Detailed game must emit evidence-based film room notes');

  const zones = summarizeShotZones(runA!.shots ?? []);
  assert.ok(zones.length >= 3, 'Shot chart should span multiple court zones');

  const committed = commitPlayedUserGame(prepped, game!.id, runA!, plan);
  assert.equal(committed.myPlayer.gameLog.length, 1, 'Committed live game should record exactly once in game log');
  assert.ok((committed.careerLife?.userShotHistory.length ?? 0) >= 1, 'User shot history should capture attempts from committed game');
});

test('Part 2: Career Life loop (weekly prep, coach talk, teammate chemistry, NIL, storylines), scouting comparison & v1->v2 migration', async () => {
  const { createDemoAutostartCareer } = await import('../../src/engine/season-management/careerManager');
  const {
    ensureCareerLife,
    performWeeklyActivity,
    runCoachConversation,
    interactWithTeammate,
    resolveStorylineChoice,
    signBrandDeal,
  } = await import('../../src/engine/career/careerLifeEngine');
  const { comparePlayers } = await import('../../src/engine/analytics/scoutingEngine');
  const {
    CURRENT_SAVE_VERSION,
    exportCustomPackageJson,
    migrateCareerState,
    validateAndParseCustomPackage,
  } = await import('../../src/services/saves/saveManager');

  let state = createDemoAutostartCareer();
  const initialSlots = ensureCareerLife(state).weeklyActionsRemaining;
  assert.equal(initialSlots, 3);

  const act = performWeeklyActivity(state, 'playmaking_film');
  state = act.state;
  assert.equal(state.careerLife!.weeklyActionsRemaining, 2);

  const talk = runCoachConversation(state, 'ask_improve');
  state = talk.state;
  assert.ok(talk.coachResponse.length > 20);

  const tm = state.careerLife!.relationships.find((r) => !r.personId.startsWith('coach_'));
  assert.ok(tm, 'Expected teammate relationship entry');
  const tmRes = interactWithTeammate(state, tm!.personId, 'workout');
  state = tmRes.state;

  const activeStory = state.careerLife!.storylines.find((s) => s.status === 'Active');
  assert.ok(activeStory?.pendingPrompt?.choices.length, 'Expected active opening storyline');
  const storyRes = resolveStorylineChoice(state, activeStory!.id, activeStory!.pendingPrompt!.choices[0].id);
  state = storyRes.state;
  assert.equal(
    state.careerLife!.storylines.find((s) => s.id === activeStory!.id)?.status,
    'Resolved',
  );

  const nilRes = signBrandDeal(state, 'nil_campus_hydration');
  assert.equal(nilRes.signed, true);
  state = nilRes.state;

  // Player comparison & scouting report
  const user = state.players[state.myPlayer.playerId];
  const nbaStar = Object.values(state.players).find((p) => p.league === 'NBA')!;
  const cmp = comparePlayers(user, nbaStar, state);
  assert.equal(cmp.radarData.length, 6);
  assert.ok(cmp.reportA.strengths.length >= 1 && cmp.reportB.strengths.length >= 1);

  // Save v1 -> v2 migration without data loss
  const fakeV1 = structuredClone(state);
  fakeV1.version = 1;
  delete fakeV1.careerLife;
  delete fakeV1.lineupOverrides;
  const migrated = migrateCareerState(fakeV1);
  assert.equal(migrated.version, CURRENT_SAVE_VERSION);
  assert.ok(migrated.careerLife, 'Migration must initialize careerLife');

  // Custom package export & validation
  const pkgJson = exportCustomPackageJson(state, 'Test Package');
  const parsedPkg = validateAndParseCustomPackage(pkgJson, state);
  assert.ok(parsedPkg.pkg && !parsedPkg.error, 'Exported custom package must pass schema validation');
});

test('Part 3: U.S. High School dataset integrity (all 50 states + DC, unique IDs, honest verified vs simulation provenance)', async () => {
  const { US_STATE_ASSOCIATIONS } = await import('../../src/data/highSchool/stateAssociations');
  const { buildInitialHighSchoolTeams } = await import('../../src/data/highSchool/schools');
  const { buildInitialHighSchoolPlayers, VERIFIED_HIGH_SCHOOL_PLAYERS } = await import(
    '../../src/data/highSchool/rosters'
  );
  const { computeGlobalCoverageSummary } = await import('../../src/data/globalDataValidation');

  assert.equal(US_STATE_ASSOCIATIONS.length, 51, 'Must cover all 50 U.S. states + Washington, D.C.');
  const hsTeams = buildInitialHighSchoolTeams();
  const teamList = Object.values(hsTeams);
  assert.ok(teamList.length >= 55, `Expected 55+ real HS programs, got ${teamList.length}`);

  const summary = computeGlobalCoverageSummary(null);
  assert.equal(summary.statesCoveredCount, 51, 'Every state + D.C. must have at least one real program');
  assert.equal(summary.duplicateIdsFound.length, 0, 'Global entity IDs must have zero duplicates');

  const hsPlayers = buildInitialHighSchoolPlayers(hsTeams);
  const verified = Object.values(hsPlayers).filter((p) => p.dataProvenance === 'verified_real');
  const simDepth = Object.values(hsPlayers).filter((p) => p.dataProvenance !== 'verified_real');
  assert.equal(verified.length, VERIFIED_HIGH_SCHOOL_PLAYERS.length);
  assert.ok(verified.length >= 40, 'Must include 40+ verified 2025-26 varsity athletes');
  assert.ok(simDepth.length > 0, 'Must include clearly labeled GENERATED_SIMULATION bench depth');
  for (const vp of verified) {
    assert.equal(vp.ratingContext, 'HS_SIM_OVR', 'HS players must use HS_SIM_OVR, never NBA 2K ratings');
    assert.equal(vp.nba2kMeta, undefined, 'HS players must never carry fabricated NBA 2K metadata');
  }
});

test('Part 3: International dataset integrity (20 EuroLeague clubs, 26 countries, canonical multi-comp clubs, FIBA provenance)', async () => {
  const { INTERNATIONAL_COUNTRIES, INTERNATIONAL_LEAGUES } = await import(
    '../../src/data/international/countriesAndLeagues'
  );
  const { buildInitialInternationalClubs } = await import('../../src/data/international/clubs');
  const { buildInitialInternationalPlayers, VERIFIED_INTL_PLAYERS } = await import(
    '../../src/data/international/rosters'
  );

  assert.ok(INTERNATIONAL_COUNTRIES.length >= 24, 'Expected 24+ countries');
  assert.ok(INTERNATIONAL_LEAGUES.length >= 20, 'Expected 20+ real global competitions');

  const clubs = buildInitialInternationalClubs();
  const clubList = Object.values(clubs);
  assert.ok(clubList.length >= 55, `Expected 55+ international clubs, got ${clubList.length}`);

  const euroLeagueClubs = clubList.filter((c) => c.continentalLeagueIds.includes('euroleague'));
  assert.equal(euroLeagueClubs.length, 20, '2025-26 EuroLeague must have all 20 real clubs');

  // Verify Real Madrid is a single canonical entity competing in both ACB and EuroLeague
  const realMadrid = clubs.club_real_madrid_es;
  assert.ok(realMadrid, 'Real Madrid must exist');
  assert.equal(realMadrid.domesticLeagueId, 'acb_spain');
  assert.ok(realMadrid.continentalLeagueIds.includes('euroleague'));

  const intlPlayers = buildInitialInternationalPlayers(clubs);
  const verified = Object.values(intlPlayers).filter((p) => p.dataProvenance === 'verified_real');
  assert.equal(verified.length, VERIFIED_INTL_PLAYERS.length);
  assert.ok(verified.length >= 80, 'Must include 80+ verified 2025-26 international pros');
  for (const vp of verified) {
    assert.equal(vp.ratingContext, 'INTL_SIM_OVR');
    assert.equal(vp.nba2kMeta, undefined, 'International pros must never carry fabricated NBA 2K metadata');
  }
});

test('Part 3: 100 HS NFHS (4x8m = 160m) + 100 FIBA Pro (4x10m = 200m) game simulations pass strict math & realism invariants', async () => {
  const { buildInitialHighSchoolTeams } = await import('../../src/data/highSchool/schools');
  const { buildInitialHighSchoolPlayers } = await import('../../src/data/highSchool/rosters');
  const { buildInitialInternationalClubs } = await import('../../src/data/international/clubs');
  const { buildInitialInternationalPlayers } = await import('../../src/data/international/rosters');

  const hsTeams = buildInitialHighSchoolTeams();
  const hsPlayers = buildInitialHighSchoolPlayers(hsTeams);
  const sierra = hsTeams.hs_sierra_canyon_ca;
  const montverde = hsTeams.hs_montverde_fl;
  const sierraRoster = Object.values(hsPlayers).filter((p) => p.teamId === sierra.id);
  const montverdeRoster = Object.values(hsPlayers).filter((p) => p.teamId === montverde.id);

  let hsTotalPts = 0;
  for (let i = 0; i < 100; i++) {
    const box = simulateBasketballGame({
      gameId: `sim_hs_${i}`,
      date: '2025-12-15',
      seasonLabel: '2025–26',
      league: 'HS',
      competitionType: 'HS Regular Season',
      rulesetId: 'HS_NFHS',
      home: { id: sierra.id, name: sierra.commonName, abbr: sierra.abbr, pace: sierra.pace, coachingStyle: sierra.coachingStyle, roster: sierraRoster },
      away: { id: montverde.id, name: montverde.commonName, abbr: montverde.abbr, pace: montverde.pace, coachingStyle: montverde.coachingStyle, roster: montverdeRoster },
    });
    assert.notEqual(box.home.points, box.away.points);
    assert.equal(box.home.quarterScores.length, 4 + box.overtimePeriods, 'HS games must have 4 quarters + OT');
    for (const side of [box.home, box.away]) {
      const sumPts = side.players.reduce((s, p) => s + p.points, 0);
      const sumMin = side.players.reduce((s, p) => s + p.minutes, 0);
      assert.equal(side.points, sumPts);
      assert.equal(side.points, side.fgm * 2 + side.tpm + side.ftm);
      assert.equal(sumMin, 160 + box.overtimePeriods * 20, 'HS NFHS minutes must sum to 160 + 20*OT');
      hsTotalPts += side.points;
    }
  }
  const avgHsPpg = hsTotalPts / 200;
  assert.ok(avgHsPpg >= 48 && avgHsPpg <= 82, `HS average PPG (${avgHsPpg.toFixed(1)}) out of realistic bounds`);

  const clubs = buildInitialInternationalClubs();
  const intlPlayers = buildInitialInternationalPlayers(clubs);
  const oly = clubs.club_olympiacos_gr;
  const rm = clubs.club_real_madrid_es;
  const olyRoster = Object.values(intlPlayers).filter((p) => p.teamId === oly.id);
  const rmRoster = Object.values(intlPlayers).filter((p) => p.teamId === rm.id);

  let fibaTotalPts = 0;
  for (let i = 0; i < 100; i++) {
    const box = simulateBasketballGame({
      gameId: `sim_fiba_${i}`,
      date: '2026-01-22',
      seasonLabel: '2025–26',
      league: 'INTL',
      competitionType: 'EuroLeague',
      rulesetId: 'FIBA_PRO',
      home: { id: oly.id, name: oly.shortName, abbr: oly.abbr, pace: oly.pace, coachingStyle: oly.coachingStyle, roster: olyRoster },
      away: { id: rm.id, name: rm.shortName, abbr: rm.abbr, pace: rm.pace, coachingStyle: rm.coachingStyle, roster: rmRoster },
    });
    assert.notEqual(box.home.points, box.away.points);
    assert.equal(box.home.quarterScores.length, 4 + box.overtimePeriods, 'FIBA games must have 4 quarters + OT');
    for (const side of [box.home, box.away]) {
      const sumPts = side.players.reduce((s, p) => s + p.points, 0);
      const sumMin = side.players.reduce((s, p) => s + p.minutes, 0);
      assert.equal(side.points, sumPts);
      assert.equal(side.points, side.fgm * 2 + side.tpm + side.ftm);
      assert.equal(sumMin, 200 + box.overtimePeriods * 25, 'FIBA minutes must sum to 200 + 25*OT');
      fibaTotalPts += side.points;
    }
  }
  const avgFibaPpg = fibaTotalPts / 200;
  assert.ok(avgFibaPpg >= 66 && avgFibaPpg <= 98, `FIBA average PPG (${avgFibaPpg.toFixed(1)}) out of realistic bounds`);
});

test('Part 3: Connected Global Career Pathways (HS -> State Playoffs -> NCAA Recruiting AND International Pro -> EuroLeague Playoffs -> NBA Draft) + Save v3 migration', async () => {
  const {
    advanceHSPlayoffsAction,
    graduateHSToCollegeRecruitingAction,
    signWithInternationalClubAction,
    advanceIntlPlayoffsAction,
    declareForNBADraftFromIntlAction,
    ensureGlobalWorldLoaded,
  } = await import('../../src/engine/season-management/careerManager');
  const { CURRENT_SAVE_VERSION, migrateCareerState } = await import('../../src/services/saves/saveManager');

  // Path A: U.S. High School Senior -> State Playoffs -> NCAA Recruiting
  const hsAttrs = applyArchetype('PG', 'shot_creating_playmaker', 72);
  let hsState = createCareerFromCharacter(2, {
    firstName: 'Devon',
    lastName: 'Brooks',
    nickname: 'Flash',
    jerseyNumber: 2,
    dateOfBirth: '2008-03-11',
    age: 17,
    nationality: 'American',
    country: 'United States',
    hometown: 'Montverde',
    stateOrRegion: 'Florida',
    highSchool: 'Montverde Academy',
    preferredHand: 'Right',
    secondaryHand: 'Left',
    position: 'PG',
    secondaryPosition: 'SG',
    heightInches: 75,
    weightLbs: 190,
    wingspanInches: 79,
    standingReachInches: 99,
    bodyFrame: 'Athletic',
    shoeSize: 12.5,
    playStyle: 'Shot-Creating Playmaker',
    archetypeId: 'shot_creating_playmaker',
    attributes: hsAttrs,
    overdriveEnabled: false,
    pathway: 'US_PREP_SCHOOL',
    startingTeamId: 'hs_montverde_fl',
    hsClassYear: 'SR',
  });

  assert.equal(hsState.stage, 'HS_SEASON');
  assert.equal(hsState.players[hsState.myPlayer.playerId].league, 'HS');
  assert.equal(hsState.players[hsState.myPlayer.playerId].teamId, 'hs_montverde_fl');

  hsState = simulateRemainingRegularSeason(hsState);
  assert.equal(hsState.stage, 'HS_STATE_PLAYOFFS');
  assert.ok(hsState.hsPlayoffs, 'HS Playoff bracket must be built');

  hsState = advanceHSPlayoffsAction(hsState, true);
  assert.equal(hsState.stage, 'HS_OFFSEASON');
  assert.ok(hsState.hsPlayoffs?.championId, 'HS Playoff Champion must be crowned');
  assert.ok((hsState.intlOffers?.length ?? 0) >= 2, 'HS graduates should also receive overseas pro offers');

  hsState = graduateHSToCollegeRecruitingAction(hsState);
  assert.equal(hsState.stage, 'RECRUITING');
  assert.equal(hsState.players[hsState.myPlayer.playerId].league, 'NCAA');

  // Path B: International Pro (Real Madrid) -> Regular Season (ACB + EuroLeague) -> Playoffs -> NBA Draft
  let intlState = signWithInternationalClubAction(
    createCareerFromCharacter(3, {
      firstName: 'Luka',
      lastName: 'Novak',
      nickname: 'Maestro',
      jerseyNumber: 7,
      dateOfBirth: '2006-02-20',
      age: 19,
      nationality: 'Slovenian',
      country: 'Slovenia',
      hometown: 'Ljubljana',
      stateOrRegion: 'Europe',
      highSchool: 'Real Madrid Junior',
      preferredHand: 'Right',
      secondaryHand: 'Left',
      position: 'SF',
      secondaryPosition: 'PG',
      heightInches: 79,
      weightLbs: 218,
      wingspanInches: 83,
      standingReachInches: 105,
      bodyFrame: 'Solid',
      shoeSize: 14,
      playStyle: 'Point Forward',
      archetypeId: 'point_forward',
      attributes: applyArchetype('SF', 'point_forward', 78),
      overdriveEnabled: false,
      pathway: 'INTL_PRO_DEV',
      startingTeamId: 'club_real_madrid_es',
    }),
    'club_real_madrid_es',
  );

  assert.equal(intlState.stage, 'INTL_SEASON');
  assert.equal(intlState.players[intlState.myPlayer.playerId].league, 'INTL');
  intlState = simulateRemainingRegularSeason(intlState);
  assert.equal(intlState.stage, 'INTL_PLAYOFFS');
  assert.ok(intlState.intlPlayoffs, 'International playoffs must be generated');

  intlState = advanceIntlPlayoffsAction(intlState, true);
  assert.equal(intlState.stage, 'INTL_OFFSEASON');
  assert.ok(intlState.intlPlayoffs?.continentalChampionId, 'EuroLeague Champion must be crowned');

  intlState = declareForNBADraftFromIntlAction(intlState);
  assert.equal(intlState.stage, 'NBA_DRAFT_PREP');

  // Save v2 -> v3 lossless migration + global world hydration
  const legacyV2 = structuredClone(hsState);
  legacyV2.version = 2;
  delete legacyV2.highSchoolTeams;
  delete legacyV2.intlClubs;
  const migratedV3 = ensureGlobalWorldLoaded(migrateCareerState(legacyV2));
  assert.equal(migratedV3.version, CURRENT_SAVE_VERSION);
  assert.ok(Object.keys(migratedV3.highSchoolTeams ?? {}).length >= 55);
  assert.ok(Object.keys(migratedV3.intlClubs ?? {}).length >= 55);
});


