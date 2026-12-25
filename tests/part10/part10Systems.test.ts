import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyArchetype } from '../../src/data/archetypes';
import {
  ATHLETIC_ANOMALY_PROFILES,
  calculateAttributeCeilings,
  enforceStandardBuildCaps,
} from '../../src/engine/player/buildCapsEngine';
import {
  buildPersonalityPreview,
  computePersonalityEffects,
  createDefaultPersonalityProfile,
  evolvePersonalityFromEvent,
  PERSONALITY_PRESETS,
  resolveRoleConflictChoice,
} from '../../src/engine/player/personalityEngine';
import {
  buildSignaturePlaystyleProfile,
  createDefaultTendencyProfile,
} from '../../src/engine/player/tendenciesEngine';
import {
  buildYearlyDevelopmentReport,
  runBatchAIDevelopmentCycle,
  runOffseasonTrainingBlock,
  runTrainingDrill,
} from '../../src/engine/player/developmentEngine';
import {
  evaluateDraftEligibility,
  getCanonicalDraftClass,
  resolveHistoricalOrPastDraftCohort,
  validateCrossYearDraftIntegrity,
  VERIFIED_2026_PROSPECT_NAMES,
} from '../../src/engine/drafting/draftClassRegistry';
import {
  evaluateCombineInvitation,
  evaluateProspectDetailed,
  initializeNBADraft,
  runPrivateTeamWorkout,
} from '../../src/engine/drafting/draftEngine';
import {
  acceptUndraftedOfferAction,
  beginCollegeSeasonFromCommitment,
  CharacterCreationInput,
  commitToCollege,
  createCareerFromCharacter,
  declareForNBADraftAction,
  enterDraftRoomAction,
  isCheatSandboxCareer,
  runMyPlayerTrainingDrillAction,
  setAllMyPlayerAttributes,
  simDraftPicksAction,
  startNextSeason,
  toggleOverdriveMode,
  updateCheatTendencyAction,
  upgradeMyPlayerAttribute,
  withdrawFromDraftAction,
} from '../../src/engine/season-management/careerManager';
import { simulateBasketballGame } from '../../src/engine/simulation/matchEngine';
import { DEFAULT_SETTINGS, migrateCareerState } from '../../src/services/saves/saveManager';
import { CareerCreationMode, CareerState, Player, PlayerAttributes, Position } from '../../src/types/basketball';

function makeBaseAttrs(pos: Position, baseLevel: number): PlayerAttributes {
  const defaultArch =
    pos === 'PG'
      ? 'floor_general'
      : pos === 'SG'
      ? 'sharpshooter'
      : pos === 'SF'
      ? 'two_way_wing'
      : pos === 'PF'
      ? 'all_around_forward'
      : 'two_way_center';
  return applyArchetype(pos, defaultArch, baseLevel);
}

function makeCreationInput(overrides: Partial<CharacterCreationInput> = {}): CharacterCreationInput {
  const pos = overrides.position ?? 'PG';
  const baseAttrs = overrides.attributes ?? makeBaseAttrs(pos, 72);
  return {
    firstName: 'Jordan',
    lastName: 'Mercer',
    nickname: 'Jay',
    jerseyNumber: 4,
    dateOfBirth: '2007-05-14',
    age: 19,
    nationality: 'United States',
    country: 'USA',
    hometown: 'Columbus, OH',
    stateOrRegion: 'OH',
    highSchool: 'Oakridge Prep',
    preferredHand: 'Right',
    secondaryHand: 'Left',
    position: pos,
    secondaryPosition: null,
    heightInches: 74,
    weightLbs: 190,
    wingspanInches: 78,
    standingReachInches: 97,
    bodyFrame: 'Athletic',
    shoeSize: 12,
    playStyle: 'Two-Way Playmaker',
    archetypeId: 'floor_general',
    attributes: baseAttrs,
    overdriveEnabled: false,
    careerMode: 'STANDARD',
    pathway: 'NCAA_DIRECT',
    ...overrides,
  };
}

