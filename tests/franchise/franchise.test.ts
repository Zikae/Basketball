import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInitialCollegeTeams } from '../../src/data/college/schools';
import { createFranchiseSave } from '../../src/engine/franchise/franchiseInitializer';
import {
  exportFranchiseJson,
  parseImportedFranchiseJson,
} from '../../src/services/saves/franchiseSaveManager';
import {
  updateDepthChartAction,
  updateTeamTacticsAction,
  runTrainingCampAction,
  hireStaffMemberAction,
} from '../../src/engine/franchise/franchiseTacticsAndRoster';
import {
  computeTeamCapSnapshot,
  findTradesForPlayerAction,
  getTeamRosterPlayers,
  makeDraftSelectionAction,
  NBA_CBA,
  negotiateContractExtensionAction,
  proposeTradeAction,
  runNBADraftLotteryAction,
  runPrivateWorkoutAction,
  simRemainingDraftAction,
  submitFreeAgentOfferAction,
  validateTradeLegality,
  waiveOrBuyoutPlayerAction,
} from '../../src/engine/franchise/franchiseTransactionsEngine';
import {
  COLLEGE_SCHOLARSHIP_CAP,
  checkIntlRosterCompliance,
  executeIntlTransferBuyoutAction,
  getCollegeScholarshipSummary,
  performCollegeRecruitAction,
  promoteIntlAcademyProspectAction,
} from '../../src/engine/franchise/franchiseCollegeIntlEngine';
import {
  advanceFacilityUpgrades,
  autoCompleteExpansionDraftAction,
  autoCompleteFantasyDraftAction,
  computeFinancialSummary,
  makeExpansionDraftSelectionAction,
  recordHomeGameBusinessImpact,
  relocateOrRebrandTeamAction,
  updateTicketPricingAction,
  upgradeFacilityAction,
} from '../../src/engine/franchise/franchiseBusinessSandboxEngine';
import {
  advanceToNextFranchiseSeason,
  simFranchiseDays,
  simFranchiseFullPostseason,
  simFranchiseSingleGame,
  simRemainingRegularSeason,
} from '../../src/engine/franchise/franchiseSeasonEngine';
import { simulateBasketballGame, createSeededRng } from '../../src/engine/simulation/matchEngine';
import { FREE_AGENT_TEAM_ID } from '../../src/engine/franchise/franchiseHelpers';
import { FranchiseState } from '../../src/types/franchise';

const ALL_COLLEGES = Object.values(buildInitialCollegeTeams());
const COLLEGE_1_ID = ALL_COLLEGES.find((c) => c.commonName.toLowerCase().includes('duke'))?.id ?? ALL_COLLEGES[0].id;
const COLLEGE_2_ID = ALL_COLLEGES.find((c) => c.commonName.toLowerCase().includes('north carolina'))?.id ?? ALL_COLLEGES[1].id;
const COLLEGE_3_ID = ALL_COLLEGES.find((c) => c.commonName.toLowerCase().includes('kansas'))?.id ?? ALL_COLLEGES[2].id;

function assertUniquePlayerIdsAndConsistentRosters(state: FranchiseState, label: string) {
  const seenIds = new Set<string>();
  const players = Object.values(state.players);
  assert.ok(players.length > 100, `${label}: expected >100 players in world`);

  for (const p of players) {
    assert.ok(!seenIds.has(p.id), `${label}: duplicate player ID ${p.id}`);
    seenIds.add(p.id);
    assert.ok(Number.isFinite(p.overall) && p.overall >= 40 && p.overall <= 99, `${label}: invalid OVR for ${p.id}: ${p.overall}`);
    assert.ok(Number.isFinite(p.age) && p.age >= 15 && p.age <= 55, `${label}: invalid age for ${p.id}: ${p.age}`);
  }

  const dc = state.depthCharts[state.controlledTeamId];
  assert.ok(dc, `${label}: controlled team must have a depth chart`);
  const teamIds = new Set(getTeamRosterPlayers(state, state.controlledTeamId).map((p) => p.id));
  assert.ok(teamIds.size >= 5, `${label}: controlled team must have at least 5 players (got ${teamIds.size})`);
  const starterValues = Object.values(dc.starters).filter(Boolean);
  assert.equal(starterValues.length, 5, `${label}: depth chart must assign 5 starters`);
  for (const sid of starterValues) {
    assert.ok(teamIds.has(sid), `${label}: starter ${sid} must be on controlled team roster`);
  }
}

