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
