import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoAutostartCareer } from '../../src/engine/season-management/careerManager';
import { createFranchiseSave } from '../../src/engine/franchise/franchiseInitializer';
import { createInitialUniverseSlot } from '../../src/engine/universe/universeInitializer';
import { createPathwayEcosystem } from '../../src/engine/pathways/pathwayEcosystemEngine';
import { WorldKernel } from '../../src/engine/world/worldKernel';
import {
  getActiveAffiliationsForPlayer,
  getAllAffiliationsForPlayer,
} from '../../src/engine/identity/affiliationService';
import {
  normalizeUnicodeName,
  registerCanonicalEntity,
} from '../../src/engine/identity/entityRegistry';
import { validateAuthorityBoundary } from '../../src/engine/world/worldTransactionService';
import { formatCanonicalDateLabel } from '../../src/engine/calendar/globalCalendar';

function createStandardTestFranchise() {
  return createFranchiseSave({
    slotId: 1,
    saveName: 'Boston Celtics Connected Test',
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
    scoutingFogOfWar: true,
  });
}

// ============================================================================
// 27.1 CANONICAL IDENTITY LIFECYCLE, UNICODE & IDENTITY RESOLUTION
// ============================================================================
test('27.1 Canonical player identity survives full HS -> College -> Transfer -> Draft -> Undrafted -> G League -> NBA -> National Team -> Retirement lifecycle', () => {
  const world = WorldKernel.createUniverse({
    name: 'Identity Lifecycle World',
    profileType: 'CONNECTED_UNIVERSE',
    startDate: '2025-10-15',
  });

  // Register canonical player with Unicode diacritics and verifiable external source key
  const player = registerCanonicalEntity(world, {
    id: 'player_lifecycle_001',
    entityType: 'PLAYER',
    displayName: 'Nikola Jokić',
    legalName: 'Nikola Jokić',
    jerseyName: 'Jokić',
    dateOfBirth: '2007-02-19',
    nationality: 'SRB',
    position: 'C',
    provenance: 'VERIFIED_REAL',
    sourceKeys: [{ source: 'basketball_ref', sourceId: 'jokicni01' }],
  });

  // Verify Unicode / diacritic preservation AND diacritic-stripped search normalization
  assert.equal(player.displayName, 'Nikola Jokić');
  assert.equal(normalizeUnicodeName('Nikola Jokić'), 'nikola jokic');
  assert.equal(normalizeUnicodeName('Luka Dončić'), 'luka doncic');

  WorldKernel.registerTeam(world, { id: 'hs_montverde', name: 'Montverde Academy', abbr: 'MVA', provenance: 'VERIFIED_REAL' });
  WorldKernel.registerTeam(world, { id: 'ncaa_duke', name: 'Duke Blue Devils', abbr: 'DUKE', provenance: 'VERIFIED_REAL' });
  WorldKernel.registerTeam(world, { id: 'ncaa_kansas', name: 'Kansas Jayhawks', abbr: 'KU', provenance: 'VERIFIED_REAL' });
  WorldKernel.registerTeam(world, { id: 'gl_maine', name: 'Maine Celtics', abbr: 'MNE', provenance: 'VERIFIED_REAL' });
  WorldKernel.registerTeam(world, { id: 'nba_bos', name: 'Boston Celtics', abbr: 'BOS', provenance: 'VERIFIED_REAL' });
  WorldKernel.registerTeam(world, { id: 'fiba_srb', name: 'Serbia National Team', abbr: 'SRB', provenance: 'VERIFIED_REAL' });

  // 1. High School
  WorldKernel.openAffiliation(world, {
    playerId: player.id,
    teamId: 'hs_montverde',
    teamName: 'Montverde Academy',
    competitionId: 'comp_us_hs_2025_26',
    seasonId: 'hs_2025',
    affiliationType: 'HIGH_SCHOOL',
    startDate: '2025-10-15',
  });

  // 2. College Commitment
  let tx = WorldKernel.commitTransaction(world, {
    transactionType: 'COLLEGE_COMMITMENT',
    effectiveDate: '2026-04-15',
    sourceMode: 'MYPLAYER',
    actorRole: 'PLAYER',
    playerIds: [player.id],
    fromTeamId: 'hs_montverde',
    toTeamId: 'ncaa_duke',
    toTeamName: 'Duke Blue Devils',
    competitionId: 'comp_ncaa_d1_2025_26',
    seasonId: 'ncaa_2026',
  });
  assert.equal(tx.success, true);

  // 3. College Transfer
  tx = WorldKernel.commitTransaction(world, {
    transactionType: 'COLLEGE_TRANSFER',
    effectiveDate: '2027-04-20',
    sourceMode: 'MYPLAYER',
    actorRole: 'PLAYER',
    playerIds: [player.id],
    fromTeamId: 'ncaa_duke',
    toTeamId: 'ncaa_kansas',
    toTeamName: 'Kansas Jayhawks',
    competitionId: 'comp_ncaa_d1_2025_26',
    seasonId: 'ncaa_2027',
  });
  assert.equal(tx.success, true);

  // 4. Draft declaration -> Undrafted -> G League signing
  tx = WorldKernel.commitTransaction(world, {
    transactionType: 'DRAFT_DECLARATION',
    effectiveDate: '2028-04-25',
    sourceMode: 'MYPLAYER',
    actorRole: 'PLAYER',
    playerIds: [player.id],
    fromTeamId: 'ncaa_kansas',
    competitionId: 'comp_nba_2025_26',
    seasonId: 'nba_2028',
  });
  assert.equal(tx.success, true);

  tx = WorldKernel.commitTransaction(world, {
    transactionType: 'G_LEAGUE_SIGNING',
    effectiveDate: '2028-09-10',
    sourceMode: 'PATHWAYS',
    actorRole: 'PLAYER',
    playerIds: [player.id],
    toTeamId: 'gl_maine',
    toTeamName: 'Maine Celtics',
    competitionId: 'comp_gleague_2025_26',
    seasonId: 'gleague_2028',
  });
  assert.equal(tx.success, true);

  // 5. G League -> NBA Call-Up
  tx = WorldKernel.commitTransaction(world, {
    transactionType: 'G_LEAGUE_TO_NBA_CALL_UP',
    effectiveDate: '2029-01-12',
    sourceMode: 'FRANCHISE',
    actorRole: 'AI_GM',
    playerIds: [player.id],
    fromTeamId: 'gl_maine',
    toTeamId: 'nba_bos',
    toTeamName: 'Boston Celtics',
    competitionId: 'comp_nba_2025_26',
    seasonId: 'nba_2028',
  });
  assert.equal(tx.success, true);

  // 6. Simultaneous National Team Call-Up (multi-affiliation must NOT close NBA club!)
  tx = WorldKernel.commitTransaction(world, {
    transactionType: 'NATIONAL_TEAM_CALL_UP',
    effectiveDate: '2029-07-15',
    sourceMode: 'LIVING_UNIVERSE',
    actorRole: 'COMMISSIONER',
    playerIds: [player.id],
    toTeamId: 'fiba_srb',
    toTeamName: 'Serbia National Team',
    competitionId: 'comp_fiba_nt_2025_26',
    seasonId: 'fiba_2029',
  });
  assert.equal(tx.success, true);

  const simultaneousActive = getActiveAffiliationsForPlayer(world, player.id);
  assert.equal(simultaneousActive.length, 2, 'Player should hold simultaneous NBA club + National Team affiliations');
  assert.ok(simultaneousActive.some((a) => a.teamId === 'nba_bos' && a.affiliationType === 'PRIMARY_CLUB'));
  assert.ok(simultaneousActive.some((a) => a.teamId === 'fiba_srb' && a.affiliationType === 'NATIONAL_TEAM'));

  // 7. Retirement closes active affiliations while preserving full dated career history
  tx = WorldKernel.commitTransaction(world, {
    transactionType: 'RETIREMENT',
    effectiveDate: '2040-06-20',
    sourceMode: 'MYPLAYER',
    actorRole: 'PLAYER',
    playerIds: [player.id],
    competitionId: 'comp_nba_2025_26',
    seasonId: 'nba_2040',
  });
  assert.equal(tx.success, true);

  const afterRetireActive = getActiveAffiliationsForPlayer(world, player.id);
  assert.equal(afterRetireActive.length, 0);

  const allHistory = getAllAffiliationsForPlayer(world, player.id);
  assert.ok(allHistory.length >= 6, 'Every historical affiliation across HS/College/Transfer/G League/NBA/FIBA must remain preserved');

  // Verify Global Search finds player via diacritic-free query ("nikola jokic") and returns ONE canonical entity
  const searchHits = WorldKernel.search(world, 'nikola jokic');
  assert.equal(searchHits.filter((h) => h.kind === 'PLAYER').length, 1);
  assert.equal(searchHits[0].id, player.id);

  // Identity resolution safety: exact external source key auto-links; name-only collision goes to review queue (never silent merge!)
  const autoRes = WorldKernel.resolveIncomingEntity(world, {
    entityType: 'PLAYER',
    displayName: 'Nikola Jokic',
    source: 'basketball_ref',
    sourceId: 'jokicni01',
    provenance: 'VERIFIED_REAL',
  });
  assert.equal(autoRes.decision, 'AUTO_LINKED');
  assert.equal(autoRes.matchedEntityId, player.id);

  // Conflicting DOB proves different person -> CREATE_NEW (never auto-merged!)
  const conflictDobRes = WorldKernel.resolveIncomingEntity(world, {
    entityType: 'PLAYER',
    displayName: 'Nikola Jokić',
    source: 'mod_pack_x',
    sourceId: 'mod_999',
    dateOfBirth: '2009-05-01',
    nationality: 'SRB',
    provenance: 'MOD_IMPORTED',
  });
  assert.equal(conflictDobRes.decision, 'CREATE_NEW', 'Conflicting DOB must never auto-merge');

  // Matching name + nationality WITHOUT DOB or external source key -> REVIEW_REQUIRED (queued for human review)
  const ambiguousRes = WorldKernel.resolveIncomingEntity(world, {
    entityType: 'PLAYER',
    displayName: 'Nikola Jokić',
    source: 'mod_pack_y',
    sourceId: 'mod_1000',
    nationality: 'SRB',
    provenance: 'VERIFIED_REAL',
  });
  assert.equal(ambiguousRes.decision, 'REVIEW_REQUIRED', 'Name collision without matching external ID or DOB must queue for review');
  assert.ok(world.identityReviewQueue.length >= 1);
});