test('1. Franchise creation & JSON export/import roundtrip across NBA, NCAA, and International modes', () => {
  const nba = createFranchiseSave({
    slotId: 1,
    saveName: 'Celtics Dynasty',
    managerName: 'Jordan Vance',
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
    scoutingFogOfWar: true,
    seed: 101,
  });

  assertUniquePlayerIdsAndConsistentRosters(nba, 'NBA Init');
  assert.equal(Object.keys(nba.nbaTeams).length, 30);
  assert.ok(nba.schedule.length >= 1200, `Expected full 30-team NBA schedule (~1230 games), got ${nba.schedule.length}`);
  assert.ok(nba.draftClass.length >= 45, 'Expected realistic NBA draft class');

  const json = exportFranchiseJson(nba);
  const parsed = parseImportedFranchiseJson(json);
  assert.equal(parsed.error, undefined);
  assert.ok(parsed.state);
  assert.equal(parsed.state.controlledTeamId, 'nba_bos');
  assert.equal(parsed.state.saveName, 'Celtics Dynasty');
  assert.equal(Object.keys(parsed.state.players).length, Object.keys(nba.players).length);

  const ncaa = createFranchiseSave({
    slotId: 2,
    saveName: 'Duke Blue Devils Program',
    managerName: 'Coach Carter',
    mode: 'COLLEGE_PROGRAM',
    role: 'ATHLETIC_DIRECTOR',
    scenario: 'START_TODAY',
    activeLeague: 'NCAA',
    teamId: COLLEGE_1_ID,
    difficulty: 'Standard',
    philosophy: 'Draft and Develop',
    strictSalaryCap: false,
    strictRosterRules: true,
    injuriesEnabled: true,
    scoutingFogOfWar: true,
    seed: 202,
  });
  assertUniquePlayerIdsAndConsistentRosters(ncaa, 'NCAA Init');
  assert.ok(ncaa.collegeRecruits.length >= 30, 'Expected NCAA recruit pool');

  const intl = createFranchiseSave({
    slotId: 3,
    saveName: 'Real Madrid Baloncesto',
    managerName: 'Pablo Reyes',
    mode: 'INTL_CLUB',
    role: 'SPORTING_DIRECTOR',
    scenario: 'START_TODAY',
    activeLeague: 'INTL',
    teamId: 'club_real_madrid_es',
    difficulty: 'Standard',
    philosophy: 'International Talent Pipeline',
    strictSalaryCap: false,
    strictRosterRules: true,
    injuriesEnabled: true,
    scoutingFogOfWar: true,
    seed: 303,
  });
  assertUniquePlayerIdsAndConsistentRosters(intl, 'INTL Init');
  assert.ok(Object.keys(intl.intlClubs).length >= 50);
  assert.ok(intl.intlAcademyProspects.length >= 6);
});

