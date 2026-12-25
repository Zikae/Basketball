import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { HIGH_SCHOOL_SEEDS, buildInitialHighSchoolTeams } from '../../src/data/highSchool/schools';
import { VERIFIED_HIGH_SCHOOL_PLAYERS, buildInitialHighSchoolPlayers } from '../../src/data/highSchool/rosters';
import { HIGH_SCHOOL_EXTERNAL_RANKINGS } from '../../src/data/highSchool/rankings';
import { generateHighSchoolSchedule } from '../../src/engine/global/globalSeasonEngine';
import {
  auditHighSchoolScheduleGeography,
  buildOpponentPoolForSchool,
  getSchoolScheduleGeographySummary,
  validateHighSchoolSchedule,
} from '../../src/engine/highSchool/highSchoolScheduleEngine';
import {
  buildHighSchoolDatabaseAuditReport,
  HIGH_SCHOOL_PRE_PART9_BASELINE,
} from '../../src/data/highSchool/researchLedger';
import {
  areStatesAdjacent,
  estimateTravelMilesBetweenSchools,
  getSchoolCoordinates,
  projectUSCoordinateToSvg,
} from '../../src/engine/highSchool/schoolGeographyService';

const teams = buildInitialHighSchoolTeams();
const players = buildInitialHighSchoolPlayers(teams);
const schedule = generateHighSchoolSchedule(2026, teams);
const audit = auditHighSchoolScheduleGeography(schedule, teams);
const validation = validateHighSchoolSchedule(schedule, teams);

test('1. High school database has zero duplicate IDs, covers all 51 jurisdictions with multi-school networks, and preserves original school IDs', () => {
  const ids = HIGH_SCHOOL_SEEDS.map((s) => s.id);
  const uniqueIds = new Set(ids);
  assert.equal(uniqueIds.size, ids.length, 'Expected zero duplicate school IDs');
  assert.ok(ids.length >= 200, `Expected >= 200 real verified schools, got ${ids.length}`);

  const byState: Record<string, number> = {};
  for (const t of Object.values(teams)) {
    byState[t.stateCode] = (byState[t.stateCode] ?? 0) + 1;
    assert.ok(t.coordinates && Number.isFinite(t.coordinates.lat), `Missing coordinates for ${t.id}`);
    assert.ok(t.programType, `Missing programType for ${t.id}`);
  }
  assert.equal(Object.keys(byState).length, 51, 'All 50 states + DC must be covered');
  for (const [st, count] of Object.entries(byState)) {
    assert.ok(count >= 2, `State ${st} should have >= 2 real schools for local scheduling, got ${count}`);
  }

  // Legacy school IDs preserved + Gonzaga coach repaired
  assert.ok(teams['hs_sierra_canyon_ca']);
  assert.ok(teams['hs_montverde_fl']);
  assert.ok(teams['hs_duncanville_tx']);
  assert.ok(teams['hs_east_anchorage_ak']);
  assert.ok(teams['hs_punahou_hi']);
  assert.equal(teams['hs_gonzaga_dc'].headCoach, 'Keith Urgo');
});

test('2. Verified real 2025-26 rosters enforce strict provenance honesty and zero fabrication', () => {
  const realPlayers = Object.values(players).filter((p) => p.dataProvenance === 'verified_real');
  const simPlayers = Object.values(players).filter((p) => p.dataProvenance !== 'verified_real');

  assert.equal(realPlayers.length, VERIFIED_HIGH_SCHOOL_PLAYERS.length);
  assert.ok(realPlayers.length >= 250, `Expected >= 250 verified real players, got ${realPlayers.length}`);

  for (const p of realPlayers) {
    assert.ok(p.sourceUrl && p.sourceUrl.startsWith('https://'), `Verified player ${p.id} missing sourceUrl`);
    assert.equal(p.ratingContext, 'HS_SIM_OVR');
    assert.equal(p.attributesProvenance, 'derived_estimate');
    assert.ok(teams[p.teamId], `Verified player ${p.id} references unknown school ${p.teamId}`);
  }

  for (const p of simPlayers) {
    assert.equal(p.dataProvenance, 'generated_fictional');
    assert.equal(p.dataStatus, 'GENERATED_SIMULATION');
  }

  // Every school has at least a playable 10-man rotation
  const countBySchool: Record<string, number> = {};
  for (const p of Object.values(players)) {
    countBySchool[p.teamId] = (countBySchool[p.teamId] ?? 0) + 1;
  }
  for (const t of Object.values(teams)) {
    assert.ok((countBySchool[t.id] ?? 0) >= 10, `School ${t.id} should have >= 10 players`);
    if (t.verifiedRosterCount >= 10) {
      assert.equal(t.rosterCompleteness, 'COMPLETE_VERIFIED');
      assert.equal(t.rosterAuditStatus, 'verified_complete');
    } else if (t.verifiedRosterCount > 0) {
      assert.equal(t.rosterCompleteness, 'ROSTER_VERIFIED_PARTIAL_FIELDS');
      assert.equal(t.rosterAuditStatus, 'verified_partial');
    } else {
      assert.equal(t.rosterCompleteness, 'ROSTER_UNAVAILABLE');
      assert.equal(t.rosterAuditStatus, 'roster_unavailable');
    }
  }
});