// ============================================================================
// 27.2 CROSS-MODE ROSTER INTEGRATION (MyPLAYER + FRANCHISE / GM)
// ============================================================================
test('27.2 Connected MyPLAYER and Franchise share canonical rosters and reflect atomic trades immediately', () => {
  const career = createDemoAutostartCareer();
  const franchise = createStandardTestFranchise();

  const world = WorldKernel.createUniverse({
    name: 'Connected Career + Franchise World',
    profileType: 'CONNECTED_UNIVERSE',
    startDate: career.currentDate,
  });

  WorldKernel.attachCareer(world, career);
  WorldKernel.attachFranchise(world, franchise);
  WorldKernel.syncCareerAndFranchise(world);

  // Find a real NBA player present in BOTH Career and Franchise on Boston Celtics & Lakers
  const bosPlayer = Object.values(franchise.players).find(
    (p) => p.league === 'NBA' && p.teamId === 'nba_bos' && career.players[p.id],
  );
  const lalPlayer = Object.values(franchise.players).find(
    (p) => p.league === 'NBA' && p.teamId === 'nba_lal' && career.players[p.id],
  );
  assert.ok(bosPlayer, 'Expected shared NBA player on Boston Celtics');
  assert.ok(lalPlayer, 'Expected shared NBA player on Los Angeles Lakers');

  // Execute atomic trade via World Kernel
  const tradeRes = WorldKernel.commitTrade(world, {
    effectiveDate: world.worldClock.currentDate,
    competitionId: 'comp_nba_2025_26',
    seasonId: 'nba_2025',
    sourceMode: 'FRANCHISE',
    actorRole: 'GM',
    summary: `BOS sends ${bosPlayer.firstName} ${bosPlayer.lastName} to LAL for ${lalPlayer.firstName} ${lalPlayer.lastName}`,
    legs: [
      { teamId: 'nba_bos', outgoingPlayerIds: [bosPlayer.id], incomingPlayerIds: [lalPlayer.id] },
      { teamId: 'nba_lal', outgoingPlayerIds: [lalPlayer.id], incomingPlayerIds: [bosPlayer.id] },
    ],
  });
  assert.equal(tradeRes.success, true, `Trade failed: ${tradeRes.errors.join(', ')}`);

  // Both Franchise AND Career must reflect the trade immediately!
  assert.equal(world.attachedFranchise!.players[bosPlayer.id].teamId, 'nba_lal');
  assert.equal(world.attachedCareer!.players[bosPlayer.id].teamId, 'nba_lal');
  assert.equal(world.attachedFranchise!.players[lalPlayer.id].teamId, 'nba_bos');
  assert.equal(world.attachedCareer!.players[lalPlayer.id].teamId, 'nba_bos');

  // Global Player Profile shows 1 canonical profile with historical + current team affiliations
  const profile = WorldKernel.queryPlayer(world, bosPlayer.id);
  assert.ok(profile);
  assert.equal(profile.currentAffiliations[0].teamId, 'nba_lal');
  assert.ok(profile.historicalAffiliations.some((a) => a.teamId === 'nba_bos'));
});