test('2. Coaching tactics measurably change game simulation output (Five-Out 3PA vs Post-Centric 3PA)', () => {
  const nba = createFranchiseSave({
    slotId: 1,
    saveName: 'Tactics Proof',
    managerName: 'Coach Test',
    mode: 'NBA_FRANCHISE',
    role: 'HEAD_COACH',
    scenario: 'START_TODAY',
    activeLeague: 'NBA',
    teamId: 'nba_bos',
    difficulty: 'Standard',
    philosophy: 'Pace and Space',
    strictSalaryCap: true,
    strictRosterRules: true,
    injuriesEnabled: false,
    scoutingFogOfWar: false,
    seed: 404,
  });

  const bosRoster = getTeamRosterPlayers(nba, 'nba_bos');
  const lalRoster = getTeamRosterPlayers(nba, 'nba_lal');
  const bosTeam = nba.nbaTeams['nba_bos'];
  const lalTeam = nba.nbaTeams['nba_lal'];

  const fiveOutProfile = {
    ...nba.tactics['nba_bos'],
    offensiveSystem: 'Five-Out' as const,
    pace: 85,
    threePointEmphasis: 95,
    rimPressure: 25,
    midRangeFrequency: 15,
  };
  const postCentricProfile = {
    ...nba.tactics['nba_bos'],
    offensiveSystem: 'Post-Centric' as const,
    pace: 30,
    threePointEmphasis: 20,
    rimPressure: 95,
    midRangeFrequency: 55,
  };

  let fiveOut3paRatioSum = 0;
  let post3paRatioSum = 0;
  const trials = 16;

  for (let i = 0; i < trials; i++) {
    const rngA = createSeededRng(7000 + i);
    const boxA = simulateBasketballGame({
      gameId: `tactics_fiveout_${i}`,
      date: '2025-11-10',
      league: 'NBA',
      competitionType: 'Regular',
      home: {
        teamId: 'nba_bos',
        name: bosTeam.fullName,
        abbr: bosTeam.abbr,
        roster: bosRoster,
        coachingStyle: bosTeam.coachingStyle,
        pace: bosTeam.pace,
        tacticalProfile: fiveOutProfile,
      },
      away: {
        teamId: 'nba_lal',
        name: lalTeam.fullName,
        abbr: lalTeam.abbr,
        roster: lalRoster,
        coachingStyle: lalTeam.coachingStyle,
        pace: lalTeam.pace,
        tacticalProfile: nba.tactics['nba_lal'],
      },
      rng: rngA,
    });

    const rngB = createSeededRng(7000 + i);
    const boxB = simulateBasketballGame({
      gameId: `tactics_post_${i}`,
      date: '2025-11-10',
      league: 'NBA',
      competitionType: 'Regular',
      home: {
        teamId: 'nba_bos',
        name: bosTeam.fullName,
        abbr: bosTeam.abbr,
        roster: bosRoster,
        coachingStyle: bosTeam.coachingStyle,
        pace: bosTeam.pace,
        tacticalProfile: postCentricProfile,
      },
      away: {
        teamId: 'nba_lal',
        name: lalTeam.fullName,
        abbr: lalTeam.abbr,
        roster: lalRoster,
        coachingStyle: lalTeam.coachingStyle,
        pace: lalTeam.pace,
        tacticalProfile: nba.tactics['nba_lal'],
      },
      rng: rngB,
    });

    fiveOut3paRatioSum += boxA.home.tpa / Math.max(1, boxA.home.fga);
    post3paRatioSum += boxB.home.tpa / Math.max(1, boxB.home.fga);
  }

  const avgFiveOutRatio = fiveOut3paRatioSum / trials;
  const avgPostRatio = post3paRatioSum / trials;
  assert.ok(
    avgFiveOutRatio > avgPostRatio + 0.06,
    `Expected Five-Out 3PA ratio (${avgFiveOutRatio.toFixed(3)}) to exceed Post-Centric (${avgPostRatio.toFixed(3)}) by > 0.06`,
  );

  // Depth chart + tactics + training camp + staff actions mutate cleanly
  let updated = updateTeamTacticsAction(nba, 'nba_bos', { offensiveSystem: 'Five-Out', pace: 84 });
  assert.equal(updated.tactics['nba_bos'].offensiveSystem, 'Five-Out');
  updated = updateDepthChartAction(updated, 'nba_bos', (dc) => ({ ...dc }));
  assert.ok(updated.lineupOverrides['nba_bos']);
  assert.equal(updated.lineupOverrides['nba_bos'].starterIds.length, 5);
  updated = runTrainingCampAction(updated, 'Shooting', 'Moderate');
  assert.equal(updated.trainingCampDone, true);

  const freeStaff = Object.values(updated.staff).filter((s) => s.teamId === null);
  assert.ok(freeStaff.length > 0, 'Expected free-agent staff candidates');
  const candidateId = freeStaff[0].id;
  updated = hireStaffMemberAction(updated, candidateId);
  assert.equal(updated.staff[candidateId].teamId, 'nba_bos');
});

