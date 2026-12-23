import test from 'node:test';
import assert from 'node:assert/strict';

import {
  advanceWorldCalendar,
  applySandboxAttributeUpgrade,
  assignScoutToPlayer,
  buildPlayerPathwayGraph,
  createPathwayEcosystem,
  respondToOpportunityOffer,
  simulateCurrentLevelSeason,
  toggleWatchlistPlayer,
  updateDevelopmentFocus,
} from '../../src/engine/pathways/pathwayEcosystemEngine';
import {
  applyDevelopmentTick,
  discoverHiddenProspects,
  generateScoutReport,
  runShowcaseOrCombineEvent,
} from '../../src/engine/pathways/developmentAndScoutingEngine';
import {
  assignOrRecallGLeagueAffiliate,
  runNBATrainingCamp,
  simulateGLeagueSeasonAndPlayoffs,
  simulateSummerLeagueSlate,
} from '../../src/engine/pathways/gLeagueAndProBridgeEngine';
import {
  computeDeduplicatedCareerSummary,
  previewVersionedRosterImport,
  validateAffiliationOverlap,
  validateOfferAcceptance,
  validateUniquePlayerIds,
} from '../../src/engine/pathways/pathwayValidator';
import {
  exportPathwayPersonalJson,
  parseImportedPathwayJson,
} from '../../src/services/saves/pathwaySaveManager';
import { CAREER_ORIGIN_PRESETS, PATHWAY_MODES } from '../../src/data/pathways/grassrootsAndShowcasesData';

test('Part 6 Baseline Data Integrity: 31 G League teams, 16 Origin Presets, 7 Modes, unique player IDs & D3 zero-scholarship rule', () => {
  const state = createPathwayEcosystem('origin_underrated_local');
  assert.equal(Object.keys(state.gLeagueTeams).length, 31, 'All 31 active G League teams must be present');
  assert.equal(CAREER_ORIGIN_PRESETS.length, 16, 'All 15 men origins + Women pathway preset must be present');
  assert.equal(PATHWAY_MODES.length, 7, 'All 7 pathway play modes must be present');

  const capitanes = state.gLeagueTeams['gl_capitanes'];
  assert.equal(capitanes.nbaAffiliateId, null, 'Mexico City Capitanes must be independent');
  assert.equal(state.gLeagueTeams['gl_valley_suns'].nbaAffiliateId, 'nba_phx');
  assert.equal(state.gLeagueTeams['gl_san_diego'].nbaAffiliateId, 'nba_lac');

  const idCheck = validateUniquePlayerIds(state.players);
  assert.equal(idCheck.valid, true, `Duplicate IDs detected: ${idCheck.duplicateIds.join(', ')}`);

  // NCAA D3 strictly forbids athletic scholarships
  const d3Programs = Object.values(state.collegePrograms).filter((p) => p.governingBody === 'NCAA_D3');
  assert.ok(d3Programs.length >= 2);
  for (const p of d3Programs) {
    assert.equal(p.athleticScholarshipsAllowed, false, `${p.name} must not allow athletic scholarships`);
  }
});