function createTestCareer(
  mode: CareerCreationMode = 'STANDARD',
  overrides: Partial<CharacterCreationInput> = {},
): CareerState {
  const created = createCareerFromCharacter(
    1,
    makeCreationInput({
      careerMode: mode,
      overdriveEnabled: mode === 'CHEAT_SANDBOX',
      ...overrides,
    }),
    DEFAULT_SETTINGS,
  );
  if (created.stage === 'RECRUITING') {
    const committed = commitToCollege(created, 'ncaa_duke');
    return beginCollegeSeasonFromCommitment(committed);
  }
  return created;
}

describe('Part 10 — Canonical Draft Classes, Eligibility & 2028 Combine Regression', () => {
  it('separates canonical 2021–2028 classes and prevents AJ Dybantsa / 2026 stars from leaking into 2028 Combine or Draft', () => {
    const state = createTestCareer('STANDARD');
    assert.equal(state.seasonYear, 2026);

    const class2026 = getCanonicalDraftClass(state, 2026);
    assert.equal(class2026.draftYear, 2026);
    const names2026 = new Set(class2026.prospects.map((p) => p.name));
    assert.ok(names2026.has('AJ Dybantsa'), 'AJ Dybantsa must appear in the 2026 canonical draft class');
    assert.ok(names2026.has('Cameron Boozer'), 'Cameron Boozer must appear in the 2026 canonical draft class');
    assert.ok(names2026.has('Darryn Peterson'), 'Darryn Peterson must appear in the 2026 canonical draft class');

    // Historical classes 2021–2025 exist and are verified historical
    const class2024 = getCanonicalDraftClass(state, 2024);
    assert.equal(class2024.classStatus, 'HISTORICAL_FINAL');
    assert.ok(class2024.prospects.some((p) => p.name.includes('Risacher')));

    // Previewing 2026, 2027, 2028 simultaneously from 2026 must have zero cross-year leaks and NBA-scale OVRs
    const previewClasses = [2026, 2027, 2028].map((yr) => getCanonicalDraftClass(state, yr));
    const previewIntegrity = validateCrossYearDraftIntegrity(previewClasses);
    assert.equal(
      previewIntegrity.isValid,
      true,
      `Cross-year preview leaks detected: ${previewIntegrity.errors.join('; ')}`,
    );
    const preview2028 = previewClasses[2];
    assert.ok(
      preview2028.prospects.every((p) => p.overall <= 90),
      'Future draft preview prospects must be displayed on NBA draft prospect OVR scale (<= 90)',
    );

    // Advance chronologically 2026 -> 2027 -> 2028 while resolving past cohorts
    resolveHistoricalOrPastDraftCohort(state, 2026);
    let next = startNextSeason(state, 'COLLEGE');
    assert.equal(next.seasonYear, 2027);
    resolveHistoricalOrPastDraftCohort(next, 2027);
    next = startNextSeason(next, 'COLLEGE');
    assert.equal(next.seasonYear, 2028);

    // Initialize 2028 Draft & Combine
    const draft2028 = initializeNBADraft(next, false);
    assert.equal(draft2028.year, 2028);

    const leakedProspects = draft2028.prospects.filter((p) => VERIFIED_2026_PROSPECT_NAMES.has(p.name));
    assert.equal(
      leakedProspects.length,
      0,
      `2026 prospects leaked into 2028 Draft: ${leakedProspects.map((p) => p.name).join(', ')}`,
    );

    const combineIds = new Set(draft2028.combineParticipantIds ?? []);
    const leakedCombine = draft2028.prospects.filter(
      (p) => combineIds.has(p.playerId) && VERIFIED_2026_PROSPECT_NAMES.has(p.name),
    );
    assert.equal(leakedCombine.length, 0, 'Zero 2026 prospects may appear in the 2028 Combine');

    // AJ Dybantsa specifically must NOT be in 2028 draft class or combine
    const aj2028 = draft2028.prospects.find((p) => p.name === 'AJ Dybantsa');
    assert.equal(aj2028, undefined, 'AJ Dybantsa must never appear in the 2028 NBA Draft or Combine');

    // Cross-year draft integrity audit passes cleanly with 0 errors
    const classes = [2025, 2026, 2027, 2028].map((yr) => getCanonicalDraftClass(next, yr));
    const integrity = validateCrossYearDraftIntegrity(classes);
    assert.equal(integrity.isValid, true, `Integrity errors: ${integrity.errors.join('; ')}`);
  });

  it('enforces season-versioned draft eligibility and clean draft withdrawal back to college', () => {
    const hsCareer = createTestCareer('STANDARD', {
      pathway: 'US_HIGH_SCHOOL',
      age: 17,
      dateOfBirth: '2008-09-10',
      hsClassYear: 'JR',
    });
    const hsUser = hsCareer.players[hsCareer.myPlayer.playerId];
    const hsElig = evaluateDraftEligibility(hsUser, 2026, 0);
    assert.equal(hsElig.eligible, false, 'High school juniors must be ineligible for the NBA Draft');

    const ncaaCareer = createTestCareer('STANDARD', {
      pathway: 'NCAA_DIRECT',
      age: 19,
      dateOfBirth: '2007-02-01',
    });
    const declared = declareForNBADraftAction(ncaaCareer);
    assert.equal(declared.stage, 'NBA_DRAFT_PREP');
    assert.ok(declared.nbaDraft, 'NBA Draft state must initialize on declaration');

    const withdrawn = withdrawFromDraftAction(declared);
    assert.equal(withdrawn.stage, 'COLLEGE_SEASON');
    assert.equal(withdrawn.nbaDraft, null);
    assert.ok(
      (withdrawn.players[withdrawn.myPlayer.playerId].withdrawnDraftYears ?? []).includes(2026),
      'Withdrawing from the draft must record the withdrawn draft year',
    );
  });
});