test('3. NBA CBA cap snapshot, extensions, waivers, trade validation, scouting, lottery, draft & free agency', () => {
  let state = createFranchiseSave({
    slotId: 1,
    saveName: 'CBA & Ops Test',
    managerName: 'Sam Presti Sim',
    mode: 'NBA_FRANCHISE',
    role: 'GM_ONLY',
    scenario: 'START_TODAY',
    activeLeague: 'NBA',
    teamId: 'nba_okc',
    difficulty: 'Realistic Front Office',
    philosophy: 'Draft and Develop',
    strictSalaryCap: true,
    strictRosterRules: true,
    injuriesEnabled: true,
    scoutingFogOfWar: true,
    seed: 505,
  });

  const cap = computeTeamCapSnapshot(state, 'nba_okc');
  assert.equal(NBA_CBA.SALARY_CAP_M, 154.6);
  assert.ok(cap.payrollM > 50, `Expected realistic NBA payroll > $50M, got ${cap.payrollM}`);
  assert.ok(['Under Cap', 'Over Cap', 'Luxury Tax', 'First Apron', 'Second Apron'].includes(cap.apronStatusLabel));

  const roster = getTeamRosterPlayers(state, 'nba_okc').sort((a, b) => a.overall - b.overall);
  const benchPlayer = roster[0];
  const starPlayer = roster[roster.length - 1];

  // Extension negotiation
  const extRes = negotiateContractExtensionAction(state, starPlayer.id, 42, 4);
  state = extRes.state;
  assert.ok(typeof extRes.message === 'string' && extRes.message.length > 0);

  // Waiver with strictRosterRules enforces minimum roster floor, then succeeds when roster exceeds floor
  const strictWaive = waiveOrBuyoutPlayerAction(state, benchPlayer.id, true);
  if (!strictWaive.ok) {
    assert.ok(strictWaive.message.toLowerCase().includes('minimum'));
    state.settings.strictRosterRules = false;
    const waiveRes = waiveOrBuyoutPlayerAction(state, benchPlayer.id, true);
    assert.equal(waiveRes.ok, true);
    state = waiveRes.state;
  } else {
    state = strictWaive.state;
  }
  assert.equal(state.players[benchPlayer.id].teamId, FREE_AGENT_TEAM_ID);
  assert.ok(state.freeAgentIds.includes(benchPlayer.id));

  // Trade Finder returns valid trade proposals
  const tradeTarget = getTeamRosterPlayers(state, 'nba_okc').sort((a, b) => b.overall - a.overall)[2];
  const finderPackages = findTradesForPlayerAction(state, tradeTarget.id);
  assert.ok(Array.isArray(finderPackages));

  // Trade validation blocks illegal empty trade
  const emptyVal = validateTradeLegality(state, 'nba_okc', 'nba_lal', [], [], [], []);
  assert.equal(emptyVal.legal, false);

  // Propose a realistic trade to another team
  const lalRoster = getTeamRosterPlayers(state, 'nba_lal').sort((a, b) => a.overall - b.overall);
  const okcPiece = getTeamRosterPlayers(state, 'nba_okc').find((p) => (p.contract?.annualSalaryM ?? 0) >= 4) ?? tradeTarget;
  const lalPiece =
    lalRoster.find(
      (p) => Math.abs((p.contract?.annualSalaryM ?? 0) - (okcPiece.contract?.annualSalaryM ?? 0)) <= 4,
    ) ?? lalRoster[0];
  const propRes = proposeTradeAction(state, 'nba_lal', [okcPiece.id], [lalPiece.id], [], []);
  assert.ok(propRes.proposal.id);
  state = propRes.state;

  // Scouting private workout reduces fog-of-war uncertainty & marks workoutCompleted
  const topProspect = state.draftClass[0];
  const beforeSpread = topProspect.estimatedOvrMax - topProspect.estimatedOvrMin;
  state = runPrivateWorkoutAction(state, topProspect.playerId);
  const afterProspect = state.draftClass.find((p) => p.playerId === topProspect.playerId)!;
  assert.equal(afterProspect.workoutCompleted, true);
  assert.ok(afterProspect.estimatedOvrMax - afterProspect.estimatedOvrMin <= beforeSpread);

  // Draft Lottery + full 2-round NBA draft produces unique picks & adds drafted players to world
  state = runNBADraftLotteryAction(state);
  assert.equal(state.stage, 'OFFSEASON_DRAFT');
  assert.equal(state.draftOrder.length, 60);
  const pick1Prospect = state.draftClass[0];
  state = makeDraftSelectionAction(state, pick1Prospect.playerId);
  state = simRemainingDraftAction(state);
  assert.equal(state.draftResults.length, 60);
  const draftedIds = new Set(state.draftResults.map((r) => r.playerId));
  assert.equal(draftedIds.size, 60, 'All 60 drafted prospects must be unique');

  // Free agency signing removes player from freeAgentIds and adds to team
  const faId = state.freeAgentIds[0];
  if (faId) {
    const faOffer = submitFreeAgentOfferAction(state, faId, 18, 2, 'Sixth Man');
    state = faOffer.state;
    if (faOffer.signed) {
      assert.equal(state.players[faId].teamId, 'nba_okc');
      assert.ok(!state.freeAgentIds.includes(faId));
    }
  }
  assertUniquePlayerIdsAndConsistentRosters(state, 'NBA Post-Ops');
});