// ============================================================================
// 27.3 GLOBAL INJURY PROPAGATION & SINGLE-RECOVERY CLEARING
// ============================================================================
test('27.3 Canonical injury propagates to Franchise and FIBA National Team and clears exactly once on recovery date', () => {
  const career = createDemoAutostartCareer();
  const franchise = createStandardTestFranchise();
  const universeSlot = createInitialUniverseSlot('u1', 'FIBA Test');

  const world = WorldKernel.createUniverse({
    name: 'Global Injury World',
    profileType: 'CONNECTED_UNIVERSE',
    startDate: '2025-11-01',
  });
  WorldKernel.attachCareer(world, career);
  WorldKernel.attachFranchise(world, franchise);
  WorldKernel.attachLivingUniverse(world, universeSlot);

  const star = Object.values(franchise.players).find((p) => p.league === 'NBA' && p.teamId === 'nba_bos');
  assert.ok(star);

  // Record a 3-day injury on 2025-11-01 -> recovery on 2025-11-04
  WorldKernel.recordInjury(world, {
    playerId: star.id,
    competitionId: 'comp_nba_2025_26',
    bodyArea: 'ANKLE',
    severity: 'MINOR',
    description: 'Left Ankle Sprain',
    dateIncurred: '2025-11-01',
    recoveryDays: 3,
  });

  // Unavailable in BOTH NBA Franchise AND FIBA National Team!
  const nbaAvail = WorldKernel.deriveAvailability(world, star.id, 'comp_nba_2025_26', '2025-11-02');
  const fibaAvail = WorldKernel.deriveAvailability(world, star.id, 'comp_fiba_nt_2025_26', '2025-11-02');
  assert.equal(nbaAvail.reasonCode, 'INJURED');
  assert.equal(nbaAvail.isAvailable, false);
  assert.equal(fibaAvail.reasonCode, 'INJURED');
  assert.equal(fibaAvail.isAvailable, false);
  assert.ok(world.attachedFranchise!.players[star.id].injury, 'Franchise player record should reflect canonical injury');

  // Advance 5 days across recovery date (2025-11-04)
  const batch = WorldKernel.advanceDays(world, 5);
  assert.equal(batch.totalInjuriesCleared, 1, 'Injury must clear exactly once on recovery date');
  assert.equal(world.worldClock.currentDate, '2025-11-06');

  const postAvail = WorldKernel.deriveAvailability(world, star.id, 'comp_nba_2025_26', '2025-11-06');
  assert.equal(postAvail.reasonCode, 'AVAILABLE');
  assert.equal(postAvail.isAvailable, true);

  const returnEvents = world.eventLedger.filter(
    (e) => e.eventType === 'PLAYER_RETURNED' && e.actorIds.includes(star.id),
  );
  assert.equal(returnEvents.length, 1, 'PLAYER_RETURNED event must emit exactly once');
});