test('Scenario A — Local prospect -> club -> showcase -> HS/Prep -> college with isolated stats & 1 permanent ID', () => {
  let state = createPathwayEcosystem('origin_underrated_local');
  const permanentId = state.userPlayerId;

  // 1. Simulate grassroots club season
  const clubRes = simulateCurrentLevelSeason(state, 1001);
  state = clubRes.nextState;
  assert.equal(clubRes.statLine.level, 'GRASSROOTS_CLUB');
  assert.equal(clubRes.statLine.playerId, permanentId);

  // 2. Attend Regional Showcase (athletic testing separate from scrimmage IQ)
  const showRes = runShowcaseOrCombineEvent(state, 'ev_regional_spring', 1002);
  assert.ok(showRes.report, 'Showcase report must be generated');
  assert.ok(showRes.report.athleticTesting.maxVerticalIn > 15);
  assert.ok(['A', 'B', 'C', 'D'].includes(showRes.report.scrimmageStats.decisionMakingGrade));
  state = showRes.nextState;

  // 3. Accept an eligible college offer (e.g., D2 or JUCO or D3)
  const collegeOffer = state.offers.find(
    (o) => (o.level === 'NCAA_D2' || o.level === 'JUCO' || o.level === 'NCAA_D3') && o.status === 'New',
  );
  assert.ok(collegeOffer, 'Expected eligible college offer after grassroots & showcase');
  const accRes = respondToOpportunityOffer(state, collegeOffer.id, 'Accept');
  assert.equal(accRes.accepted, true, accRes.error);
  state = accRes.nextState;

  // 4. Simulate college season & verify zero double counting + separate levels
  const colRes = simulateCurrentLevelSeason(state, 1003);
  state = colRes.nextState;

  const summary = computeDeduplicatedCareerSummary(state.seasonStats[permanentId]);
  assert.equal(summary.duplicatesRemoved, 0);
  assert.ok(summary.byLevel['GRASSROOTS_CLUB'], 'Club stats preserved separately');
  assert.ok(summary.byLevel[collegeOffer.level], 'College stats preserved separately');
  assert.equal(state.userPlayerId, permanentId, 'Permanent playerId never changes');

  const graph = buildPlayerPathwayGraph(state, permanentId);
  assert.ok(graph.nodes.some((n) => n.state === 'completed'));
  assert.ok(graph.nodes.some((n) => n.state === 'current'));
  assert.ok(graph.nodes.some((n) => n.state === 'locked'), 'Locked future tier with reason must appear');
});

test('Scenario B — Prep school to NCAA preserving prior season and eligibility rules', () => {
  let state = createPathwayEcosystem('origin_prep_transfer');
  const prepRes = simulateCurrentLevelSeason(state, 2001);
  state = prepRes.nextState;
  assert.equal(prepRes.statLine.level, 'PREP_SCHOOL');

  const d1OrD2 = state.offers.find((o) => (o.level === 'NCAA_D1' || o.level === 'NCAA_D2') && o.status === 'New');
  assert.ok(d1OrD2, 'Prep prospect should receive NCAA offer');
  const acc = respondToOpportunityOffer(state, d1OrD2.id, 'Accept');
  assert.equal(acc.accepted, true);
  state = acc.nextState;

  const ncaaRes = simulateCurrentLevelSeason(state, 2002);
  state = ncaaRes.nextState;
  assert.equal(state.seasonStats[state.userPlayerId].length, 2, 'Both Prep and NCAA seasons retained separately');
});

test('Scenario C — JUCO to four-year college transfer without D1-only assumptions', () => {
  let state = createPathwayEcosystem('origin_juco_route');
  const jucoRes = simulateCurrentLevelSeason(state, 3001);
  state = jucoRes.nextState;
  assert.equal(jucoRes.statLine.level, 'JUCO');
  assert.equal(jucoRes.statLine.rulesetId, 'JUCO_NJCAA');

  const fourYearOffers = state.offers.filter(
    (o) => (o.level === 'NCAA_D1' || o.level === 'NCAA_D2' || o.level === 'NAIA') && o.status === 'New',
  );
  assert.ok(fourYearOffers.length >= 2, 'JUCO player should compare multiple four-year offers (D1/D2/NAIA)');
  const acc = respondToOpportunityOffer(state, fourYearOffers[0].id, 'Accept');
  assert.equal(acc.accepted, true);
  state = acc.nextState;
  assert.ok(state.milestones.find((m) => m.id === 'ms_juco_or_transfer')?.achieved);
});

test('Scenario D — Lower-division (D2/NAIA) player -> G League Open Tryout -> professional contract', () => {
  let state = createPathwayEcosystem('origin_d2_star');
  const d2Res = simulateCurrentLevelSeason(state, 4001);
  state = d2Res.nextState;
  assert.equal(d2Res.statLine.level, 'NCAA_D2');

  const tryoutRes = runShowcaseOrCombineEvent(state, 'ev_gleague_open_tryout', 4002);
  assert.ok(tryoutRes.report, 'D2 star can attend G League Open Tryout');
  state = tryoutRes.nextState;

  const proOffer = state.offers.find(
    (o) => (o.level === 'G_LEAGUE' || o.level === 'INTL_DOMESTIC_PRO') && o.status === 'New',
  );
  assert.ok(proOffer, 'Lower-division standout should receive legitimate pro offer');
  const acc = respondToOpportunityOffer(state, proOffer.id, 'Accept');
  assert.equal(acc.accepted, true);
  assert.equal(acc.nextState.eligibility[state.userPlayerId].academicStanding, 'ProDeclared');
});