test('4. College recruiting, scholarship cap & International compliance, buyouts, and academy promotion', () => {
  // COLLEGE
  let ncaa = createFranchiseSave({
    slotId: 2,
    saveName: 'UNC Program',
    managerName: 'Coach Dean',
    mode: 'COLLEGE_PROGRAM',
    role: 'ATHLETIC_DIRECTOR',
    scenario: 'START_TODAY',
    activeLeague: 'NCAA',
    teamId: COLLEGE_2_ID,
    difficulty: 'Standard',
    philosophy: 'Draft and Develop',
    strictSalaryCap: false,
    strictRosterRules: true,
    injuriesEnabled: true,
    scoutingFogOfWar: true,
    seed: 606,
  });

  const schol = getCollegeScholarshipSummary(ncaa, COLLEGE_2_ID);
  assert.equal(schol.scholarshipCap, COLLEGE_SCHOLARSHIP_CAP);
  assert.ok(schol.activeRosterCount >= 5, `Expected activeRosterCount >= 5, got ${schol.activeRosterCount}`);

  const recruit = ncaa.collegeRecruits.find((r) => !r.committedSchoolId)!;
  const offerRes = performCollegeRecruitAction(ncaa, recruit.id, 'OFFER_SCHOLARSHIP');
  ncaa = offerRes.state;
  const updatedRecruit = ncaa.collegeRecruits.find((r) => r.id === recruit.id)!;
  assert.equal(updatedRecruit.scholarshipOffered, true);

  // INTERNATIONAL
  let intl = createFranchiseSave({
    slotId: 3,
    saveName: 'Olympiacos BC',
    managerName: 'Giorgos Sim',
    mode: 'INTL_CLUB',
    role: 'SPORTING_DIRECTOR',
    scenario: 'START_TODAY',
    activeLeague: 'INTL',
    teamId: 'club_olympiacos_gr',
    difficulty: 'Standard',
    philosophy: 'International Talent Pipeline',
    strictSalaryCap: false,
    strictRosterRules: true,
    injuriesEnabled: true,
    scoutingFogOfWar: true,
    seed: 707,
  });

  const compliance = checkIntlRosterCompliance(intl, 'club_olympiacos_gr');
  assert.ok(compliance.domesticCount + compliance.foreignCount >= 5);
  assert.ok(compliance.minDomesticPlayers >= 0);

  // Promote academy prospect
  const acad = intl.intlAcademyProspects.find((p) => p.clubId === 'club_olympiacos_gr' && !p.promoted);
  assert.ok(acad, 'Expected at least one youth academy prospect for controlled international club');
  const prevRosterLen = getTeamRosterPlayers(intl, 'club_olympiacos_gr').length;
  const promRes = promoteIntlAcademyProspectAction(intl, acad!.id);
  assert.equal(promRes.ok, true);
  intl = promRes.state;
  assert.equal(getTeamRosterPlayers(intl, 'club_olympiacos_gr').length, prevRosterLen + 1);

  // Transfer buyout from another international club
  const targetIntlPlayer = Object.values(intl.players).find(
    (p) => p.league === 'INTL' && p.teamId !== 'club_olympiacos_gr' && p.teamId !== FREE_AGENT_TEAM_ID && p.overall <= 78,
  );
  assert.ok(targetIntlPlayer);
  intl.finances['club_olympiacos_gr'].cashBalanceM = 50;
  intl.finances['club_olympiacos_gr'].transferBudgetM = 25;
  const buyRes = executeIntlTransferBuyoutAction(intl, targetIntlPlayer!.id, 4.5, 1.8);
  assert.equal(buyRes.ok, true, buyRes.message);
  intl = buyRes.state;
  assert.equal(intl.players[targetIntlPlayer!.id].teamId, 'club_olympiacos_gr');
});