test('3. External rankings are strictly separated from estimated internal ratings with provider, season, date, and source URL', () => {
  const rankedIds = Object.keys(HIGH_SCHOOL_EXTERNAL_RANKINGS);
  assert.ok(rankedIds.length >= 30, `Expected >= 30 ranked schools, got ${rankedIds.length}`);
  for (const schoolId of rankedIds) {
    assert.ok(teams[schoolId], `External ranking references unknown school ${schoolId}`);
    const entries = HIGH_SCHOOL_EXTERNAL_RANKINGS[schoolId];
    assert.ok(entries.length >= 1);
    for (const r of entries) {
      assert.ok(r.provider.length > 0);
      assert.ok(r.season.includes('2025'));
      assert.ok(r.asOfDate.length >= 8);
      assert.ok(r.sourceUrl.startsWith('https://'));
      assert.ok(r.rank >= 1 && r.rank <= 50);
    }
  }
});

test('4. Schedule validation passes all 6 geographic and conflict integrity checks with zero violations', () => {
  assert.equal(validation.selfPlayViolations, 0, 'Expected 0 self-play violations');
  assert.equal(validation.sameDayConflicts, 0, 'Expected 0 same-day conflicts');
  assert.equal(validation.impossibleBackToBacks, 0, `Expected 0 impossible back-to-backs: ${validation.issues.join('; ')}`);
  assert.equal(validation.unexplainedLongDistanceGames, 0, 'Expected 0 unexplained long-distance games');
  assert.equal(validation.isValid, true, 'Full schedule validation must pass');

  // Dramatic improvement over pre-Part 9 baseline (2.3% same-state)
  assert.ok(
    audit.overall.sameStatePct > HIGH_SCHOOL_PRE_PART9_BASELINE.sameStatePct + 40,
    `Expected massive same-state jump over 2.3% baseline, got ${audit.overall.sameStatePct}%`,
  );
  assert.ok(
    audit.overall.borderingOrSameStatePct >= 90,
    `Expected >= 90% same-or-bordering-state overall, got ${audit.overall.borderingOrSameStatePct}%`,
  );
  assert.ok(
    audit.traditionalSchools.borderingOrSameStatePct >= 95,
    `Expected >= 95% same-or-bordering-state for traditional schools, got ${audit.traditionalSchools.borderingOrSameStatePct}%`,
  );
  assert.equal(audit.overall.longDistanceWithEventReasonPct, 100);
});