test('Scenario E — Undrafted player -> Las Vegas Summer League (isolated stats) -> Training Camp -> Branch Offer', () => {
  let state = createPathwayEcosystem('origin_undrafted_guard');
  const slRes = simulateSummerLeagueSlate(state, 'gl_maine', 5001);
  state = slRes.nextState;
  assert.ok(slRes.result.userStats && slRes.result.userStats.games === 5);

  const slStatLine = state.seasonStats[state.userPlayerId].find((l) => l.level === 'NBA_SUMMER_LEAGUE');
  assert.ok(slStatLine, 'Summer League stats must be logged separately');
  assert.equal(slStatLine.rulesetId, 'NBA_SUMMER_LEAGUE');
  assert.equal(
    state.seasonStats[state.userPlayerId].some((l) => l.level === 'NBA'),
    false,
    'Summer League stats must never bleed into NBA regular season stats',
  );

  const campRes = runNBATrainingCamp(state, 'Boston Celtics', 'gl_maine', 5002);
  state = campRes.nextState;
  assert.ok(campRes.outcome.coachingFeedback.length > 20);
  assert.ok(campRes.outcome.nextBranchOptions.length >= 1, 'Training camp must never be a dead end');
});

test('Scenario F — G League 31-team season, affiliate assignment, Two-Way activation & NBA recall with separate stats', () => {
  let state = createPathwayEcosystem('origin_gleague_prospect');
  const glRes = simulateGLeagueSeasonAndPlayoffs(state, 6001);
  state = glRes.nextState;
  assert.ok(glRes.championName.length > 3);
  assert.ok(glRes.userGLeagueStatLine && glRes.userGLeagueStatLine.level === 'G_LEAGUE');

  // Independent Mexico City Capitanes must block NBA parent recall
  const indepRes = assignOrRecallGLeagueAffiliate(state, state.userPlayerId, 'gl_capitanes', 'RECALLED_TO_NBA', 'Test');
  assert.ok(indepRes.error, 'Independent G League club must reject parent-affiliate recall');

  // Affiliated South Bay Lakers -> Two-Way Activation & NBA Recall
  const twoWayRes = assignOrRecallGLeagueAffiliate(state, state.userPlayerId, 'gl_south_bay', 'TWO_WAY_ACTIVATED', 'Earned Two-Way call-up');
  assert.equal(twoWayRes.error, undefined);
  state = twoWayRes.nextState;
  assert.equal(state.eligibility[state.userPlayerId].twoWayDaysOrGamesUsed, 5);

  const recallRes = assignOrRecallGLeagueAffiliate(state, state.userPlayerId, 'gl_south_bay', 'RECALLED_TO_NBA', 'NBA roster depth need');
  assert.equal(recallRes.error, undefined);
  state = recallRes.nextState;

  const nbaSeasonRes = simulateCurrentLevelSeason(state, 6002);
  state = nbaSeasonRes.nextState;
  const summary = computeDeduplicatedCareerSummary(state.seasonStats[state.userPlayerId]);
  assert.ok(summary.byLevel['G_LEAGUE'], 'G League stats preserved');
  assert.ok(summary.byLevel['NBA'], 'NBA stats preserved separately');
});