test('5. Business finances, attendance bounds, facility upgrades, Expansion Draft, Fantasy Draft & Relocation', () => {
  let state = createFranchiseSave({
    slotId: 1,
    saveName: 'Business Ops',
    managerName: 'Owner Test',
    mode: 'NBA_FRANCHISE',
    role: 'OWNER_GOVERNOR',
    scenario: 'START_TODAY',
    activeLeague: 'NBA',
    teamId: 'nba_nyk',
    difficulty: 'Standard',
    philosophy: 'Financial Flexibility',
    strictSalaryCap: true,
    strictRosterRules: true,
    injuriesEnabled: true,
    scoutingFogOfWar: true,
    seed: 808,
  });

  state = updateTicketPricingAction(state, 145, 520);
  const finBefore = state.finances['nba_nyk'];
  assert.equal(finBefore.ticketPriceAvg, 145);
  assert.equal(finBefore.premiumSeatPrice, 520);

  // Home game attendance strictly <= arenaCapacity
  recordHomeGameBusinessImpact(state, 'nba_nyk', true, true);
  const finAfterGame = state.finances['nba_nyk'];
  assert.equal(finAfterGame.homeGamesPlayed, 1);
  assert.ok(
    finAfterGame.seasonAttendanceTotal <= finAfterGame.arenaCapacity,
    `Attendance (${finAfterGame.seasonAttendanceTotal}) must not exceed capacity (${finAfterGame.arenaCapacity})`,
  );

  // Financial summary P&L reconciles
  const summary = computeFinancialSummary(state, 'nba_nyk');
  assert.ok(
    Math.abs(summary.netOperatingIncomeM - (summary.totalRevenueM - summary.totalExpensesM)) < 0.05,
    'Net operating income must equal total revenue minus total expenses',
  );

  // Facility upgrade deducts cash & completes after advancing days
  state.finances['nba_nyk'].cashBalanceM = 120;
  const fac = state.finances['nba_nyk'].facilities[0];
  const prevLvl = fac.level;
  const upg = upgradeFacilityAction(state, fac.id);
  assert.equal(upg.ok, true);
  state = upg.state;
  assert.ok(state.finances['nba_nyk'].cashBalanceM < 120);
  advanceFacilityUpgrades(state, 200);
  assert.equal(state.finances['nba_nyk'].facilities[0].level, prevLvl + 1);

  // Relocation & Rebrand
  state = relocateOrRebrandTeamAction(state, {
    city: 'Seattle',
    name: 'SuperSonics',
    abbr: 'SEA',
    primaryColor: '#00653A',
    secondaryColor: '#FFC200',
    arena: 'Climate Pledge Arena',
    arenaCapacity: 18300,
    marketSize: 'Large',
  });
  assert.equal(state.nbaTeams['nba_nyk'].city, 'Seattle');
  assert.equal(state.nbaTeams['nba_nyk'].abbr, 'SEA');

  // Expansion Franchise: 31st team created & expansion draft completes with valid roster
  let exp = createFranchiseSave({
    slotId: 4,
    saveName: 'Las Vegas Outlaws Expansion',
    managerName: 'Expansion GM',
    mode: 'EXPANSION_FRANCHISE',
    role: 'FULL_CONTROL',
    scenario: 'EXPANSION_CHALLENGE',
    activeLeague: 'NBA',
    teamId: 'EXP',
    difficulty: 'Standard',
    philosophy: 'Youth Movement',
    strictSalaryCap: true,
    strictRosterRules: true,
    injuriesEnabled: true,
    scoutingFogOfWar: true,
    seed: 909,
    expansionTeam: {
      city: 'Las Vegas',
      name: 'Outlaws',
      abbr: 'LVO',
      conference: 'West',
      division: 'Pacific',
      primaryColor: '#C59B27',
      secondaryColor: '#111827',
      arena: 'Vegas Strip Arena',
      arenaCapacity: 19200,
    },
  });
  assert.equal(Object.keys(exp.nbaTeams).length, 31);
  assert.ok(exp.expansionDraft?.active);
  const firstExposed = exp.expansionDraft!.exposedPlayerIds[0];
  exp = makeExpansionDraftSelectionAction(exp, firstExposed);
  exp = autoCompleteExpansionDraftAction(exp);
  assert.equal(exp.expansionDraft?.completed, true);
  assert.equal(getTeamRosterPlayers(exp, exp.controlledTeamId).length, 10);

  // Fantasy Snake Draft: zero duplicates across all 30 teams
  let fd = createFranchiseSave({
    slotId: 4,
    saveName: 'NBA Fantasy Draft',
    managerName: 'Draft Master',
    mode: 'FANTASY_DRAFT',
    role: 'FULL_CONTROL',
    scenario: 'FANTASY_DRAFT',
    activeLeague: 'NBA',
    teamId: 'nba_lal',
    difficulty: 'Standard',
    philosophy: 'Win Now',
    strictSalaryCap: true,
    strictRosterRules: true,
    injuriesEnabled: true,
    scoutingFogOfWar: false,
    seed: 910,
  });
  assert.ok(fd.fantasyDraft?.active);
  fd = autoCompleteFantasyDraftAction(fd);
  assert.equal(fd.fantasyDraft?.completed, true);
  assert.ok(getTeamRosterPlayers(fd, 'nba_lal').length >= 10);
  assertUniquePlayerIdsAndConsistentRosters(fd, 'Fantasy Draft Complete');
});