describe('Part 10 — No Guaranteed Draft Pick, Selective Combine & Honest Undrafted Pathways', () => {
  it('allows low-rated prospects to go genuinely UNDRAFTED through Pick #60 with earned post-draft pathways', () => {
    const weakAttrs = makeBaseAttrs('SG', 55);
    const state = createTestCareer('STANDARD', {
      position: 'SG',
      attributes: weakAttrs,
      heightInches: 73,
      wingspanInches: 74,
    });
    const user = state.players[state.myPlayer.playerId];
    user.potential = 63;
    user.seasonStats = {
      ...user.seasonStats,
      gamesPlayed: 22,
      minutes: 210,
      points: 68,
      rebounds: 24,
      assists: 16,
      steals: 6,
      blocks: 2,
      turnovers: 25,
      fgm: 23,
      fga: 74,
      tpm: 6,
      tpa: 28,
      ftm: 16,
      fta: 24,
    };

    let next = declareForNBADraftAction(state);
    assert.ok(next.nbaDraft);
    assert.notEqual(
      next.nbaDraft.userCombineInvitation,
      'INVITED',
      'Low-rated marginal prospect should not receive an automatic Combine invitation',
    );

    next = enterDraftRoomAction(next);
    next = simDraftPicksAction(next, 60);

    assert.ok(next.nbaDraft);
    assert.equal(next.nbaDraft.completed, true);
    assert.equal(next.nbaDraft.userWentUndrafted, true, 'Marginal prospect must go genuinely undrafted');
    assert.equal(next.nbaDraft.userDraftedPick, undefined, 'Undrafted player must not receive a fake draft pick');
    assert.equal(next.stage, 'UNDRAFTED_OUTCOME', 'Stage must transition to UNDRAFTED_OUTCOME');
    assert.notEqual(
      next.players[next.myPlayer.playerId].league,
      'NBA',
      'Undrafted player must not be forcibly inserted onto an NBA roster',
    );

    const offers = next.nbaDraft.undraftedOffers ?? [];
    assert.ok(offers.length >= 3, 'Undrafted player must receive realistic post-draft pathways');
    assert.ok(
      offers.some((o) => o.type === 'G_LEAGUE' || o.type === 'INTERNATIONAL_PRO' || o.type === 'RETURN_TO_SCHOOL'),
      'Undrafted offers must include realistic developmental pathways',
    );

    const chosenOffer = offers.find((o) => o.type === 'INTERNATIONAL_PRO') ?? offers[0];
    const resolved = acceptUndraftedOfferAction(next, chosenOffer.id);
    assert.notEqual(resolved.stage, 'UNDRAFTED_OUTCOME');
    assert.equal(resolved.nbaDraft, null);
  });

  it('grants selective Combine invites to elite prospects and logs private team workouts', () => {
    const eliteAttrs = makeBaseAttrs('SF', 84);
    const state = createTestCareer('STANDARD', {
      position: 'SF',
      attributes: eliteAttrs,
      heightInches: 80,
      wingspanInches: 84,
      weightLbs: 220,
    });
    const user = state.players[state.myPlayer.playerId];
    user.seasonStats = {
      ...user.seasonStats,
      gamesPlayed: 32,
      minutes: 1080,
      points: 690,
      rebounds: 240,
      assists: 135,
      steals: 54,
      blocks: 38,
      turnovers: 72,
      fgm: 250,
      fga: 485,
      tpm: 68,
      tpa: 174,
      ftm: 122,
      fta: 148,
    };

    const evalDetail = evaluateProspectDetailed(user, state, 0);
    const invite = evaluateCombineInvitation(user, 5, evalDetail);
    assert.equal(invite, 'INVITED', 'Elite lottery prospect must be invited to the NBA Draft Combine');

    const declared = declareForNBADraftAction(state);
    const nbaTeamId = Object.keys(declared.nbaTeams)[0];
    const workoutLog = runPrivateTeamWorkout(declared, nbaTeamId);
    assert.ok(workoutLog, 'Private team workout should succeed and return a graded log');
    assert.equal(workoutLog.teamId, nbaTeamId);
    assert.ok(typeof workoutLog.boardDelta === 'number');
  });
});