// ============================================================================
// 27.4 & 27.7 GLOBAL CALENDAR, 3-TIER SIM COORDINATOR & STATS RECONCILIATION
// ============================================================================
test('27.4 & 27.7 Global Calendar prevents duplicate game execution, detects overlaps, reconciles scores, and separates competition stats', () => {
  const world = WorldKernel.createUniverse({
    name: 'Calendar & Stats World',
    profileType: 'CONNECTED_UNIVERSE',
    startDate: '2025-12-10',
  });

  // Register 2 NBA teams, 2 FIBA teams, and players
  WorldKernel.registerTeam(world, { id: 'nba_bos', name: 'Boston Celtics', abbr: 'BOS', provenance: 'VERIFIED_REAL' });
  WorldKernel.registerTeam(world, { id: 'nba_lal', name: 'Los Angeles Lakers', abbr: 'LAL', provenance: 'VERIFIED_REAL' });
  WorldKernel.registerTeam(world, { id: 'fiba_usa', name: 'USA National Team', abbr: 'USA', provenance: 'VERIFIED_REAL' });
  WorldKernel.registerTeam(world, { id: 'fiba_fra', name: 'France National Team', abbr: 'FRA', provenance: 'VERIFIED_REAL' });

  for (let i = 1; i <= 5; i++) {
    registerCanonicalEntity(world, { id: `bos_p${i}`, entityType: 'PLAYER', displayName: `Boston Starter${i}`, provenance: 'GENERATED_SIMULATION', position: 'SF' });
    WorldKernel.openAffiliation(world, { playerId: `bos_p${i}`, teamId: 'nba_bos', teamName: 'Boston Celtics', competitionId: 'comp_nba_2025_26', seasonId: 'nba_2025', affiliationType: 'PRIMARY_CLUB', startDate: '2025-10-01' });

    registerCanonicalEntity(world, { id: `lal_p${i}`, entityType: 'PLAYER', displayName: `Lakers Starter${i}`, provenance: 'GENERATED_SIMULATION', position: 'PG' });
    WorldKernel.openAffiliation(world, { playerId: `lal_p${i}`, teamId: 'nba_lal', teamName: 'Los Angeles Lakers', competitionId: 'comp_nba_2025_26', seasonId: 'nba_2025', affiliationType: 'PRIMARY_CLUB', startDate: '2025-10-01' });
  }

  // Also put bos_p1 on USA National Team
  WorldKernel.openAffiliation(world, { playerId: 'bos_p1', teamId: 'fiba_usa', teamName: 'USA National Team', competitionId: 'comp_fiba_nt_2025_26', seasonId: 'fiba_2025', affiliationType: 'NATIONAL_TEAM', startDate: '2025-10-01' });

  // Schedule NBA game on 2025-12-11
  const nbaEv = WorldKernel.scheduleEvent(world, {
    eventType: 'GAME',
    date: '2025-12-11',
    competitionId: 'comp_nba_2025_26',
    seasonId: 'nba_2025',
    teamIds: ['nba_bos', 'nba_lal'],
    entityIds: ['bos_p1', 'lal_p1'],
    gameId: 'game_nba_bos_lal_1',
    title: 'LAL @ BOS',
    fidelityTier: 'LEVEL_B_STANDARD',
  });
  assert.equal(nbaEv.event.timeZone, 'America/New_York');
  assert.equal(formatCanonicalDateLabel('2025-12-11'), 'Dec 11, 2025');

  // Schedule overlapping FIBA game on SAME day involving bos_p1 -> validator must detect overlap!
  WorldKernel.scheduleEvent(world, {
    eventType: 'GAME',
    date: '2025-12-11',
    competitionId: 'comp_fiba_nt_2025_26',
    seasonId: 'fiba_2025',
    teamIds: ['fiba_usa', 'fiba_fra'],
    entityIds: ['bos_p1'],
    gameId: 'game_fiba_usa_fra_1',
    title: 'FRA vs USA',
    fidelityTier: 'LEVEL_B_STANDARD',
  });

  const conflicts = WorldKernel.validateCalendar(world, '2025-12-11');
  assert.ok(conflicts.length >= 1, 'Expected player scheduling conflict between NBA and FIBA on same date');

  // Advance 1 global day -> executes both scheduled games on 2025-12-11
  const dayRes = WorldKernel.advanceDay(world);
  assert.equal(dayRes.newDate, '2025-12-11');
  assert.equal(dayRes.gamesSimulated, 2);

  // Attempting to simulate the same game again must return alreadyCompleted: true with zero duplicate stat increments!
  const dupAttempt = WorldKernel.simulateGame(world, nbaEv.event);
  assert.equal(dupAttempt.alreadyCompleted, true);
  assert.equal(Object.keys(world.simulatedGames).length, 2);

  // Verify Score Reconciliation (teamScore === sum of player points) AND Competition Stat Separation!
  const nbaGame = world.simulatedGames['game_nba_bos_lal_1'];
  assert.ok(nbaGame);
  const homeSum = nbaGame.playerAppearances.filter((l) => l.teamId === 'nba_bos').reduce((s, l) => s + l.points, 0);
  const awaySum = nbaGame.playerAppearances.filter((l) => l.teamId === 'nba_lal').reduce((s, l) => s + l.points, 0);
  assert.equal(homeSum, nbaGame.homeScore);
  assert.equal(awaySum, nbaGame.awayScore);

  const p1NbaBucket = world.competitionStats['bos_p1__comp_nba_2025_26__nba_2025__nba_bos__REGULAR_SEASON'];
  const p1FibaBucket = world.competitionStats['bos_p1__comp_fiba_nt_2025_26__fiba_2025__fiba_usa__NATIONAL_TEAM'];
  assert.ok(p1NbaBucket, 'Expected NBA competition stat bucket for bos_p1');
  assert.ok(p1FibaBucket, 'Expected separate FIBA NATIONAL_TEAM competition stat bucket for bos_p1');
  assert.equal(p1NbaBucket.gamesPlayed, 1);
  assert.equal(p1FibaBucket.gamesPlayed, 1);
});