test('Scenario G — International Academy -> Senior Club promotion -> NBA Summer/Pro bridge with preserved stats', () => {
  let state = createPathwayEcosystem('origin_intl_academy');
  const acadRes = simulateCurrentLevelSeason(state, 7001);
  state = acadRes.nextState;
  assert.equal(acadRes.statLine.level, 'INTL_ACADEMY');
  assert.equal(acadRes.statLine.rulesetId, 'INTL_ACADEMY');

  const promoOffer = state.offers.find((o) => o.category === 'ACADEMY_PROMOTION' && o.status === 'New');
  assert.ok(promoOffer, 'Academy prospect should earn senior club promotion offer');
  const acc = respondToOpportunityOffer(state, promoOffer.id, 'Accept');
  assert.equal(acc.accepted, true);
  state = acc.nextState;
  assert.ok(state.milestones.find((m) => m.id === 'ms_intl_senior')?.achieved);

  const seniorRes = simulateCurrentLevelSeason(state, 7002);
  state = seniorRes.nextState;
  assert.equal(seniorRes.statLine.level, 'INTL_CONTINENTAL_PRO');
  assert.equal(seniorRes.statLine.rulesetId, 'FIBA_PRO');
});

test('Scenario H — Women’s Basketball Pathway enforces separate 4x10m rules and blocks men-only competitions', () => {
  let state = createPathwayEcosystem('origin_womens_pathway');
  assert.equal(state.gender, 'W');

  const clubRes = simulateCurrentLevelSeason(state, 8001);
  state = clubRes.nextState;

  const ncaawOffer = state.offers.find((o) => o.level === 'NCAA_W_D1' && o.status === 'New');
  assert.ok(ncaawOffer, 'Women pathway must receive NCAAW D1 offer');
  const acc = respondToOpportunityOffer(state, ncaawOffer.id, 'Accept');
  assert.equal(acc.accepted, true);
  state = acc.nextState;

  const ncaawRes = simulateCurrentLevelSeason(state, 8002);
  state = ncaawRes.nextState;
  assert.equal(ncaawRes.statLine.rulesetId, 'NCAA_W_D1');

  // Verify Men's NBA/G League offer is strictly blocked for Women's Pathway athlete
  const fakeNbaOffer = {
    ...ncaawOffer,
    id: 'fake_nba_for_w',
    level: 'NBA' as const,
    competitionName: 'NBA Regular Season',
    rulesetId: 'NBA_PRO' as const,
    contractStatus: 'StandardNBA' as const,
    status: 'New' as const,
  };
  const check = validateOfferAcceptance(
    fakeNbaOffer,
    state.eligibility[state.userPlayerId],
    state.affiliations[state.userPlayerId],
    state.currentDate,
  );
  assert.equal(check.hasConflict, true, 'Men-only NBA offer must be rejected for Women pathway athlete');
});

test('Scenario I & §32.4–32.5 — Late bloomer gradual growth, scout disagreement, uncertainty narrowing, hidden prospect discovery & Sandbox Upgrades', () => {
  let state = createPathwayEcosystem('origin_late_bloomer');
  const userBefore = state.players[state.userPlayerId];
  const devBefore = state.development[state.userPlayerId];

  state = updateDevelopmentFocus(state, 'WING_3D', 'IQ_PLAYMAKING');
  const tick = applyDevelopmentTick(
    state.players[state.userPlayerId],
    state.development[state.userPlayerId],
    90,
    state.seasonLabel,
    state.currentDate,
    9001,
    24,
  );
  assert.ok(tick.updatedPlayer.overall >= userBefore.overall, 'Gradual progression works without huge random spike');
  assert.ok(tick.updatedPlayer.overall - userBefore.overall <= 4, 'Progression must remain realistic and bounded');

  // Scouting uncertainty narrows with higher sample size & scouts disagree via bias
  const lowSample = generateScoutReport(state.scouts[0], tick.updatedPlayer, tick.updatedProfile, 'Prep', 2, state.currentDate, 9002);
  const highSample = generateScoutReport(state.scouts[0], tick.updatedPlayer, tick.updatedProfile, 'Prep', 25, state.currentDate, 9002);
  assert.ok(highSample.confidencePct > lowSample.confidencePct, 'More observations improve scouting confidence');
  assert.ok(
    highSample.potentialRange[1] - highSample.potentialRange[0] <= lowSample.potentialRange[1] - lowSample.potentialRange[0],
    'Uncertainty band narrows with sample size',
  );

  const scoutB = generateScoutReport(state.scouts[2], tick.updatedPlayer, tick.updatedProfile, 'Prep', 8, state.currentDate, 9003);
  assert.notEqual(scoutB.scoutBias, lowSample.scoutBias, 'Scouts carry distinct evaluation biases');

  // Hidden Prospect Discovery
  const disc = discoverHiddenProspects(state, 9004);
  assert.ok(disc.discoveredIds.length >= 3, 'Must surface overlooked JUCO/D2/D3/NAIA/club sleepers');
  state = disc.nextState;

  // Watchlist persists by permanent ID & Scout assignment appends report
  state = toggleWatchlistPlayer(state, 'ai_p_04');
  assert.ok(state.watchlistPlayerIds.includes('ai_p_04'));
  const prevReportCount = state.scoutingReports.length;
  state = assignScoutToPlayer(state, state.scouts[1].id, 'ai_p_04', 9005);
  assert.equal(state.scoutingReports.length, prevReportCount + 1);

  // Unlimited Sandbox Attribute Upgrade remains preserved!
  state = applySandboxAttributeUpgrade(state, 'threePointShot', 97);
  assert.equal(state.players[state.userPlayerId].attributes.threePointShot, 97);
  assert.ok(devBefore.unlimitedSandboxUpgrades);
});