describe('Part 10 — Physical Build Limits, Athletic Anomalies & Standard vs Cheat Creation Lock', () => {
  it('enforces realistic physical build ceilings and athletic anomaly trade-offs', () => {
    const pgAttrs = makeBaseAttrs('PG', 75);
    const centerAttrs = makeBaseAttrs('C', 75);

    const smallGuardInput = {
      position: 'PG' as const,
      heightInches: 71, // 5'11"
      weightLbs: 175,
      wingspanInches: 74,
      standingReachInches: 93,
      bodyFrame: 'Lean' as const,
      age: 19,
      potential: 90,
      athleticAnomaly: null,
      attributes: pgAttrs,
    };
    const bigCenterInput = {
      position: 'C' as const,
      heightInches: 86, // 7'2"
      weightLbs: 268,
      wingspanInches: 91,
      standingReachInches: 114,
      bodyFrame: 'Heavy' as const,
      age: 19,
      potential: 90,
      athleticAnomaly: null,
      attributes: centerAttrs,
    };

    const smallGuardCaps = calculateAttributeCeilings(smallGuardInput, 'STANDARD');
    const bigCenterCaps = calculateAttributeCeilings(bigCenterInput, 'STANDARD');

    assert.ok(
      smallGuardCaps.standingDunk.buildCeiling < bigCenterCaps.standingDunk.buildCeiling - 15,
      '5\'11" PG must have significantly lower standingDunk ceiling than 7\'2" C',
    );
    assert.ok(
      smallGuardCaps.block.buildCeiling < bigCenterCaps.block.buildCeiling - 15,
      '5\'11" PG must have significantly lower block ceiling than 7\'2" C',
    );
    assert.ok(
      bigCenterCaps.speed.buildCeiling < smallGuardCaps.speed.buildCeiling - 10,
      '7\'2" heavy center must have significantly lower speed ceiling than 5\'11" PG',
    );
    assert.ok(
      bigCenterCaps.ballHandle.buildCeiling < smallGuardCaps.ballHandle.buildCeiling - 15,
      '7\'2" center must have significantly lower ballHandle ceiling than 5\'11" PG',
    );

    const anomalyCaps = calculateAttributeCeilings(
      {
        ...smallGuardInput,
        athleticAnomaly: 'explosive_undersized_leaper',
      },
      'STANDARD',
    );
    assert.ok(
      anomalyCaps.drivingDunk.buildCeiling > smallGuardCaps.drivingDunk.buildCeiling + 5,
      'Explosive Undersized Leaper anomaly should expand drivingDunk ceiling',
    );
    assert.ok(
      anomalyCaps.vertical.buildCeiling > smallGuardCaps.vertical.buildCeiling + 3,
      'Explosive Undersized Leaper anomaly should expand vertical ceiling',
    );
    assert.equal(
      Object.keys(ATHLETIC_ANOMALY_PROFILES).length,
      6,
      'All 6 athletic anomaly profiles should be registered',
    );

    const maxed = makeBaseAttrs('PG', 99);
    const maxedInput = { ...smallGuardInput, attributes: maxed };
    const maxedCaps = calculateAttributeCeilings(maxedInput, 'STANDARD');
    const { attributes: clamped } = enforceStandardBuildCaps(maxedInput, 'STANDARD');
    assert.ok(clamped.standingDunk <= maxedCaps.standingDunk.buildCeiling);
    assert.ok(clamped.block <= maxedCaps.block.buildCeiling);
    assert.ok(clamped.standingDunk < 80, '5\'11" PG standingDunk must remain realistically bounded');
  });

  it('locks free rating edits, overdrive, and direct tendency sliders in Standard Mode while keeping Cheat/Sandbox and legacy saves working', () => {
    const standardCareer = createTestCareer('STANDARD');
    assert.equal(standardCareer.careerMode, 'STANDARD');
    assert.equal(isCheatSandboxCareer(standardCareer), false);

    const initialThree = standardCareer.players[standardCareer.myPlayer.playerId].attributes.threePointShot;
    const afterUpgrade = upgradeMyPlayerAttribute(standardCareer, 'threePointShot', 99);
    assert.equal(
      afterUpgrade.players[afterUpgrade.myPlayer.playerId].attributes.threePointShot,
      initialThree,
      'upgradeMyPlayerAttribute must be a no-op in Standard Mode',
    );

    const afterSetAll = setAllMyPlayerAttributes(standardCareer, makeBaseAttrs('PG', 99));
    assert.equal(
      afterSetAll.players[afterSetAll.myPlayer.playerId].attributes.threePointShot,
      initialThree,
      'setAllMyPlayerAttributes must be a no-op in Standard Mode',
    );

    const afterOverdrive = toggleOverdriveMode(standardCareer, true);
    assert.equal(afterOverdrive.myPlayer.overdriveEnabled, false, 'Overdrive must remain locked off in Standard Mode');

    const initialThreeTend = standardCareer.players[standardCareer.myPlayer.playerId].tendencyProfile!.threePointTendency;
    const afterCheatTend = updateCheatTendencyAction(standardCareer, 'threePointTendency', 99);
    assert.equal(
      afterCheatTend.players[afterCheatTend.myPlayer.playerId].tendencyProfile!.threePointTendency,
      initialThreeTend,
      'Direct tendency slider edits must be blocked in Standard Mode',
    );

    // Cheat / Sandbox Mode allows unrestricted editing
    const sandboxCareer = createTestCareer('CHEAT_SANDBOX');
    assert.equal(isCheatSandboxCareer(sandboxCareer), true);
    const upgradedSandbox = upgradeMyPlayerAttribute(sandboxCareer, 'threePointShot', 110);
    assert.equal(upgradedSandbox.players[upgradedSandbox.myPlayer.playerId].attributes.threePointShot, 110);

    const sandboxTend = updateCheatTendencyAction(sandboxCareer, 'threePointTendency', 95);
    assert.equal(sandboxTend.players[sandboxTend.myPlayer.playerId].tendencyProfile!.threePointTendency, 95);

    // Legacy v2/v3 save with overdriveEnabled: true migrates non-destructively to CHEAT_SANDBOX
    const legacySave = structuredClone(standardCareer);
    delete (legacySave as Partial<CareerState>).careerMode;
    delete legacySave.myPlayer.careerMode;
    legacySave.saveVersion = 2;
    legacySave.myPlayer.overdriveEnabled = true;
    const migrated = migrateCareerState(legacySave);
    assert.equal(migrated.careerMode, 'CHEAT_SANDBOX');
    assert.equal(migrated.myPlayer.careerMode, 'CHEAT_SANDBOX');
  });
});