// ============================================================================
// 27.5 & 27.6 FRANCHISE / GM / COACHING, AUTHORITY BOUNDARIES & DRAFT INTEGRITY
// ============================================================================
test('27.5 & 27.6 Authority boundaries, atomic trade rollback, double-draft prevention, and coaching continuity work deterministically', () => {
  const world = WorldKernel.createUniverse({
    name: 'Governance & Draft World',
    profileType: 'CONNECTED_UNIVERSE',
    startDate: '2026-06-25',
  });

  WorldKernel.registerTeam(world, { id: 'nba_bos', name: 'Boston Celtics', abbr: 'BOS', provenance: 'VERIFIED_REAL' });
  WorldKernel.registerTeam(world, { id: 'nba_nyk', name: 'New York Knicks', abbr: 'NYK', provenance: 'VERIFIED_REAL' });
  registerCanonicalEntity(world, { id: 'prospect_2026_1', entityType: 'PLAYER', displayName: 'AJ Dybantsa', provenance: 'VERIFIED_REAL', position: 'SF' });
  registerCanonicalEntity(world, { id: 'vet_bos_1', entityType: 'PLAYER', displayName: 'Jaylen Brown', provenance: 'VERIFIED_REAL', position: 'SG' });

  WorldKernel.openAffiliation(world, { playerId: 'vet_bos_1', teamId: 'nba_bos', teamName: 'Boston Celtics', competitionId: 'comp_nba_2025_26', seasonId: 'nba_2025', affiliationType: 'PRIMARY_CLUB', startDate: '2025-10-01' });

  // 1. Authority boundary: MyPLAYER cannot directly execute a GM trade!
  const authErrors = validateAuthorityBoundary(world, {
    transactionType: 'TRADE',
    actorRole: 'PLAYER',
    playerIds: ['vet_bos_1'],
  });
  assert.ok(authErrors.length > 0);

  const rejectedPlayerTrade = WorldKernel.commitTrade(world, {
    effectiveDate: '2026-06-25',
    competitionId: 'comp_nba_2025_26',
    seasonId: 'nba_2026',
    sourceMode: 'MYPLAYER',
    actorRole: 'PLAYER',
    legs: [
      { teamId: 'nba_bos', outgoingPlayerIds: ['vet_bos_1'], incomingPlayerIds: [] },
      { teamId: 'nba_nyk', outgoingPlayerIds: [], incomingPlayerIds: ['vet_bos_1'] },
    ],
  });
  assert.equal(rejectedPlayerTrade.success, false);

  // 2. Atomic trade rollback: if leg 2 references an unregistered player/team, leg 1 MUST NOT commit!
  const badTrade = WorldKernel.commitTrade(world, {
    effectiveDate: '2026-06-25',
    competitionId: 'comp_nba_2025_26',
    seasonId: 'nba_2026',
    sourceMode: 'FRANCHISE',
    actorRole: 'GM',
    legs: [
      { teamId: 'nba_bos', outgoingPlayerIds: ['vet_bos_1'], incomingPlayerIds: ['ghost_player'] },
      { teamId: 'nonexistent_team', outgoingPlayerIds: ['ghost_player'], incomingPlayerIds: ['vet_bos_1'] },
    ],
  });
  assert.equal(badTrade.success, false);
  assert.equal(
    getActiveAffiliationsForPlayer(world, 'vet_bos_1')[0].teamId,
    'nba_bos',
    'Atomic rollback must keep vet_bos_1 on Boston Celtics when leg 2 fails',
  );

  // 3. Draft selection prevents double-drafting the same prospect in the same branch!
  const draft1 = WorldKernel.commitTransaction(world, {
    transactionType: 'DRAFT_SELECTION',
    effectiveDate: '2026-06-25',
    sourceMode: 'FRANCHISE',
    actorRole: 'GM',
    playerIds: ['prospect_2026_1'],
    toTeamId: 'nba_bos',
    toTeamName: 'Boston Celtics',
    competitionId: 'comp_nba_2025_26',
    seasonId: 'nba_2026',
    details: { draftYear: 2026, round: 1, pick: 1 },
  });
  assert.equal(draft1.success, true);

  const draftDuplicate = WorldKernel.commitTransaction(world, {
    transactionType: 'DRAFT_SELECTION',
    effectiveDate: '2026-06-25',
    sourceMode: 'FRANCHISE',
    actorRole: 'AI_GM',
    playerIds: ['prospect_2026_1'],
    toTeamId: 'nba_nyk',
    toTeamName: 'New York Knicks',
    competitionId: 'comp_nba_2025_26',
    seasonId: 'nba_2026',
    details: { draftYear: 2026, round: 1, pick: 2 },
  });
  assert.equal(draftDuplicate.success, false, 'Same player cannot be drafted twice in the same branch');

  // 4. Coach hire & continuity
  const hire = WorldKernel.commitTransaction(world, {
    transactionType: 'COACH_HIRED',
    effectiveDate: '2026-06-26',
    sourceMode: 'FRANCHISE',
    actorRole: 'GM',
    playerIds: [],
    coachIds: ['coach_mazzulla'],
    toTeamId: 'nba_bos',
    toTeamName: 'Boston Celtics',
    competitionId: 'comp_nba_2025_26',
    seasonId: 'nba_2026',
    details: { coachName: 'Joe Mazzulla' },
  });
  assert.equal(hire.success, true);
  assert.equal(world.coaches['coach_mazzulla']?.currentTeamId, 'nba_bos');
});