test('6. Multi-season stability: 3 full NBA seasons end-to-end with playoffs, awards, aging & offseason rollover', () => {
  let nba = createFranchiseSave({
    slotId: 1,
    saveName: 'NBA 3-Season Endurance',
    managerName: 'Dynasty GM',
    mode: 'NBA_FRANCHISE',
    role: 'FULL_CONTROL',
    scenario: 'START_TODAY',
    activeLeague: 'NBA',
    teamId: 'nba_den',
    difficulty: 'Standard',
    philosophy: 'Win Now',
    strictSalaryCap: true,
    strictRosterRules: true,
    injuriesEnabled: true,
    scoutingFogOfWar: true,
    seed: 1200,
  });

  // First test single game + 7-day sim
  const firstGame = nba.schedule.find((g) => !g.played && (g.homeTeamId === 'nba_den' || g.awayTeamId === 'nba_den'))!;
  const singleRes = simFranchiseSingleGame(nba, firstGame.id);
  assert.ok(singleRes.boxScore, 'Expected boxScore from simFranchiseSingleGame');
  nba = singleRes.state;
  nba = simFranchiseDays(nba, 7);

  for (let s = 0; s < 3; s++) {
    const startYear = nba.seasonYear;
    nba = simRemainingRegularSeason(nba);
    assert.equal(nba.stage, 'PLAYOFFS', `Season ${s + 1} should enter PLAYOFFS`);
    nba = simFranchiseFullPostseason(nba);
    assert.ok(nba.stage.startsWith('OFFSEASON'), `Season ${s + 1} should enter OFFSEASON stage, got ${nba.stage}`);
    assert.equal(nba.seasonHistory.length, s + 1, `Season ${s + 1} should record champion history`);
    assert.equal(nba.awardsHistory.length, s + 1, `Season ${s + 1} should record awards history`);

    nba = advanceToNextFranchiseSeason(nba);
    assert.equal(nba.seasonYear, startYear + 1);
    assert.equal(nba.stage, 'TRAINING_CAMP');
    assert.ok(nba.schedule.length >= 1200);
    assertUniquePlayerIdsAndConsistentRosters(nba, `NBA Season ${s + 2}`);
  }
});