test('Scenario J & §32.1–32.3 — Autonomous multi-season AI careers, offer expiration, affiliation conflict blocking, & Save v5 JSON roundtrip', () => {
  let state = createPathwayEcosystem('origin_ranked_hs');

  // Advance 3 full seasons autonomously without user input
  state = advanceWorldCalendar(state, 'SEASON', 10001);
  state = advanceWorldCalendar(state, 'SEASON', 10002);
  state = advanceWorldCalendar(state, 'SEASON', 10003);

  const lifecycles = Object.values(state.aiLifecycles);
  assert.ok(lifecycles.some((l) => l.retired && l.postPlayingRole !== null), 'Aging veterans should retire into fictional staff roles');
  assert.ok(lifecycles.some((l) => l.careerMoves.length >= 2), 'AI prospects should independently transfer / promote across levels');

  // Expired offers cannot be accepted
  const expiredOffer = state.offers.find((o) => o.status === 'Expired');
  assert.ok(expiredOffer, 'Old offers must expire when world calendar advances');
  const expAttempt = respondToOpportunityOffer(state, expiredOffer.id, 'Accept');
  assert.equal(expAttempt.accepted, false, 'Expired offer acceptance must be rejected');

  // Affiliation overlap validator blocks simultaneous College + Standard NBA contract
  const conflict = validateAffiliationOverlap(
    [
      {
        id: 'a1',
        playerId: 'p1',
        organizationId: 'd2_nw_missouri',
        organizationName: 'NW Missouri St',
        level: 'NCAA_D2',
        competitionId: 'c1',
        competitionName: 'NCAA D2',
        rulesetId: 'NCAA_D2',
        startDate: '2025-10-15',
        endDate: null,
        jerseyNumber: 5,
        role: 'Lead Guard',
        contractStatus: 'Scholarship',
        status: 'Active',
      },
    ],
    {
      organizationId: 'nba_bos',
      level: 'NBA',
      contractStatus: 'StandardNBA',
      isSecondaryConcurrent: false,
    },
  );
  assert.equal(conflict.hasConflict, true, 'Simultaneous College + Standard NBA contract must be blocked');

  // Versioned Roster Import preview detects duplicate names without overwriting
  const preview = previewVersionedRosterImport(
    JSON.stringify({
      schemaVersion: 5,
      sourceLabel: 'Test Pack',
      players: [
        { id: 'brand_new_1', firstName: 'Kevon', lastName: 'Tate', position: 'SG' },
        { id: 'ai_p_02', firstName: 'Kevon', lastName: 'Tate', position: 'SG' },
      ],
    }),
    state.players,
  );
  assert.equal(preview.valid, true);
  assert.equal(preview.newPlayers, 1);
  assert.equal(preview.matchedExistingPlayers, 1);
  assert.equal(preview.potentialDuplicates.length, 1);

  // Save v5 lean JSON export/import roundtrip
  const exported = exportPathwayPersonalJson(state);
  const parsed = parseImportedPathwayJson(exported, state);
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.state?.saveVersion, 5);
  assert.equal(parsed.state?.userPlayerId, state.userPlayerId);
});