describe('Part 10 — 16-Dimension Personality & Tendencies 2.0 Gameplay Impact', () => {
  it('computes distinct personality effects, previews, life-event evolution, and role conflict resolution', () => {
    const gymRat = { ...PERSONALITY_PRESETS.find((p) => p.id === 'gym_rat_underdog')!.profile };
    const wildcard = { ...PERSONALITY_PRESETS.find((p) => p.id === 'volatile_talent')!.profile };

    const gymEffects = computePersonalityEffects(gymRat);
    const wildEffects = computePersonalityEffects(wildcard);

    assert.ok(
      gymEffects.trainingAdherenceMultiplier > wildEffects.trainingAdherenceMultiplier,
      'High work-ethic/coachability profile must have higher training adherence than volatile wildcard',
    );
    assert.ok(
      gymEffects.roleLearningSpeedMultiplier > wildEffects.roleLearningSpeedMultiplier,
      'Coachable grinder must learn roles faster than volatile talent',
    );

    const preview = buildPersonalityPreview(gymRat);
    assert.ok(preview.trainingStrengths.length > 0);
    assert.ok(preview.mediaComfortSummary.length > 0);

    const evolved = evolvePersonalityFromEvent(gymRat, 'went_undrafted');
    assert.ok(
      evolved.updated.workEthic >= gymRat.workEthic && evolved.updated.competitiveDrive > gymRat.competitiveDrive,
      'Going undrafted should impact competitive drive / work ethic',
    );

    const state = createTestCareer('STANDARD');
    state.myPlayer.activeRoleConflicts = [
      {
        id: 'rc_test_1',
        date: state.currentDate,
        title: 'Touch Allocation Friction',
        description: 'Coach wants you spotting up off the ball.',
        severity: 'medium',
        resolved: false,
      },
    ];
    const res = resolveRoleConflictChoice(state, 'rc_test_1', 'coach_meeting');
    assert.ok(res.summary.length > 0);
    assert.equal(state.myPlayer.activeRoleConflicts[0].resolved, true);
  });

  it('produces measurably different on-court stats for identical-OVR players with contrasting Tendencies 2.0 profiles', () => {
    const state = createTestCareer('STANDARD');
    const nbaTeamIds = Object.keys(state.nbaTeams);
    const homeTeam = state.nbaTeams[nbaTeamIds[0]];
    const awayTeam = state.nbaTeams[nbaTeamIds[1]];

    const baseAttrs: PlayerAttributes = {
      ...makeBaseAttrs('SG', 84),
      threePointShot: 86,
      midRangeShot: 84,
      drivingLayup: 85,
      drivingDunk: 84,
      ballHandle: 84,
      passAccuracy: 82,
      passVision: 82,
      speed: 84,
      offensiveIQ: 84,
    };

    const makeTwin = (id: string, name: string, kind: 'spacer' | 'slasher'): Player => {
      const tp = createDefaultTendencyProfile('SG', baseAttrs, 'sharpshooter');
      if (kind === 'spacer') {
        tp.threePointTendency = 96;
        tp.catchAndShootTendency = 95;
        tp.offScreenTendency = 90;
        tp.rimAttemptTendency = 12;
        tp.driveFrequency = 15;
        tp.midRangeTendency = 20;
        tp.shotVolumeTendency = 86;
        tp.touchUsageTendency = 80;
        tp.passFirstTendency = 28;
        tp.scoreFirstTendency = 85;
      } else {
        tp.threePointTendency = 8;
        tp.catchAndShootTendency = 12;
        tp.offScreenTendency = 10;
        tp.rimAttemptTendency = 96;
        tp.driveFrequency = 95;
        tp.midRangeTendency = 24;
        tp.shotVolumeTendency = 86;
        tp.touchUsageTendency = 80;
        tp.passFirstTendency = 28;
        tp.scoreFirstTendency = 85;
      }
      return {
        id,
        firstName: name,
        lastName: 'Twin',
        age: 23,
        nationality: 'USA',
        jerseyNumber: 10,
        position: 'SG',
        secondaryPosition: null,
        heightInches: 77,
        weightLbs: 205,
        wingspanInches: 81,
        standingReachInches: 101,
        bodyFrame: 'Athletic',
        preferredHand: 'Right',
        archetype: kind === 'spacer' ? 'Sharpshooter' : 'Slashing Scorer',
        league: 'NBA',
        teamId: homeTeam.id,
        nbaExperience: 2,
        overall: 84,
        potential: 88,
        attributes: { ...baseAttrs },
        tendencyProfile: tp,
        personalityProfile: createDefaultPersonalityProfile('gym_rat_underdog'),
        dataProvenance: 'generated_fictional',
        attributesProvenance: 'simulated',
        dataStatus: 'GENERATED_SIMULATION',
        seasonStats: {
          gamesPlayed: 0,
          gamesStarted: 0,
          minutes: 0,
          points: 0,
          rebounds: 0,
          offensiveRebounds: 0,
          defensiveRebounds: 0,
          assists: 0,
          steals: 0,
          blocks: 0,
          turnovers: 0,
          fouls: 0,
          fgm: 0,
          fga: 0,
          tpm: 0,
          tpa: 0,
          ftm: 0,
          fta: 0,
        },
        careerStats: [],
        awards: [],
        badges: [],
        morale: 80,
        fatigue: 5,
        injuryDaysRemaining: 0,
      };
    };

    const spacer = makeTwin('twin_spacer', 'Spacer', 'spacer');
    const slasher = makeTwin('twin_slasher', 'Slasher', 'slasher');

    const spacerSig = buildSignaturePlaystyleProfile(spacer);
    const slasherSig = buildSignaturePlaystyleProfile(slasher);
    assert.notEqual(spacerSig.primaryScoringZone, slasherSig.primaryScoringZone);

    const baseHomeRoster = Object.values(state.players)
      .filter((p) => p.teamId === homeTeam.id && p.league === 'NBA')
      .slice(0, 9);
    const awayRoster = Object.values(state.players)
      .filter((p) => p.teamId === awayTeam.id && p.league === 'NBA')
      .slice(0, 10);

    let spacerTpa = 0;
    let spacerFga = 0;
    let slasherTpa = 0;
    let slasherFga = 0;

    for (let g = 0; g < 16; g += 1) {
      const boxSpacer = simulateBasketballGame({
        gameId: `tend_test_spacer_${g}`,
        date: '2026-01-15',
        league: 'NBA',
        home: {
          id: homeTeam.id,
          name: homeTeam.fullName,
          abbr: homeTeam.abbr,
          pace: homeTeam.pace,
          coachingStyle: homeTeam.coachingStyle,
          roster: [spacer, ...baseHomeRoster],
        },
        away: {
          id: awayTeam.id,
          name: awayTeam.fullName,
          abbr: awayTeam.abbr,
          pace: awayTeam.pace,
          coachingStyle: awayTeam.coachingStyle,
          roster: awayRoster,
        },
        seed: 9100 + g,
      });
      const boxSlasher = simulateBasketballGame({
        gameId: `tend_test_slasher_${g}`,
        date: '2026-01-15',
        league: 'NBA',
        home: {
          id: homeTeam.id,
          name: homeTeam.fullName,
          abbr: homeTeam.abbr,
          pace: homeTeam.pace,
          coachingStyle: homeTeam.coachingStyle,
          roster: [slasher, ...baseHomeRoster],
        },
        away: {
          id: awayTeam.id,
          name: awayTeam.fullName,
          abbr: awayTeam.abbr,
          pace: awayTeam.pace,
          coachingStyle: awayTeam.coachingStyle,
          roster: awayRoster,
        },
        seed: 9100 + g,
      });

      const lineSpacer = boxSpacer.home.players.find((l) => l.playerId === spacer.id);
      const lineSlasher = boxSlasher.home.players.find((l) => l.playerId === slasher.id);
      if (lineSpacer) {
        spacerTpa += lineSpacer.tpa;
        spacerFga += lineSpacer.fga;
      }
      if (lineSlasher) {
        slasherTpa += lineSlasher.tpa;
        slasherFga += lineSlasher.fga;
      }
    }

    const spacer3Rate = spacerTpa / Math.max(1, spacerFga);
    const slasher3Rate = slasherTpa / Math.max(1, slasherFga);
    assert.ok(
      spacer3Rate > slasher3Rate + 0.15,
      `3PT Spacer 3PAr (${(spacer3Rate * 100).toFixed(1)}%) must substantially exceed Rim Slasher 3PAr (${(slasher3Rate * 100).toFixed(1)}%) despite identical OVR and attributes`,
    );
  });
});