// ============================================================================
// 27.8 BRANCH ISOLATION & SNAPSHOT IMMUTABILITY
// ============================================================================
test('27.8 Forking a branch isolates trades, team rebrands, draft picks, and calendar progression from the source branch', () => {
  const career = createDemoAutostartCareer();
  const franchise = createStandardTestFranchise();

  const branchA = WorldKernel.createUniverse({
    name: 'Primary Timeline',
    profileType: 'CONNECTED_UNIVERSE',
    startDate: '2025-10-20',
  });
  WorldKernel.attachCareer(branchA, career);
  WorldKernel.attachFranchise(branchA, franchise);
  const startDateA = branchA.worldClock.currentDate;

  const star = Object.values(franchise.players).find((p) => p.league === 'NBA' && p.teamId === 'nba_bos');
  assert.ok(star);

  // Fork Branch B from Branch A
  const { forkedWorld: branchB, branch: branchRecord } = WorldKernel.forkBranch(
    branchA,
    'Seattle Rebrand What-If',
    'Trade star to LAL, rebrand BOS to Seattle Supersonics, advance calendar 10 days',
  );
  assert.equal(branchRecord.parentBranchId, 'main');
  assert.equal(branchB.metadata.pinnedSnapshot.snapshotId, branchA.metadata.pinnedSnapshot.snapshotId);

  // Mutate Branch B: trade star, rebrand team, advance 10 days
  const bTrade = WorldKernel.commitTrade(branchB, {
    effectiveDate: branchB.worldClock.currentDate,
    competitionId: 'comp_nba_2025_26',
    seasonId: 'nba_2025',
    sourceMode: 'FRANCHISE',
    actorRole: 'GM',
    legs: [
      { teamId: 'nba_bos', outgoingPlayerIds: [star.id], incomingPlayerIds: [] },
      { teamId: 'nba_lal', outgoingPlayerIds: [], incomingPlayerIds: [star.id] },
    ],
  });
  assert.equal(bTrade.success, true);

  WorldKernel.applyBranchTeamRebrand(branchB, 'nba_bos', {
    displayName: 'Seattle SuperSonics',
    city: 'Seattle',
    primaryColor: '#00653A',
    secondaryColor: '#FFC200',
  });
  WorldKernel.advanceDays(branchB, 10);

  // Assert Branch A is 100% untouched!
  assert.equal(branchA.worldClock.currentDate, startDateA);
  assert.notEqual(branchB.worldClock.currentDate, startDateA);
  assert.equal(branchA.entities['nba_bos'].displayName, 'Boston Celtics');
  assert.equal(branchB.entities['nba_bos'].displayName, 'Seattle SuperSonics');
  assert.equal(getActiveAffiliationsForPlayer(branchA, star.id)[0].teamId, 'nba_bos');
  assert.equal(getActiveAffiliationsForPlayer(branchB, star.id)[0].teamId, 'nba_lal');

  // Verify Branch Comparison report accurately detects differences
  const diff = WorldKernel.compareBranches(branchA, branchB);
  assert.equal(diff.dateDiff.branchADate, startDateA);
  assert.equal(diff.dateDiff.branchBDate, branchB.worldClock.currentDate);
  assert.ok(diff.differingPlayerTeams.some((d) => d.playerId === star.id));
  assert.ok(diff.brandOverrideDiffs.includes('nba_bos'));
});