test('5. All 10 representative high-school archetypes produce geographically realistic schedules', () => {
  // 1. Alaska Traditional (Cook Inlet Conference) — 100% in-state
  const ak = getSchoolScheduleGeographySummary('hs_east_anchorage_ak', schedule, teams);
  assert.equal(ak.sameStatePct, 100, `East Anchorage AK must be 100% in-state, got ${ak.sameStatePct}%`);
  assert.ok(ak.districtGames >= 12);
  assert.ok(ak.avgTravelMiles <= 30);

  // 2. Hawaii ILH Private — 100% in-state
  const hi = getSchoolScheduleGeographySummary('hs_punahou_hi', schedule, teams);
  assert.equal(hi.sameStatePct, 100, `Punahou HI must be 100% in-state, got ${hi.sameStatePct}%`);
  assert.ok(hi.districtGames >= 10);
  assert.ok(hi.avgTravelMiles <= 30);

  // 3. Texas Traditional Public (UIL District 11-6A)
  const tx = getSchoolScheduleGeographySummary('hs_duncanville_tx', schedule, teams);
  assert.ok(tx.sameStatePct >= 80, `Duncanville TX should be >=80% same-state, got ${tx.sameStatePct}%`);
  assert.ok(tx.districtGames >= 10);

  // 4. Rural Small-Town Local District (Indiana PLAC)
  const rural = getSchoolScheduleGeographySummary('hs_springs_valley_in', schedule, teams);
  assert.ok(rural.sameStatePct >= 85, `Springs Valley IN should be >=85% same-state, got ${rural.sameStatePct}%`);
  assert.ok(rural.districtGames >= 10);
  assert.equal(rural.longDistanceShowcaseGames, 0);
  assert.ok(rural.avgTravelMiles <= 120);

  // 5. California Mission League Regional Private
  const ca = getSchoolScheduleGeographySummary('hs_sierra_canyon_ca', schedule, teams);
  assert.ok(ca.sameStatePct >= 80, `Sierra Canyon CA should be >=80% same-state, got ${ca.sameStatePct}%`);
  assert.ok(ca.districtGames >= 10);

  // 6. Florida Traditional State-Association Power
  const fl = getSchoolScheduleGeographySummary('hs_calvary_christian_fl', schedule, teams);
  assert.ok(fl.sameStatePct >= 75, `Calvary Christian FL should be >=75% same-state, got ${fl.sameStatePct}%`);

  // 7. DMV WCAC Regional Private League (VA/DC/MD)
  const wcac = getSchoolScheduleGeographySummary('hs_paul_vi_va', schedule, teams);
  assert.ok(wcac.districtGames >= 12, `Paul VI VA should play heavy WCAC slate, got ${wcac.districtGames}`);
  assert.ok(wcac.avgTravelMiles <= 250);

  // 8. Midwest Public Power (Chicago Public League)
  const il = getSchoolScheduleGeographySummary('hs_simeon_il', schedule, teams);
  assert.ok(il.sameStatePct >= 60);
  assert.ok(il.sameStateGames + il.borderingStateGames >= il.totalGames - 2);

  // 9. National Prep Academy (Montverde FL — EYBL Scholastic)
  const mva = getSchoolScheduleGeographySummary('hs_montverde_fl', schedule, teams);
  assert.equal(teams['hs_montverde_fl'].programType, 'National Prep Academy');
  assert.ok(mva.longDistanceShowcaseGames >= 8, 'Montverde Academy should play national prep circuit/showcase schedule');

  // 10. Northeast National Prep (Brewster Academy NH — EYBL Scholastic)
  const brew = getSchoolScheduleGeographySummary('hs_brewster_nh', schedule, teams);
  assert.equal(teams['hs_brewster_nh'].programType, 'National Prep Academy');
  assert.ok(brew.longDistanceShowcaseGames >= 8);
});

test('6. Geography projection, distance calculations, opponent pools, and persistent research ledger JSON are valid', () => {
  // Border adjacency checks
  assert.equal(areStatesAdjacent('TX', 'OK'), true);
  assert.equal(areStatesAdjacent('TX', 'ME'), false);
  assert.equal(areStatesAdjacent('AK', 'WA'), false);

  // Distance sanity
  const distAnchorageToMiami = estimateTravelMilesBetweenSchools(
    teams['hs_east_anchorage_ak'],
    teams['hs_columbus_fl'],
  );
  assert.ok(distAnchorageToMiami > 3500, `Expected >3500 mi AK->FL, got ${distAnchorageToMiami}`);

  // SVG projections map AK/HI to dedicated insets and mainland to mainland
  const akPt = projectUSCoordinateToSvg(
    getSchoolCoordinates(teams['hs_east_anchorage_ak']).lat,
    getSchoolCoordinates(teams['hs_east_anchorage_ak']).lng,
    'AK',
  );
  const hiPt = projectUSCoordinateToSvg(
    getSchoolCoordinates(teams['hs_punahou_hi']).lat,
    getSchoolCoordinates(teams['hs_punahou_hi']).lng,
    'HI',
  );
  const txPt = projectUSCoordinateToSvg(
    getSchoolCoordinates(teams['hs_duncanville_tx']).lat,
    getSchoolCoordinates(teams['hs_duncanville_tx']).lng,
    'TX',
  );
  assert.equal(akPt.inset, 'AK');
  assert.equal(hiPt.inset, 'HI');
  assert.equal(txPt.inset, 'mainland');

  // Opponent pool for East Anchorage only includes Alaska schools
  const akPool = buildOpponentPoolForSchool(teams['hs_east_anchorage_ak'], Object.values(teams));
  assert.ok(akPool.length >= 6);
  assert.ok(akPool.every((c) => c.opponent.stateCode === 'AK'));

  // Research ledger report & persistent JSON file exist and match
  const report = buildHighSchoolDatabaseAuditReport(teams, schedule);
  assert.equal(report.totalSchools, HIGH_SCHOOL_SEEDS.length);
  assert.equal(report.verifiedPlayers, VERIFIED_HIGH_SCHOOL_PLAYERS.length);

  const ledgerPath = path.resolve(process.cwd(), 'data/research/high-school-research-ledger.json');
  assert.ok(fs.existsSync(ledgerPath), 'Expected data/research/high-school-research-ledger.json to exist');
  const parsed = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
  assert.equal(parsed.current.totalSchools, report.totalSchools);
  assert.equal(parsed.current.verifiedPlayers, report.verifiedPlayers);
});