test('7. Multi-season stability: 2 full College seasons and 2 full International seasons end-to-end', () => {
  // COLLEGE 2 SEASONS
  let ncaa = createFranchiseSave({
    slotId: 2,
    saveName: 'Kansas 2-Season Endurance',
    managerName: 'Coach Self Sim',
    mode: 'COLLEGE_PROGRAM',
    role: 'ATHLETIC_DIRECTOR',
    scenario: 'START_TODAY',
    activeLeague: 'NCAA',
    teamId: COLLEGE_3_ID,
    difficulty: 'Standard',
    philosophy: 'Win Now',
    strictSalaryCap: false,
    strictRosterRules: true,
    injuriesEnabled: true,
    scoutingFogOfWar: true,
    seed: 1300,
  });

  for (let s = 0; s < 2; s++) {
    const yr = ncaa.seasonYear;
    ncaa = simRemainingRegularSeason(ncaa);
    assert.equal(ncaa.stage, 'PLAYOFFS');
    ncaa = simFranchiseFullPostseason(ncaa);
    assert.ok(ncaa.stage.startsWith('OFFSEASON'), `NCAA offseason stage expected, got ${ncaa.stage}`);
    assert.equal(ncaa.seasonHistory.length, s + 1);
    ncaa = advanceToNextFranchiseSeason(ncaa);
    assert.equal(ncaa.seasonYear, yr + 1);
    assert.ok(ncaa.schedule.length > 500);
    assertUniquePlayerIdsAndConsistentRosters(ncaa, `NCAA Season ${s + 2}`);
  }

  // INTERNATIONAL 2 SEASONS
  let intl = createFranchiseSave({
    slotId: 3,
    saveName: 'Panathinaikos 2-Season Endurance',
    managerName: 'Sporting Dir Sim',
    mode: 'INTL_CLUB',
    role: 'SPORTING_DIRECTOR',
    scenario: 'START_TODAY',
    activeLeague: 'INTL',
    teamId: 'club_panathinaikos_gr',
    difficulty: 'Standard',
    philosophy: 'International Talent Pipeline',
    strictSalaryCap: false,
    strictRosterRules: true,
    injuriesEnabled: true,
    scoutingFogOfWar: true,
    seed: 1400,
  });

  for (let s = 0; s < 2; s++) {
    const yr = intl.seasonYear;
    intl = simRemainingRegularSeason(intl);
    assert.equal(intl.stage, 'PLAYOFFS');
    intl = simFranchiseFullPostseason(intl);
    assert.ok(intl.stage.startsWith('OFFSEASON'), `INTL offseason stage expected, got ${intl.stage}`);
    assert.equal(intl.seasonHistory.length, s + 1);
    intl = advanceToNextFranchiseSeason(intl);
    assert.equal(intl.seasonYear, yr + 1);
    assert.ok(intl.schedule.length > 100);
    assertUniquePlayerIdsAndConsistentRosters(intl, `INTL Season ${s + 2}`);
  }
});