// ============================================================================
// 27.9 NON-DESTRUCTIVE LEGACY SAVE MIGRATION, JSON ROUNDTRIP & INTEGRITY AUDIT
// ============================================================================
test('27.9 Non-destructive migration of all 4 legacy save types is idempotent, rolls back on error, roundtrips JSON, and passes Integrity Audit', () => {
  const career = createDemoAutostartCareer();
  const franchise = createStandardTestFranchise();
  const universeSlot = createInitialUniverseSlot('u_slot_1', 'Living Universe Legacy');
  const pathway = createPathwayEcosystem('origin_underrated_local');

  // 1. Migrate Career
  const m1 = WorldKernel.migrateLegacySave(
    null,
    { type: 'CAREER', slotId: '1', data: career },
    { importAsCopy: true, universeName: 'Full 4-Mode Migrated World' },
  );
  assert.equal(m1.success, true);
  assert.ok(m1.backupPayload.length > 100, 'Original save backup payload must be preserved');

  // 2. Migrate Franchise into same world
  const m2 = WorldKernel.migrateLegacySave(
    m1.world,
    { type: 'FRANCHISE', slotId: '1', data: franchise },
    { importAsCopy: true, conflictPolicy: 'USE_FRANCHISE_ROSTER' },
  );
  assert.equal(m2.success, true);

  // 3. Migrate Living Universe into same world
  const m3 = WorldKernel.migrateLegacySave(
    m2.world,
    { type: 'UNIVERSE', slotId: 'u_slot_1', data: universeSlot },
    { importAsCopy: true },
  );
  assert.equal(m3.success, true);

  // 4. Migrate Pathway Ecosystem into same world
  const m4 = WorldKernel.migrateLegacySave(
    m3.world,
    { type: 'PATHWAY', slotId: 'path_1', data: pathway },
    { importAsCopy: true },
  );
  assert.equal(m4.success, true);
  assert.equal(m4.world.migrations.length, 4);

  // 5. Idempotency check: re-migrating Career Slot 1 must NOT create duplicate entities or migration rows!
  const entityCountBefore = Object.keys(m4.world.entities).length;
  const mRepeat = WorldKernel.migrateLegacySave(
    m4.world,
    { type: 'CAREER', slotId: '1', data: career },
    { importAsCopy: true },
  );
  assert.equal(mRepeat.success, true);
  assert.equal(Object.keys(mRepeat.world.entities).length, entityCountBefore);
  assert.equal(mRepeat.world.migrations.length, 4);

  // 6. Failure rollback check: invalid payload rolls back cleanly leaving target world untouched
  const brokenPayload = { bad: true } as unknown as typeof career;
  const mFail = WorldKernel.migrateLegacySave(
    m4.world,
    { type: 'CAREER', slotId: '99', data: brokenPayload },
  );
  assert.equal(mFail.success, false);
  assert.equal(mFail.record.status, 'ROLLED_BACK');
  assert.equal(mFail.world.migrations.length, 4);

  // 7. JSON Export & Import roundtrip
  const exported = WorldKernel.exportWorldJson(m4.world);
  const imported = WorldKernel.parseImportedWorldJson(exported);
  assert.equal(imported.error, undefined);
  assert.ok(imported.world);
  assert.equal(imported.world.metadata.universeId, m4.world.metadata.universeId);
  assert.equal(Object.keys(imported.world.entities).length, entityCountBefore);

  // 8. World Integrity Audit & Safe Index Repair
  const audit = WorldKernel.validateIntegrity(imported.world);
  assert.equal(
    audit.failedChecks,
    0,
    `Expected 0 failed integrity checks, got: ${JSON.stringify(audit.checks.filter((c) => c.status === 'FAIL'))}`,
  );
  assert.ok(
    audit.overallStatus === 'HEALTHY' || audit.overallStatus === 'WARNINGS',
    `Expected HEALTHY or WARNINGS (0 fails), got ${audit.overallStatus}`,
  );

  // Verify Safe Repair rebuilds indexes without mutating canonical truth
  const repair = WorldKernel.runSafeRepair(imported.world);
  assert.ok(repair.repairedItems.length >= 1);
  assert.ok(repair.backupTimestamp.length > 0);
  const afterAudit = WorldKernel.validateIntegrity(imported.world);
  assert.equal(afterAudit.failedChecks, 0);
});