describe('Part 10 — Deep MyPLAYER Development, Workload Budget & Batch AI Progression', () => {
  it('runs training drills with workload budgeting, fatigue/recovery, offseason camp, yearly reports, and batch AI progression', () => {
    const state = createTestCareer('STANDARD');
    const user = state.players[state.myPlayer.playerId];

    // Run a shooting drill via careerManager action
    const res1 = runMyPlayerTrainingDrillAction(state, 'shoot_corner_spotup');
    assert.equal(res1.ok, true, `Drill failed: ${res1.reason}`);
    const after1 = res1.state.players[res1.state.myPlayer.playerId];
    assert.ok((after1.developmentProfile?.weeklyWorkloadUsed ?? 0) > 0, 'Drill must consume weekly workload');
    assert.ok((after1.developmentProfile?.sessionHistory.length ?? 0) >= 1, 'Drill must record telemetry session log');

    // Enforce weekly workload cap when exhausted
    const exhausted = structuredClone(res1.state);
    const exUser = exhausted.players[exhausted.myPlayer.playerId];
    exUser.developmentProfile!.weeklyWorkloadUsed = exUser.developmentProfile!.weeklyWorkloadBudget;
    const blocked = runTrainingDrill(exUser, 'shoot_corner_spotup', {
      date: exhausted.currentDate,
      seasonLabel: exhausted.seasonLabel,
      careerMode: 'STANDARD',
      state: exhausted,
    });
    assert.equal(blocked.ok, false, 'Drill must be blocked when weekly workload budget is full');

    // Recovery drill reduces fatigue
    const fatiguedUser = structuredClone(after1);
    fatiguedUser.fatigue = 60;
    fatiguedUser.developmentProfile!.weeklyWorkloadUsed = 0;
    const recRes = runTrainingDrill(fatiguedUser, 'rec_mobility_cold', {
      date: state.currentDate,
      seasonLabel: state.seasonLabel,
      careerMode: 'STANDARD',
      state,
    });
    assert.equal(recRes.ok, true);
    assert.ok(fatiguedUser.fatigue < 60, 'Recovery drill must reduce player fatigue');

    // Offseason camp block & Yearly Development Report
    const campRes = runOffseasonTrainingBlock(user, 'Shooting', 'STANDARD', state.seasonLabel, state);
    assert.ok(campRes.summary.length > 0);
    const report = buildYearlyDevelopmentReport(user, state.seasonLabel);
    assert.equal(report.seasonLabel, state.seasonLabel);
    assert.ok(typeof report.startingOverall === 'number' && typeof report.endingOverall === 'number');

    // Batch AI development cycle runs deterministically across the league
    const aiCycle = runBatchAIDevelopmentCycle(state.players, state.seasonYear);
    assert.ok(aiCycle.improvedCount > 0, 'Batch AI development cycle should progress young players across the universe');
  });
});
